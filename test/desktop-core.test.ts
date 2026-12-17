import {afterEach,expect,it} from 'vitest';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {HostServer} from '../src/host/server.js';
import {DesktopBridge} from '../packages/desktop-runner/bridge.js';
import {Workspaces} from '../src/host/workspaces.js';
import {desktopRequest} from '../src/host/desktop/client.js';
import {generateKeyPairSync,randomUUID} from 'node:crypto';
import {WebSocket} from 'ws';
import {once} from 'node:events';
import {preparationExecution} from '../src/host/preparation-execution.js';

const cleanup:Array<()=>Promise<unknown>>=[];
afterEach(async()=>{for(const fn of cleanup.splice(0).reverse())await fn();});
const factory={list:async()=>[],delete:async()=>false,create:async()=>{throw Error('No model should run');}};
async function setup(engine:'codex'|'pi'='codex'){
 const root=await mkdtemp(join(tmpdir(),'coffee-desktop-core-'));
 cleanup.push(()=>rm(root,{recursive:true,force:true}));
 const workspaces=new Workspaces(join(root,'projects'),{taskRoot:join(root,'tasks')});
 await workspaces.createChatConversation('task',engine);
 const desktop=new DesktopBridge({root:join(root,'desktop'),bind:'127.0.0.1',port:0});
 const host=new HostServer({port:0,token:'fixture',desktop,factory,workspaces});
 await host.start();cleanup.push(()=>host.close());
 const api=async(action:string,more:object={})=>{
  const r=await fetch('http://127.0.0.1:'+host.address().port+'/api/desktop',{method:'POST',
   headers:{authorization:'Bearer fixture','content-type':'application/json'},body:JSON.stringify({action,conversationId:'task',...more})});
  return {status:r.status,data:await r.json()};
 };
 return {root,workspaces,host,api,desktop};
}
it('discovers the current task without granting desktop access, including on a resumed CLI',async()=>{
 const {host,api}=await setup();
 const first=await host.desktopAgent(undefined,'task');
 expect(first).toBeDefined();
 first!.reportToolsReady(true);
 expect(await desktopRequest(first!,'status',{})).toMatchObject({state:'unpaired',ready:true});
 const next=await host.desktopAgent(undefined,'task');
 expect(await desktopRequest(next!,'status',{})).toMatchObject({state:'unpaired',ready:false});
 await expect(desktopRequest(first!,'status',{})).rejects.toThrow();
 expect(await host.desktopAgent(undefined,'missing')).toBeUndefined();
 expect((await api('list')).data.active).toBeNull();
});

it('a desktop request is scoped to one conversation and can be declined without consuming the prompt again',async()=>{
 const {host,api}=await setup('pi');
 const endpoint=(await host.desktopAgent(undefined,'task'))!;
 const registration=await desktopRequest(endpoint,'registered',['inspect','run','status']);
 expect(registration.status).toBe('ready');
 const abort=new AbortController();
 const observation=desktopRequest(endpoint,'inspect',{requestControl:true},abort.signal).catch(()=>({status:'failed'}));
 try{
  await expect.poll(async()=>(await api('list')).data.request?.purpose,{timeout:1500}).toBe('standalone');
  const request=(await api('list')).data.request;
  expect(request.access).toBe('control');
  expect((await api('list',{conversationId:'other'})).data.request).toBeFalsy();
  expect((await api('decline',{requestId:'unrelated'})).status).toBe(409);
  expect((await api('decline',{requestId:request.id})).status).toBe(200);
  expect(await observation).toMatchObject({status:'refused',reason:'declined'});
  expect((await api('list')).data.request).toBeFalsy();
 }finally{abort.abort();await observation;}
});

