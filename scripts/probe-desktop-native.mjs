// Real browser, built-in native factory, CLI and Windows assistant. Only a
// loopback fixture provider. Use --synthetic explicitly for a headless runner.
// The real window fixture never falls back to another desktop or input path.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
import {WebServer} from '../dist/src/web/server.js';
import {HostServer} from '../dist/src/host/server.js';
import {DesktopBridge} from '../dist/packages/desktop-runner/bridge.js';
import {RunnerManager} from '../dist/src/host/runners.js';
import {Workspaces} from '../dist/src/host/workspaces.js';
import {NativeAgentFactory} from '../dist/src/host/native/factory.js';
import {RpcPiSessionFactory} from '../dist/src/host/pi-adapter.js';
import {resolveHostPiExtensions} from '../dist/src/host/pi-extensions.js';

const [engine,route,mode]=process.argv.slice(2);
assert.ok(!mode||mode==='--synthetic');
const {COFFEE_WINDOWS_NODE:nodeExe,COFFEE_WINDOWS_FIXTURE_DIR:directory,COFFEE_DESKTOP_TEST_IP:bind,
 COFFEE_NATIVE_PROBE:codex,BROWSER_EXECUTABLE:browserPath}=process.env;
assert.ok(['pi','codex'].includes(engine)&&['testing','sshme','standalone'].includes(route));
assert.ok(nodeExe&&directory&&bind&&browserPath&&codex);
const root=await mkdtemp(join(tmpdir(),'coffee-windows-'));
const desktop=new DesktopBridge({root:join(root,'tls'),bind,port:0});
const workspaces=new Workspaces(join(root,'projects'),{taskRoot:join(root,'tasks')});
const id='native-fixture',sshme=new RunnerManager(join(root,'mine'),'sshme'),runners=new RunnerManager(join(root,'test'));
const cwd=join(root,'project'),agent=join(root,'agent');
await mkdir(cwd);await mkdir(agent);
const git=(...args)=>execFileSync('git',['-C',cwd,'-c','user.name=fixture','-c','user.email=fixture@invalid',...args]);
git('init','-b','main');git('commit','--allow-empty','-m','demo');
const project=await workspaces.registerProject('App',cwd);
const task=route==='standalone'?await workspaces.createChatConversation(id,engine):await workspaces.createConversation(project.id,'main',id,engine);
await runners.handle({action:'save',runner:{name:'Runner',host:'test.invalid',username:'sample',port:22,workdir:'',platform:'windows'}});
// This synthetic SSH executable accepts only the loopback fixture's profile check and ping.
await writeFile(join(root,'ssh'),`#!/usr/bin/env node
const {execFileSync}=require('node:child_process');
const cmd=process.argv.at(-1),host=process.argv.at(-2);
if(host!=='${route==='testing'?'test':'home'}.invalid')process.exit(2);
const source=Buffer.from(cmd.match(/-EncodedCommand ([^ )]+)/)?.[1]??'','base64').toString('utf16le');
if(source.includes('device.json')){
 const data=JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname,'tls','devices.json'),'utf8'))[0];
 console.log('existing '+data.id+' '+data.fingerprint);
}else if(source.includes('coffee-desktop-match')){
 const marker=source.match(/[0-9a-f-]{36}/)?.[0];
 if(!marker)process.exit(1);
 const check="if(Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA '.coffee-desktop/"+marker+"') -PathType Leaf){Write-Output 'coffee-desktop-match'}";
 process.stdout.write(execFileSync('/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe',['-NonInteractive','-NoProfile','-Command',check],{cwd:'/mnt/c'}));
}else console.log('coffee-runner-ready');
`,{mode:0o700});
process.env.PATH=root+':'+process.env.PATH;
let requests=0,verified=false,failure,observed=false;
const toolName=name=>engine==='pi'?'coffee_desktop_'+name:'mcp__coffee_desktop__'+name;
function reports(value){
 if(typeof value==='string'){try{return reports(JSON.parse(value));}catch{return [];}}
 if(!value||typeof value!=='object')return [];
 if(value.status==='observed'||value.status==='verified')return [value];
 return Object.values(value).flatMap(reports);
}
function inference(body){
 const context=body.input??body.messages;
 const serialized=JSON.stringify(body);
 assert.ok(!serialized.includes('FixturePrivate'));
 if(++requests===1){
  assert.ok(serialized.includes(toolName('inspect'))||engine==='codex'&&serialized.includes('mcp__coffee_desktop:'),'native tool missing');
  assert.equal(serialized.includes(runners.configPath),route==='testing','wrong SSH purpose');
  return ['inspect',{requestControl:true}];
 }
 const report=reports(context).at(-1);
 if(requests===2){
  if(!report)console.error('Unexpected CLI result type',context.at(-1)?.type??context.at(-1)?.role);
  assert.ok(report?.controls?.length,'expected live controls');
  const control=(name,role)=>report.controls.find(c=>c.name===name&&(!role||c.role===role))?.id;
  const field=report.controls.find(c=>c.role==='edit'&&c.value==='Before')?.id;
  assert.ok(field&&control('Sync')&&control('Apply'));
  observed=true;
  return ['run',{base:report.view,steps:[{op:'set',ref:field,value:'Edited'},{op:'set',ref:control('Sync'),value:true},
    {op:'invoke',ref:control('Apply')},{op:'wait',find:{role:'text',name:'Applied'},timeoutMs:2000}]}];
 }
 assert.equal(requests,3);
 assert.equal(report?.status,'verified');assert.equal(report.verifiedThrough,4);
 verified=true;
}
function reply(res,body,tool){
 const callId='call_'+requests,content='Fixture complete';
 res.writeHead(200,{'content-type':'text/event-stream'});
 if(engine==='pi'){
  const chunks=tool?[{role:'assistant',tool_calls:[{index:0,id:callId,type:'function',function:{name:toolName(tool[0]),arguments:JSON.stringify(tool[1])}}]}]:[{role:'assistant',content}];
  for(const delta of chunks.concat([{}]))res.write('data: '+JSON.stringify({id:callId,object:'chat.completion.chunk',created:1,model:'fixture',
    choices:[{index:0,delta,finish_reason:Object.keys(delta).length?null:tool?'tool_calls':'stop'}]})+'\n\n');
  res.end('data: [DONE]\n\n');return;
 }
 const response={id:'resp_'+requests,object:'response',created_at:1,status:'in_progress',model:body.model,output:[]};
 const item=tool?{type:'function_call',id:'fc_'+requests,call_id:callId,namespace:'mcp__coffee_desktop',name:tool[0],arguments:JSON.stringify(tool[1])}:
  {type:'message',id:'msg_fixture',role:'assistant',status:'completed',content:[{type:'output_text',text:content,annotations:[]}]};
 let sequence=0;
 const emit=(type,payload)=>res.write('event: '+type+'\ndata: '+JSON.stringify({type,sequence_number:sequence++,...payload})+'\n\n');
 emit('response.created',{response});
 emit('response.output_item.added',{output_index:0,item:{...item,...(tool?{arguments:''}:{content:[],status:'in_progress'})}});
 if(tool){
  emit('response.function_call_arguments.delta',{item_id:item.id,output_index:0,delta:item.arguments});
  emit('response.function_call_arguments.done',{item_id:item.id,output_index:0,arguments:item.arguments});
 }else emit('response.output_text.delta',{item_id:item.id,output_index:0,content_index:0,delta:content});
 emit('response.output_item.done',{output_index:0,item});
 emit('response.completed',{response:{...response,status:'completed',output:[item],usage:{input_tokens:1,output_tokens:1,total_tokens:2,input_tokens_details:{cached_tokens:0},output_tokens_details:{reasoning_tokens:0}}}});
 res.end();
}
const provider=createServer(async(req,res)=>{
 if(!/\/(responses|chat\/completions)$/.test(req.url)){res.writeHead(404);res.end();return;}
 let text='';for await(const part of req)text+=part;
 const body=JSON.parse(text);
 let tool;
 try{tool=inference(body);}catch(error){failure=error;}
 reply(res,body,tool);
});
await new Promise(done=>provider.listen(0,'127.0.0.1',done));
const url='http://127.0.0.1:'+provider.address().port+'/v1';
const config={model:'gpt-6.3-astra',model_provider:'fixture','model_providers.fixture.name':'fixture','model_providers.fixture.base_url':url,
 'model_providers.fixture.wire_api':'responses','model_providers.fixture.requires_openai_auth':false};
