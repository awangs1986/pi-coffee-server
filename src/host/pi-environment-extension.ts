import {createHash,randomUUID} from "node:crypto";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import {endpoint,callDesktop,desktopRequest} from './desktop/client.js';
import {desktopTools} from './desktop/tools.js';
import type {TSchema} from 'typebox';
import {parameters,callPeer} from './peer-tool.js';
import {PEER_TOOL,PEER_DESCRIPTION} from '../shared/conversation-relay.js';
import { HOST_ENVIRONMENT_INSTRUCTION as instruction } from "./session-instructions.js";

type RecordValue = Record<string, unknown>;
const record = (value: unknown): value is RecordValue => value !== null && typeof value === "object" && !Array.isArray(value);
function contains(value: unknown,required=instruction): boolean {
  if (typeof value === "string") return value.includes(required);
  if (Array.isArray(value)) return value.some(item=>contains(item,required));
  return record(value) && ["text", "content", "parts"].some(key => contains(value[key],required));
}
const append = (value: unknown,required=instruction) => typeof value === "string" && value ? `${value}\n${required}` : required;

/** Zero-system boundary for Web Chat, including emergency mode without Harness. */
export function withoutSystemContext(payload: unknown): unknown {
  if (!record(payload)) return payload;
  const result = { ...payload };
  for (const key of ['system', 'instructions', 'systemInstruction', 'system_instruction']) delete result[key];
  for (const key of ['messages', 'input', 'contents']) {
    if (Array.isArray(result[key])) result[key] = result[key].filter((message: unknown) =>
      !record(message) || !['system', 'developer'].includes(String(message.role)));
  }
  if (record(result.config)) {
    result.config = { ...result.config };
    delete (result.config as RecordValue).systemInstruction;
    delete (result.config as RecordValue).system_instruction;
  }
  return result;
}

/** Work-only Host context; Web Chat is filtered again at the provider boundary. */
export function withHostEnvironment(payload: unknown, api?: string,required=instruction): unknown {
  if (!record(payload)) return payload;
  const systemMessages = ["messages", "input", "contents"].flatMap(key => Array.isArray(payload[key])
    ? payload[key].filter((message: unknown) => record(message) && ["system", "developer"].includes(String(message.role))) : []);
  if ([payload.system, payload.instructions, payload.systemInstruction, payload.system_instruction,
    record(payload.config) ? payload.config.systemInstruction : undefined, ...systemMessages].some(value=>contains(value,required))) return payload;
  if (api === "anthropic-messages" || api === "bedrock-converse-stream") {
    const block = api === "anthropic-messages" ? { type: "text", text: required } : { text: required };
    return { ...payload, system: Array.isArray(payload.system) ? [...payload.system, block]
      : typeof payload.system === "string" ? append(payload.system,required) : [block] };
  }
  if (Array.isArray(payload.contents)) {
    const config = record(payload.config) ? payload.config : {};
    const existing = config.systemInstruction;
    const systemInstruction = record(existing) && Array.isArray(existing.parts)
      ? { ...existing, parts: [...existing.parts, { text: required }] }
      : Array.isArray(existing) ? [...existing, { text: required }] : append(existing,required);
    return { ...payload, config: { ...config, systemInstruction } };
  }
  if (Array.isArray(payload.input)) return { ...payload, instructions: append(payload.instructions,required) };
  if (Array.isArray(payload.messages)) return { ...payload, messages: [{ role: "system", content: required }, ...payload.messages] };
  // Custom transports retain the native before_agent_start prompt; avoid guessing their schema.
  return payload;
}

