// A real browser, Web, Host and encrypted desktop connection, using a private
// synthetic Codex conversation. No user applications, provider or tokens.
import {chromium} from 'playwright';
import {mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {HostServer} from '../dist/src/host/server.js';
import {WebServer} from '../dist/src/web/server.js';
import {Workspaces} from '../dist/src/host/workspaces.js';
import {RunnerManager} from '../dist/src/host/runners.js';
import {writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {desktopRequest} from '../dist/src/host/desktop/client.js';
import {DesktopBridge} from '../dist/packages/desktop-runner/bridge.js';

const {pair,serve}=await import(pathToFileURL(join(resolve(process.argv[2]),'connection.mjs')).href);
const root=await mkdtemp(join(tmpdir(),'desktop-web-'));
const desktop=new DesktopBridge({root:join(root,'tls'),bind:'127.0.0.1',port:0});
const id='trial',workspaces=new Workspaces(join(root,'projects'),{taskRoot:join(root,'tasks')});
const route=process.argv[3]??'standalone';
const runners=new RunnerManager(join(root,'testing'));
if(route==='standalone')await workspaces.createChatConversation(id,'codex');
else{
 const repo=join(root,'fixture');await mkdir(repo);
 const git=(...args)=>execFileSync('git',['-C',repo,'-c','user.name=fixture','-c','user.email=fixture@invalid',...args]);
 git('init','-b','main');git('commit','--allow-empty','-m','fixture');
 const project=await workspaces.registerProject('Demo',repo);
 await workspaces.createConversation(project.id,'main',id,'codex');
 await runners.handle({action:'save',runner:{name:'Testing PC',host:'test.invalid',port:22,username:'tester',platform:'windows',workdir:''}});
}
let starts=0,stops=0,prompts=0,delivered,observed,inspected=0;
const sshme=new RunnerManager(join(root,'sshme'),'sshme');
// The only substituted transport is the external SSH executable.
const transport=join(root,'ssh');
await writeFile(transport,`#!/usr/bin/env node
const fs=require('node:fs'),cmd=process.argv.at(-1);
const host=process.argv.at(-2);
const source=Buffer.from(cmd.match(/-EncodedCommand ([^ )]+)/)?.[1]??'','base64').toString('utf16le');
if(source.includes('coffee-desktop-match')){
 const id=source.match(/[a-f0-9-]{36}/)?.[0];
 if(host!==process.env.FIXTURE_PC||!id||!fs.existsSync(process.env.FIXTURE_ROOT+'/.coffee-desktop/'+id))process.exit(1);
 console.log('coffee-desktop-match');
}else console.log('coffee-runner-ready');
`,{mode:0o700});
process.env.PATH=root+':'+process.env.PATH;
process.env.FIXTURE_ROOT=root;
process.env.FIXTURE_PC=route==='testing'?'test.invalid':'home.invalid';
const factory={list:async()=>[{id,engine:'codex',name:'Desktop'}],delete:async()=>false,create:async()=>{
 starts++;
 const ctx=await host.desktopAgent('alice',id);
 ctx.reportToolsReady(true);
 let emit=()=>{};
 return {engine:'codex',onEvent:fn=>{emit=fn;return ()=>{emit=()=>{};};},getState:async()=>({isStreaming:false,model:{provider:'codex',id:'gpt-6.3-astra'}}),
 getHistory:async()=>({entries:[{id:'intro',kind:'assistant',text:'Fixture ready'}],leafId:'intro'}),
 getModels:async()=>({models:[]}),backgroundState:async()=>({known:true,active:0}),stop:async()=>stops++,prompt:async text=>{
   delivered=text;prompts++;
   emit({type:'agent_start'});
   emit({type:'message_end',message:{role:'user',content:[{type:'text',text}]}});
   observed=await desktopRequest(ctx,'inspect',{});
   emit({type:'agent_end',messages:[]});emit({type:'agent_settled'});
 }};
}};
let browser,connection,web,access;
const host=new HostServer({desktop,port:0,token:'fixture',factory,workspaces,scopeForUser:()=>({factory,workspaces,sshme,runners})});
try{
 await host.start();
 web=new WebServer({port:0,hostUrl:'ws://127.0.0.1:'+host.address().port+'/host',hostToken:'fixture',allowUnauthenticated:true,defaultUser:'alice'});
 await web.start();
 browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined});
 const page=await browser.newPage();
 const errors=[];
 page.setDefaultTimeout(12000);
 page.on('pageerror',err=>errors.push(err.message));
 await page.goto('http://127.0.0.1:'+web.address().port+'/conversations/trial');
 await page.getByText('Fixture ready',{exact:false}).first().waitFor();
 await page.locator('#brand-menu-btn').click();
 await page.locator('#desktop-btn').click();
 await page.locator('#desktop-pair:enabled').click().catch(async err=>{
   console.error('desktop open:',await page.evaluate(()=>({
    active:document.querySelector('#desktop-dialog').open,
    disabled:document.querySelector('#desktop-pair').disabled,
    coords:document.querySelector('#desktop-pair').getBoundingClientRect().toJSON(),
    elapsed:Math.round(performance.now()),
    status:document.querySelector('#desktop-status').textContent,
    typed:document.querySelector('#prompt').value,
    hidden:document.hidden,path:location.pathname
   })),errors);
   throw err;
 });
 await page.waitForSelector('#desktop-code:not([hidden])');
 const [url,fp,code]=(await page.locator('#desktop-code').textContent()).split('\n');
 const conf=await pair({url,fingerprint:fp.split('：')[1],name:'Synthetic'},code.split('：')[1]);
 const assistant={maxAccess:'control',grant(_id,value){access=value;return true;},stop(){access=null;},async call(){inspected++;return {status:'observed',view:'v1'};}};
 connection=serve(conf,assistant,'Window',undefined,root);
 for(let i=0;i<50&&!(await desktop.handle('alice',{action:'list'})).devices[0]?.online;i++)await delay(50);
 await page.locator('#desktop-close').click();
 assert.equal(prompts,0);
 assert.equal(inspected,0);
 await page.locator('#prompt').fill((route==='sshme'?'/sshme ':'')+'Read the application settings.');
 await page.locator('#prompt').press('Enter');
 if(route==='sshme'){
  await page.locator('#sshme-platform:enabled').selectOption('windows');
  await page.locator('#sshme-host').fill('home.invalid');
  await page.locator('#sshme-username').fill('fixture');
  await page.locator('#sshme-connect').click();
 }
 await page.locator('#desktop-review').waitFor({timeout:4000});
 assert.equal(prompts,1);
 assert.equal(inspected,0);
 assert.match(delivered,/Read the application settings/);
 const label=route==='sshme'?'我的电脑':route==='testing'?'项目测试机':'共享窗口';
 assert.ok((await page.locator('#desktop-message').innerText()).includes(label),'wrong desktop target');
 assert.equal(delivered.includes(runners.configPath),route==='testing');
 await page.locator('#prompt').fill('A draft stays here');
 if(route==='testing'){
  const original=page.viewportSize();
  await page.setViewportSize({width:390,height:844});
  const choice=await page.locator('#desktop-review').boundingBox(),skip=await page.locator('#desktop-decline').boundingBox();
  assert.equal(choice.y,skip.y,'phone confirmation and skip must remain side by side');
  assert.ok(skip.x>=0&&choice.x+choice.width<=390&&choice.y+choice.height<=844);
  await page.setViewportSize(original);
 }
 await page.locator('#desktop-review').click();
 await page.waitForSelector('#desktop-connect:enabled');
 assert.equal(await page.locator('#desktop-access').inputValue(),'view');
 await page.locator('#desktop-connect').click();
 await page.locator('#desktop-live').filter({hasText:'桌面查看'}).waitFor();
 for(let n=0;n<40&&!observed;n++)await delay(100);
 assert.equal(access,'view');
 assert.equal(observed?.status,'observed');
 assert.equal(observed.purpose,route);
 assert.equal(inspected,1);
 assert.equal(await page.locator('#prompt').inputValue(),'A draft stays here');
 assert.equal(host.desktopContext('bob',id),undefined);
 if(route==='sshme'){
  // The SSHME dialog saves the confirmed profile each time, even if it has not changed.
  const renewed=await page.evaluate(async id=>{
   const post=async(path,data)=>{
    const response=await fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({conversationId:id,...data})});
    return {ok:response.ok,data:await response.json()};
   };
   const runner=(await post('sshme',{action:'list'})).data.runners[0];
   const grant=(await post('desktop',{action:'list'})).data.active.id;
   const saved=await post('sshme',{action:'save',runner:{...runner,password:'',clearPassword:false}});
   if(!saved.ok)throw Error('SSH profile could not be confirmed');
   return (await post('desktop',{action:'renew',grant})).ok;
  },id);
  assert.equal(renewed,true,'confirming the same SSH profile discarded the current share');
  // The first non-SSHME Work request must not inspect the user's computer.
  observed=undefined;
  await page.locator('#prompt').fill('Check the application on the test computer.');
  await page.locator('#prompt').press('Enter');
  for(let n=0;n<100&&!observed&&!(await page.locator('#desktop-review').isVisible());n++)await delay(40);
  assert.equal(prompts,2,'second Work prompt has not started');
  assert.equal(inspected,1,'Work read the preceding SSHME window');
  assert.equal(access,null,'the SSHME grant was not retired');
  assert.match(await page.locator('#desktop-message').innerText(),/项目测试机/);
  await page.locator('#desktop-decline').click();
  for(let n=0;n<50&&!observed;n++)await delay(40);
  assert.equal(observed?.reason,'declined');
 }else{
  await page.locator('#desktop-live').click();
  assert.equal(prompts,1);
 }
 await page.waitForSelector('#desktop-live[hidden]',{state:'attached'});
 assert.equal(access,null);
 assert.deepEqual({starts,stops},{starts:1,stops:0});
 assert.deepEqual(errors,[]);
 console.log('DESKTOP_CHROMIUM_HOST_OK',route);
}finally{
 connection?.close();await browser?.close();await web?.close();await host.close();
 // A late filesystem notification can leave an empty directory during teardown.
 // Retry only disposal of this private fixture, never an Agent or desktop call.
 await rm(root,{recursive:true,force:true,maxRetries:3,retryDelay:80});
}
