/** Bounded, local presentation and editor preferences; no credentials or arbitrary commands. */
export const STUDIO_KEY='xdev.studio.v1';
export const shortcutCatalog=[
 ['commands','Command center','Ctrl+Shift+P'],['settings','Open Settings','Ctrl+,'],
 ['open','Open project folder','Ctrl+O'],['new','Create project','Ctrl+Shift+N'],
 ['scratch','New scratch file','Ctrl+N'],['find','Quick open file','Ctrl+P'],
 ['search','Search project','Ctrl+Shift+F'],['save','Save file','Ctrl+S'],
 ['format','Format document','Shift+Alt+F'],['definition','Go to Swift definition','F12'],
 ['explorer','Toggle explorer','Ctrl+B'],['terminal','Toggle terminal','Ctrl+Shift+J'],
 ['device','Toggle device preview','Ctrl+Shift+D'],
] as const;
export type ShortcutId=typeof shortcutCatalog[number][0];
export type StudioSettings={
 secondaryNav:boolean; fullToolbar:boolean; panelControls:boolean; statusBar:boolean;
 lineHeight:number; ligatures:boolean; smoothScroll:boolean; whitespace:'selection'|'none'|'boundary'|'all'; cursor:'line'|'block'|'underline';
 shortcuts:Record<ShortcutId,string>;
};
export const defaultShortcuts=()=>Object.fromEntries(shortcutCatalog.map(([id,,key])=>[id,key])) as StudioSettings['shortcuts'];
export const defaultStudio=():StudioSettings=>({secondaryNav:false,fullToolbar:false,panelControls:true,statusBar:true,lineHeight:24,ligatures:true,smoothScroll:true,whitespace:'selection',cursor:'line',shortcuts:defaultShortcuts()});
export const shortcutOptions=(id:ShortcutId)=>[defaultShortcuts()[id],...Array.from({length:12},(_,i)=>'Ctrl+Shift+F'+(i+1)),'Unassigned'];
export function validateStudio(value:unknown):StudioSettings|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const v=value as Record<string,unknown>,d=defaultStudio();
 for(const key of ['secondaryNav','fullToolbar','panelControls','statusBar','ligatures','smoothScroll'])if(typeof v[key]!=='boolean')return null;
 if(typeof v.lineHeight!=='number'||!Number.isInteger(v.lineHeight)||v.lineHeight<18||v.lineHeight>36||!['selection','none','boundary','all'].includes(String(v.whitespace))||!['line','block','underline'].includes(String(v.cursor)))return null;
 if(!v.shortcuts||typeof v.shortcuts!=='object'||Array.isArray(v.shortcuts))return null;
 const raw=v.shortcuts as Record<string,unknown>,shortcuts=defaultShortcuts(),used=new Set<string>();
 for(const [id] of shortcutCatalog){const key=raw[id];if(typeof key!=='string'||!shortcutOptions(id).includes(key)||key!=='Unassigned'&&used.has(key))return null;if(key!=='Unassigned')used.add(key);shortcuts[id]=key;}
 return {...d,secondaryNav:v.secondaryNav as boolean,fullToolbar:v.fullToolbar as boolean,panelControls:v.panelControls as boolean,statusBar:v.statusBar as boolean,lineHeight:v.lineHeight,ligatures:v.ligatures as boolean,smoothScroll:v.smoothScroll as boolean,whitespace:v.whitespace as StudioSettings['whitespace'],cursor:v.cursor as StudioSettings['cursor'],shortcuts};
}
export function loadStudio(storage?:Pick<Storage,'getItem'>):StudioSettings{try{const raw=(storage??window.localStorage).getItem(STUDIO_KEY);if(raw&&raw.length<=4096)return validateStudio(JSON.parse(raw))??defaultStudio();}catch{}return defaultStudio();}
export function saveStudio(value:StudioSettings,storage?:Pick<Storage,'setItem'>):boolean{try{const clean=validateStudio(value);if(!clean)return false;(storage??window.localStorage).setItem(STUDIO_KEY,JSON.stringify(clean));return true;}catch{return false;}}
export function shortcutForEvent(e:Pick<KeyboardEvent,'key'|'ctrlKey'|'metaKey'|'shiftKey'|'altKey'>,shortcuts:StudioSettings['shortcuts']):ShortcutId|undefined{
 const key=[e.ctrlKey||e.metaKey?'Ctrl':'',e.shiftKey?'Shift':'',e.altKey?'Alt':'',e.key.length===1?e.key.toUpperCase():e.key].filter(Boolean).join('+');
 return shortcutCatalog.find(([id])=>shortcuts[id]===key)?.[0];
}
