/** Local geometry and deployment preference only. No paths, devices, PINs or credentials. */
export const LAYOUT_KEY='xdev.workspace-layout.v1';
export type ConnectionMode='usb'|'wifi';
export type WorkspaceLayout={
  explorerWidth:number; deviceWidth:number; outputHeight:number;
  explorerOpen:boolean; deviceOpen:boolean; outputOpen:boolean;
  connection:ConnectionMode;
};
export type LayoutDimension='explorerWidth'|'deviceWidth'|'outputHeight';
export const layoutBounds:Record<LayoutDimension,readonly [number,number]>={
  explorerWidth:[170,420],deviceWidth:[190,460],outputHeight:[110,550],
};
export const defaultWorkspaceLayout=():WorkspaceLayout=>({
  explorerWidth:228,deviceWidth:280,outputHeight:220,
  explorerOpen:true,deviceOpen:false,outputOpen:false,connection:'usb',
});
export function clampDimension(key:LayoutDimension,value:number):number {
  const [min,max]=layoutBounds[key];
  return Number.isFinite(value)?Math.min(max,Math.max(min,Math.round(value))):defaultWorkspaceLayout()[key];
}
function validLayout(value:unknown):WorkspaceLayout|null {
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const v=value as Record<string,unknown>;
  if(Object.keys(v).length!==7)return null;
  for(const key of Object.keys(layoutBounds) as LayoutDimension[]){
    const n=v[key];if(typeof n!=='number'||n!==clampDimension(key,n))return null;
  }
  if(typeof v.explorerOpen!=='boolean'||typeof v.deviceOpen!=='boolean'||typeof v.outputOpen!=='boolean'||(v.connection!=='usb'&&v.connection!=='wifi'))return null;
  return {explorerWidth:v.explorerWidth as number,deviceWidth:v.deviceWidth as number,outputHeight:v.outputHeight as number,
    explorerOpen:v.explorerOpen,deviceOpen:v.deviceOpen,outputOpen:v.outputOpen,connection:v.connection};
}
export function loadWorkspaceLayout(storage?:Pick<Storage,'getItem'>):WorkspaceLayout {
  try {const raw=(storage??window.localStorage).getItem(LAYOUT_KEY);if(raw&&raw.length<=1024){const layout=validLayout(JSON.parse(raw));if(layout)return layout;}}catch{/* Unavailable or corrupt storage uses safe defaults. */}
  return defaultWorkspaceLayout();
}
export function saveWorkspaceLayout(value:WorkspaceLayout,storage?:Pick<Storage,'setItem'>):boolean {
  const clean=validLayout(value);if(!clean)return false;
  try{(storage??window.localStorage).setItem(LAYOUT_KEY,JSON.stringify(clean));return true;}catch{return false;}
}
