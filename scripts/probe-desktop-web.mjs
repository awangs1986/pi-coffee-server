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
import {access as exists} from 'node:fs/promises';
import {DesktopBridge} from '../dist/packages/desktop-runner/bridge.js';

const {pair,serve}=await import(pathToFileURL(join(resolve(process.argv[2]),'connection.mjs')).href);
const root=await mkdtemp(join(tmpdir(),'desktop-web-'));
const desktop=new DesktopBridge({root:join(root,'tls'),bind:'127.0.0.1',port:0});
const id='trial',workspaces=new Workspaces(join(root,'projects'),{taskRoot:join(root,'tasks')});
await workspaces.createChatConversation(id,'codex');
let starts=0,stops=0,prompts=0,delivered;
const sshme=new RunnerManager(join(root,'sshme'),'sshme');
const local=sshme.forConversation(id);
let matches=0;
local.run=async(_id,operation)=>{
 if(operation.kind==='test')return {code:0,stdout:'coffee-runner-ready',stderr:''};
 const mark=operation.command.match(/[a-f0-9-]{36}/)?.[0];
 assert.equal(operation.environment,'windows');
 await exists(join(root,'.coffee-desktop',mark));
 matches++;
 return {code:0,stdout:'coffee-desktop-match',stderr:''};
};
const factory={list:async()=>[{id,engine:'codex',name:'Desktop'}],delete:async()=>false,create:async()=>{
 starts++;
 return {engine:'codex',onEvent:()=>()=>{},getState:async()=>({isStreaming:false,model:{provider:'codex',id:'gpt-6.3-astra'}}),
 getHistory:async()=>({entries:[{id:'intro',kind:'assistant',text:'Fixture ready'}],leafId:'intro'}),
 getModels:async()=>({models:[]}),backgroundState:async()=>({known:true,active:0}),stop:async()=>stops++,prompt:async text=>{delivered=text;prompts++;}};
}};
let browser,connection,web,access;
const host=new HostServer({desktop,port:0,token:'fixture',factory,workspaces,scopeForUser:()=>({factory,workspaces,sshme})});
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
 await page.locator('#prompt').fill('/desktop');
 await page.locator('#prompt').press('Enter');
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
 const assistant={maxAccess:'control',grant(_id,value){access=value;return true;},stop(){access=null;}};
 connection=serve(conf,assistant,'Window',undefined,root);
 for(let i=0;i<50&&!(await desktop.handle('alice',{action:'list'})).devices[0]?.online;i++)await delay(50);
 await page.locator('#desktop-refresh').click();
 await page.waitForSelector('#desktop-connect:enabled');
 assert.equal(await page.locator('#desktop-access').inputValue(),'view');
 await page.locator('#desktop-access').selectOption('control');
 await page.locator('#desktop-connect').click();
 await page.waitForSelector('#desktop-live:not([hidden])').catch(async err=>{
   console.error('desktop status:',await page.locator('#desktop-status').textContent(),errors);
   throw err;
 });
 for(let i=0;i<60&&starts<2;i++)await delay(100);
 assert.ok(starts>=2&&stops>=1,'Idle binding must be reopened for MCP');
 assert.equal(access,'control');
 assert.match(await page.locator('#desktop-live').textContent(),/正在准备/);
 host.desktopContext('alice',id).reportToolsReady(true);
 await page.locator('#desktop-live').filter({hasText:'桌面操作'}).waitFor();
 assert.equal(host.desktopContext('bob',id),undefined);
 await page.locator('#desktop-live').click();
 for(let i=0;i<50&&access;i++)await delay(50);
 assert.equal(access,null);
 assert.equal(prompts,0);
 assert.deepEqual(errors,[]);
 console.log('DESKTOP_CHROMIUM_HOST_OK');
 await page.waitForSelector('#desktop-live[hidden]',{state:'attached'});
 await page.locator('#prompt').fill('/sshme Inspect the selected app');
 await page.locator('#prompt').press('Enter');
 await page.locator('#sshme-platform:enabled').selectOption('windows');
 await page.locator('#sshme-host').fill('fixture.invalid');
 await page.locator('#sshme-username').fill('fixture');
 await page.locator('#sshme-desktop').check();
 await page.locator('#sshme-connect').click();
 await page.locator('#desktop-connect:enabled').click();
 await page.waitForSelector('#desktop-live:not([hidden])');
 assert.equal(matches,1);
 assert.equal(prompts,0);
 assert.equal((await host.desktopStatus('alice',id)).purpose,'sshme');
 for(let i=0;i<80&&starts<3;i++)await delay(100);
 assert.ok(starts>=3);
 host.desktopContext('alice',id).reportToolsReady(true);
 for(let i=0;i<150&&!prompts;i++)await delay(100);
 assert.equal(prompts,1,'SSHME prompt not delivered exactly once');
 assert.match(delivered,/Inspect the selected app/);
 assert.match(delivered,/Shared window \(sshme, view\)/);
 assert.doesNotMatch(delivered,/coffee_desktop.run/);
 await local.handle({action:'delete',id:(await local.list()).runners[0].id});
 assert.equal((await host.desktopStatus('alice',id)).state,'expired');
 assert.equal(host.desktopContext('alice',id),undefined);
 assert.deepEqual(errors,[]);
 console.log('DESKTOP_CHROMIUM_SSHME_OK');
}finally{
 connection?.close();await browser?.close();await web?.close();await host.close();
 await rm(root,{recursive:true,force:true});
}
