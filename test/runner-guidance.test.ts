import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {Workspaces} from '../src/host/workspaces.js';
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {once} from 'node:events';
import {WebSocket} from 'ws';
import {expect,it} from 'vitest';
import {HostServer} from '../src/host/server.js';
import {RpcPiSessionFactory} from '../src/host/pi-adapter.js';
import {RunnerManager} from '../src/host/runners.js';

it('delivers account test-server changes only to Work, never Chat or SSHME discovery',async()=>{
 const root=await mkdtemp(join(tmpdir(),'coffee-runner-guidance-'));
 const source=join(root,'source');await mkdir(source);const exec=promisify(execFile);const git=(...args:string[])=>exec('git',['-c','user.name=Test','-c','user.email=test@localhost',...args],{cwd:source});await git('init','-b','main');await writeFile(join(source,'README.md'),'fixture');await git('add','.');await git('commit','-m','fixture');
 const workspaces=new Workspaces(join(root,'workspaces')),project=await workspaces.registerProject('fixture',source);const work=await workspaces.createConversation(project.id),chat=await workspaces.createChatConversation();
 const runners=new RunnerManager(join(root,'runners'));
 const sshme=new RunnerManager(join(root,'sshme'),'sshme');
 const local=sshme.forConversation(work.id);
 local.run=async()=>({code:0,stdout:'coffee-runner-ready',stderr:''});
 const pointer=`Read ${runners.configPath} only when the current request requires remote execution or testing. Do not run tests on this Linux host.`;
 const factory=new RpcPiSessionFactory({cliPath:resolve('test/fixtures/fake-pi-rpc.mjs'),cwd:root,sessionDir:root});
 const host=new HostServer({port:0,token:'fixture',factory,runners,sshme,workspaces});await host.start();
 const base=`http://127.0.0.1:${host.address().port}`,socket=new WebSocket(base.replace('http','ws')+'/host',{headers:{authorization:'Bearer fixture'}}),frames:any[]=[];
 socket.on('message',data=>frames.push(JSON.parse(String(data))));
 const chatSocket=new WebSocket(base.replace('http','ws')+'/host',{headers:{authorization:'Bearer fixture'}}),chatFrames:any[]=[];chatSocket.on('message',data=>chatFrames.push(JSON.parse(String(data))));const chatOpened=once(chatSocket,'open');
 const chatPrompt=async(text:string)=>{chatFrames.length=0;chatSocket.send(JSON.stringify({v:1,type:'prompt',requestId:crypto.randomUUID(),text}));await expect.poll(()=>chatFrames.some(f=>f.event?.type==='agent_settled')).toBe(true);return JSON.stringify(chatFrames);};
 const request=async(body:object)=>{const r=await fetch(base+'/api/runners',{method:'POST',headers:{authorization:'Bearer fixture','content-type':'application/json'},body:JSON.stringify(body)});expect(r.status).toBe(200);return r.json();};
 const prompt=async(text:string,requestId=crypto.randomUUID())=>{frames.length=0;socket.send(JSON.stringify({v:1,type:'prompt',requestId,text}));await expect.poll(()=>frames.some(f=>f.event?.type==='agent_settled')).toBe(true);return JSON.stringify(frames);};
 try{
  await once(socket,'open');socket.send(JSON.stringify({v:1,type:'open',sessionId:work.id}));await expect.poll(()=>frames.some(f=>f.type==='history')).toBe(true);
  expect(await prompt('hello')).not.toMatch(/runners\.json|SSHME|sshme/);
  const {runner}=await request({action:'save',runner:{name:'Testing only',host:'192.0.2.10',port:22,username:'tester',platform:'windows',workdir:'',password:'fixture-password'}});
  await chatOpened;chatSocket.send(JSON.stringify({v:1,type:'open',sessionId:chat.id}));await expect.poll(()=>chatFrames.some(f=>f.type==='history')).toBe(true);
  expect(await chatPrompt('ordinary Chat')).not.toMatch(/runners\.json|No test server|SSHME/);
  const {runner:computer}=await local.handle({action:'save',runner:{name:'Assistance',host:'home.invalid',username:'test',port:22,platform:'windows',workdir:''}}) as any;
  const prepared=await local.handle({action:'sshme',id:computer.id,request:'Open the log'}) as any;
  const pasted=await prompt(prepared.prompt);
  expect(pasted).toContain(pointer); // Matching text without the confirmed request id stays ordinary Work.
  const assistance=await prompt(prepared.prompt+'\n\n[已上传到工作目录的文件]\n- note.txt',prepared.requestId);
  expect(assistance).toContain(local.configPath);
  expect(assistance).not.toContain(runners.configPath);
  await expect(sshme.assistance(work.id,prepared.prompt,prepared.requestId)).rejects.toThrow();
  const first=await prompt('test now');expect(first).toContain(pointer);expect(first).not.toMatch(/fixture-password|SSHME|sshme/);
  expect(await prompt('continue')).not.toContain(runners.configPath);
  await request({action:'save',runner:{...runner,name:'Changed test server',password:''}});
  expect(await prompt('next test')).toContain(pointer);
  await request({action:'delete',id:runner.id});expect(await prompt('after clear')).toContain('No test server is currently configured');
  expect(await chatPrompt('Chat after config removal')).not.toMatch(/runners\.json|No test server/);
  frames.length=0;socket.send(JSON.stringify({v:1,type:'prompt',requestId:crypto.randomUUID(),text:'hold: running task'}));await expect.poll(()=>frames.some(f=>f.event?.type==='agent_start')).toBe(true);
  await request({action:'save',runner:{name:'New target',host:'192.0.2.11',port:22,username:'tester',platform:'windows',workdir:''}});
  frames.length=0;socket.send(JSON.stringify({v:1,type:'prompt',requestId:crypto.randomUUID(),mode:'steer',text:'use the updated testing target'}));
  await expect.poll(()=>JSON.stringify(frames)).toContain(pointer);
 }finally{socket.terminate();chatSocket.terminate();await host.close();await rm(root,{recursive:true,force:true});}
},15000);
