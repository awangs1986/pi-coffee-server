// Lose a real receipt after the device has acted, restart both ends and query without re-granting.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {DesktopBridge} from '../dist/packages/desktop-runner/bridge.js';
import {desktopRequest} from '../dist/src/host/desktop/client.js';
const device=resolve(process.argv[2]);
const {Desktop}=await import(pathToFileURL(join(device,'desktop.mjs')).href);
const {pair,serve}=await import(pathToFileURL(join(device,'connection.mjs')).href);
const root=await mkdtemp(join(tmpdir(),'coffee-lost-result-'));
const create=()=>new DesktopBridge({root:join(root,'host'),port:0,bind:'127.0.0.1'});
let bridge=create(),link,changes=0;
const source={scope:'a',task:'test',generation:'one',engine:'codex',current:async()=>true};
const api=(action,body={})=>bridge.handle('a',{action,conversationId:'test',...body},source.current);
const open=()=>{const ctx=bridge.openAgent(source);ctx.reportToolsReady(true);return ctx;};
const url=()=>'wss://127.0.0.1:'+bridge.port;
const ui=()=>new Desktop({identity:'form',dir:join(root,'device'),maxAccess:'control',driver:{
 async scan(){return {identity:'form',controls:[{id:'1',role:'check',name:'Sync',actions:['set'],value:changes>0}]};},
 async act(){changes++;}
}});
async function online(){
 for(let n=0;n<100;n++){const d=(await api('list')).devices[0];if(d.online)return d;await delay(30);}
 throw Error('Device stayed offline');
}
try{
 await bridge.start();
 const ticket=await api('pair');
 const deviceConfig=await pair({url:url(),name:'sample',fingerprint:ticket.fingerprint},ticket.code);
 const first=ui();
 link=serve(deviceConfig,{maxAccess:'control',grant:(...a)=>first.grant(...a),stop:()=>first.stop(),
   async call(...args){
     const result=await first.call(...args);
     if(args[2]==='run')link.close();
     return result;
   }},'Test window');
 const device=await online(),ctx=open();
 await api('connect',{device:device.id,epoch:device.epoch,access:'control'});
 const view=await desktopRequest(ctx,'inspect',{});
 const plan={base:view.view,steps:[{op:'set',ref:'1',value:true}]};
 const lost=await desktopRequest(ctx,'run',plan);
 assert.equal(lost.status,'effect_unknown');assert.equal(changes,1);
 await bridge.close();
 bridge=create();await bridge.start();
 const resumed=open();
 const unknown=await desktopRequest(resumed,'status',{});
 assert.equal(unknown.lastOperation.status,'effect_unknown');
 link=serve({...deviceConfig,url:url()},ui(),'Reopened window');
 await online();
 const state=await desktopRequest(resumed,'status',{});
 assert.equal(state.state,'disconnected');
 assert.deepEqual(state.lastOperation,{status:'verified',id:lost.id,verifiedThrough:1});
 assert.equal((await api('list')).active,null);
 assert.equal((await desktopRequest(resumed,'run',plan)).status,'refused');
 assert.equal(changes,1);
 console.log('DESKTOP_LOST_RESULT_RECOVERED_WITHOUT_INPUT');
}finally{link?.close();await bridge.close();await rm(root,{recursive:true,force:true});}
