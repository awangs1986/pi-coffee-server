export function initDesktop({context,onOpen,notify}){
  const el=id=>document.getElementById('desktop-'+id);
  const dialog=el('dialog'),select=el('devices'),access=el('access'),live=el('live');
  let lease=null,timer,expireCode,epoch=0,rows=[],active=null,busy=false,owner,route,intent,expires,approving;
  const target=purpose=>purpose==='testing'?'项目测试机':purpose==='sshme'?'我的电脑':'共享窗口';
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
  function receipt(result){
    const output=el('receipt');
    output.hidden=!result;
    if(!result){output.textContent='';return;}
    const status={verified:'已验证',delivered:'已送达，等待核对',effect_unknown:'结果未知，请先核对窗口，勿重复操作',
      refused:'未执行',needs_decision:'需要确认',stopped:'已停止'};
    output.textContent='上次桌面操作 · '+(status[result.status]||'结果未知')+' · 已核对 '+(result.verifiedThrough||0)+' 步';
  }
  const selected=()=>rows.find(r=>r.id===select.value);
  function controls(){
    const row=selected();
    if(row?.maxAccess!=='control')access.value='view';
    access.options[1].disabled=row?.maxAccess!=='control';
    access.disabled=busy||!!active;
    const upgrade=!!route?.upgrade&&active?.id===route.upgrade&&row?.id===active.device&&row?.maxAccess==='control';
    select.disabled=busy||!!route?.upgrade;
    el('connect').textContent=route?.upgrade?'允许操作当前窗口':route?.requestId?
      (access.value==='control'?'允许操作并继续':'仅查看并继续'):'连接当前对话';
    el('forget').disabled=busy||!row;
    el('connect').disabled=busy||!row?.online||!context().id||
      (route?.upgrade?!upgrade:!!active||row.busy)||(!context().idle&&!route?.requestId)||
      (!!route?.requestId&&intent?.id!==route.requestId);
    el('stop').hidden=!active;
    el('refresh').disabled=busy;
    el('pair').disabled=busy;
  }
  function drop(){
    clearTimeout(timer);lease=null;active=null;live.hidden=true;live.disabled=false;
  }
  function stop(issued=lease){
    if(!issued||lease?.id===issued.id&&lease.stopping)return;
    if(issued.ctx.user!==context().user){if(lease?.id===issued.id)drop();return;}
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
  const connecting=new Set();
  let visibilityEpoch=0;
  async function connectTarget(ticket){
    if(connecting.has(ticket.id)||document.hidden||!same(ticket.ctx))return;
    const visibleAt=visibilityEpoch;
    connecting.add(ticket.id);
    try{
      const result=await send('connect',{conversationId:ticket.ctx.id,requestId:ticket.id,purpose:ticket.purpose,
        access:ticket.access,device:ticket.auto.device,epoch:ticket.auto.epoch});
      if(visibleAt!==visibilityEpoch||!same(ticket.ctx)||document.hidden||intent&&intent.id!==ticket.id){
        stop({...result,ctx:ticket.ctx});return;
      }
      if(intent?.id===ticket.id)present(null);
      watch(result,ticket.ctx);
    }catch(error){
      if(intent?.id===ticket.id&&same(ticket.ctx)){
        notify(error.message);
        decline();
      }
    }finally{connecting.delete(ticket.id);}
  }
  function present(request){
    clearTimeout(expires);
    const previous=intent;
    intent=request&&request.until>Date.now()?{...request,ctx:context()}:null;
    // A request for a different machine is issued only after Host revocation.
    if(intent&&lease&&same(lease.ctx)&&lease.purpose!==intent.purpose)drop();
    el('request').hidden=!intent;
    if(previous&&dialog.open&&route?.requestId===previous.id&&intent?.id!==previous.id&&!busy)dialog.close();
    if(!intent)return;
    if(intent.auto&&['sshme','testing'].includes(intent.purpose)){
      el('request').hidden=true;
      const ticket=intent;
      expires=setTimeout(()=>{if(intent===ticket)present(null);},Math.max(0,ticket.until-Date.now()));
      void connectTarget(ticket);
      return;
    }
    el('message').textContent=target(intent.purpose)+' · '+(intent.upgrade?'需要从查看改为操作':intent.access==='control'?'需要操作窗口，默认仅查看':'需要查看窗口')+'。确认后继续当前任务。';
    el('review').textContent=intent.upgrade?'查看授权':'选择窗口';
    const ticket=intent;
    expires=setTimeout(()=>{if(intent===ticket)present(null);},Math.max(0,intent.until-Date.now()));
  }
  function decline(){
    const item=intent;
    if(!item)return;
    present(null);
    if(item.ctx.user!==context().user)return;
    void send('decline',{conversationId:item.ctx.id,requestId:item.id}).catch(()=>notify('桌面请求已结束或连接中断，未授予权限。'));
  }
  el('review').onclick=()=>{
    if(!intent||!same(intent.ctx))return;
    void open({purpose:intent.purpose,requestId:intent.id,upgrade:intent.upgrade});
  };
  el('decline').onclick=decline;
  function sync(){
    if(intent&&!same(intent.ctx))decline();
    if(lease&&!same(lease.ctx))stop();
    if(dialog.open&&owner&&!same(owner))dialog.close();
  }
  function watch(receipt,ctx){
    drop();
    lease={...receipt,ready:false,ctx};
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
          live.textContent=target(current.purpose)+' · '+(current.access==='control'?'桌面操作':'桌面查看')+' · 停止';
          notify('已连接'+target(current.purpose)+'。');
        }
        timer=setTimeout(renew,current.ready?5000:1000);
      }catch{
        if(lease===current&&!current.stopping){
          stop();
          notify(current.ready?'桌面连接已失效，请重新连接。':'桌面工具未就绪，请确认设备在线后重新连接。');
        }
      }
    }
    timer=setTimeout(renew,receipt.ready?0:750);
  }
  async function request(action,body={},then){
    if(busy||!same(owner))return;
    const ticket=epoch,ctx=owner;
    if(action==='connect')approving=ticket;
    busy=true;controls();status('请稍候…');
    try{
      const result=await send(action,{conversationId:ctx.id,...body});
      if(ticket!==epoch||!same(ctx)||document.hidden){
        if(action==='connect')stop({...result,ctx});
        return;
      }
      then(result,ctx);
    }catch(error){if(ticket===epoch)status(error.message);}
    finally{if(ticket===approving)approving=undefined;if(ticket===epoch){busy=false;controls();}}
  }
  function refresh(){
    return request('list',{},data=>{
      rows=data.devices;receipt(data.lastOperation);
      if(lease&&!lease.stopping&&data.active?.id!==lease.id)drop();
      active=data.active;
      select.replaceChildren(...rows.map(row=>{
        const summary=[row.name,row.online?row.window:'离线',row.busy?'已占用':''].filter(Boolean).join(' · ');
        return new Option(summary,row.id);
      }));
      if(!rows.length)select.add(new Option('暂无已配对设备，Windows SSH 连接可自动配对',''));
      if(active){select.value=active.device;access.value=route?.upgrade?'control':active.access;}
      if(route?.upgrade){status('仅对已共享的同一窗口提升权限。确认后会重新读取窗口，再继续任务。');return;}
      status(active?(active.ready?'当前对话正在使用桌面。':'正在准备桌面工具。'):!rows.length?'请先配对电脑并分享窗口。':
        !owner.id||(!context().idle&&!route?.requestId)?'请选择空闲的对话。':'保持此页可见，切换对话将停止共享。');
    });
  }
  function open(options={}){
    receipt(null);route=options;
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
  el('connect').onclick=()=>request('connect',{requestId:route.requestId,purpose:route.purpose,runnerId:route.runnerId,device:select.value,access:access.value,epoch:selected()?.epoch},(receipt,ctx)=>{
    watch(receipt,ctx);dialog.close();
  });
  el('forget').onclick=()=>{
    const id=select.value;
    if(!confirm('解除配对后，该设备需要重新配对才能连接。继续吗？'))return;
    void request('forget',{device:id},()=>{if(lease?.device===id)drop();status('已解除配对。');}).then(refresh);
  };
  access.onchange=controls;
  select.onchange=()=>{access.value='view';controls();};
  el('refresh').onclick=refresh;
  el('stop').onclick=()=>{if(active)stop({...active,ctx:owner});dialog.close();};
  el('close').onclick=()=>dialog.close();
  el('btn').onclick=()=>open();
  live.onclick=()=>stop();
  dialog.addEventListener('close',()=>{epoch++;busy=false;owner=null;route=null;clearCode();});
  function leave(){
    visibilityEpoch++;
    // Invalidate even when the tab becomes visible before connect completes.
    // Keep the pairing screen available while the user switches to Windows.
    if(approving===epoch){epoch++;if(dialog.open)dialog.close();}
    decline();stop();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)leave();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&intent?.auto)void connectTarget(intent);});
  window.addEventListener('pagehide',leave);
  return {open,sync,present};
}