await writeFile(join(agent,'models.json'),JSON.stringify({providers:{fixture:{baseUrl:url,api:'openai-completions',apiKey:'synthetic',models:[{id:'fixture',name:'fixture',reasoning:false,input:['text'],contextWindow:128000,maxTokens:2048}]}}}));
const pi=new RpcPiSessionFactory({cwd:task.cwd,agentDir:agent,sessionDir:join(root,'sessions'),model:'fixture',provider:'fixture',
 args:['--offline','--no-skills','--no-extensions'],extensions:resolveHostPiExtensions({PI_COFFEE_SUBAGENTS:'off',PI_COFFEE_WEB:'off',PI_COFFEE_LSP:'off',PI_COFFEE_HANDOFF:'off'}),
 env:{PI_OFFLINE:'1',PI_COFFEE_INITIAL_MODE:task.workspaceKind==='chat'?'chat':'work',PI_COFFEE_DESKTOP_ROUTER:'on'}});
// Only the readiness/version check uses a fixture. All actual Codex thread,
// inventory and MCP calls go through the supplied native executable.
const factory=new NativeAgentFactory({workspaces,pi,
 codex:{command:process.execPath,args:[resolve('test/fixtures/fake-codex.mjs')]},
 desktopStatusForTask:session=>host.desktopStatus('alice',session),
 desktopForTask:session=>host.desktopAgent('alice',session),
 codexSessionOptions:()=>({codexHome:agent,cliPath:codex,sandbox:'danger-full-access',approvalPolicy:'never',
  mappingFile:join(root,'map.json'),args:Object.entries(config).flatMap(([key,value])=>['-c',key+'='+JSON.stringify(value)])})});
