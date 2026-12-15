import {createRequire} from 'node:module';

const manifest=createRequire(import.meta.url)('./package.json');
export const desktopVersion:string=manifest.version;
export function desktopRelease(enabled:boolean){
  return {
    name:'@pi-coffee/desktop-runner',state:enabled?'selected':'disabled',
    installedVersion:desktopVersion,...(enabled?{effectiveVersion:desktopVersion}:{})
  } as const;
}
