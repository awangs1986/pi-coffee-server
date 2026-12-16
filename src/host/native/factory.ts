import {desktopEnvironment} from '../desktop/client.js';
import {executeForkPreparation} from './fork-preparation.js';
import {importCodexImage} from '../codex/images.js';
import {homedir} from 'node:os';
import {relative,resolve} from 'node:path';
import {checkPreparation} from '../preparation-execution.js';
import type {ForkPreparationControl} from '../fork.js';
import type {NativeWriterCustody} from '../native-custody.js';
import type {ManagedNativeCustody} from '../managed-native.js';
import {BackupError,type WriterAdmissionFence} from '../backup.js';
import {PhysicalWriterFence,physicalFenceCoversCustody} from '../physical-writer-fence.js';
import {trustedSourcePhysicalFence} from '../trusted-source-authority.js';
import {RpcPiSessionFactory,piFactoryWriterBinding} from '../pi-adapter.js';
import {CodexSessionFactory as BuiltinCodexFactory,codexFactoryWriterCustody,type CodexSessionFactoryOptions} from '../codex-adapter.js';
import {CODEX_HANDOFF_VERSION,handoffSummaryPrompt,handoffSeedPrompt} from '../codex/handoff.js';
import {AcpSession,acpArguments,initializeAcp,acpAuthentication,isAcpEngine,compatibleAntigravity,antigravityAuthRequired,ANTIGRAVITY_LOGIN_REQUIRED} from './acp.js';
import {NativeSettingsStore} from './settings.js';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {applyForkSettings,forkTurn,HANDOFF_END,FORK_END,type ForkMode} from '../fork.js';
import {writeFile,readFile} from 'node:fs/promises';
import {prepareTakeoverRecords,takeoverPrompt,reconstruct,priorHistory,withPriorHistory,type TakeoverState} from "../takeover.js";
import type {AgentHistory,AgentHistoryRead,AgentSession} from "../agent-adapter.js";
import { CONTEXT_RESET_ENGINES, capabilitiesFor, type AgentEngine } from "../../shared/protocol.js";
import { randomUUID } from "node:crypto";
import { ClaudeSession, readClaudeHistory } from "./claude.js";
import { readCodexHistory } from "../codex/history.js";
import { unknownHistory } from "./history-source.js";
import { nativeHistoryJob } from "./history-pool.js";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { AgentSessionFactory, EngineAvailability } from "../agent-adapter.js";
import { PI_ONLY_ENGINES } from "../agent-adapter.js";
import type { Workspaces } from "../workspaces.js";
import { CodexSession } from "./codex.js";
import { NativeProcess, nativeEnvironment, type NativeCommand } from "./process.js";
const exec=promisify(execFile);
export type BoundCodexOptions=Omit<CodexSessionFactoryOptions,'nativeCustody'|'cwd'|'onBound'|'envForSession'|'preparation'>;
export interface NativeAgentOptions {
  /** Only the bound interactive factory may request a device grant. */
  desktopStatusForTask?:(taskId:string)=>ReturnType<import('../codex/desktop.js').DesktopStatus>;
  desktopForTask?:(taskId:string)=>ReturnType<NonNullable<CodexSessionFactoryOptions['desktopContext']>>;
  codexSessionOptions?:(id:string,cwd:string,onBound:(nativeId:string)=>Promise<void>,environment?:()=>Promise<Record<string,string>>,preparation?:boolean)=>BoundCodexOptions;commandCustody?:NativeWriterCustody;managedCustody?:ManagedNativeCustody;beforeNativeExecution?:(engine:AgentEngine)=>Promise<void>; writerFence?:WriterAdmissionFence; beforeUnmanagedNative?:()=>Promise<void>; instructions?:(id?:string)=>Promise<string|undefined>; pi:AgentSessionFactory;workspaces:Workspaces;codex?:NativeCommand;claude?:NativeCommand;cursor?:NativeCommand;grok?:NativeCommand;antigravity?:NativeCommand;codexSessionFactory?:(id:string,cwd:string,onBound:(nativeId:string)=>Promise<void>,environment?:()=>Promise<Record<string,string>>,preparation?:boolean)=>AgentSessionFactory;legacyCodex?:AgentSessionFactory;codexSummary?:(cwd:string,id:string)=>Promise<import("../agent-adapter.js").AgentSessionListing|undefined>;codexListings?:(cwd:string)=>Promise<import("../agent-adapter.js").AgentSessionListing[]>; }
