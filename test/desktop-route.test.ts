import {expect,it,vi} from 'vitest';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {RunnerManager} from '../src/host/runners.js';
import {discoverDesktop} from '../src/host/codex/desktop.js';
import {createServer} from 'node:http';
import {mkdir,writeFile} from 'node:fs/promises';
import {RpcPiSessionFactory} from '../src/host/pi-adapter.js';
import {resolveHostPiExtensions} from '../src/host/pi-extensions.js';
import {projectDesktopEvent} from '../src/host/desktop/client.js';
import {AcpSession} from '../src/host/native/acp.js';
import {resolve} from 'node:path';

it('checks the selected Windows profile, invalidates on edit, rejects other devices',async()=>{
 const root=await mkdtemp(join(tmpdir(),'coffee-match-'));
 try{
  const runners=new RunnerManager(root);
  const {runner}=await runners.handle({action:'save',runner:{name:'Test',host:'test.invalid',port:22,username:'user',platform:'windows',workdir:''}}) as any;
  const probe=vi.spyOn(runners,'run').mockResolvedValue({code:0,stdout:'coffee-desktop-match\r\n',stderr:''});
  const mark=randomUUID();
  await expect(runners.matchDesktop(runner.id,'wrong')).rejects.toThrow();
  expect(probe).not.toHaveBeenCalled();
  const current=await runners.matchDesktop(runner.id,mark);
  expect(probe).toHaveBeenCalledWith(runner.id,expect.objectContaining({environment:'windows',command:expect.stringContaining(mark)}));
  expect(await current()).toBe(true);
  await runners.handle({action:'save',runner:{...runner,host:'another.invalid'}});
  expect(await current()).toBe(false);
  probe.mockResolvedValue({code:0,stdout:'',stderr:''});
  await expect(runners.matchDesktop(runner.id,mark)).rejects.toThrow();
 }finally{await rm(root,{recursive:true,force:true});}
});