type Rig=Awaited<ReturnType<typeof setup>>;
async function share({api}:Rig,marker=randomUUID()){
 const {data:ticket}=await api('pair');
 const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1',
  privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});
 const url='wss://127.0.0.1:'+ticket.port;
 const pair=new WebSocket(url+'/pair',{rejectUnauthorized:false});
 await once(pair,'open');
 pair.send(JSON.stringify({v:2,code:ticket.code,name:'Fixture',publicKey}));
 const enrolled=JSON.parse(String((await once(pair,'message'))[0]));
 const ws=new WebSocket(url+'/device',{cert:enrolled.certificate,key:privateKey,rejectUnauthorized:false});
 cleanup.push(async()=>ws.terminate());
 await once(ws,'open');
 ws.send(JSON.stringify({v:2,window:'Private title',maxAccess:'control',marker}));
 const {epoch}=JSON.parse(String((await once(ws,'message'))[0]));
 const calls:string[]=[];
 ws.on('message',raw=>{
  const m=JSON.parse(String(raw));
  const reply=(type:string,result?:object)=>ws.send(JSON.stringify({type,grant:m.grant,id:m.id,epoch,result}));
  if(m.type==='grant')reply('granted');
  if(m.type==='stop')reply('stopped');
  if(m.type==='call'){
   calls.push(m.tool);
   reply('result',m.tool==='inspect'?{status:'observed',view:randomUUID()}:{status:'verified',verifiedThrough:1});
  }
 });
 return {select:{device:enrolled.id,epoch},calls,ws};
}
it('approves a live observation once, reuses the same view grant, and declines stale or write requests',async()=>{
 const rig=await setup(),{api,host}=rig;
 const {select,calls}=await share(rig);
 const ctx=(await host.desktopAgent(undefined,'task'))!;ctx.reportToolsReady(true);
 const first=desktopRequest(ctx,'inspect',{}).catch(()=>({status:'failed'}));
 await expect.poll(async()=>(await api('list')).data.request?.id).toBeTruthy();
 const requestId=(await api('list')).data.request.id;
 expect(calls).toEqual([]);
 expect((await api('connect',{...select,requestId:'stale',access:'view'})).status).toBe(409);
 const grant=await api('connect',{...select,requestId,access:'view'});
 expect(grant.status).toBe(200);
 expect(await first).toMatchObject({status:'observed',access:'view'});
 const second=await desktopRequest(ctx,'inspect',{});
 expect(second).toMatchObject({status:'observed',access:'view'});
 expect(await desktopRequest(ctx,'run',{base:second.view,steps:[{op:'invoke',ref:'a'}]})).toMatchObject({status:'refused'});
 expect(calls).toEqual(['inspect','inspect']);
 expect((await api('stop',{grant:grant.data.id})).data.confirmed).toBe(true);
 expect((await desktopRequest(ctx,'status',{})).state).toBe('disconnected');
});

it('a preparation-only client cannot take over an interactive desktop channel',async()=>{
 const {host}=await setup();
 const ctx=(await host.desktopAgent(undefined,'task'))!;
 ctx.reportToolsReady(true);
 const phase={operationId:'fork',signal:AbortSignal.timeout(3000),deadline:Date.now()+3000};
 expect(await preparationExecution.run(phase,()=>host.desktopAgent(undefined,'task'))).toBeUndefined();
 expect(await desktopRequest(ctx,'status',{})).toMatchObject({ready:true});
});

