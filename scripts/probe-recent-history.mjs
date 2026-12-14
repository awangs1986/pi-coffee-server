// Actual Browser/Web/Host with synthetic Pi RPC; no model or production task.
import {mkdtemp,mkdir,rm,readFile,writeFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {homedir} from 'node:os';import {chromium} from 'playwright';
import {HostServer} from '../dist/src/host/server.js';import {WebServer} from '../dist/src/web/server.js';import {Workspaces} from '../dist/src/host/workspaces.js';import {RpcPiSessionFactory} from '../dist/src/host/pi-adapter.js';
const evidence=process.env.EVIDENCE_DIR||join(homedir(),'.cache/pi-coffee/verify/recent-'+Date.now());await mkdir(evidence,{recursive:true});const root=await mkdtemp(join(evidence,'fixture-'));
const workspaces=new Workspaces(join(root,'projects'));await workspaces.createChatConversation('a');await workspaces.createChatConversation('b');
const factory=new RpcPiSessionFactory({cwd:root,sessionDir:join(root,'sessions'),cliPath:resolve('test/fixtures/fake-pi-rpc.mjs'),cwdForSession:async id=>(await workspaces.lookup(id)).cwd});
let completeReads=0;const sessions=new Map(),create=factory.create.bind(factory);factory.create=async options=>{const s=await create(options);sessions.set(options.sessionId,s);const original=s.getHistory.bind(s);s.getHistory=async()=>{completeReads++;return original();};s.getHistoryBinding=()=>options.sessionId;s.getHistoryPage=async cursor=>({entries:options.sessionId==='b'?[{kind:'assistant',id:'b',text:'LATEST_B'}]:cursor?[{kind:'user',id:'oldest',text:'OLDEST_A'}]:Array.from({length:91},(_,i)=>({kind:'assistant',id:'a-'+i,text:i===90?'LATEST_A '+ 'x'.repeat(20000):'OLDER_A_'+i})),leafId:'unused',olderCursor:options.sessionId==='a'&&!cursor?'native-next':null,coverage:'recent'});return s;};
const host=new HostServer({port:0,token:'fixture',factory,workspaces});await host.start();const web=new WebServer({port:0,hostUrl:`ws://127.0.0.1:${host.address().port}/host`,hostToken:'fixture',allowUnauthenticated:true,defaultUser:'fixture'});await web.start();
let browser,release;const errors=[],commands=[];const assert=(value,message)=>{if(!value)throw Error(message);};
try{
 browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});const page=await browser.newPage({viewport:{width:1280,height:900}});page.setDefaultTimeout(6000);page.on('pageerror',e=>errors.push(e.message));page.on('websocket',ws=>ws.on('framesent',({payload})=>commands.push(JSON.parse(String(payload)).type)));
 await page.goto('http://127.0.0.1:'+web.address().port);await page.locator('.login-coffee-skip').click();await page.locator('[data-session-id="a"] .session-main').click();await page.locator('#thread').filter({hasText:'LATEST_A'}).waitFor();assert(completeReads===0,'Open loaded complete native history');
 const scroller = page.locator('#scroller');
 await scroller.evaluate(node => { node.scrollTop = (node.scrollHeight - node.clientHeight) / 2; });
 await page.waitForFunction(() => {
   const node = document.querySelector('#scroller');
   return node.scrollTop > 100 && node.scrollHeight - node.clientHeight - node.scrollTop > 100;
 });
 await page.locator('[data-session-id="b"] .session-main').click();
 await page.locator('#thread').filter({hasText:'LATEST_B'}).waitFor();
 await page.locator('[data-session-id="a"] .session-main').click();
 await page.getByRole('button',{name:'下载完整内容',exact:true}).last().waitFor();
 await page.waitForFunction(() => {
   const node = document.querySelector('#scroller');
   return node.scrollHeight > node.clientHeight && node.scrollHeight - node.clientHeight - node.scrollTop <= 2;
 });
 // Late content growth (for example, a decoded image) follows the new tail.
 await page.locator('#thread').evaluate(node => {
   const image = document.createElement('div');
   image.id = 'late-image';
   image.style.height = '300px';
   node.append(image);
 });
 await page.waitForFunction(() => {
   const node = document.querySelector('#scroller');
   return node.scrollHeight - node.clientHeight - node.scrollTop <= 2;
 });
 await page.locator('#late-image').evaluate(node => node.remove());
 const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:'下载完整内容',exact:true}).last().click();const download=await downloaded;const data=JSON.parse(await readFile(await download.path(),'utf8'));assert(data.text.length===20009,'Original entry download truncated');
 await page.getByRole('button',{name:'加载更早记录',exact:true}).click();await page.locator('.recent-history-pages').filter({hasText:'OLDER_A_11'}).waitFor();assert(await page.locator('.recent-history-pages .msg').count()<=40,'Unbounded older DOM');
 await page.locator('#prompt').fill('hold: synthetic live task');await page.locator('#send:not([disabled])').click();await page.locator('[data-session-id="a"] .sidebar-running-cat').waitFor();assert(await page.locator('#thread').innerText().then(x=>x.includes('LATEST_A')&&x.includes('OLDER_A_11')),'Older view replaced the live latest area');
 const gate=new Promise(r=>release=r);let pending=false;await page.route(/\/api\/conversations\/a\/recent-page\?/,async route=>{pending=true;await gate;await route.continue().catch(()=>{});});
 await page.getByRole('button',{name:'加载更早记录',exact:true}).click();for(let i=0;i<100&&!pending;i++)await page.waitForTimeout(10);assert(pending,'Delayed read did not start');await page.locator('[data-session-id="b"] .session-main').click();await page.locator('#thread').filter({hasText:'LATEST_B'}).waitFor();release();await page.waitForTimeout(150);assert(!await page.locator('#thread').innerText().then(x=>x.includes('OLDER_A')),'Late page repainted another conversation');
 assert((await sessions.get('a').getState()).isStreaming,'Browsing interrupted native task');assert(!commands.includes('abort'),'Browsing sent abort');assert(commands.filter(type=>type==='prompt').length===1,'Browsing replayed an input');assert(errors.length===0,JSON.stringify(errors));
 const result={pass:true,returnToLatest:true,recentOpenWithoutCompleteRead:true,boundedOlderPage:true,originalContentDownload:true,liveLatestRetained:true,lateResponseFenced:true,noAbort:true,errors};await writeFile(join(evidence,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}catch(error){console.error(error);process.exitCode=1;}
finally{release?.();await browser?.close();await web.close();await host.close();await rm(root,{recursive:true,force:true});}