/** Routes only by the durable Task binding; browser-provided native IDs are never accepted. */
export class NativeAgentFactory implements AgentSessionFactory {
  private readonly imageImports=new Map<string,Promise<string|undefined>>();
  private imageImportsActive=0;
  private readonly imageImportWaiters:Array<()=>void>=[];
  private closing=false;
  private readonly readinessCache=new Map<AgentEngine,{at:number;result:EngineAvailability}>();
  private readonly readinessReads = new Map<AgentEngine, Promise<EngineAvailability>>();
  private readonly audits=new Map<AbortController,Promise<void>>();
  private readonly preparations=new Map<AbortController,AgentSession>();
  private readonly generation=new Map<string,string>();
  private readonly codexFactories=new Map<string,AgentSessionFactory>();
  constructor(private options:NativeAgentOptions){this.options={...options};}
  resolveArtifact(id:string,path:string):Promise<string|undefined>{
    if(this.closing)return Promise.reject(Error('Host is stopping'));
    const key=JSON.stringify([id,path]),pending=this.imageImports.get(key);if(pending)return pending;
    if(this.imageImports.size>=20)return Promise.reject(Error('Native image import queue is busy; retry shortly'));
    const run=async()=>{
      const task=await this.options.workspaces.lookup(id);if(!task||task.cleanupStarted||task.workspaceRemoved)return;
      const configured=this.options.codexSessionOptions?.(id,task.cwd,async()=>{});
      const home=resolve(configured?.codexHome??configured?.env?.CODEX_HOME??this.options.codex?.env?.CODEX_HOME??process.env.CODEX_HOME??join(configured?.env?.HOME??this.options.codex?.env?.HOME??homedir(),'.codex'));
      if(!path.startsWith(home+'/generated_images/'))return;
      const identity=JSON.stringify([task.cwd,task.taskRoot,task.nativeBinding,task.retainedNativeBindings,task.retainedNativeIds,task.engine]);
      const work=async()=>{
        const data=await this.options.workspaces.dataRoot(id),directory=join(data,'images');
        const nativeIds=[...(task.engine==='codex'&&task.nativeBinding?.id?[task.nativeBinding.id]:[]),...(task.retainedNativeBindings??[]).filter(binding=>binding.engine==='codex').map(binding=>binding.nativeId)];
        const name=await importCodexImage({home,nativeIds,path,directory,validate:async()=>{
          const after=await this.options.workspaces.lookup(id);
          if(this.closing||!after||after.cleanupStarted||after.workspaceRemoved||JSON.stringify([after.cwd,after.taskRoot,after.nativeBinding,after.retainedNativeBindings,after.retainedNativeIds,after.engine])!==identity)throw Error('Task image binding changed');
        }});
        return name?relative(task.cwd,join(directory,name)):undefined;
      };
      return this.options.workspaces.backupWriterFence?this.options.workspaces.backupWriterFence.runWriter('platform',work):work();
    };
    const admitted=async()=>{
      if(this.imageImportsActive>=4)await new Promise<void>(resolve=>this.imageImportWaiters.push(resolve));else this.imageImportsActive++;
      try{if(this.closing)throw Error('Host is stopping');return await run();}
      finally{const next=this.imageImportWaiters.shift();if(next)next();else this.imageImportsActive--;}
    };
    const result=admitted().finally(()=>this.imageImports.delete(key));this.imageImports.set(key,result);return result;
  }
  /** Registry-owned ordinary metadata audit; no browser native ID or cwd input. */
  async auditNativeHistory(taskId:string,input:{engine?:'pi'|'codex';signal:AbortSignal}):Promise<void>{
    if(this.closing)throw new BackupError('native_audit_unavailable','Host is stopping');
    const task=await this.options.workspaces.lookup(taskId),engine=input.engine??task?.engine??'pi';
    if(!task||task.cleanupStarted||task.workspaceRemoved||!['pi','codex'].includes(engine)||!this.covered(engine))throw new BackupError('native_audit_unavailable','Registered native audit binding unavailable');
    const physical=trustedSourcePhysicalFence(this.options.writerFence!)??this.options.writerFence;if(!(physical instanceof PhysicalWriterFence))throw new BackupError('native_audit_unavailable','Concrete native audit fence required');
    const bindings:string[]=[];if((task.engine??'pi')===engine)bindings.push(task.nativeBinding?.id??task.id);
    for(const item of task.retainedNativeBindings??[])if(item.engine===engine)bindings.push(item.nativeId);
    for(const segment of task.takeoverSegments??[])if(segment.from===engine&&typeof segment.nativeId==='string')bindings.push(segment.nativeId);
    if(!bindings.length)throw new BackupError('native_audit_unavailable','No registry-owned binding for audit engine');
    if(this.closing)throw new BackupError('native_audit_unavailable','Host is stopping');
    const controller=new AbortController(),audit=physical.runNativeAudit(AbortSignal.any([input.signal,controller.signal]),async signal=>{
      const identity=JSON.stringify(task);signal.throwIfAborted();
      let completed=false,lastError:unknown;
      for(const nativeId of [...new Set(bindings)]){
        signal.throwIfAborted();try{
          if(engine==='pi'&&this.options.pi instanceof RpcPiSessionFactory)await this.options.pi.auditNativeHistory({nativeId,cwd:task.cwd,signal});
          else if(engine==='codex'){
            const owned=await this.buildCodexFactory(task.id,task.cwd,async()=>{throw new Error('Native audit cannot rebind a task');});
            if(!(owned instanceof BuiltinCodexFactory)||!this.factoryCovered(owned))throw new BackupError('native_audit_unavailable','Concrete Codex audit factory required');
            await this.withFactory(owned,()=>owned.auditNativeHistory({nativeId,cwd:task.cwd,signal}));
          }else throw new BackupError('native_audit_unavailable','Native audit engine unavailable');
          completed=true;break;
        }catch(error){signal.throwIfAborted();if(!(error instanceof BackupError)||error.code!=='native_audit_unavailable')throw error;lastError=error;}
      }
      if(!completed)throw lastError??new BackupError('native_audit_unavailable','Native audit binding unavailable');
      signal.throwIfAborted();if(JSON.stringify(await this.options.workspaces.lookup(taskId))!==identity)throw new BackupError('capture_revoked','Task changed during native audit');
    });this.audits.set(controller,audit);try{await audit;}finally{this.audits.delete(controller);}
  }
  private async command(config:NativeCommand,args:string[],cwd?:string,engine?:AgentEngine){
    const release=await this.admit((engine==='pi'||engine==='codex')&&physicalFenceCoversCustody(this.options.writerFence?(trustedSourcePhysicalFence(this.options.writerFence)??this.options.writerFence):undefined,this.options.commandCustody),'native');
    try{
      if(!this.options.commandCustody)return {command:config.command,args:[...(config.args??[]),...args],env:nativeEnvironment(config.env)};
      const launch=await this.options.commandCustody.prepare({...(engine==='pi'||engine==='codex'?{engine}:{}),executable:config.command,args:[...(config.args??[]),...args],cwd:cwd??this.options.managedCustody?.profile.cwd??this.options.workspaces.root,env:config.env});
      // The durable prepared receipt prevents a cut until the supervisor owns
      // SH. Releasing Host admission here cannot certify a not-yet-spawned job.
      return {command:process.execPath,args:[launch.cliPath],env:nativeEnvironment({...config.env,...launch.env})};
    }finally{release?.();}
  }
  private hasCodexFactory(){return Boolean(this.options.codexSessionOptions||this.options.codexSessionFactory);}
  private async buildCodexFactory(id:string,cwd:string,onBound:(nativeId:string)=>Promise<void>,environment?:()=>Promise<Record<string,string>>,preparation?:boolean,interactiveTaskId?:string):Promise<AgentSessionFactory> {
    if(this.options.codexSessionOptions){const configured=this.options.codexSessionOptions(id,cwd,onBound,environment,preparation);
      const routed=!!interactiveTaskId&&!preparation&&!!this.options.desktopStatusForTask;
      const work=routed&&(await this.options.workspaces.lookup(interactiveTaskId!))?.workspaceKind==='project';
      return new BuiltinCodexFactory({...configured,cwd,desktopRouter:routed,
      desktopStatus:work?()=>this.options.desktopStatusForTask!(interactiveTaskId!):undefined,
      desktopContext:interactiveTaskId&&!preparation&&this.options.desktopForTask?()=>this.options.desktopForTask!(interactiveTaskId):undefined,
      onBound:async(_id,value)=>onBound(value),envForSession:environment,preparation,nativeCustody:this.options.commandCustody});}
    if(!this.options.codexSessionFactory)throw Error('Native Codex factory unavailable');const release=await this.admit(false);try{return this.options.codexSessionFactory(id,cwd,onBound,environment,preparation);}finally{release?.();}
  }
  private covered(engine:AgentEngine){
    if(!physicalFenceCoversCustody(this.options.writerFence?(trustedSourcePhysicalFence(this.options.writerFence)??this.options.writerFence):undefined,this.options.commandCustody))return false;
    if(engine==='pi'){const bound=piFactoryWriterBinding(this.options.pi);return bound?.custody===this.options.commandCustody&&bound.fence===this.options.writerFence;}
    return engine==='codex'&&Boolean(this.options.codexSessionOptions);
  }
  private factoryCovered(factory:AgentSessionFactory|undefined){const pi=piFactoryWriterBinding(factory),custody=pi?.custody??codexFactoryWriterCustody(factory);return physicalFenceCoversCustody(this.options.writerFence?(trustedSourcePhysicalFence(this.options.writerFence)??this.options.writerFence):undefined,custody)&&custody===this.options.commandCustody&&(!pi||pi.fence===this.options.writerFence);}
  private async admit(covered:boolean,kind='platform'){const release=this.options.writerFence?.beginWriter(covered?kind:'unmanaged-native');try{if(!covered)await this.options.beforeUnmanagedNative?.();return release;}catch(error){release?.();throw error;}}