async function control(rig:Rig){
 const {select,calls,ws}=await share(rig);
 const agent=(await rig.host.desktopAgent(undefined,'task'))!;
 agent.reportToolsReady(true);
 const first=desktopRequest(agent,'inspect',{requestControl:true}).catch(()=>({status:'failed'}));
 await expect.poll(async()=>(await rig.api('list')).data.request?.id).toBeTruthy();
 const requestId=(await rig.api('list')).data.request.id;
 expect((await rig.api('connect',{...select,requestId,access:'control'})).status).toBe(200);
 const {view}=await first;
 return {agent,select,calls,ws,plan:{base:view,steps:[{op:'set',ref:'x',value:'PRIVATE'}]}};
}
it('prevents replay of a completed batch and remembers only its outcome on Host restart',async()=>{
 const rig=await setup(),{root,workspaces}=rig;
 const {agent,calls,plan}=await control(rig);
 const a=await desktopRequest(agent,'run',plan);
 expect(a).toMatchObject({status:'verified',verifiedThrough:1});
 expect(await desktopRequest(agent,'run',plan)).toMatchObject({status:'verified',id:a.id,replay:true});
 expect((await desktopRequest(agent,'run',{...plan,steps:[{op:'invoke',ref:'different'}]})).status).toBe('refused');
 expect(calls).toEqual(['inspect','run']);
 await rig.host.close();cleanup.splice(1,1);
 const desktop=new DesktopBridge({root:join(root,'desktop'),bind:'127.0.0.1',port:0});
 const host=new HostServer({port:0,token:'fixture',desktop,factory,workspaces});
 await host.start();cleanup.push(()=>host.close());
 const next=(await host.desktopAgent(undefined,'task'))!;
 next.reportToolsReady(true);
 const report=await desktopRequest(next,'status',{});
 expect(report.lastOperation).toEqual({status:'verified',id:a.id,verifiedThrough:1});
 expect(JSON.stringify(report)).not.toMatch(/PRIVATE|Private title|digest|grant/);
 expect((await desktopRequest(next,'run',plan)).status).toBe('refused');
 await workspaces.createChatConversation('other','codex');
 const other=(await host.desktopAgent(undefined,'other'))!;
 expect((await desktopRequest(other,'status',{})).lastOperation).toBeUndefined();
});

it('offers control on a read-only share only after confirmation and observes anew before any write',async()=>{
 const rig=await setup(),{api,host}=rig;
 const {select,calls}=await share(rig);
 const ctx=(await host.desktopAgent(undefined,'task'))!;ctx.reportToolsReady(true);
 const grant=await api('connect',{...select,access:'view'});
 const first=await desktopRequest(ctx,'inspect',{});
 expect(first.access).toBe('view');
 const pending=desktopRequest(ctx,'inspect',{requestControl:true}).catch(()=>({status:'failed'}));
 await expect.poll(async()=>(await api('list')).data.request?.access,{timeout:2000}).toBe('control');
 const requestId=(await api('list')).data.request.id;
 expect(calls).toEqual(['inspect']);
 const replacement=await api('connect',{...select,requestId,access:'control'});
 expect(replacement.status).toBe(200);
 expect(replacement.data.id).not.toBe(grant.data.id);
 const next=await pending;
 expect(next.access).toBe('control');
 expect((await desktopRequest(ctx,'run',{base:first.view,steps:[{op:'invoke',ref:'go'}]})).status).toBe('refused');
 expect(calls).toEqual(['inspect','inspect']);
 expect((await desktopRequest(ctx,'run',{base:next.view,steps:[{op:'invoke',ref:'go'}]})).status).toBe('verified');
 expect((await api('list')).data.lastOperation).toMatchObject({status:'verified',verifiedThrough:1});
});

it('withdraws a task window immediately when the owning native channel closes, even on a quick resume',async()=>{
 const rig=await setup();
 const {agent,calls,plan}=await control(rig);
 const resumed=(await rig.host.desktopAgent(undefined,'task'))!;
 resumed.reportToolsReady(true);
 agent.dispose();
 expect((await rig.api('list')).data.active).toBeNull();
 expect((await desktopRequest(resumed,'run',plan)).status).toBe('refused');
 expect(calls).toEqual(['inspect']);
 const next=desktopRequest(resumed,'inspect',{}).catch(()=>({status:'failed'}));
 await expect.poll(async()=>(await rig.api('list')).data.request?.id).toBeTruthy();
 resumed.dispose();
 expect(await next).toMatchObject({status:'refused',reason:'cancelled'});
 expect((await rig.api('list')).data.request).toBeFalsy();
});