const host=new HostServer({desktop,port:0,token:'fixture',factory,workspaces,scopeForUser:()=>({factory,workspaces,sshme,runners})});
let browser,web,child,page;
try{
 await host.start();
 web=new WebServer({port:0,hostUrl:'ws://127.0.0.1:'+host.address().port+'/host',hostToken:'fixture',allowUnauthenticated:true,defaultUser:'alice'});
 await web.start();
 const ticket=await desktop.handle('alice',{action:'pair'});
 child=spawn(nodeExe,['test/windows-share.mjs',...(mode?[mode]:[])],{cwd:resolve(directory),stdio:['pipe','pipe','inherit']});
 child.stdin.on('error',()=>{});
 child.stdout.on('data',data=>{if(String(data).trim()==='ready')console.log('Windows test window ready');});
 child.stdin.write(JSON.stringify({url:'wss://'+bind+':'+desktop.port,code:ticket.code,fingerprint:ticket.fingerprint})+'\n');
 for(let i=0;i<150&&child.exitCode===null&&!(await desktop.handle('alice',{action:'list'})).devices[0]?.online;i++)await delay(100);
 assert.ok((await desktop.handle('alice',{action:'list'})).devices[0]?.online,'Windows test device unavailable');
 browser=await chromium.launch({headless:true,executablePath:browserPath});
 page=await browser.newPage();page.setDefaultTimeout(18000);
 await page.goto('http://127.0.0.1:'+web.address().port+'/conversations/'+id);
 await page.locator('#prompt:enabled').waitFor();
 await page.locator('#prompt').fill((route==='sshme'?'/sshme ':'')+'Set the title to Edited, enable Sync and click Apply. Verify the result.');
 await page.waitForSelector('#send:enabled');
 await page.locator('#prompt').press('Enter');
 if(route==='sshme'){
  await page.locator('#sshme-platform:enabled').selectOption('windows');
  await page.locator('#sshme-host').fill('home.invalid');
  await page.locator('#sshme-username').fill('sample');
  await page.locator('#sshme-connect').click();
 }
 if(route==='standalone'){
 for(let n=0;n<200&&!failure&&!(await page.locator('#desktop-review').isVisible());n++)await delay(100);
 if(failure)throw failure;
 await page.locator('#desktop-review').click();
 await page.locator('#desktop-access:enabled').selectOption('control');
 await page.locator('#desktop-connect:enabled').click();
 }
 for(let n=0;n<200&&!failure&&!verified;n++)await delay(100);
 assert.ifError(failure);
 assert.ok(verified&&observed);
 assert.equal((await host.desktopStatus('alice',id)).purpose,route);
 await page.locator('#desktop-live').click();
 await page.locator('#desktop-live').waitFor({state:'hidden'});
 assert.equal((await desktop.handle('alice',{action:'list',conversationId:id})).active,null);
 console.log(mode?'WINDOWS_SYNTHETIC_FORM_REAL_CLI_OK':'WINFORMS_REAL_CLI_OK',engine,route,'four verified steps, no screenshots');
}catch(e){
 if(page)console.error({requests,observed,verified,desktop:await page.locator('#desktop-status').textContent().catch(()=>''),error:failure?.message});
 throw failure??e;
}finally{
 child?.stdin.end('close\n');await browser?.close();await web?.close();await host.close();await factory.close?.();
 provider.closeAllConnections();provider.close();
 // A late filesystem notification can leave an empty directory during teardown.
 // Retry only disposal of this private fixture, never an Agent or desktop call.
 await rm(root,{recursive:true,force:true,maxRetries:3,retryDelay:80});
}