it('does not accept a device selector or expose another task through Codex dynamic tools',async()=>{
 const lookup=vi.fn(async()=>({state:'control',purpose:'testing',token:'never'}));
 const p={threadId:'a',tool:'coffee_remote_status',arguments:{}};
 expect((await discoverDesktop(p,'b',lookup)).success).toBe(false);
 expect((await discoverDesktop({...p,arguments:{device:'B'}},'a',lookup)).success).toBe(false);
 expect(lookup).not.toHaveBeenCalled();
 expect(JSON.stringify(await discoverDesktop(p,'a',lookup))).not.toContain('never');
 expect(lookup).toHaveBeenCalledOnce();
});
it.each(['session','legacy','disabled'])('publishes the %s Pi tool table in Work and zero-system Chat',async profile=>{
 const root=await mkdtemp(join(tmpdir(),'coffee-pi-remote-'));
 const agent=join(root,'agent');await mkdir(agent);
 const requests:any[]=[],reports:any[]=[];
 const provider=createServer(async(req,res)=>{
  let raw='';for await(const part of req)raw+=part;
  if(req.url==='/desktop'){
   reports.push(JSON.parse(raw));res.writeHead(200,{'content-type':'application/json'});res.end('{"status":"ready"}');return;
  }
  requests.push(JSON.parse(raw));res.writeHead(200,{'content-type':'text/event-stream'});
  for(const choice of [{index:0,delta:{role:'assistant',content:'OK'},finish_reason:null},{index:0,delta:{},finish_reason:'stop'}])
   res.write('data: '+JSON.stringify({id:'fixture',object:'chat.completion.chunk',created:1,model:'fixture',choices:[choice]})+'\n\n');
  res.end('data: [DONE]\n\n');
 });
 await new Promise<void>(r=>provider.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+(provider.address() as any).port;
 try{
  await writeFile(join(agent,'models.json'),JSON.stringify({providers:{fixture:{baseUrl:url+'/v1',api:'openai-completions',apiKey:'synthetic',models:[{id:'fixture',name:'fixture',reasoning:false,input:['text'],contextWindow:128000,maxTokens:2048}]}}}));
  for(const mode of ['work','chat']){
   const factory=new RpcPiSessionFactory({cwd:root,agentDir:agent,provider:'fixture',model:'fixture',sessionDir:join(root,mode),
    args:['--offline','--no-skills','--no-extensions'],extensions:resolveHostPiExtensions({PI_COFFEE_SUBAGENTS:'off',PI_COFFEE_WEB:'off',PI_COFFEE_LSP:'off',PI_COFFEE_HANDOFF:'off'}),
    env:{PI_OFFLINE:'1',PI_COFFEE_INITIAL_MODE:mode,PI_COFFEE_DESKTOP_ROUTER:'on'}});
   const session=await factory.create({sessionId:randomUUID(),desktop:profile==='disabled'?undefined:{url:url+'/desktop',token:'fixture-only-grant',access:profile==='session'?'session':mode==='work'?'control':'view'}});
   try{
    await session.prompt('Check the app.');
    await expect.poll(()=>requests.length,{timeout:10000}).toBe(mode==='work'?1:2);
    const request=requests.at(-1),names=profile==='disabled'?['status']:profile==='session'?['inspect','run','status']:mode==='work'?['inspect','run']:['inspect'];
    if(profile==='disabled'){
     expect(reports).toEqual([]);
     expect(request.tools.find((t:any)=>t.function.name==='coffee_desktop_status')?.function.description).toContain('disabled');
    }else expect(reports.at(-1)).toEqual({tool:'registered',args:names});
    expect(request.tools.map((t:any)=>t.function.name).filter((n:string)=>n.startsWith('coffee_desktop_')).sort()).toEqual(names.map(n=>'coffee_desktop_'+n));
    expect(JSON.stringify(request)).not.toContain('fixture-only-grant');
    if(mode==='chat')expect(request.messages.filter((m:any)=>['system','developer'].includes(m.role))).toEqual([]);
   }finally{await session.stop();}
  }
 }finally{provider.close();await rm(root,{recursive:true,force:true});}
},35000);

it('removes desktop text, pictures and raw arguments from Pi live event copies',()=>{
 const message={role:'toolResult',toolName:'coffee_desktop_inspect',content:[{type:'image',data:'PRIVATE'}]};
 const assistant={role:'assistant',content:[{name:'coffee_desktop_run',arguments:{value:'PRIVATE'}}]};
 for(const event of [{type:'message_end',message},{type:'agent_end',messages:[message,assistant]},
  {type:'tool_execution_end',toolName:'coffee_desktop_run',result:'PRIVATE'},
  {type:'message_update',assistantMessageEvent:{type:'toolcall_delta',delta:'PRIVATE',partial:assistant}}])
   expect(JSON.stringify(projectDesktopEvent(event))).not.toContain('PRIVATE');
 expect(JSON.stringify(message)).toContain('PRIVATE');
});

it('reloads the bound ACP desktop config without interrupting unknown background work or duplicating history',async()=>{
 const root=await mkdtemp(join(tmpdir(),'coffee-acp-'));
 const acp=new AcpSession('cursor',{command:process.execPath,args:[resolve('test/fixtures/fake-cursor.mjs')],
   env:{CLAUDE_CONFIG_DIR:root,FIXTURE_DESKTOP:'on'}},root,undefined,async()=>{});
 try{
  await acp.start();
  expect(await acp.backgroundState()).toEqual({known:false,active:0});
  const before=await acp.getHistory();
  await acp.attachDesktop({url:'http://127.0.0.1:1/desktop',token:'fixture-only-grant',access:'view'});
  expect(await acp.getHistory()).toEqual(before);
  expect(await acp.backgroundState()).toEqual({known:false,active:0});
 }finally{await acp.stop();await rm(root,{recursive:true,force:true});}
});