it.each(['codex','pi'] as const)('keeps an idle share prepared before %s starts and marks it ready only after tool registration',async engine=>{
 const rig=await setup(engine),{select,calls}=await share(rig);
 const saved=await rig.api('connect',{...select,access:'view'});
 expect(saved.status).toBe(200);
 const agent=(await rig.host.desktopAgent(undefined,'task'))!;
 expect((await rig.api('list')).data.active.ready).toBe(false);
 if(engine==='pi')await desktopRequest(agent,'registered',['inspect','run','status']);
 else agent.reportToolsReady(true);
 expect((await rig.api('list')).data.active).toMatchObject({id:saved.data.id,ready:true});
 expect(await desktopRequest(agent,'inspect',{})).toMatchObject({status:'observed',access:'view'});
 expect(calls).toEqual(['inspect']);
});

it('never substitutes an unverified standalone window for the current remote task after a cancelled request',async()=>{
 const rig=await setup();
 const {host,desktop,api}=rig;
 const {select,calls}=await share(rig);
 const agent=(await host.desktopAgent(undefined,'task'))!;
 agent.reportToolsReady(true);
 desktop.select('','task',{purpose:'sshme',windows:true,revision:'mine',match:async()=>{throw Error('wrong computer');}});
 const read=desktopRequest(agent,'inspect',{}).catch(()=>({status:'failed'}));
 await expect.poll(async()=>(await api('list')).data.request?.purpose).toBe('sshme');
 const {request}= (await api('list')).data;
 await api('decline',{requestId:request.id});
 expect(await read).toMatchObject({reason:'declined'});
 expect((await api('connect',{...select,access:'view'})).status).toBe(409);
 expect((await api('connect',{...select,access:'view',purpose:'sshme'})).status).toBe(409);
 expect((await api('list')).data.active).toBeNull();
 expect(calls).toEqual([]);
});

it('cancels a pending upgrade immediately when the user stops the matching view grant',async()=>{
 const rig=await setup(),{host,api}=rig;
 const {select,calls}=await share(rig);
 const agent=(await host.desktopAgent(undefined,'task'))!;
 agent.reportToolsReady(true);
 const view=await api('connect',{...select,access:'view'});
 const pending=desktopRequest(agent,'inspect',{requestControl:true}).catch(()=>({status:'failed'}));
 try{
  await expect.poll(async()=>(await api('list')).data.request?.upgrade).toBe(view.data.id);
  expect((await api('stop',{grant:'old'})).data.confirmed).toBe(false);
  const requestId=(await api('list')).data.request.id;
  expect((await api('stop',{grant:view.data.id})).data.confirmed).toBe(true);
  expect((await api('list')).data.request).toBeFalsy();
  expect(await pending).toMatchObject({status:'refused',reason:'cancelled'});
  expect((await api('connect',{...select,requestId,access:'control'})).status).toBe(409);
  expect(calls).toEqual([]);
 }finally{agent.dispose();await pending;}
});

it('distinguishes failed tool admission from device availability, then accepts a fresh inventory',async()=>{
 const {host,desktop}=await setup();
 const agent=(await host.desktopAgent(undefined,'task'))!;
 agent.reportToolsReady(false);
 expect(desktop.live('','task')).toBe(false);
 expect(await host.desktopStatus(undefined,'task')).toMatchObject({state:'tools_unavailable'});
 expect(await desktopRequest(agent,'inspect',{})).toMatchObject({status:'refused',reason:'tools_not_ready'});
 agent.reportToolsReady(true);
 expect(await host.desktopStatus(undefined,'task')).toMatchObject({state:'unpaired'});
});

it.each(['testing','sshme'] as const)('binds an automatic %s request to the exact paired device and shared window',async purpose=>{
 const rig=await setup();
 const {select}=await share(rig);
 const other=await share(rig);
 const agent=(await rig.host.desktopAgent(undefined,'task'))!;
 agent.reportToolsReady(true);
 rig.desktop.select('','task',{purpose,revision:'a',windows:true,launch:async()=>undefined,...(purpose==='testing'?{pair:async()=>select.device}:{device:select.device}),match:async()=>async()=>true});
 const reading=desktopRequest(agent,'inspect',{});
 await expect.poll(async()=>(await rig.api('list')).data.request?.id).toBeTruthy();
 const request=(await rig.api('list')).data.request;
 expect(request.auto).toEqual(select);
 expect((await rig.api('connect',{...other.select,purpose,requestId:request.id,access:'view'})).status).toBe(409);
 expect((await rig.api('connect',{...select,purpose,requestId:request.id,access:'view'})).status).toBe(200);
 expect(await reading).toMatchObject({status:'observed',access:'view'});
 const grant=(await rig.api('list')).data.active;
 await rig.api('stop',{grant:grant.id});
 expect(await desktopRequest(agent,'inspect',{})).toMatchObject({reason:'desktop_stopped'});
});