export default async function hostEnvironment(pi: ExtensionAPI): Promise<void> {
  if (process.env.PI_COFFEE_PEER_TOKEN && process.env.PI_COFFEE_PEER_URL) {
    pi.registerTool({name:PEER_TOOL,label:'协作对话',description:PEER_DESCRIPTION,parameters,
      async execute(_id,args,signal) {
        return {content:[{type:'text',text:JSON.stringify(await callPeer(args,signal))}],details:{}};
      },
    });
  }
  const desktop=endpoint();
  const tools=desktop?desktopTools(desktop.access):[];
  const names=tools.map(tool=>'coffee_desktop_'+tool.name);
  if(!desktop&&process.env.PI_COFFEE_DESKTOP_ROUTER==='on'){
    const name='coffee_desktop_status',next='Ask the operator to enable Desktop Runner on the Host. SSH is for commands and files only.';
    names.push(name);
    pi.registerTool({name,label:'Desktop Runner · status',description:'Remote desktop access is disabled. '+next,
      parameters:{type:'object',properties:{},additionalProperties:false} as TSchema,
      async execute(){return {content:[{type:'text',text:JSON.stringify({state:'disabled',next})}],details:{}};}
    });
  }
  if(desktop)for(const tool of tools){
    pi.registerTool({name:'coffee_desktop_'+tool.name,label:'Desktop Runner · '+tool.name,
      description:tool.description,parameters:tool.inputSchema as TSchema,
      async execute(_id,args,signal){
        const result=await callDesktop(desktop,tool.name,args,signal);
        return {content:result.content,details:{isError:result.isError}};
      }});
  }
  // A desktop tool is synchronous. Handoff already tracks active tool calls.
  // A finished RPC owns no background job, even if the UI effect is unknown.
  // Only the device receipt can certify the effect. Never send arguments here.
  const desktopNames=new Set(names);
  if(desktopNames.size)pi.on('tool_execution_end',event=>{
    if(desktopNames.has(event.toolName))pi.events.emit('pi-handoff:work',{
      id:'coffee-desktop:'+randomUUID(),tool:event.toolName,status:'settled'
    });
  });
  const accountGuidance=process.env.PI_COFFEE_ACCOUNT_GUIDANCE?.trim();
  let speechInstructions:string|undefined;
  pi.registerCommand('coffee-speech-control',{description:'Host private speech instruction slot',handler:async(args,ctx)=>{
    const [token,version,...extra]=args.trim().split(/\s+/);
    if(!process.env.PI_COFFEE_DISPATCH_CONTROL||token!==process.env.PI_COFFEE_DISPATCH_CONTROL||extra.length||!ctx.isIdle())throw Error('Invalid speech instruction control');
    const instructions=version==='off'?undefined:(await import('../../packages/completion-speech/profile.js')).resolveSpeechProfile(version);
    if(version!=='off'&&instructions===undefined)throw Error('Unsupported speech instruction profile');
    speechInstructions=instructions;
  }});
  let runId:string|undefined,nextDispatch:{id:string;hash:string}|undefined;
  pi.registerCommand("coffee-dispatch-control",{description:"Host private dispatch correlation",handler:async(args,ctx)=>{
    const [token,id,hash,...extra]=args.trim().split(/\s+/);
    if(!process.env.PI_COFFEE_DISPATCH_CONTROL||token!==process.env.PI_COFFEE_DISPATCH_CONTROL)throw Error('Invalid Host dispatch control');
    if(id==='clear'&&!hash&&!extra.length){nextDispatch=undefined;return;}
    if(extra.length||!/^mishu-dispatch-[A-Za-z0-9-]+$/.test(id??"")||!/^([a-f0-9]{64})$/.test(hash??'')||!ctx.isIdle())throw Error("Invalid Host dispatch correlation");
    nextDispatch={id,hash};
  }});
  let reportOnly=false;
  async function reportRequest(body:RecordValue):Promise<RecordValue>{
    const endpoint=process.env.PI_COFFEE_MISHU_URL,token=process.env.PI_COFFEE_MISHU_TOKEN;
    if(!endpoint||!token)throw Error('MISHU report capability unavailable');
    const response=await fetch(endpoint,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({action:'report',...body}),signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('MISHU report admission rejected');return await response.json() as RecordValue;
  }
  // This final platform hook intercepts ALL registered/native/nested tool calls,
  // independent of declarations, Harness activation, or a model-supplied name.
  pi.on('tool_call',event=>{
    if(reportOnly)return {block:true,reason:'Host report-only run: tools and new execution are forbidden'};
    if((desktop||process.env.COFFEE_DESKTOP_URL||process.env.COFFEE_DESKTOP_TOKEN)&&['computer_use','computer','computer_use_preview'].includes(event.toolName))
      return {block:true,reason:desktop?'Use coffee_desktop_inspect for the shared window. Never repeat an uncertain input.':
        'For remote GUI use coffee_desktop_inspect when available. Otherwise check Desktop Runner in device settings.'};
  });
  if(process.env.PI_COFFEE_MISHU_TOKEN)pi.registerCommand('mishu-report',{description:'整理已登记任务的结果并可靠记录汇报',handler:async(args,ctx)=>{
    try{
      if(reportOnly)throw Error('A report is already processing');
      let taskId=args.trim();
      if(!taskId){
        const response=await reportRequest({operation:'list'}),tasks=Array.isArray(response.tasks)?response.tasks.filter(record):[];
        if(!tasks.length){ctx.ui.notify('暂无可汇报的原生结果。','info');return;}
        const choices=new Map(tasks.map((t,index)=>[String(t.purpose)+' · '+String(t.targetTitle)+' ['+(index+1)+']',String(t.taskId)]));
        const selected=await ctx.ui.select('MISHU：选择要汇报的任务',[...choices.keys(),'取消']);
        if(!selected||selected==='取消')return;taskId=choices.get(selected)!;
      }
      const result=await reportRequest({operation:'prepare',taskId});
      if(!record(result.report)||typeof result.report.processingId!=='string')throw Error('Invalid Host report identity');
      if(typeof result.content!=='string'){ctx.ui.notify(result.report.state==='committed'?'这一版结果已经汇报，请查看当前对话历史。':'已有报告处理记录，结果尚无法核实；未重新生成。','info');return;}
      reportOnly=true;runId=result.report.processingId;
      pi.appendEntry('coffee-native-run',{version:1,runId,origin:'task-report',baselineId:ctx.sessionManager.getLeafId()});
      pi.sendMessage({customType:'coffee-task-report',content:result.content,display:false,details:{processingId:runId}},{triggerTurn:true});
    }catch{reportOnly=false;runId=undefined;ctx.ui.notify('汇报未能开始或结果不确定；请查看任务记录，未自动重试。','error');}
  }});
  if(process.env.PI_COFFEE_MISHU_TOKEN)pi.registerCommand('mishu-answer',{description:'Host 普通问题回答的只读续行',handler:async(args,ctx)=>{
    try{
      if(reportOnly||!/^mishu-answer-[A-Za-z0-9-]+$/.test(args.trim()))throw Error('Invalid answer continuation');
      const result=await reportRequest({action:'clarification-continuation',eventId:args.trim()});
      if(typeof result.processingId!=='string'||typeof result.content!=='string')throw Error('Answer admission unavailable');
      reportOnly=true;runId=result.processingId;
      pi.appendEntry('coffee-native-run',{version:1,runId,origin:'task-report',baselineId:ctx.sessionManager.getLeafId()});
      pi.sendMessage({customType:'coffee-clarification-answer',content:result.content,display:false,details:{processingId:runId}},{triggerTurn:true});
    }catch{reportOnly=false;runId=undefined;ctx.ui.notify('回答已保存，续行未能核实；未自动重放。','error');}
  }});
  pi.on("before_agent_start",(event,ctx)=>{
    // Pi >=1.2 also invokes this hook for custom-message runs. Preserve their
    // report-only guard and dispatch identity; only real user turns reset them.
    if(event.messageType === "custom")return;
    reportOnly=false;
    runId=nextDispatch?.hash===createHash('sha256').update(event.prompt).digest('hex')?nextDispatch.id:randomUUID();nextDispatch=undefined;
    try{pi.appendEntry('coffee-native-run',{version:1,runId,baselineId:ctx.sessionManager.getLeafId()});}catch{runId=undefined;}
  });
  pi.on("agent_settled",event=>{
    if(runId){try{pi.appendEntry('coffee-native-settled',{version:1,runId,...(typeof event.aborted==='boolean'?{aborted:event.aborted}:{})});}catch{/* Missing audit remains uncertain; observation never interrupts native work. */}runId=undefined;}reportOnly=false;
  });
  pi.on("before_agent_start", event => {
    if(process.env.PI_COFFEE_INITIAL_MODE==='chat')return {systemPrompt:speechInstructions??''};
    let prompt=event.systemPrompt;
    for(const required of [instruction,accountGuidance,speechInstructions])if(required&&!contains(prompt,required))prompt=append(prompt,required);
    return {systemPrompt:prompt};
  });
  pi.on("before_provider_request", (event, ctx) => {
    if(process.env.PI_COFFEE_INITIAL_MODE==='chat'){const payload=withoutSystemContext(event.payload);return speechInstructions?withHostEnvironment(payload,ctx.model?.api,speechInstructions):payload;}
    const payload=withHostEnvironment(event.payload,ctx.model?.api);
    const scoped=accountGuidance?withHostEnvironment(payload,ctx.model?.api,accountGuidance):payload;return speechInstructions?withHostEnvironment(scoped,ctx.model?.api,speechInstructions):scoped;
  });
  if(process.env.PI_COFFEE_PEER_TOKEN&&process.env.PI_COFFEE_PEER_URL)names.push(PEER_TOOL);
  if(names.length){
    // Register with the optional Harness before it selects the Chat tool table.
    const harness = await import('pi-coffee-harness').catch(error => {
      if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
      return undefined;
    });
    harness?.registerChatTools(pi,names);
    const selectHostTools = () => {
      const active = pi.getActiveTools();
      if(!reportOnly&&active.length&&names.some(name=>!active.includes(name)))pi.setActiveTools([...new Set([...active,...names])]);
    };
    pi.on('session_start',async()=>{
      selectHostTools();
      if(desktop&&!reportOnly&&tools.every(t=>pi.getActiveTools().includes('coffee_desktop_'+t.name)))
        await desktopRequest(desktop,'registered',tools.map(t=>t.name)).catch(()=>{});
    });
    pi.on('before_agent_start',selectHostTools);
  }
}
