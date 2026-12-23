export type Appearance={density:'comfortable'|'compact';accent:'ice'|'blue'|'violet'|'graphite'|'teal';navigationLabels:boolean};
export const APPEARANCE_KEY='xdev.appearance.v1';
export const defaultAppearance=():Appearance=>({density:'comfortable',accent:'ice',navigationLabels:false});
export function parseAppearance(value:unknown):Appearance|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const v=value as Record<string,unknown>;
 if((v.density!=='comfortable'&&v.density!=='compact')||(v.accent!=='ice'&&v.accent!=='blue'&&v.accent!=='violet'&&v.accent!=='graphite'&&v.accent!=='teal')||typeof v.navigationLabels!=='boolean')return null;
 return {density:v.density,accent:v.accent,navigationLabels:v.navigationLabels};
}
export function loadAppearance(storage?:Pick<Storage,'getItem'>):Appearance{
 try{const raw=(storage??window.localStorage).getItem(APPEARANCE_KEY);if(raw&&raw.length<=256)return parseAppearance(JSON.parse(raw))??defaultAppearance();}catch{/* Safe defaults. */}
 return defaultAppearance();
}
export function saveAppearance(value:Appearance,storage?:Pick<Storage,'setItem'>):boolean{
 const valid=parseAppearance(value);if(!valid)return false;
 try{(storage??window.localStorage).setItem(APPEARANCE_KEY,JSON.stringify(valid));return true;}catch{return false;}
}
