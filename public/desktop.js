export const DESKTOP_COMMAND={name:'desktop',invocation:'/desktop',description:'连接或停止已配对的桌面窗口',source:'web'};

export function initDesktop({context,onOpen,notify}){
  const el=id=>document.getElementById('desktop-'+id);
  const dialog=el('dialog'),select=el('devices'),access=el('access'),live=el('live');
  let lease=null,timer,expireCode,epoch=0,rows=[],active=null,busy=false,owner,route;
  const same=ctx=>ctx&&ctx.id===context().id&&ctx.user===context().user&&ctx.epoch===context().epoch;
  const status=msg=>{el('status').textContent=msg;};
  const clearCode=()=>{clearTimeout(expireCode);el('code').hidden=true;el('code').textContent='';};
  async function send(action,body={}){
    const r=await fetch('/api/desktop',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({action,...body}),keepalive:action==='stop',signal:AbortSignal.timeout(action==='connect'?25000:9000)});
    const data=await r.json();
    if(!r.ok||data.enabled===false)throw Error(data.error||'Host 尚未启用桌面连接。');
    return data;
  }
  const selected=()=>rows.find(r=>r.id===select.value);
  function controls(){
    const row=selected();
    if(row?.maxAccess!=='control')access.value='view';
    access.options[1].disabled=row?.maxAccess!=='control';
    access.disabled=busy||!!active;
    select.disabled=busy;
    el('forget').disabled=busy||!row;
    el('connect').disabled=busy||!!active||!row?.online||row.busy||!context().id||!context().idle;
    el('stop').hidden=!active;
    el('refresh').disabled=busy;
    el('pair').disabled=busy;
  }
  function drop(){
    clearTimeout(timer);lease=null;active=null;live.hidden=true;live.disabled=false;
  }
  function stop(issued=lease){
    if(!issued||lease?.id===issued.id&&lease.stopping)return;
    if(lease?.id===issued.id){
      clearTimeout(timer);
      lease.stopping=true;
      live.disabled=true;
      live.textContent='正在停止桌面…';
    }
    void send('stop',{grant:issued.id,conversationId:issued.ctx.id})
      .then(result=>{
        if(!result.confirmed)notify('Host 已撤权，目标电脑未确认停止。可在目标机按 Ctrl+Alt+F9 停止。');
      })
      .catch(()=>notify('停止回执未收到，授权将超时失效。可在目标机按 Ctrl+Alt+F9 停止。'))
      .finally(()=>{if(lease?.id===issued.id)drop();});
  }
  function sync(){
    if(lease&&!same(lease.ctx))stop();
    if(dialog.open&&owner&&!same(owner))dialog.close();
  }
  function watch(receipt,ctx,onReady){
    drop();
    lease={...receipt,ctx};
    active=receipt;
    live.textContent='正在准备桌面 · 停止';
    live.hidden=false;
    const current=lease;
    async function renew(){
      if(lease!==current||current.stopping)return;
      if(!same(ctx)||document.hidden){stop();return;}
      try{
        const response=await send('renew',{grant:current.id,conversationId:ctx.id});
        if(lease!==current||current.stopping)return;
        if(response.ready&&!current.ready){
          current.ready=true;
          live.textContent=(current.access==='control'?'桌面操作':'桌面查看')+' · 停止';
          notify('桌面工具已就绪，可在此对话发送操作要求。');
          if(onReady&&same(ctx)&&!document.hidden)onReady(current.id);
        }
        timer=setTimeout(renew,current.ready?5000:1000);
      }catch{
        if(lease===current&&!current.stopping){
          stop();
          notify(current.ready?'桌面连接已失效，请重新连接。':'桌面工具未就绪，请确认设备在线后重新连接。');
        }
      }
    }
    timer=setTimeout(renew,750);
  }
  async function request(action,body={},then){
    if(busy||!same(owner))return;
    const ticket=epoch,ctx=owner;
    busy=true;controls();status('请稍候…');
    try{
      const result=await send(action,{conversationId:ctx.id,...body});
      if(ticket!==epoch||!same(ctx)||document.hidden){
        if(action==='connect')stop({...result,ctx});
        return;
      }
      then(result,ctx);
    }catch(error){if(ticket===epoch)status(error.message);}
    finally{if(ticket===epoch){busy=false;controls();}}
  }
  function refresh(){
    return request('list',{},data=>{
      rows=data.devices;
      if(lease&&!lease.stopping&&data.active?.id!==lease.id)drop();
      active=data.active;
      select.replaceChildren(...rows.map(row=>{
        const summary=[row.name,row.online?row.window:'离线',row.busy?'已占用':''].filter(Boolean).join(' · ');
        return new Option(summary,row.id);
      }));
      if(active){select.value=active.device;access.value=active.access;}
      status(active?(active.ready?'当前对话正在使用桌面。':'正在准备桌面工具。'):!rows.length?'请先配对电脑并分享窗口。':
        !owner.id||!context().idle?'请选择空闲的对话。':'保持此页可见，切换对话将停止共享。');
    });
  }
  function open(options={}){
    route=options;
    el('purpose').textContent=route.purpose==='testing'?'关联测试机 · 将通过 SSH 核对目标':
      route.purpose==='sshme'?'关联我的电脑 · 将通过 SSH 核对目标':'独立窗口 · 未关联 SSH 目标';
    onOpen();epoch++;busy=false;owner=context();clearCode();
    rows=[];active=null;select.replaceChildren();access.value='view';
    if(!dialog.open)dialog.showModal();
    return refresh();
  }
  el('pair').onclick=()=>request('pair',{},ticket=>{
    clearCode();
    el('code').textContent='wss://'+ticket.bind+':'+ticket.port+'\n指纹：'+ticket.fingerprint+'\n配对码：'+ticket.code;
    el('code').hidden=false;
    expireCode=setTimeout(clearCode,Math.max(0,ticket.until-Date.now()));
    status('请在目标电脑的助手中输入以上信息，配对码 5 分钟有效。完成后刷新设备。');
  });
  el('connect').onclick=()=>request('connect',{purpose:route.purpose,runnerId:route.runnerId,device:select.value,access:access.value,epoch:selected()?.epoch},(receipt,ctx)=>{
    watch(receipt,ctx,route.onReady);dialog.close();
  });
  el('forget').onclick=()=>{
    const id=select.value;
    if(!confirm('解除配对后，该设备需要重新配对才能连接。继续吗？'))return;
    void request('forget',{device:id},()=>{if(lease?.device===id)drop();status('已解除配对。');}).then(refresh);
  };
  select.onchange=()=>{access.value='view';controls();};
  el('refresh').onclick=refresh;
  el('stop').onclick=()=>{if(active)stop({...active,ctx:owner});dialog.close();};
  el('close').onclick=()=>dialog.close();
  el('btn').onclick=()=>open();
  live.onclick=()=>stop();
  dialog.addEventListener('close',()=>{epoch++;busy=false;owner=null;route=null;clearCode();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&lease)stop();});
  window.addEventListener('pagehide',()=>stop());
  return {open,sync,ready:(id,grant)=>lease?.ctx.id===id&&lease.id===grant&&lease.ready&&!lease.stopping};
}
