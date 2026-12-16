// @vitest-environment jsdom
import {readFileSync} from 'node:fs';
import {it,expect,vi,afterEach} from 'vitest';
import {initDesktop} from '../public/desktop.js';
const node=(k:string)=>document.getElementById('desktop-'+k)!;
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});
it('binds only the chosen Codex task, defaults to view, and stops on a task switch',async()=>{
 vi.useFakeTimers();
 document.documentElement.innerHTML=readFileSync('public/index.html','utf8');
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new Event('close'));};
 let id='selected';
 const calls:any[]=[];
 vi.stubGlobal('fetch',vi.fn(async(path,init)=>{
  expect(path).toBe('/api/desktop');
  const body=JSON.parse(init.body);calls.push(body);
  return {ok:true,json:async()=>body.action==='list'?{enabled:true,devices:[{id:'PC',online:true,window:'<b>Window</b>',maxAccess:'control',name:'Test'}]}:
    body.action==='renew'?{ready:true}:{id:'lease',access:'view',device:'PC',ready:false}};
 }));
 const controller=initDesktop({context:()=>({id,user:'one',engine:'codex',idle:true}),onOpen:vi.fn(),notify:vi.fn()});
 await controller.open();
 expect(node('devices').querySelector('b')).toBeNull();
 expect((node('access') as HTMLSelectElement).value).toBe('view');
 node('connect').click();await vi.advanceTimersByTimeAsync(1);
 expect(calls.at(-1)).toMatchObject({action:'connect',access:'view',conversationId:'selected',device:'PC'});
 expect(node('live').textContent).toContain('正在准备');
 await vi.advanceTimersByTimeAsync(1100);
 expect(node('live').textContent).toContain('桌面查看');
 const renews=calls.filter(c=>c.action==='renew').length;
 id='other';controller.sync();await vi.advanceTimersByTimeAsync(6000);
 expect(calls.at(-1)).toMatchObject({action:'stop',conversationId:'selected',grant:'lease'});
 expect(calls.filter(c=>c.action==='renew')).toHaveLength(renews);
});
it('keeps stop pending until a receipt arrives and warns on loss of device acknowledgement',async()=>{
 vi.useFakeTimers();
 document.documentElement.innerHTML=readFileSync('public/index.html','utf8');
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new Event('close'));};
 const notify=vi.fn();
 const stopping=Promise.withResolvers<unknown>();
 vi.stubGlobal('fetch',vi.fn(async(_path,init)=>{
  const {action}=JSON.parse(init.body);
  return {ok:true,json:async()=>action==='stop'?stopping.promise:action==='list'?{enabled:true,devices:[{id:'PC',online:true,maxAccess:'control',name:'Test'}]}:{id:'lease2',access:'view',device:'PC'}};
 }));
 const controller=initDesktop({context:()=>({id:'one',user:'me',engine:'codex',idle:true}),onOpen:vi.fn(),notify});
 await controller.open();
 node('connect').click();await vi.advanceTimersByTimeAsync(1);
 node('live').click();await vi.advanceTimersByTimeAsync(1);
 expect(node('live').hidden).toBe(false);
 expect(node('live').textContent).toContain('正在停止');
 stopping.resolve({ok:true,confirmed:false});
 await vi.advanceTimersByTimeAsync(1);
 expect(notify).toHaveBeenCalledWith(expect.stringContaining('Ctrl+Alt+F9'));
 expect(node('live').hidden).toBe(true);
});
it('routes Pi SSHME only after tool readiness, sends once and never across tasks',async()=>{
 vi.useFakeTimers();
 document.documentElement.innerHTML=readFileSync('public/index.html','utf8');
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new Event('close'));};
 const calls:any[]=[],ready=vi.fn();
 let id='selected',count=0;
 vi.stubGlobal('fetch',vi.fn(async(_path,init)=>{
  const body=JSON.parse(init.body);calls.push(body);
  return {ok:true,json:async()=>body.action==='list'?{enabled:true,devices:[{id:'PC',epoch:'e',online:true,maxAccess:'control',name:'Test'}]}:
    body.action==='renew'?{ready:++count>1}:{id:'lease',access:'view',device:'PC',ready:false}};
 }));
 const controller=initDesktop({context:()=>({id,user:'one',engine:'pi',idle:true}),onOpen:vi.fn(),notify:vi.fn()});
 await controller.open({purpose:'sshme',runnerId:'runner',onReady:ready});
 node('connect').click();await vi.advanceTimersByTimeAsync(900);
 expect(calls[1]).toMatchObject({action:'connect',purpose:'sshme',runnerId:'runner',epoch:'e',conversationId:id});
 expect(ready).not.toHaveBeenCalled();
 await vi.advanceTimersByTimeAsync(7000);
 expect(ready).toHaveBeenCalledTimes(1);
 id='other';controller.sync();await vi.advanceTimersByTimeAsync(5000);
 expect(calls.at(-1)).toMatchObject({action:'stop',conversationId:'selected'});
});