it('pairs on first Work inspect without SSHME, does not wait for a picker when the companion is offline',async()=>{
 const {host,desktop,api}=await setup();
 const agent=(await host.desktopAgent(undefined,'task'))!;
 agent.reportToolsReady(true);
 const {remoteGuidance}=await import('../src/host/desktop/routing.js');
 const {publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1',publicKeyEncoding:{type:'spki',format:'pem'}});
 let attempts=0;
 const testing={purpose:'testing',windows:true,revision:'one',match:async()=>async()=>true,
  pair:async(issuer:ReturnType<DesktopBridge['enrollment']>)=>{
   attempts++;
   return issuer.issue(publicKey,'test-pc',async()=>{});
  }};
 const guidance=remoteGuidance('',{workspaces:{lookup:async()=>({workspaceKind:'project',engine:'codex'})} as any,
  runners:{guidance:async()=>({text:'testing'}),desktopTarget:async()=>testing} as any},desktop);
 await guidance('task','check UI');
 expect(attempts).toBe(0);
 expect(await desktopRequest(agent,'inspect',{})).toMatchObject({status:'refused',reason:'desktop_offline'});
 expect(attempts).toBe(1);
 const list=(await api('list')).data;
 expect(list.devices).toHaveLength(1);
 expect(list.request).toBeFalsy();
});

it('never dispatches to a different device when an automatic test target changes while pairing',async()=>{
 const rig=await setup();
 const {select,calls}=await share(rig);
 const agent=(await rig.host.desktopAgent(undefined,'task'))!;
 agent.reportToolsReady(true);
 const target={purpose:'testing' as const,revision:'one',windows:true,match:async()=>async()=>true};
 rig.desktop.select('','task',{...target,pair:async()=>{
  rig.desktop.select('','task',{...target,revision:'two'});
  return select.device;
 }});
 expect(await desktopRequest(agent,'inspect',{})).toMatchObject({reason:'target_changed'});
 expect(calls).toEqual([]);
 expect((await rig.api('list')).data.request).toBeFalsy();
});

it('removes incomplete enrollment if the remote write fails',async()=>{
 const {desktop,api}=await setup();
 const {publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1',publicKeyEncoding:{type:'spki',format:'pem'}});
 await expect(desktop.enrollment('').issue(publicKey,'test-pc',async()=>{throw Error('offline');})).rejects.toThrow('offline');
 expect((await api('list')).data.devices).toEqual([]);
});

it.each(['testing','sshme'] as const)('starts a missing assistant on %s only when inspect needs it',async purpose=>{
 const rig=await setup();
 const agent=(await rig.host.desktopAgent(undefined,'task'))!;
 agent.reportToolsReady(true);
 const {publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1',publicKeyEncoding:{type:'spki',format:'pem'}});
 const device=await rig.desktop.enrollment('').issue(publicKey,'Fixture',async()=>{});
 let starts=0;
 rig.desktop.select('','task',{purpose,revision:'one',windows:true,device,match:async()=>async()=>true,
  launch:async()=>{starts++;return 'desktop_login_required';}});
 await desktopRequest(agent,'status',{});
 expect(starts).toBe(0);
 expect(await desktopRequest(agent,'inspect',{})).toMatchObject({status:'refused',reason:'desktop_login_required'});
 expect(starts).toBe(1);
 expect((await rig.api('list')).data.request).toBeFalsy();
});
