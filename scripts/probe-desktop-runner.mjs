// Run against the real built Host bridge, stdio entry and a separate device package.
// No model, system input, user accounts, or real screenshots.
import {mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {createInterface} from 'node:readline';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {DesktopBridge} from '../dist/packages/desktop-runner/bridge.js';

const device=resolve(process.argv[2]);
const {Desktop}=await import(pathToFileURL(join(device,'desktop.mjs')).href);
const {pair,serve}=await import(pathToFileURL(join(device,'connection.mjs')).href);
const root=await mkdtemp(join(tmpdir(),'coffee-desktop-'));
const server=new DesktopBridge({root,bind:'127.0.0.1',port:0});
const task={conversationId:'first'};
const call=(action,body={})=>server.handle('alice',{...task,...body,action},async()=>true);
let connection,child;
try{
 await server.start();
 const ticket=await call('pair');
 const info={url:'wss://127.0.0.1:'+server.port,name:'test machine',fingerprint:ticket.fingerprint};
 await assert.rejects(pair({...info,fingerprint:Array(32).fill('11').join(':')},ticket.code));
 const config=await pair(info,ticket.code);
 await assert.rejects(pair(info,ticket.code));
 let value=false;
 const driver={
  async scan(){return {identity:'notes',controls:[{id:'1',name:'Sync',role:'check',actions:['set'],value}]};},
  async act(input){value=input.value;},
  async capture(){return {identity:'notes',mimeType:'image/png',data:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAwUBAScY42YAAAAASUVORK5CYII=','base64'),width:1,height:1};}
 };
 const assistant=new Desktop({driver,dir:root,identity:'notes',maxAccess:'control'});
 connection=serve(config,assistant,'Notes');
 for(let i=0;i<80&&!(await call('list')).devices[0].online;i++)await delay(50);
 assert.equal((await call('list')).devices[0].online,true);
 assert.equal((await server.handle('bob',{action:'list'})).devices.length,0);
 const select={device:config.id,access:'control',epoch:(await call('list')).devices[0].epoch};
 await assert.rejects(call('connect',{...select,epoch:'previous-window'}));
 await assert.rejects(server.handle('bob',{action:'connect',...task,...select},async()=>true));
 const grant=await call('connect',select);
 await assert.rejects(call('connect',{...select,conversationId:'other'}));
 assert.equal(server.context('alice','other'),undefined);
 const ctx=server.context('alice',task.conversationId);
 if(process.env.COFFEE_NATIVE_PROBE){
   const {NativeAgentFactory}=await import('../dist/src/host/native/factory.js');
   const {Workspaces}=await import('../dist/src/host/workspaces.js');
   const workspaces=new Workspaces(join(root,'projects'),{taskRoot:join(root,'tasks')});
   await workspaces.createChatConversation(task.conversationId,'codex');
   const {mkdir}=await import('node:fs/promises');
   const home=join(root,'codex');
   await mkdir(home);
   const cliPath=resolve(process.env.COFFEE_NATIVE_PROBE);
   // Only the readiness probe uses a fixture. The task launches the supplied real CLI.
   const factory=new NativeAgentFactory({workspaces,pi:{list:async()=>[]},
     codex:{command:process.execPath,args:[resolve('test/fixtures/fake-codex.mjs')]},
     desktopForTask:async id=>server.context('alice',id),
     codexSessionOptions:()=>({codexHome:home,cliPath,env:{HOME:root},model:'gpt-6.3-astra'})});
   const renewal=setInterval(()=>void call('renew',{grant:grant.id}),4000);
   try{
     const session=await factory.create({sessionId:task.conversationId});
     const rpc=await factory.codexFactories.get(task.conversationId+':original').connection();
     const threadId=session.threadId;
     const status=await rpc.request('mcpServerStatus/list',{threadId,serverName:'coffee_desktop',detail:'toolsAndAuthOnly'},20000);
     const row=status.data.find(r=>r.name==='coffee_desktop');
     assert.ok(row,'Codex did not register coffee_desktop');
     assert.deepEqual(Object.keys(row.tools).sort(),['inspect','run']);
     const invoke=(tool,args)=>rpc.request('mcpServer/tool/call',{threadId,server:'coffee_desktop',tool,arguments:args},15000);
     const response=await invoke('inspect',{image:true});
     const blocks=response.content??response.result?.content;
     assert.equal(blocks?.[1]?.type,'image',JSON.stringify(Object.keys(response)));
     const base=JSON.parse(blocks[0].text).view;
     const written=await invoke('run',{base,steps:[{op:'set',ref:'1',value:true},{op:'check',ref:'1',value:true}]});
     assert.equal(JSON.parse((written.content??written.result.content)[0].text).status,'verified');
     assert.equal(value,true);
     value=false;
     await session.stop();
     console.log('NATIVE_CODEX_THREAD_MCP_OK');
   }finally{clearInterval(renewal);await factory.close();}
 }
 child=spawn(process.execPath,['dist/packages/desktop-runner/mcp.js'],{env:{COFFEE_DESKTOP_URL:ctx.url,COFFEE_DESKTOP_TOKEN:ctx.token,COFFEE_DESKTOP_ACCESS:ctx.access},stdio:['pipe','pipe','inherit']});
 const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
 async function rpc(method,params={}){
   child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:1,method,params})+'\n');
   const {value}=await lines.next();
   return JSON.parse(value).result;
 }
 await rpc('initialize',{protocolVersion:'2025-06-18'});
 assert.deepEqual((await rpc('tools/list')).tools.map(x=>x.name),['inspect','run']);
 const inspect=await rpc('tools/call',{name:'inspect',arguments:{image:true}});
 assert.equal(inspect.content[1]?.type,'image',inspect.content[0].text);
 const base=JSON.parse(inspect.content[0].text).view;
 const result=await rpc('tools/call',{name:'run',arguments:{base,steps:[{op:'set',ref:'1',value:true},{op:'check',ref:'1',value:true}]}});
 assert.equal(JSON.parse(result.content[0].text).status,'verified');
 assert.equal(value,true);
 await call('stop',{grant:grant.id});
 assert.equal((await rpc('tools/call',{name:'inspect'})).isError,true);
 await call('forget',{device:config.id});
 assert.equal((await call('list')).devices.length,0);
 console.log('DESKTOP_WSS_MTLS_STDIO_OK');
}finally{
 child?.kill();connection?.close();await server.close();await rm(root,{recursive:true,force:true});
}
