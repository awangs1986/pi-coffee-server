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
it('keeps SSHME inline, expires the choice and never posts the previous account’s request under another login',async()=>{
 vi.useFakeTimers();
 document.documentElement.innerHTML=readFileSync('public/index.html','utf8');
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new Event('close'));};
 const calls:any[]=[];
 let user='one';
 vi.stubGlobal('fetch',vi.fn(async(_path,init)=>{
  const body=JSON.parse(init.body);calls.push(body);
  return {ok:true,json:async()=>({enabled:true,devices:[{id:'PC',epoch:'e',online:true,maxAccess:'control',name:'Test'}]})};
 }));
 const controller=initDesktop({context:()=>({id:'selected',user,engine:'pi',idle:false}),onOpen:vi.fn(),notify:vi.fn()});
 controller.present({id:'initial',purpose:'sshme',until:Date.now()+60000,access:'view'});
 expect(node('message').textContent).toContain('我的电脑');
 expect(calls).toEqual([]);
 node('review').click();await vi.advanceTimersByTimeAsync(1);
 expect(node('dialog').hasAttribute('open')).toBe(true);
 await vi.advanceTimersByTimeAsync(60000);
 expect(node('dialog').hasAttribute('open')).toBe(false);
 expect(node('request').hidden).toBe(true);
 controller.present({id:'other',purpose:'sshme',until:Date.now()+60000,access:'view'});
 user='two';controller.sync();await vi.advanceTimersByTimeAsync(5);
 expect(node('request').hidden).toBe(true);
 expect(calls.map(c=>c.action)).toEqual(['list']);
});
it('asks explicitly before upgrading the original share, with a clear last-operation status',async()=>{
 vi.useFakeTimers();
 document.documentElement.innerHTML=readFileSync('public/index.html','utf8');
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new Event('close'));};
 const calls:any[]=[];
 const request={id:'pending',purpose:'testing',access:'control',upgrade:'prev',until:Date.now()+60000};
 vi.stubGlobal('fetch',vi.fn(async(_path,init)=>{
  const body=JSON.parse(init.body);calls.push(body);
  return {ok:true,json:async()=>body.action==='list'?{enabled:true,devices:[{id:'PC',epoch:'e',online:true,busy:true,maxAccess:'control',name:'Test'}],
   active:{device:'PC',access:'view',id:'prev',ready:true},request,lastOperation:{status:'effect_unknown',verifiedThrough:2}}:
   {id:'lease',access:'control',device:'PC',ready:true}};
 }));
 const view=initDesktop({context:()=>({id:'work',user:'one',engine:'pi',idle:false}),onOpen:vi.fn(),notify:vi.fn()});
 view.present(request);
 node('review').click();await vi.advanceTimersByTimeAsync(1);
 expect(node('receipt').textContent).toContain('结果未知');
 expect(node('receipt').textContent).toContain('2');
 expect((node('devices') as HTMLSelectElement).disabled).toBe(true);
 expect(node('connect').textContent).toContain('允许操作');
 expect(calls.map(c=>c.action)).toEqual(['list']);
 node('connect').click();await vi.advanceTimersByTimeAsync(1);
 expect(calls[1]).toMatchObject({action:'connect',device:'PC',requestId:'pending',access:'control'});
});

it('does not resume a pending approval when the tab is hidden and restored before the HTTP response',async()=>{
 vi.useFakeTimers();
 document.documentElement.innerHTML=readFileSync('public/index.html','utf8');
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new Event('close'));};
 const calls:any[]=[],approve=Promise.withResolvers<unknown>();
 vi.stubGlobal('fetch',vi.fn(async(_path,init)=>{
  const body=JSON.parse(init.body);calls.push(body);
  return {ok:true,json:async()=>body.action==='list'?{enabled:true,devices:[{id:'PC',epoch:'e',online:true,maxAccess:'control',name:'Test'}]}:
    body.action==='connect'?approve.promise:{ok:true,confirmed:true,ready:true}};
 }));
 const view=initDesktop({context:()=>({id:'a',user:'alice',engine:'codex',idle:false}),onOpen:vi.fn(),notify:vi.fn()});
 view.present({id:'choose',purpose:'testing',access:'view',until:Date.now()+60000});
 node('review').click();await vi.advanceTimersByTimeAsync(2);
 node('connect').click();await vi.advanceTimersByTimeAsync(2);
 const hidden=vi.spyOn(document,'hidden','get').mockReturnValue(true);
 try{
  document.dispatchEvent(new Event('visibilitychange'));
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  approve.resolve({id:'late',device:'PC',ready:true,access:'view',purpose:'testing'});
  await vi.advanceTimersByTimeAsync(1200);
  expect(calls.some(c=>c.action==='renew'&&c.grant==='late')).toBe(false);
  expect(calls.filter(c=>c.action==='stop'&&c.grant==='late')).toHaveLength(1);
  expect(node('live').hidden).toBe(true);
  expect(node('dialog').hasAttribute('open')).toBe(false);
 }finally{hidden.mockRestore();}
});

it.each(['testing','sshme'])('automatically connects a verified %s window once without displaying a device picker',async purpose=>{
 vi.useFakeTimers();
 document.documentElement.innerHTML=readFileSync('public/index.html','utf8');
 const calls:any[]=[];
 vi.stubGlobal('fetch',vi.fn(async(_path,init)=>{
  const body=JSON.parse(init.body);calls.push(body);
  return {ok:true,json:async()=>({id:'lease',device:'bound',purpose,access:'control',ready:true})};
 }));
 const controller=initDesktop({context:()=>({id:'task',user:'me',epoch:1}),onOpen:vi.fn(),notify:vi.fn()});
 const ticket={id:'request',purpose,access:'control',until:Date.now()+60000,auto:{device:'bound',epoch:'window'}};
 controller.present(ticket);controller.present(ticket);
 await vi.advanceTimersByTimeAsync(5);
 expect(calls.filter(c=>c.action==='connect')).toEqual([{action:'connect',conversationId:'task',requestId:'request',purpose,access:'control',device:'bound',epoch:'window'}]);
 expect(node('dialog').hasAttribute('open')).toBe(false);
 expect(node('live').hidden).toBe(false);
});