  private async withFactory<T>(factory:AgentSessionFactory,run:()=>Promise<T>){const release=await this.admit(this.factoryCovered(factory),'native');try{return await run();}finally{release?.();}}
  private async readFactory<T>(factory:AgentSessionFactory,run:()=>Promise<T>){if(this.factoryCovered(factory))return run();return this.withFactory(factory,run);}
  private async legacyListings(){const factory=this.options.legacyCodex;return factory?this.withFactory(factory,()=>factory.list()).catch(()=>[]):[];}
  async extractMemory(id:string,input:{sessionFile:string;prompt:string;provider:string;model:string;signal:AbortSignal}){
    const source=await this.options.workspaces.lookup(id);
    if(!source||source.workspaceKind!=='chat'||(source.engine??'pi')!=='pi'||!this.options.pi.extractMemory)throw Error('Isolated native memory extraction unavailable for this source');
    return this.withFactory(this.options.pi,()=>this.options.pi.extractMemory!(id,input));
  }
  async mishuSourceCapabilities(id:string):Promise<import('../mishu-source.js').MishuSourceCapabilities> {
    const task=await this.options.workspaces.lookup(id),engine=task?.engine??'pi';
    if(engine==='pi'&&task?.workspaceKind==='chat')return {coordination:'supported',reports:'supported'};
    return {coordination:'unavailable',reports:'unavailable',reason:'MISHU 仅支持 Pi Chat 担任秘书；其他 Agent 可以作为管理目标'};
  }
  contextResetEngines():AgentEngine[]{
    return CONTEXT_RESET_ENGINES.filter(engine=>engine==='pi'?Boolean(this.options.pi.resetNative):Boolean(this.options.codex&&this.hasCodexFactory()));
  }
  forkModes(engine:AgentEngine):ForkMode[]{
    if(isAcpEngine(engine))return [];
    if(engine==='pi')return this.options.pi.forkNative?['native','handoff']:[];
    if(engine==='codex')return this.hasCodexFactory()?['native','handoff']:[];
    return this.options.claude?['handoff']:[];
  }
  async inspectForkSource(id:string){
    const task=await this.options.workspaces.lookup(id);if(!task)throw Error('Unknown Fork source');
    if(task.engine&&isAcpEngine(task.engine))throw Error('This Agent does not expose a Fork source');
    const nativeId=task.nativeBinding?.id??id;
    if(task.engine==='codex'){
      const factory=await this.codexFactory(id,task.cwd);
      if(!factory?.inspectForkSource)throw Error('Native source inspection unavailable');
      return this.readFactory(factory,()=>factory.inspectForkSource!(nativeId));
    }
    // An adapter-owned inspection runtime has no HostSession, prompt, queue or
    // completion subscriber. Its source is borrowed evidence, never a task run.
    const session=await this.create({sessionId:id});
    try{
      const state=await session.getState(),background=await session.backgroundState?.();
      if(state.isStreaming||state.isCompacting||!background?.known||background.active)throw Error('Source work is active or unknown');
      const history=await session.getHistory(),models=await session.getModels();
      const after=await session.getState();if(after.isStreaming||after.isCompacting)throw Error('Source resumed during inspection');
      return {history,binding:nativeId,title:state.sessionName,settings:{...(models.current?{model:{provider:models.current.provider,id:models.current.id}}:{}),thinkingLevel:models.thinkingLevel,contextPreset:models.context?.preset}};
    }finally{await session.stop();}
  }
  async forkConversation(sourceId:string,targetId:string,mode:ForkMode,_history:AgentHistory,control?:ForkPreparationControl){
    await this.options.beforeNativeExecution?.((await this.options.workspaces.lookup(sourceId))?.engine??'pi');
    const task=await this.options.workspaces.lookup(sourceId),release=this.options.writerFence?.beginWriter(this.covered(task?.engine??'pi')?'platform':'unmanaged-native');
    try{if(!this.covered(task?.engine??'pi'))await this.options.beforeUnmanagedNative?.();return await executeForkPreparation(this.options,{closing:()=>this.closing,preparations:this.preparations,buildCodexFactory:this.buildCodexFactory.bind(this),codexFactory:this.codexFactory.bind(this),resetTaskRuntime:this.resetTaskRuntime.bind(this)},sourceId,targetId,mode,_history,control);}finally{release?.();}
  }
  async resetTaskRuntime(id:string){
    for(const [key,factory] of this.codexFactories){if(key.startsWith(id+':')){await factory.close?.();this.codexFactories.delete(key);}}
  }
  async cancelTakeovers(){this.closing=true;for(const controller of this.audits.keys())controller.abort();await Promise.allSettled(this.audits.values());for(const controller of this.preparations.keys())controller.abort();await Promise.allSettled([...this.preparations.values()].map(s=>s.stop()));}
  async close(){await this.cancelTakeovers();await Promise.allSettled([...this.imageImports.values()]);await Promise.all([...this.codexFactories.values()].map(f=>f.close?.()));await this.options.legacyCodex?.close?.();}
  private async codexFactory(id:string,cwd:string){
    const generation=id+':'+(this.generation.get(id)??'original');let factory=this.codexFactories.get(generation);
    if(!factory&&this.hasCodexFactory()){
      let nativeId=(await this.options.workspaces.lookup(id))?.nativeBinding?.id;
      factory=await this.buildCodexFactory((this.generation.get(id)??'original')==='original'?id:generation.replace(':','-'),cwd,async value=>{
        if(nativeId&&nativeId!==value)await this.options.workspaces.rebindCodexThread(id,nativeId,value);
        else await this.options.workspaces.setNativeBinding(id,{state:'bound',id:value});
        nativeId=value;
      },()=>this.options.workspaces.runtimeEnvironment(id),false,id);
      this.codexFactories.set(generation,factory);
    }
    return factory;
  }
  async supportsDispatchCorrelation(sessionId:string){const task=await this.options.workspaces.lookup(sessionId);return Boolean(task&&(task.engine??'pi')==='pi'&&await this.options.pi.supportsDispatchCorrelation?.(task.nativeBinding?.id??sessionId));}
  async readRunEvidence(sessionId:string,runId?:string):Promise<import('../agent-adapter.js').AgentRunEvidence>{
    const task=await this.options.workspaces.lookup(sessionId);
    const unknown={supported:false,freshness:'unknown' as const,state:'uncertain' as const,runId,reason:'Engine has no verified passive run evidence capability'};
    if(!task||task.cleanupStarted||task.workspaceRemoved)return unknown;
    if((task.engine??'pi')!=='pi')return {...unknown,capabilities:{online:task.engine==='codex'&&!this.hasCodexFactory()?'unavailable':'supported',restartRecovery:'unknown',passiveHistory:task.engine==='codex'||task.engine==='claude'?'supported':'unknown',detachedWriters:'unknown'},reason:'No verified passive run recovery; only work observed on an existing Host connection can be registered'};
    const nativeId=task.nativeBinding?.id??sessionId,identity=JSON.stringify(task.nativeBinding);
    const result=await this.readFactory(this.options.pi,async()=>await this.options.pi.readRunEvidence?.(nativeId,runId)??unknown);
    const after=await this.options.workspaces.lookup(sessionId);
    if(!after||JSON.stringify(after.nativeBinding)!==identity||(after.engine??'pi')!=='pi')return {...unknown,supported:true};
    return {...result,identity:'native-run',referenceKind:'native-message',capabilities:{online:'supported',restartRecovery:'supported',passiveHistory:'supported',detachedWriters:'unknown'}};
  }
  async readHistory(sessionId:string):Promise<AgentHistoryRead>{const task=await this.options.workspaces.lookup(sessionId),covered=task?this.covered(task.engine??'pi'):this.factoryCovered(this.options.pi)&&(!this.options.legacyCodex||this.factoryCovered(this.options.legacyCodex)),release=covered?undefined:await this.admit(false);try{return await this.readHistoryAdmitted(sessionId);}finally{release?.();}}
  private async readHistoryAdmitted(sessionId: string): Promise<AgentHistoryRead> {
    const task = await this.options.workspaces.lookup(sessionId);
    if (!task) {
      // Legacy discovery must not call list(): Codex list may start app-server.
      const pi = await this.options.pi.readHistory?.(sessionId);
      if (pi?.sourceFreshness === "current") return pi;
      const codex = await this.options.legacyCodex?.readHistory?.(sessionId);
      return codex?.sourceFreshness === "current" ? codex : pi ?? codex ?? unknownHistory(`unbound:${sessionId}`);
    }
    const identity = (value: typeof task | undefined) => value ? JSON.stringify({ engine: value.engine ?? "pi", cwd: value.cwd, nativeId: value.nativeBinding?.id, segments: value.takeoverSegments ?? [], removed: value.workspaceRemoved, cleanup: value.cleanupStarted }) : "missing";
    const before = identity(task), segment = task.takeoverSegments?.at(-1), engine = task.engine ?? "pi";
    const nativeId = task.nativeBinding?.id ?? (engine === "pi" && !segment && !task.contextReset ? sessionId : undefined);
    const binding = `${engine}:${nativeId ?? "unbound"}:${segment?.id ?? task.contextReset?.id ?? "original"}`;
    if (!nativeId || task.cleanupStarted || task.workspaceRemoved) return unknownHistory(binding);
    try {
      let read: AgentHistoryRead;
      if (engine === "pi") read = await this.options.pi.readHistory?.(nativeId) ?? unknownHistory(binding);
      else if (isAcpEngine(engine)) read = unknownHistory(binding); // ACP has no verified passive native-history reader.
      else if (engine === "claude") read = this.options.claude ? await readClaudeHistory(this.options.claude, task.cwd, nativeId) : unknownHistory(binding);
      else {
        this.generation.set(sessionId, segment?.id ?? task.contextReset?.id ?? "original");
        const factory = await this.codexFactory(sessionId, task.cwd);
        read = factory?.readHistory ? await factory.readHistory(nativeId) : this.options.codex ? await readCodexHistory({ cwd: task.cwd, env: this.options.codex.env }, nativeId) : unknownHistory(binding);
      }
      if (read.sourceFreshness !== "current" || identity(await this.options.workspaces.lookup(sessionId)) !== before) return unknownHistory(binding);
      if (segment) {
        // The takeover display prefix is already durable. Do not call dataRoot(),
        // which creates directories and updates Git exclusions on a read route.
        const root = task.taskRoot ?? (task.workspaceKind === "chat" ? task.cwd : join(task.cwd, ".pi-coffee"));
        read = await nativeHistoryJob("takeover", { read, root, segment });
      }
      if (identity(await this.options.workspaces.lookup(sessionId)) !== before) return unknownHistory(binding);
      return { ...read, binding: `${read.binding}:${segment?.id ?? "original"}`, checkedAt: new Date().toISOString() };
    } catch { return unknownHistory(binding); }
  }
  async capabilities(id:string){
    const task=await this.options.workspaces.lookup(id);
    const engine=task?.engine ?? ((await this.legacyListings() ?? []).some(s=>s.id===id)?"codex":"pi");
    if(engine==="codex" && this.hasCodexFactory())return {...capabilitiesFor("pi"),commands:true,extensions:false,cleanup:false};
    return capabilitiesFor(engine);
  }
  private claudeDiscovery?:Promise<{models:import("../agent-adapter.js").AgentModels;commands:import("../../shared/protocol.js").CommandInfo[]}>;
  private claudeCatalog(){return this.claudeDiscovery??=this.discoverClaude().finally(()=>{this.claudeDiscovery=undefined;});}
  private async discoverClaude(){const release=await this.admit(false);try{return await this.discoverClaudeAdmitted();}finally{release?.();}}
  private async discoverClaudeAdmitted(){
    if(!this.options.claude)throw new Error('Claude Code is not configured');
    const cwd=await mkdtemp(join(tmpdir(),'coffee-claude-catalog-'));
    const session=new ClaudeSession(this.options.claude,cwd,{state:'prepared',requestedId:randomUUID()},async()=>{},[],undefined,false,new NativeSettingsStore(),true);
    try{await session.start();return {models:await session.getModels(),commands:await session.getCommands()};}
    finally{await session.stop();await rm(cwd,{recursive:true,force:true});}
  }
  async commandCatalog(engine:import('../../shared/protocol.js').AgentEngine) {
    await this.options.beforeNativeExecution?.(engine);
    if(engine==='claude')return (await this.claudeCatalog()).commands;
    if(engine==="codex"){
      if(!this.options.codex || !this.options.legacyCodex?.commandCatalog)throw new Error("Codex Skill discovery unavailable");
      return this.withFactory(this.options.legacyCodex,()=>this.options.legacyCodex!.commandCatalog!(engine));
    }
    if(engine!=="pi"||!this.options.pi.commandCatalog)throw new Error("Pi command discovery unavailable");
    return this.withFactory(this.options.pi,()=>this.options.pi.commandCatalog!(engine));
  }
  async modelCatalog(engine:import('../../shared/protocol.js').AgentEngine) {
    await this.options.beforeNativeExecution?.(engine);
    if(engine==='claude')return (await this.claudeCatalog()).models;
    if(engine==="pi"){
      if(!this.options.pi.modelCatalog)throw new Error("Pi model discovery unavailable");
      return this.withFactory(this.options.pi,()=>this.options.pi.modelCatalog!(engine));
    }
    const factory=this.options.legacyCodex;
    if(engine!=="codex" || !this.options.codex || !factory?.modelCatalog)throw new Error("Codex model discovery unavailable");
    return this.withFactory(factory,()=>factory.modelCatalog!(engine));
  }
  async engines():Promise<EngineAvailability[]> {return Promise.all(PI_ONLY_ENGINES.map(original=>this.engineAvailability(original.id)));}
  async engineAvailability(engine: AgentEngine, refresh = false): Promise<EngineAvailability> {
    const pending = this.readinessReads.get(engine);
    if (pending) return structuredClone(await pending);
    const cached = this.readinessCache.get(engine);
    if (!refresh && cached && Date.now() - cached.at < 2000) return structuredClone(cached.result);
    const read = this.inspectEngine(engine).then(observation => {
      const at = Date.now();
      const result = { ...observation, checkedAt: new Date(at).toISOString() };
      this.readinessCache.set(engine, { at, result });
      return result;
    }).finally(() => this.readinessReads.delete(engine));
    this.readinessReads.set(engine, read);
    return structuredClone(await read);
  }
  private async inspectEngine(engine:AgentEngine):Promise<EngineAvailability> {
      const original=PI_ONLY_ENGINES.find(item=>item.id===engine)!;
      const config=original.id==="pi"?undefined:this.options[original.id];
      if(!config&&original.id!=="pi")return {...original,status:"not_configured"};
      try{await this.options.beforeNativeExecution?.(original.id);}catch(error){return {...original,available:false,status:"unavailable",reason:error instanceof Error?error.message:'Native launch denied'};}
      if(!config)return {...original,status:"ready",modelCatalog:Boolean(this.options.pi.modelCatalog)};
      let version:string;
      try {
        const prepared=await this.command(config,["--version"],undefined,original.id),result=await exec(prepared.command,prepared.args,{env:prepared.env,timeout:5000,maxBuffer:8192});
        version=result.stdout.trim();
      } catch {return {...original,available:false,status:"unavailable",reason:"Native executable unavailable"};}
      if(engine==="antigravity"){
        if(version==="1.5.19")return this.antigravityReadiness({...original,version},config);
        return {...original,...(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version)?{version}:{}),status:'unsupported',reason:'Antigravity requires the verified CLI release 1.5.19'};
      }
      const supported=original.id==="grok" ? /\b1\.0\.46\b/.test(version) : original.id==="cursor" ? /^2026\.10\.01-e373342$/.test(version) : original.id==="codex" ? /^codex-cli 0\.(154\.0|156\.1|159\.1|163\.0|170\.0|177\.3)$/.test(version) : /\b2\.1\.280\b/.test(version);
      if(!supported)return {...original,version,available:false,status:"unsupported",reason:"Unsupported native CLI version; use the verified release"};
      try {
        const ready=await this.authentication(original.id as "codex"|"claude"|"cursor"|"grok",config);
        return {...original,version,available:ready,status:ready?"ready":"login_required",modelCatalog:original.id==="claude" || (original.id==="codex" && Boolean(this.options.legacyCodex?.modelCatalog)),authentication:ready?"configured" as const:"required" as const,reason:ready?undefined:"Native authentication required; configure this CLI on the User VM"};
      } catch {return {...original,version,available:false,status:"unverified",authentication:"unknown" as const,reason:"Native authentication status unavailable; inspect this CLI on the User VM"};}
  }
  private async antigravityReadiness(original:EngineAvailability,config:NativeCommand):Promise<EngineAvailability>{
    const cwd=this.options.workspaces.root;
    let release:(()=>void)|undefined,probe:NativeProcess|undefined;
    try{
      release=await this.admit(false);
      probe=new NativeProcess(config,acpArguments('antigravity'),cwd,true);
      const initialized=await initializeAcp(probe,5000);
      if(!compatibleAntigravity(initialized))return {...original,status:'unsupported',reason:'Unsupported Antigravity ACP session protocol'};
      const result=await probe.call('session/list',{cwd},5000);
      if(!Array.isArray(result?.sessions))throw new Error('Unexpected Antigravity session-list response');
      return {...original,available:true,status:'ready',modelCatalog:false,authentication:'configured',reason:undefined};
    }catch(error){
      if(antigravityAuthRequired(error))return {...original,status:'login_required',authentication:'required',reason:ANTIGRAVITY_LOGIN_REQUIRED};
      return {...original,status:'unverified',authentication:'unknown',reason:'Antigravity native authentication status unavailable'};
    }finally{try{await probe?.stop();}finally{release?.();}}
  }
  private async authentication(engine:"codex"|"claude"|"cursor"|"grok",config:NativeCommand):Promise<boolean> {
    if(engine==='grok'){
      const probe=new NativeProcess(config,acpArguments('grok'),process.cwd(),true);
      try{
        const initialized=await initializeAcp(probe,5000);
        if(initialized.protocolVersion!==1)throw new Error('Unsupported Grok ACP protocol');
        let params:Record<string,unknown>;try{params=acpAuthentication('grok',initialized,config);}catch{return false;}
        await probe.call('authenticate',params,5000);return true;
      }finally{await probe.stop();}
    }
    if(engine==="codex") {
      // Readiness is local credential configuration, not remote account hydration.
      // account/read can time out while this login and model/list remain usable.
      const prepared=await this.command(config,['login','status'],undefined,'codex');const loggedIn=await exec(prepared.command,prepared.args,{env:prepared.env,timeout:5000,maxBuffer:8192})
        .then(()=>true,error=>{if(error.code===1)return false;throw error;});
      if(loggedIn)return true;
      // A custom provider can intentionally require no OpenAI credentials.
      const command=await this.command(config,["app-server"],undefined,'codex'),probe=new NativeProcess({command:command.command,env:Object.fromEntries(Object.entries(command.env).filter((entry):entry is [string,string]=>entry[1]!==undefined))},command.args,this.options.managedCustody?.profile.cwd??process.cwd());
      try {
        await probe.call("initialize",{clientInfo:{name:"pi_coffee_readiness",version:"0.1.0"}},5000);
        probe.send({method:"initialized"});
        const result=await probe.call("account/read",{refreshToken:false},5000);
        return result.requiresOpenaiAuth===false || Boolean(result.account);
      } finally {await probe.stop();}
    }
    const args=[...(config.args??[]),...(engine==="cursor"?["status","--format","json"]:["auth","status","--json"])];
    const result=await exec(config.command,args,{env:nativeEnvironment(config.env),timeout:5000,maxBuffer:8192}).catch(error=>{
      if(error.code===1 && error.stdout)return {stdout:String(error.stdout)};throw error;
    });
    const status=JSON.parse(result.stdout);return engine==="cursor"?status.isAuthenticated===true:status.loggedIn===true;
  }
  async prepareTakeover(id:string,operation:TakeoverState,history:AgentHistory){
    await this.options.beforeNativeExecution?.(operation.to);
    const release=this.options.writerFence?.beginWriter(this.covered(operation.to)?'platform':'unmanaged-native');try{if(!this.covered(operation.to))await this.options.beforeUnmanagedNative?.();return await this.prepareTakeoverAdmitted(id,operation,history);}finally{release?.();}
  }
  private async prepareTakeoverAdmitted(id:string,operation:TakeoverState,history:AgentHistory){
    if(this.closing)throw new Error('Host is stopping');
    const controller=new AbortController();
    const task=await this.options.workspaces.lookup(id);if(!task)throw new Error('Unknown Task');
    const root=await this.options.workspaces.dataRoot(id),cwd=await this.options.workspaces.file(id,'');
    operation.title ||= history.entries.find(e=>e.kind==='user')?.text.slice(0,160);
    const paths=await prepareTakeoverRecords(root,operation,history);
    let candidate:AgentSession|undefined,nativeId=operation.id,committed=false,temporaryFactory:AgentSessionFactory|undefined;
    const bound=async(value:string)=>{nativeId=value;if(committed)await this.options.workspaces.setNativeBinding(id,{state:'bound',id:value});else await this.options.workspaces.updateTakeover(id,operation.id,{nativeId:value});};
    const rollback=async()=>{this.preparations.delete(controller);await candidate?.stop();await temporaryFactory?.close?.();};
    try{
      if(operation.to==='pi'){
        await bound(nativeId);candidate=await this.options.pi.create({sessionId:nativeId,workspaceSessionId:id});
      }else{
        if(!this.options.codex)throw new Error('Codex unavailable');
        if(this.hasCodexFactory()){temporaryFactory=await this.buildCodexFactory(id+'-'+operation.id,cwd,bound,()=>this.options.workspaces.runtimeEnvironment(id));candidate=await temporaryFactory.create({sessionId:operation.id});}
        else candidate=await new CodexSession({...this.options.codex,env:{...this.options.codex.env,...await this.options.workspaces.runtimeEnvironment(id)}},cwd,this.options.instructions).start(undefined,bound);
      }
      this.preparations.set(controller,candidate);if(this.closing)controller.abort();
      if(operation.to==='codex'){await candidate.setModel('codex','gpt-6.1-sol');await candidate.setThinkingLevel('medium');}
      await reconstruct(candidate,takeoverPrompt(paths,cwd),180_000,controller.signal);
      if(operation.title)await candidate.rename(operation.title).catch(()=>undefined);
      const previous=await priorHistory(root,operation);
      return {session:withPriorHistory(candidate,previous),commit:async()=>{
        if(this.closing)throw new Error('Host is stopping');
        await this.options.workspaces.commitTakeover(id,operation,{state:'bound',id:nativeId});committed=true;this.preparations.delete(controller);
        if(temporaryFactory)this.codexFactories.set(id+':'+operation.id,temporaryFactory);
      },rollback};
    }catch(error){await rollback().catch(()=>undefined);throw error;}
  }
  async prepareHandoff(id:string,source:AgentSession,signal:AbortSignal){
    const engine=(await this.options.workspaces.lookup(id))?.engine??'pi';await this.options.beforeNativeExecution?.(engine);
    const release=this.options.writerFence?.beginWriter(this.covered(engine)?'platform':'unmanaged-native');try{if(!this.covered(engine))await this.options.beforeUnmanagedNative?.();return await this.prepareHandoffAdmitted(id,source,signal);}finally{release?.();}
  }
  private async prepareHandoffAdmitted(id:string,source:AgentSession,signal:AbortSignal){
    if(this.closing||signal.aborted)throw new Error('Host is stopping');
    const task=await this.options.workspaces.lookup(id);
    if(!task||task.engine!=='codex'||!task.nativeBinding?.id||!this.hasCodexFactory())throw new Error('Codex Handoff requires the native App Server adapter');
    const sourceNativeId=task.nativeBinding.id,controller=new AbortController();
    const abort=()=>controller.abort();signal.addEventListener('abort',abort,{once:true});
    const operation:TakeoverState={purpose:'compaction',version:CODEX_HANDOFF_VERSION,sourceNativeId,id:randomUUID(),from:'codex',to:'codex',status:'preparing',at:new Date().toISOString()};
    let session:AgentSession|undefined,factory:AgentSessionFactory|undefined,nativeId='',committed=false,begun=false;
    const closeChild=async()=>{this.preparations.delete(controller);const child=session,owner=factory;session=undefined;factory=undefined;try{await child?.stop();}finally{await owner?.close?.();}};
    const rollback=async()=>{signal.removeEventListener('abort',abort);try{await closeChild();}finally{if(begun&&!committed)await this.options.workspaces.updateTakeover(id,operation.id,{status:'failed',error:'Handoff did not commit; original binding retained. Inspect records before retrying.'});}};
    const check=()=>{if(this.closing||controller.signal.aborted)throw new Error('Handoff stopped; original conversation retained');};
    const bind=async(value:string)=>{if(committed){if(value!==nativeId)await this.options.workspaces.rebindCodexThread(id,nativeId,value);}else await this.options.workspaces.updateTakeover(id,operation.id,{nativeId:value});nativeId=value;};
    const track=(child:AgentSession)=>{session=child;this.preparations.set(controller,child);check();return child;};
    try{
      await this.options.workspaces.beginTakeover(id,operation);begun=true;
      const models=await source.getModels(),plan=await source.runCommand?.('plan','status') as {mode?:string}|undefined;
      const goal=await source.runCommand?.('goal','');if(JSON.stringify(goal??null).length>16384)throw new Error('Native goal metadata exceeds the handoff bound');
      const root=await this.options.workspaces.dataRoot(id),paths=await prepareTakeoverRecords(root,operation,await source.getHistory());check();
      const settings={model:models.current??undefined,thinkingLevel:models.thinkingLevel,contextPreset:models.context?.preset};
      factory=await this.buildCodexFactory(id+'-handoff-summary-'+operation.id,task.cwd,bind,()=>this.options.workspaces.runtimeEnvironment(id),true);
      if(!factory.forkNative)throw new Error('Native Codex Handoff extraction unavailable');
      track(await factory.forkNative(sourceNativeId,{sessionId:randomUUID(),cwd:task.cwd,sourceCwd:task.cwd}));
      await applyForkSettings(session!,settings);
      const summary=await forkTurn(session!,handoffSummaryPrompt(paths.records,goal??null),HANDOFF_END,controller.signal);check();
      await writeFile(join(paths.dir,operation.id+'-handoff.md'),summary+'\n',{mode:0o600});
      await closeChild();check();
      factory=await this.buildCodexFactory(id+'-handoff-seed-'+operation.id,task.cwd,bind,()=>this.options.workspaces.runtimeEnvironment(id),true);
      track(await factory.create({sessionId:randomUUID()}));await applyForkSettings(session!,settings);
      await forkTurn(session!,handoffSeedPrompt(summary,paths.records,task.cwd),FORK_END,controller.signal);check();
      const seededId=nativeId;await closeChild();check();
      // Reopen with ordinary native policy only after the tool-free seed settled.
      factory=await this.buildCodexFactory(id+'-'+operation.id,task.cwd,bind,()=>this.options.workspaces.runtimeEnvironment(id));
      track(await factory.create({sessionId:seededId,requireExisting:true}));await applyForkSettings(session!,settings);
      if(models.speed&&session!.setSpeed)await session!.setSpeed(models.speed.mode);
      if(plan?.mode==='plan')await session!.runCommand?.('plan','on');
      const title=(await source.getState()).sessionName;if(title)await session!.rename(title);
      check();
      return {session:withPriorHistory(session!,()=>priorHistory(root,operation)),rollback,commit:async()=>{
        check();await this.options.workspaces.commitTakeover(id,operation,{state:'bound',id:nativeId});committed=true;
        this.codexFactories.set(id+':'+operation.id,factory!);this.generation.set(id,operation.id);
        this.preparations.delete(controller);signal.removeEventListener('abort',abort);
      }};
    }catch(error){await rollback().catch(()=>undefined);throw error;}
  }
  async prepareContextReset(id:string,operation:{id:string;expectedNativeId:string;title:string},settings:import('../agent-adapter.js').AgentModels){
    await this.options.beforeNativeExecution?.((await this.options.workspaces.lookup(id))?.engine??'pi');
    const task=await this.options.workspaces.lookup(id),release=this.options.writerFence?.beginWriter(this.covered(task?.engine??'pi')?'platform':'unmanaged-native');try{if(!this.covered(task?.engine??'pi'))await this.options.beforeUnmanagedNative?.();return await this.prepareContextResetAdmitted(id,operation,settings);}finally{release?.();}
  }
  private async prepareContextResetAdmitted(id:string,operation:{id:string;expectedNativeId:string;title:string},settings:import('../agent-adapter.js').AgentModels){
    const task=await this.options.workspaces.lookup(id);
    if(!task||task.workspaceKind!=='chat'||!this.contextResetEngines().includes(task.engine??'pi')||task.archived||task.contextReset?.id===operation.id||(task.nativeBinding?.id??id)!==operation.expectedNativeId)throw new Error('Chat context changed or reset unavailable; refresh before clearing');
    if(this.closing)throw new Error('Host is stopping');
    let nativeId:string=randomUUID(),committed=false;const controller=new AbortController();let session:AgentSession|undefined,temporaryFactory:AgentSessionFactory|undefined;
    const rollback=async()=>{this.preparations.delete(controller);await session?.stop();if(temporaryFactory)await temporaryFactory.close?.();else await this.options.pi.delete(nativeId);};
    try{
      if((task.engine??'pi')==='pi')session=await this.options.pi.resetNative!(operation.expectedNativeId,{sessionId:nativeId,cwd:task.cwd,workspaceSessionId:id});
      else{
        temporaryFactory=await this.buildCodexFactory(id+'-'+operation.id,task.cwd,async value=>{if(committed&&value!==nativeId)await this.options.workspaces.rebindCodexThread(id,nativeId,value);nativeId=value;},()=>this.options.workspaces.runtimeEnvironment(id));
        session=await temporaryFactory.create({sessionId:operation.id});
      }
      this.preparations.set(controller,session);if(this.closing||controller.signal.aborted)throw new Error('Host is stopping');
      await applyForkSettings(session,{model:settings.current??undefined,thinkingLevel:settings.thinkingLevel,contextPreset:settings.context?.preset});
      await session.rename(operation.title||'Chat');
      if((await session.getHistory()).entries.some(e=>e.kind==='user'||e.kind==='assistant'||e.kind==='tool'))throw new Error('Native context reset did not produce an empty conversation');
      return {session,commit:async()=>{if(this.closing||controller.signal.aborted)throw new Error('Host is stopping');await this.options.workspaces.commitContextReset(id,operation,nativeId);committed=true;if(temporaryFactory){this.codexFactories.set(id+':'+operation.id,temporaryFactory);this.generation.set(id,operation.id);}this.preparations.delete(controller);},rollback};
    }catch(error){await rollback().catch(()=>undefined);throw error;}
  }
  async create({sessionId}:{sessionId:string}):Promise<AgentSession> {
    checkPreparation();
    await this.options.beforeNativeExecution?.((await this.options.workspaces.lookup(sessionId))?.engine??'pi');
    const task=await this.options.workspaces.lookup(sessionId);
    const segment=task?.takeoverSegments?.at(-1);
    let session:AgentSession;try{session=await this.createNative(sessionId);}catch(error){this.readinessCache.delete(task?.engine??'pi');throw error;}
    const read=session.readRunEvidence?.bind(session);
    if(read){
      // The adapter may remain open when an out-of-band task binding changes.
      // Fence that connection before exposing evidence for the replacement task.
      const engine=task?.engine,cwd=task?.cwd,generation=segment?.id;
      session.readRunEvidence=async runId=>{
        const current=await this.options.workspaces.lookup(sessionId),evidence=await read(runId);
        const valid=current&&!current.cleanupStarted&&!current.workspaceRemoved&&current.engine===engine&&current.cwd===cwd&&current.takeoverSegments?.at(-1)?.id===generation&&current.nativeBinding?.id&&evidence.binding?.startsWith(`${engine}:${current.nativeBinding.id}:`);
        return valid?evidence:{supported:true,freshness:'unknown',state:'uncertain',runId,capabilities:evidence.capabilities,reason:'Live native binding changed; no run was adopted'};
      };
    }
    if(!segment)return session;
    try{return withPriorHistory(session,async()=>priorHistory(await this.options.workspaces.dataRoot(sessionId),segment));}
    catch(error){await session.stop();throw error;}
  }
  private async createNative(sessionId:string):Promise<AgentSession> {
    const task=await this.options.workspaces.lookup(sessionId);
    if(!this.options.writerFence)return this.createNativeAdmitted(sessionId);
    const release=this.options.writerFence.beginWriter(task&&this.covered(task.engine??'pi')?'native':'unmanaged-native');
    try{if(!task||!this.covered(task.engine??'pi'))await this.options.beforeUnmanagedNative?.();const session=await this.createNativeAdmitted(sessionId),stop=session.stop.bind(session);session.stop=async()=>{try{await stop();}finally{release();}};return session;}catch(error){release();throw error;}
  }
  private async createNativeAdmitted(sessionId:string):Promise<AgentSession> {
    const task=await this.options.workspaces.lookup(sessionId);
    if(task?.preparationId)await this.options.workspaces.assertPreparationReady(task);
    if(task?.fork&&task.fork.status!=='completed')throw new Error(task.fork.error??'Fork preparation is not complete');
    if(!task && this.options.legacyCodex && (await this.legacyListings()).some(s=>s.id===sessionId))return this.options.legacyCodex.create({sessionId});
    if(!task && !(await this.readFactory(this.options.pi,()=>this.options.pi.list())).some(s=>s.id===sessionId))throw new Error("Unknown Task; create a Task with an explicit Agent first");
    const engine=task?.engine??"pi";
    const desktop=task&&engine!=='codex'?await this.options.desktopForTask?.(sessionId):undefined;
    if(!task || engine==="pi")return this.options.pi.create({...(desktop?{desktop}:{}),sessionId:task?.nativeBinding?.id??sessionId,workspaceSessionId:sessionId,requireExisting:Boolean(task?.takeoverSegments?.length||task?.contextReset||task?.recoveryReceipt)});
    const readiness=await this.engineAvailability(engine);if(!readiness?.available)throw new Error(readiness?.reason??"Agent unavailable");
    const baseConfig=this.options[engine];if(!baseConfig)throw new Error("Agent not configured");
    const config={...baseConfig,env:{...baseConfig.env,...await this.options.workspaces.runtimeEnvironment(sessionId),...desktopEnvironment(desktop)}};
    const cwd=await this.options.workspaces.file(sessionId,"");
    if(task.nativeBinding?.state==="starting" && !task.nativeBinding.id)throw new Error("Native start was uncertain; inspect it before recovery. No prompt was replayed.");
    if(isAcpEngine(engine)){
      const settings=new NativeSettingsStore(join(await this.options.workspaces.dataRoot(sessionId),engine+'-settings.json'));
      const instructions=task.workspaceKind==='chat'?undefined:await this.options.instructions?.(engine==='antigravity'?sessionId:undefined);
      const session=new AcpSession(engine,config,cwd,task.nativeBinding,binding=>this.options.workspaces.setNativeBinding(sessionId,binding),settings,instructions);
      try{return await session.start();}catch(error){await session.stop();throw error;}
    }
    if(engine==="claude"){
      if(!task.nativeBinding){task.nativeBinding={state:"prepared",requestedId:randomUUID()};await this.options.workspaces.setNativeBinding(sessionId,task.nativeBinding);}
      const extraDirs=task.taskRoot?[await this.options.workspaces.dataRoot(sessionId)]:[];
      const session=new ClaudeSession(config,cwd,task.nativeBinding!,binding=>this.options.workspaces.setNativeBinding(sessionId,binding),extraDirs,[await this.options.instructions?.(),await this.options.workspaces.forkInstructionForCwd(cwd)].filter(Boolean).join('\n'),false,new NativeSettingsStore(join(await this.options.workspaces.dataRoot(sessionId),'claude-settings.json')));
      try{return await session.start();}catch(error){await session.stop();throw error;}
    }
    this.generation.set(sessionId,task.takeoverSegments?.at(-1)?.id??task.contextReset?.id??'original');
    const nativeId=task.nativeBinding?.id;
    if(!nativeId)await this.options.workspaces.setNativeBinding(sessionId,{state:"starting"});
    const advanced=await this.codexFactory(sessionId,cwd);
    if(advanced)return advanced.create({sessionId:nativeId ?? sessionId,requireExisting:Boolean(nativeId)});
    const session=new CodexSession(config,cwd,this.options.instructions&&task.workspaceKind!=='chat'?()=>this.options.instructions!(sessionId):undefined);
    try{return await session.start(nativeId,id=>this.options.workspaces.setNativeBinding(sessionId,{state:"bound",id}));}
    catch(error){await session.stop();throw error;}
  }
  async list() {const release=this.options.codexSummary||this.options.codexListings?await this.admit(false):undefined;try{return await this.listAdmitted();}finally{release?.();}}
  private async listAdmitted() {
    const state=await this.options.workspaces.list();
    const piListings=await this.readFactory(this.options.pi,()=>this.options.pi.list()),metadata=this.options.legacyCodex instanceof BuiltinCodexFactory?this.options.legacyCodex:undefined;
    const native=state.conversations.filter(c=>c.engine && (c.engine!=="pi"||c.takeoverSegments?.length||c.contextReset||c.fork||c.nativeBinding?.id&&c.nativeBinding.id!==c.id));
    const ids=new Set(native.map(c=>c.id));
    for(const c of state.conversations){for(const nativeId of c.retainedNativeIds??[])ids.add(nativeId);if(c.takeover?.nativeId)ids.add(c.takeover.nativeId);for(const segment of c.takeoverSegments??[])if(segment.nativeId)ids.add(segment.nativeId);if((c.takeoverSegments?.length||c.contextReset||c.nativeBinding?.id!==c.id)&&c.nativeBinding?.id)ids.add(c.nativeBinding.id);}
    const summarize=async(c:typeof native[number])=>{
      const readable=!c.workspaceRemoved&&!c.cleanupStarted&&(!c.creationState||c.creationState==='ready');
      const known=!readable?undefined:c.engine==="codex" && c.nativeBinding?.id && this.options.codexSummary
        ? await this.options.codexSummary(await this.options.workspaces.file(c.id,""),c.nativeBinding.id).catch(()=>undefined)
        : c.engine==="codex" && c.nativeBinding?.id && this.options.codexListings
        ? (await this.options.codexListings(await this.options.workspaces.file(c.id,"")).catch(()=>[])).find(s=>s.id===c.nativeBinding!.id)
        : c.engine==='codex'&&c.nativeBinding?.id&&metadata
          ? await this.withFactory(metadata,()=>metadata.summaryForCwd(c.cwd,c.nativeBinding!.id!)).catch(()=>undefined)
          : c.engine==='pi'?piListings.find(s=>s.id===(c.nativeBinding?.id??c.id)):undefined;
      const preferences=c.engine==="claude"&&readable?await new NativeSettingsStore(join(c.taskRoot??join(c.cwd,".pi-coffee"),"claude-settings.json")).load().catch(()=>({name:undefined})):undefined;
      return {...(preferences?.name?{name:preferences.name}:{}),createdAt:c.createdAt,updatedAt:c.createdAt,messageCount:c.takeoverSegments?.length?1:0,preview:c.engine==="codex"?"Codex Task":c.engine==="pi"?"Pi Task":c.engine==="cursor"?"Cursor Task":c.engine==="grok"?"Grok Build Task":c.engine==="antigravity"?"Antigravity Task":"Claude Code Task",...(c.fork?{name:c.fork.title,preview:c.fork.title}:{}),...known,...(c.takeoverTitle?{preview:c.takeoverTitle}:{}),...(c.contextReset?.title&&!known?.name?{name:c.contextReset.title}:{}),id:c.id,engine:c.engine};
    };
    // Registry coalescing bounds whole-list refreshes; this bounds reads inside one list.
    const summaries:Awaited<ReturnType<typeof summarize>>[]=new Array(native.length);
    let next=0;
    await Promise.all(Array.from({length:Math.min(4,native.length)},async()=>{
      while(next<native.length){const index=next++;summaries[index]=await summarize(native[index]);}
    }));
    return [...(await this.legacyListings() ?? []).filter(s=>!ids.has(s.id)).map(s=>({...s,engine:"codex" as const})),...piListings.filter(c=>!ids.has(c.id)).map(row=>{const task=state.conversations.find(c=>c.id===row.id);return task?.fork?{...row,name:row.name||task.fork.title,preview:row.preview||task.fork.title}:row;}),...summaries];
  }
  async delete(id:string) {
    const release=this.options.writerFence?.beginWriter('platform');try{return await this.deleteAdmitted(id);}finally{release?.();}
  }
  private async deleteAdmitted(id:string){
    const task=await this.options.workspaces.lookup(id);
    if(task?.takeoverSegments?.length||task?.contextReset)throw new Error("Retained native history exists; archive this Task instead");
    if(task?.engine && task.engine!=="pi")throw new Error("Native history is retained; complete native cleanup is not supported");
    return this.withFactory(this.options.pi,()=>this.options.pi.delete(task?.nativeBinding?.id??id));
  }
}
