import {it,expect} from 'vitest';
import {desktopTools} from '../packages/desktop-runner/mcp.js';

it('offers incremental reads, bounded semantic routines and opt-in game controls through the two scoped tools',()=>{
 const tools=desktopTools('control');
 expect(tools.map(t=>t.name)).toEqual(['inspect','run']);
 expect(tools[0].inputSchema.properties).toHaveProperty('since');
 const schema=tools[1].inputSchema.properties;
 expect(schema).toHaveProperty('remember');
 expect(schema).toHaveProperty('routine');
 expect(schema).toHaveProperty('steps.items.properties.durationMs');
 expect(desktopTools('view').map(t=>t.name)).toEqual(['inspect']);
});
