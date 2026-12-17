import type {ServerResponse} from 'node:http';
import {randomBytes,randomUUID} from 'node:crypto';

export type Purpose='standalone'|'testing'|'sshme';
export type AutoWindow={device:string;epoch:string};
export type WindowRequest={auto?:AutoWindow;id:string;upgrade?:string;purpose:Purpose;access:'view'|'control';until:number};
type Decision={grant?:string;reason?:string};
export type Identity={changed?:(request:WindowRequest|null)=>void;scope:string;task:string;engine:'codex'|'pi';generation:string;current:()=>Promise<boolean>};
export type Target={launch?:(device:string,current?:()=>boolean)=>Promise<string|undefined>;device?:string;pair?:(issuer:import('../../src/host/desktop/enrollment.js').Enrollment)=>Promise<string>;purpose:'testing'|'sshme';revision:string;windows:boolean;match:(marker:string)=>Promise<()=>Promise<boolean>>};
export type Channel=Identity & {stopped?:boolean;target?:Target;token:string;ready:boolean;inventoryFailed?:boolean;pending?:{public:WindowRequest;finish:(decision:Decision)=>void}};
export const taskKey=(scope:string,task:string)=>JSON.stringify([scope,task]);

/** An Agent channel can ask for a window. It has no device grant of its own. */
export class AgentChannels {
  constructor(private readonly withdrawn:(channel:Channel)=>void,private readonly registered:(channel:Channel)=>void){}
  private readonly tasks=new Map<string,Channel>();
  private readonly tokens=new Map<string,Channel>();

  open(identity:Identity,url:string){
    const key=taskKey(identity.scope,identity.task);
    const old=this.tasks.get(key);
    if(old)this.close(old);
    if(this.tasks.size>=2048)throw Error('Too many active desktop clients');
    const channel:Channel={...identity,token:randomBytes(32).toString('base64url'),ready:false};
    this.tasks.set(key,channel);
    this.tokens.set(channel.token,channel);
    return {url,token:channel.token,access:'session' as const,
      reportToolsReady:(ok:boolean)=>this.report(channel,ok),
      dispose:()=>this.close(channel)};
  }
  report(channel:Channel,ok:boolean){
    if(this.tokens.get(channel.token)!==channel)return;
    channel.inventoryFailed=!ok;
    channel.ready=ok;
    if(ok)this.registered(channel);
    else this.withdrawn(channel);
  }
  get(scope:string,task:string){return this.tasks.get(taskKey(scope,task));}
  find(header:string|undefined){return header?.startsWith('Bearer ')?this.tokens.get(header.slice(7)):undefined;}
  async valid(channel:Channel){
    if(!await channel.current().catch(()=>false)){this.close(channel);return false;}
    return this.get(channel.scope,channel.task)===channel;
  }
  pending(scope:string,task:string){return this.get(scope,task)?.pending?.public;}
  ask(channel:Channel,purpose:Purpose,control:boolean,res:ServerResponse,upgrade?:string,auto?:AutoWindow):Promise<Decision>{
    if(res.destroyed||channel.pending||!channel.ready||channel!==this.get(channel.scope,channel.task))
      return Promise.resolve({reason:'not_ready'});
    const timeout=auto?26000:60000;
    const request:WindowRequest={auto,id:randomUUID(),purpose,upgrade,access:control?'control':'view',until:Date.now()+timeout};
    return new Promise(resolve=>{
      const cancel=()=>finish({reason:'cancelled'});
      const timer=setTimeout(()=>finish({reason:auto?'desktop_client_unavailable':'timeout'}),timeout);
      const finish=(decision:Decision)=>{
        if(channel.pending?.public!==request)return;
        delete channel.pending;
        clearTimeout(timer);res.off('close',cancel);
        resolve(decision);
        channel.changed?.(null);
      };
      channel.pending={public:request,finish};
      res.once('close',cancel);
      channel.changed?.(request);
    });
  }
  decide(scope:string,task:string,id:unknown,decision:Decision){
    const pending=this.get(scope,task)?.pending;
    if(!pending||pending.public.id!==id||pending.public.until<=Date.now())throw Error('本次桌面请求已结束');
    pending.finish(decision);
  }
  private close(channel:Channel){
    if(!this.tokens.delete(channel.token))return;
    this.tasks.delete(taskKey(channel.scope,channel.task));
    this.withdrawn(channel);
    channel.pending?.finish({reason:'cancelled'});
  }
  clear(){for(const channel of this.tasks.values())this.close(channel);}
}
