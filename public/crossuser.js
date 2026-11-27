import {randomId} from './ids.js';

export const CROSSUSER_COMMAND = {name:'crossuser', invocation:'/crossuser', description:'跨用户投递、停止或读取近期对话', source:'web'};
export const isCrossuser = value => /^\/crossuser(?:\s|$)/i.test(value.trimStart());

const usage = `地址格式：账号数字 ID/对话 ID。每个对话的地址可以用 /crossuser 查看。

B 在目标对话授权：/crossuser allow <A的地址> send,stop,context
可只填需要的权限，例如只填 send。/crossuser revoke 可撤销。

A 在来源对话操作：
/crossuser send <B的地址> <消息>
/crossuser start <B的地址> [指令]
/crossuser stop <B的地址>
/crossuser context <B的地址>`;

function parse(value) {
  const rest = value.trim().replace(/^\/crossuser\s*/i, '');
  if (!rest || rest === 'status') return {action:'status'};
  if (rest === 'revoke') return {action:'revoke'};
  const match = /^(allow|send|start|stop|context)\s+([^\s]+)(?:\s+([\s\S]+))?$/.exec(rest);
  if (!match) return;
  const [, action, peer, argument] = match;
  if (action === 'allow') return {action, peer, permissions:(argument || 'send').split(',')};
  if ((action === 'send' && argument) || action === 'start') return {action, peer, text:argument ?? '继续处理当前对话中的任务。'};
  if ((action === 'stop' || action === 'context') && !argument) return {action, peer};
}

export function createCrossuser({context, consume, notify, modal, copy, request = fetch}) {
  let pending = false;
  let uncertain;
  return function handle(value, conversationId = context().id) {
    if (!isCrossuser(value)) return false;
    const original = context();
    if (!conversationId || !/^gitea-\d+$/.test(original.user || '')) {
      notify('请登录，并选择一个已有对话'); return true;
    }
    const command = parse(value);
    if (!command) { void modal({title:'跨用户对话', text:usage}); return true; }
    if (pending) { notify('上一条跨用户操作仍在处理'); return true; }
    pending = true;
    const run = async () => {
      const key = JSON.stringify([original.user, conversationId, command]);
      const sending = 'text' in command;
      const requestId = sending ? uncertain?.key === key ? uncertain.id : randomId() : undefined;
      if (requestId) uncertain = {key, id:requestId};
      const response = await request('/api/conversation-relay', {
        method:'POST', headers:{'content-type':'application/json'},
        body:JSON.stringify({conversationId, ...command, ...(requestId ? {requestId} : {})}),
        signal:AbortSignal.timeout(125000),
      });
      const result = await response.json();
      if (!response.ok) {
        if (requestId && response.status < 500 && response.status !== 409) uncertain = undefined;
        throw Error(result.error || '跨用户操作失败');
      }
      if (requestId) uncertain = undefined;
      const isCurrent = () => {
        const current = context();
        return current.id === original.id && current.user === original.user && current.epoch === original.epoch;
      };
      if (!isCurrent()) return;
      consume(value);
      if (command.action === 'status') {
        const summary = result.allowedSource ? '已允许：' + result.allowedSource + '（' + result.permissions.join(',') + '）' : '暂无接收授权';
        if (await modal({title:'跨用户对话', text:'本对话地址：' + result.address + '\n' + summary + '\n\n' + usage, okLabel:'复制本对话地址'}) && isCurrent()) {
          await copy(result.address);
        }
      } else if (command.action === 'context') {
        const text = result.entries.map(item => (item.kind === 'user' ? '用户' : 'Agent') + '：\n' + item.text).join('\n\n');
        if (await modal({title:'目标对话近期上下文', text:(result.truncated ? '这是一段有截取的近期记录。\n\n' : '') + (text || '暂无对话文本'), okLabel:'复制'}) && isCurrent()) {
          await copy(text);
        }
      } else if (command.action === 'allow') notify('已保存此对话的接收授权');
      else if (command.action === 'revoke') notify('已撤销此对话的接收授权');
      else if (command.action === 'stop') notify(result.stopped ? '已请求停止目标对话当前轮次，原队列保留' : '目标对话没有可停止的轮次');
      else notify('消息已加入目标对话的 Agent 队列');
    };
    void run().catch(error => {
      const current = context();
      if (current.user === original.user && current.epoch === original.epoch) notify(error.message || '跨用户操作未确认');
    }).finally(() => { pending = false; });
    return true;
  };
}
