import {createServer,type Server} from 'node:https';
import {createServer as localServer,type Server as HttpServer} from 'node:http';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFile,rename,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {isIPv4} from 'node:net';
import {WebSocketServer,WebSocket} from 'ws';
import {identity} from './identity.js';

type Device={id:string;scope:string;name:string;fingerprint:string};
type Purpose='standalone'|'testing'|'sshme';
type Match=(marker:string)=>Promise<()=>Promise<boolean>>;
type Socket={marker?:string;ws:WebSocket;device:Device;window:string;maxAccess:'control'|'view';epoch:string;last:number;
  stopping?:{grant:string;finish:(ack:boolean)=>void}};
type Lease={purpose:Purpose;engine:string;accept?:(ok:boolean)=>void;link:Socket;scope:string;task:string;access:'control'|'view';id:string;token:string;expires:number;ready:boolean;readyBy:number;
  current:()=>Promise<boolean>;pending?:{id:string;image?:{mimeType:string;data:string};done:(v:Result)=>void}};
type Result={status:string;[k:string]:unknown};
type Options={root:string;bind:string;port:number};
type Request={action:string;purpose?:string;runnerId?:string;device?:string;conversationId?:string;access?:string;grant?:string;epoch?:string};
const secret=()=>randomBytes(32).toString('base64url');
const validText=(v:unknown,n:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=n&&!/[\x00-\x1f]/.test(v);
const key=(owner:string,id:string)=>JSON.stringify([owner,id]);

/** Each device initiates one authenticated connection. A grant is not transferable to a new socket. */
export class DesktopBridge {
  private tls?:Awaited<ReturnType<typeof identity>>;
  private api?:Server;
  private local?:HttpServer;
  private readonly sockets=new WebSocketServer({noServer:true,maxPayload:16384,perMessageDeflate:false});
  private readonly codes=new Map<string,{scope:string;until:number}>();
  private readonly devices=new Map<string,Device>();
  private readonly links=new Map<string,Socket>();
  private readonly grants=new Map<string,Lease>();
  private ticker?:NodeJS.Timeout;
  private writes=Promise.resolve();
  constructor(private readonly config:Options){}
  get enabled(){return !!this.ticker&&!!this.api?.listening&&!!this.local?.listening;}
  get port(){const a=this.api?.address();return a&&typeof a!=='string'?a.port:0;}

  async start(){
    const {bind,port,root}=this.config;
    // Dedicated private listener. Never fall back to a wildcard bind.
    if(!isIPv4(bind)||! /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2[0-9]|3[01])\.)/.test(bind))throw Error('Private desktop address required');
    this.tls=await identity(root);
    const stored=await readFile(join(root,'devices.json'),'utf8').catch(e=>{if(e.code!=='ENOENT')throw e;return '[]';});
    for(const d of JSON.parse(stored) as Device[])this.devices.set(d.id,d);
    const {cert,key:privateKey}=this.tls;
    const api=this.api=createServer({key:privateKey,cert,ca:cert,minVersion:'TLSv1.3',requestCert:true,
      // The pairing endpoint has no client certificate yet. /device checks
      // both TLS validation and the exact enrolled certificate before upgrade.
      rejectUnauthorized:false,handshakeTimeout:5000,requestTimeout:8000},(req,res)=>{
      this.image(req,res);
    });
    api.maxConnections=48;
    api.on('upgrade',(req,socket,head)=>{
      const peer=req.socket as import('node:tls').TLSSocket;
      if(req.headers.origin||!['/pair','/device'].includes(req.url!))return socket.destroy();
      const paired=req.url==='/device';
      const cert=peer.getPeerCertificate();
      const device=paired&&peer.authorized&&cert?.fingerprint256?
        [...this.devices.values()].find(d=>d.fingerprint===cert.fingerprint256):undefined;
      if(paired&&!device)return socket.destroy();
      this.sockets.handleUpgrade(req,socket,head,ws=>{
        ws.on('error',()=>ws.terminate());
        const deadline=setTimeout(()=>ws.terminate(),10000);
        ws.once('close',()=>clearTimeout(deadline));
        ws.once('message',(raw,binary)=>{
          clearTimeout(deadline);
          if(binary||!Buffer.isBuffer(raw)||raw.length>4096)return ws.terminate();
          try{
            const hello=JSON.parse(raw.toString());
            if(hello.v!==2)throw Error();
            if(device)this.attach(device,ws,hello);
            else void this.enroll(ws,hello).catch(()=>ws.close(1008,'Pairing refused'));
          }catch{ws.close(1008,'Invalid hello');}
        });
      });
    });
    const local=this.local=localServer((req,res)=>{
      res.setHeader('content-type','application/json');
      const lease=[...this.grants.values()].find(g=>!g.accept&&req.headers.authorization==='Bearer '+g.token);
      if(req.method!=='POST'||req.url!=='/desktop'||!lease){res.writeHead(403);res.end('{}');return;}
      req.on('error',()=>{});
      let body='';
      req.setEncoding('utf8');
      req.on('data',chunk=>{body+=chunk;if(body.length>32768)req.destroy();});
      req.on('end',()=>{
        void (async()=>{
          const {tool,args}=JSON.parse(body);
          if(res.destroyed||!await lease.current()||this.grants.get(key(lease.scope,lease.task))!==lease||lease.expires<=Date.now()){
            void this.revoke(lease);throw Error();
          }
          if(tool==='registered'&&lease.engine!=='codex'){
            const expected=lease.access==='control'?['inspect','run']:['inspect'];
            if(JSON.stringify(args)!==JSON.stringify(expected)||(!lease.ready&&Date.now()>=lease.readyBy))throw Error();
            lease.ready=true;
            res.end('{"status":"ready"}');return;
          }
          if(!['run','inspect'].includes(tool))throw Error();
          const result=await this.request(lease,tool,args,res);
          res.end(JSON.stringify(result));
        })().catch(()=>{res.writeHead(409);res.end('{"status":"refused"}');});
      });
    });
    try{
      await new Promise<void>((ok,fail)=>api.once('error',fail).listen(port,bind,()=>{api.off('error',fail);ok();}));
      await new Promise<void>((ok,fail)=>local.once('error',fail).listen(0,'127.0.0.1',()=>{local.off('error',fail);ok();}));
    }catch(e){await this.close();throw e;}
    this.ticker=setInterval(()=>this.sweep(),1000);
    this.ticker.unref();
  }

  private image(req:import('node:http').IncomingMessage,res:import('node:http').ServerResponse){
    const peer=req.socket as import('node:tls').TLSSocket;
    const id=req.url?.match(/^\/evidence\/([a-f0-9-]{36})$/)?.[1];
    const g=id&&[...this.grants.values()].find(g=>g.pending?.id===id);
    const mimeType=req.headers['content-type'],limit=Number(req.headers['content-length']);
    if(req.method!=='POST'||req.headers.origin||!g||!g.pending||g.pending.image||!peer.authorized||
      peer.getPeerCertificate()?.fingerprint256!==g.link.device.fingerprint||!Number.isInteger(limit)||limit<8||limit>262144||
      (mimeType!=='image/jpeg'&&mimeType!=='image/png')){
      res.writeHead(403);res.end();return;
    }
    const pending=g.pending,chunks:Buffer[]=[];
    req.on('error',()=>{});
    req.on('data',(b:Buffer)=>chunks.push(b));
    req.on('end',()=>{
      const data=Buffer.concat(chunks);
      if(g.pending!==pending||pending.image||data.length!==limit||g.expires<=Date.now()||
        (mimeType==='image/jpeg'?data.readUInt16BE(0)!==0xffd8:data.readUInt32BE(0)!==0x89504e47)){
        res.writeHead(409);res.end();return;
      }
      pending.image={mimeType,data:data.toString('base64')};
      res.writeHead(204);res.end();
    });
  }

  private persist(change:(devices:Map<string,Device>)=>void){
    const work=this.writes.then(async()=>{
      const devices=new Map(this.devices);
      change(devices);
      const path=join(this.config.root,'devices.json'),temp=path+'.'+randomUUID();
      await writeFile(temp,JSON.stringify([...devices.values()]),{flag:'wx',mode:0o600});
      await rename(temp,path);
      this.devices.clear();
      for(const [id,device] of devices)this.devices.set(id,device);
    });
    this.writes=work.catch(()=>{});
    return work;
  }
  private async enroll(ws:WebSocket,hello:{code:string;name:string;publicKey:string}){
    const ticket=this.codes.get(hello.code);
    if(!ticket||ticket.until<Date.now()||!validText(hello.name,64)||typeof hello.publicKey!=='string'||hello.publicKey.length>1024)throw Error();
    this.codes.delete(hello.code);
    const id=randomUUID();
    const cert=await this.tls!.issue(hello.publicKey,id);
    if(ws.readyState!==WebSocket.OPEN)throw Error();
    await this.persist(devices=>{
      if([...devices.values()].filter(d=>d.scope===ticket.scope).length>=16)throw Error();
      devices.set(id,{id,name:hello.name,scope:ticket.scope,fingerprint:cert.fingerprint});
    });
    ws.send(JSON.stringify({type:'paired',id,certificate:cert.pem}));
    ws.close();
  }
  private attach(device:Device,ws:WebSocket,hello:{window:string;maxAccess:string;marker?:string}){
    if(this.devices.get(device.id)!==device||!validText(hello.window,160))throw Error();
    const old=this.links.get(device.id);
    if(old)this.drop(old);
    const link:Socket={device,ws,marker:typeof hello.marker==='string'&&/^[a-f0-9-]{36}$/.test(hello.marker)?hello.marker:undefined,window:hello.window,maxAccess:hello.maxAccess==='control'?'control':'view',
      epoch:randomUUID(),last:Date.now()};
    this.links.set(device.id,link);
    ws.on('pong',()=>{link.last=Date.now();});
    ws.once('close',()=>this.drop(link));
    ws.on('message',(raw,binary)=>{
      try{
        if(binary)throw Error();
        const m=JSON.parse(raw.toString());
        if(m.epoch!==link.epoch)return;
        if(m.type==='stopped'&&link.stopping&&m.grant===link.stopping.grant){
          link.stopping.finish(true);return;
        }
        const lease=[...this.grants.values()].find(g=>g.link===link&&g.id===m.grant);
        if(!lease)return;
        if(m.type==='granted'){lease.accept?.(true);return;}
        if(m.type==='stopped'){void this.revoke(lease,true);return;}
        if(m.type!=='result'||!lease.pending||m.id!==lease.pending.id)return;
        if(!validText(m.result?.status,48))throw Error();
        delete m.result.image;
        lease.pending.done({...m.result,image:lease.pending.image});
      }catch{this.drop(link);}
    });
    ws.send(JSON.stringify({type:'ready',epoch:link.epoch}));
  }
  private drop(link:Socket){
    if(this.links.get(link.device.id)!==link)return;
    this.links.delete(link.device.id);
    link.stopping?.finish(false);
    for(const g of this.grants.values())if(g.link===link)this.revoke(g);
    link.ws.terminate();
  }
  private async revoke(g:Lease,alreadyStopped=false):Promise<boolean>{
    if(this.grants.get(key(g.scope,g.task))!==g)return false;
    this.grants.delete(key(g.scope,g.task));
    g.accept?.(false);
    g.pending?.done({status:'effect_unknown',reason:'desktop_stopped'});
    const link=g.link;
    if(alreadyStopped)return true;
    if(this.links.get(link.device.id)!==link||link.ws.readyState!==WebSocket.OPEN)return false;
    // Invalidate the credential synchronously. Do not hand the window to a
    // second task while the companion is still cancelling the first one.
    return new Promise<boolean>(resolve=>{
      const timer=setTimeout(()=>this.drop(link),2000);
      link.stopping={grant:g.id,finish:ack=>{
        clearTimeout(timer);delete link.stopping;resolve(ack);
      }};
      link.ws.send(JSON.stringify({type:'stop',grant:g.id,epoch:link.epoch}));
    });
  }
  private sweep(){
    const now=Date.now();
    for(const [code,t] of this.codes)if(t.until<=now)this.codes.delete(code);
    for(const g of this.grants.values())if(g.expires<=now||!g.ready&&g.readyBy<=now)this.revoke(g);
    for(const link of this.links.values()){
      if(now-link.last>15000)this.drop(link);
      else if(now-link.last>=5000&&link.ws.readyState===WebSocket.OPEN)link.ws.ping();
    }
  }
  private request(g:Lease,tool:string,args:unknown,res:import('node:http').ServerResponse){
    if(res.destroyed||!g.ready||this.grants.get(key(g.scope,g.task))!==g||Date.now()>=g.expires||g.link.ws.readyState!==WebSocket.OPEN||
       g.pending||tool==='run'&&g.access!=='control')return Promise.resolve({status:'refused'});
    return new Promise<Result>(resolve=>{
      const id=randomUUID();
      const sentAt=performance.now();
      const timeout=setTimeout(()=>this.revoke(g),18000);
      const cancel=()=>this.revoke(g);
      res.once('close',cancel);
      g.pending={id,done:result=>{
        delete g.pending;
        clearTimeout(timeout);
        res.off('close',cancel);
        const elapsed=Math.round(performance.now()-sentAt);
        const timing=result.timing as Record<string,unknown>|undefined;
        const device=timing?.deviceMs;
        if(typeof device==='number'&&Number.isFinite(device)&&device>=0){
          result.timing={...timing,roundTripMs:elapsed,transportAndUploadMs:elapsed>=device?elapsed-device:null,
            inferenceMs:null,feedbackMs:null};
        }
        resolve({...result,id});
      }};
      g.link.ws.send(JSON.stringify({type:'call',epoch:g.link.epoch,grant:g.id,id,tool,args}));
    });
  }
  stop(scope:string,task:string){
    const lease=this.grants.get(key(scope,task));
    if(lease)this.revoke(lease);
  }
  async status(scope:string,task:string){
    const g=this.grants.get(key(scope,task));
    if(g){
      if(g.expires<=Date.now()||!await g.current().catch(()=>false)||this.grants.get(key(scope,task))!==g){
        void this.revoke(g);
        return {state:'expired'} as const;
      }
      return {state:g.accept||!g.ready?'preparing':g.access,purpose:g.purpose} as const;
    }
    const devices=[...this.devices.values()].filter(d=>d.scope===scope);
    return {state:!this.enabled?'disabled':!devices.length?'unpaired':devices.some(d=>this.links.has(d.id))?'disconnected':'offline'} as const;
  }
  context(scope:string,task:string){
    const g=this.grants.get(key(scope,task)),a=this.local?.address();
    if(!g||g.accept||g.expires<=Date.now()||!a||typeof a==='string')return undefined;
    return {url:'http://127.0.0.1:'+a.port+'/desktop',token:g.token,access:g.access,
      reportToolsReady:(ok:boolean)=>{
        if(this.grants.get(key(scope,task))!==g)return;
        if(!ok||g.expires<=Date.now()||!g.ready&&g.readyBy<=Date.now()){void this.revoke(g);return;}
        g.ready=true;
      }};
  }
  async handle(scope:string,body:Request,current:()=>Promise<boolean>=async()=>false,match?:Match,engine='codex'){
    if(!this.enabled)throw Error('桌面连接未启用，请检查 Host 内网监听配置');
    const {action,conversationId:task,device:id}=body;
    const d=id&&this.devices.get(id);
    const link=id&&this.links.get(id);
    const g=task&&this.grants.get(key(scope,task));
    if(action==='list'){
      const devices=[...this.devices.values()].filter(x=>x.scope===scope).map(x=>{
        const target=this.links.get(x.id);
        return {id:x.id,name:x.name,online:!!target,epoch:target?.epoch,window:target?.window,maxAccess:target?.maxAccess,
          busy:!!target&&(!!target.stopping||[...this.grants.values()].some(l=>l.link===target))};
      });
      return {enabled:true,devices,active:g?{id:g.id,device:g.link.device.id,access:g.access,expires:g.expires,ready:g.ready}:null};
    }
    if(action==='pair'){
      for(const [code,t] of this.codes)if(t.scope===scope)this.codes.delete(code);
      const code=randomBytes(18).toString('base64url'),until=Date.now()+300000;
      this.codes.set(code,{scope,until});
      return {code,until,fingerprint:this.tls!.fingerprint,port:this.port,bind:this.config.bind};
    }
    if(action==='forget'&&d&&d.scope===scope){
      await this.persist(devices=>{devices.delete(d.id);});
      const target=this.links.get(d.id);
      if(target)this.drop(target);
      return {ok:true};
    }
    if(!validText(task,128))throw Error('请选择对话');
    if(action==='stop'){
      const confirmed=!!g&&g.id===body.grant&&await this.revoke(g);
      return {ok:true,confirmed};
    }
    if(action==='renew'&&g&&g.id===body.grant&&g.expires>Date.now()){
      if(!await g.current()||this.grants.get(key(scope,task))!==g||g.expires<=Date.now()){
        void this.revoke(g);throw Error('桌面授权失效');
      }
      g.expires=Date.now()+15000;
      g.link.ws.send(JSON.stringify({type:'renew',grant:g.id,epoch:g.link.epoch}));
      return {ok:true,ready:g.ready};
    }
    if(action!=='connect'||!d||d.scope!==scope||!link||!['view','control'].includes(body.access!))throw Error('桌面设备不可用');
    if(body.epoch!==link.epoch)throw Error('共享窗口已改变，请刷新设备后重新确认');
    if(body.access==='control'&&link.maxAccess!=='control')throw Error('设备仅允许查看');
    const purpose=body.purpose??'standalone';
    if(purpose!=='standalone'&&purpose!=='testing'&&purpose!=='sshme')throw Error('未知桌面目标');
    if(purpose!=='standalone'){
      if(!match||!link.marker)throw Error('无法确认同机，请在同一 Windows 用户下运行新版桌面助手');
      const unchanged=await match(link.marker),taskCurrent=current;
      current=async()=>await taskCurrent()&&await unchanged();
    }else if(body.runnerId!==undefined)throw Error('请确认桌面用途');
    if(!await current()||this.links.get(d.id)!==link||link.ws.readyState!==WebSocket.OPEN)throw Error('桌面或对话已改变');
    if(link.stopping||this.grants.has(key(scope,task))||[...this.grants.values()].some(l=>l.link===link))throw Error('已有对话连接，请先停止');
    const lease:Lease={scope,task,link,purpose,engine,access:body.access==='control'?'control':'view',id:randomUUID(),expires:Date.now()+15000,
      ready:false,readyBy:Date.now()+30000,token:secret(),current};
    this.grants.set(key(scope,task),lease);
    const accepted=await new Promise<boolean>(resolve=>{
      const timer=setTimeout(()=>this.revoke(lease),4000);
      lease.accept=ok=>{clearTimeout(timer);delete lease.accept;resolve(ok);};
      link.ws.send(JSON.stringify({type:'grant',grant:lease.id,epoch:link.epoch,access:lease.access}));
    });
    if(!accepted||this.grants.get(key(scope,task))!==lease)throw Error('设备未确认桌面授权，请刷新后重试');
    if(!await current().catch(()=>false)||this.grants.get(key(scope,task))!==lease){
      void this.revoke(lease);throw Error('共享窗口或远程连接已改变');
    }
    return {id:lease.id,device:d.id,access:lease.access,expires:lease.expires,ready:false};
  }

  async close(){
    clearInterval(this.ticker);this.ticker=undefined;
    for(const link of this.links.values())this.drop(link);
    for(const ws of this.sockets.clients)ws.terminate();
    this.codes.clear();
    await this.writes;
    await Promise.all([this.api,this.local].map(s=>s?.listening?new Promise<void>(ok=>{s.close(()=>ok());s.closeAllConnections();}):undefined));
  }
}
