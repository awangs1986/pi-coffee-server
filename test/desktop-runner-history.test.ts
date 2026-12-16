import {expect,it} from 'vitest';
import {projectTurns,toolCallOf,toolResultOf} from '../src/host/codex/translate.js';
import {desktopTools} from '../packages/desktop-runner/mcp.js';
import {desktopToolsReady} from '../src/host/codex/desktop.js';

it('keeps native Desktop images, observed controls and raw input out of the Web stream and reload',()=>{
 const item={id:'desktop',type:'mcpToolCall',server:'coffee_desktop',tool:'run',status:'completed',
   arguments:{base:'PRIVATE',steps:[{op:'set',ref:'1',value:'PRIVATE'}]},
   result:{content:[{type:'text',text:JSON.stringify({status:'verified',verifiedThrough:1,changes:[{value:'PRIVATE'}]})},
      {type:'image',data:'PRIVATE'.repeat(40000)}]}};
 const display=JSON.stringify([toolCallOf(item),toolResultOf(item),projectTurns([{items:[item]}])]);
 expect(display.length).toBeLessThan(1024);
 expect(display).not.toContain('PRIVATE');
 expect(display).toContain('verified');
 expect(display).toContain('coffee_desktop.run');
 expect(toolResultOf({...item,result:{content:[{type:'text',text:'{"status":"effect_unknown"}'}]}}).isError).toBe(true);
 expect(JSON.stringify(toolResultOf({...item,server:'other'}))).toContain('PRIVATE');
});
it('advertises read-only tools independently of action capability',()=>{
 const readonly=desktopTools('view');
 expect(readonly.map(t=>t.name)).toEqual(['inspect']);
 expect(readonly[0].inputSchema.properties).toHaveProperty('offset');
 expect(desktopTools('control').map(t=>t.name)).toEqual(['inspect','run']);
});
it('waits for the native thread inventory and refuses a different capability set',async()=>{
 let calls=0;
 const rpc={request:async(method:string,params:any)=>{
   expect(method).toBe('mcpServerStatus/list');
   expect(params.threadId).toBe('current');
   if(++calls===1)return {data:[]};
   return {data:[{name:'coffee_desktop',tools:{inspect:{},run:{}}}]};
 }};
 expect(await desktopToolsReady(rpc,'current','control')).toBe(true);
 expect(calls).toBe(2);
 expect(await desktopToolsReady(rpc,'current','view')).toBe(false);
});
it('shows a desktop status lookup as status in live and resumed Codex history, without operation identifiers',()=>{
 const item={id:'lookup',type:'mcpToolCall',server:'coffee_desktop',tool:'status',status:'completed',
   arguments:{},result:{content:[{type:'text',text:JSON.stringify({state:'view',ready:true,lastOperation:{id:'PRIVATE',status:'delivered'}})}]}};
 expect(toolCallOf(item)).toEqual({name:'coffee_desktop.status',args:{}});
 expect(toolResultOf(item).isError).toBe(false);
 const display=JSON.stringify(projectTurns([{items:[item]}]));
 expect(display).toContain('coffee_desktop.status');
 expect(display).toContain('view');
 expect(display).not.toContain('PRIVATE');
 expect(toolResultOf({...item,result:{content:[{type:'text',text:'{"state":"PRIVATE"}'}]}}).isError).toBe(true);
});
