import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,rename,rm,writeFile,readdir,stat} from 'node:fs/promises';
import {join} from 'node:path';
import type {Identity} from './agents.js';

const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const lifetime=86400000;
const part=/^[a-f0-9-]{36}$/;
const digest=/^[a-f0-9]{64}$/;
const outcomes=['verified','delivered','effect_unknown','refused','stopped','needs_decision'];
type Result={status:string;verifiedThrough?:unknown};
type Summary={id:string;status:string;verifiedThrough:number};
export type Operation=Summary & {device:string;grant:string;plan:string;base:string;at:number};
type Task=Pick<Identity,'scope'|'task'|'generation'>;
const normalized=(id:string,result:Result):Summary=>({
  id,status:outcomes.includes(result.status)?result.status:'effect_unknown',
  verifiedThrough:typeof result.verifiedThrough==='number'&&Number.isInteger(result.verifiedThrough)&&
    result.verifiedThrough>=0&&result.verifiedThrough<=12?result.verifiedThrough:0,
});

/** One bounded recovery slot for the last batch in a task generation.
 * Only hashes, routing identifiers and progress are persisted. No action body. */
export class DesktopOperations {
  private readonly root:string;
  private writes=Promise.resolve();
  private sweepAt=0;
  constructor(root:string){this.root=join(root,'operations');}
  private path(t:Task){return join(this.root,hash(JSON.stringify([t.scope,t.task,t.generation])));}
  private async read(t:Task):Promise<Operation|undefined>{
    const data=await readFile(this.path(t),'utf8').catch(e=>{if(e.code!=='ENOENT')throw e;});
    if(data===undefined)return;
    const row:Operation=JSON.parse(data);
    if(!part.test(row.id)||!part.test(row.grant)||!part.test(row.device)||!digest.test(row.plan)||!digest.test(row.base)||
       !Number.isSafeInteger(row.at))throw Error('Invalid desktop receipt');
    if(Date.now()-row.at<lifetime)return row;
  }
  async last(t:Task,lookup?:(row:Operation)=>Promise<Result|undefined>):Promise<Summary|undefined>{
    await this.writes;
    const row=await this.read(t);
    if(!row)return;
    if(lookup&&row.status==='effect_unknown'){
      const result=await lookup(row);
      if(result&&result.status!=='effect_unknown'){
        await this.finish(t,row,result);
        return this.last(t);
      }
    }
    return normalized(row.id,row);
  }
  private async save(t:Task,row:Operation){
    const name=this.path(t),temp=name+'.'+randomUUID();
    try{
      await writeFile(temp,JSON.stringify(row),{flag:'wx',mode:0o600,flush:true});
      await rename(temp,name);
    }finally{await rm(temp,{force:true});}
  }
  private serial<T>(fn:()=>Promise<T>){
    const next=this.writes.then(fn);
    this.writes=next.then(()=>{},()=>{});
    return next;
  }
  private async space(t:Task){
    await mkdir(this.root,{recursive:true,mode:0o700});
    const now=Date.now();
    const entries=(await readdir(this.root)).filter(n=>digest.test(n));
    let size=entries.length;
    if(now>=this.sweepAt||size>=4096){
      for(const n of entries){
        const path=join(this.root,n);
        if(now-(await stat(path)).mtimeMs>=lifetime){await rm(path,{force:true});size--;}
      }
      this.sweepAt=now+3600000;
    }
    if(size>=4096&&!entries.some(n=>join(this.root,n)===this.path(t)))throw Error('Desktop receipt capacity reached');
  }
  async reserve(t:Task,device:string,grant:string,view:string|undefined,args:Record<string,unknown>){
    return this.serial(async()=>{
      if(typeof args.base!=='string'||!args.base||args.base.length>128)return {reason:'inspect_first'} as const;
      const base=hash(args.base),plan=hash(JSON.stringify(args));
      const old=await this.read(t);
      if(old?.base===base){
        if(old.device!==device||old.grant!==grant||old.plan!==plan)return {reason:'operation_conflict'} as const;
        return {previous:normalized(old.id,old)} as const;
      }
      if(args.base!==view)return {reason:'stale_view'} as const;
      await this.space(t);
      const operation:Operation={device,grant,plan,base,at:Date.now(),id:randomUUID(),status:'effect_unknown',verifiedThrough:0};
      await this.save(t,operation);
      return {operation} as const;
    });
  }
  finish(t:Task,operation:Operation,result:Result){
    return this.serial(async()=>{
      const current=await this.read(t);
      if(current?.id!==operation.id)return;
      const final=normalized(operation.id,result);
      if(current.status==='effect_unknown')await this.save(t,{...operation,...final});
    });
  }
}
