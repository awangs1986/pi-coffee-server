import type {DesktopBridge} from '../../../packages/desktop-runner/bridge.js';
import type {Workspaces} from '../workspaces.js';
import type {RunnerManager} from '../runners.js';

type Sources={workspaces:Workspaces;runners?:RunnerManager;sshme?:RunnerManager};

/** Resolve the target from the admission receipt before the native prompt starts.
 * A prompt, model tool argument or window title never designates an SSH endpoint. */
export function remoteGuidance(scope:string,sources:Sources,desktop?:DesktopBridge){
  return async(id:string,text:string,requestId?:string)=>{
    const task=await sources.workspaces.lookup(id);
    const explicit=await sources.sshme?.assistance(id,text,requestId);
    let attached=(await desktop?.status(scope,id))?.purpose;
    // A confirmed SSHME request takes precedence for this task run. A later
    // ordinary Work turn cannot borrow that grant for the test computer.
    const testing=!explicit&&task?.workspaceKind==='project'&&attached!=='standalone'
      ?await sources.runners?.guidance():undefined;
    if(!desktop?.enabled){
      return explicit?{revision:'sshme',text:'SSH is for commands and files. Desktop Runner is disabled. Ask the operator to enable it for GUI tasks.'}:testing;
    }
    const target=explicit?.target??(testing?.text?await sources.runners?.desktopTarget():undefined);
    if(attached&&(target&&target.purpose!==attached||attached==='sshme'&&!explicit&&task?.workspaceKind==='project')){
      desktop.stop(scope,id);
      attached=undefined;
    }
    if(!attached||target)desktop.select(scope,id,target);
    if(!target&&!testing?.text&&!attached)return;
    const purpose=target?.purpose??attached;
    const prefix=(task?.engine??'pi')==='pi'?'coffee_desktop_':'coffee_desktop.';
    const instruction=target&&!target.windows?'Desktop sharing requires the Windows assistant.':
      purpose?'For GUI on this '+purpose+' target use '+prefix+'inspect first. Windows pairs and starts its assistant on inspect, even if unpaired. Select the intended app with window. Resolve ambiguity using the returned ids. Set requestControl for edits. Check the result before continuing.':'';
    return {revision:JSON.stringify([testing?.revision,purpose,target?.revision]),text:[testing?.text,instruction&&instruction+
      ' SSH is for commands and files only. Never use shell input or replay uncertain actions.'].filter(Boolean).join('\n')};
  };
}
