/** Local organizational metadata, never credentials or authoritative permissions. */
export type Team={id:string;name:string;repositories:string[];members:{handle:string;role:'owner'|'developer'|'reviewer'}[]};
export const TEAM_KEY='xdev.teams.v1';
export const githubRepository=(value:string)=>/^https:\/\/github\.com\/[A-Za-z0-9-]{1,39}\/[A-Za-z0-9_.-]{1,100}$/.test(value)&&!['.','..'].includes(value.split('/').pop()??'');
export const validTeamName=(v:string)=>v.trim().length>0&&v.trim().length<=60&&!/[\x00-\x1f\x7f]/.test(v);
export const validHandle=(v:string)=>/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(v);
export function validateTeams(value:unknown):Team[]|null{
 if(!Array.isArray(value)||value.length>20)return null;const seen=new Set<string>(),out:Team[]=[];
 for(const raw of value){if(!raw||typeof raw!=='object')return null;const t=raw as Record<string,unknown>;
  if(typeof t.id!=='string'||!/^team-[0-9a-f-]{36}$/.test(t.id)||seen.has(t.id)||typeof t.name!=='string'||!validTeamName(t.name)||!Array.isArray(t.repositories)||t.repositories.length>30||!t.repositories.every(v=>typeof v==='string'&&githubRepository(v))||new Set(t.repositories).size!==t.repositories.length||!Array.isArray(t.members)||t.members.length>50)return null;
  const members:Team['members']=[],handles=new Set<string>();
  for(const rawMember of t.members){if(!rawMember||typeof rawMember!=='object')return null;const m=rawMember as Record<string,unknown>;if(typeof m.handle!=='string'||!validHandle(m.handle)||handles.has(m.handle.toLowerCase())||!['owner','developer','reviewer'].includes(String(m.role)))return null;handles.add(m.handle.toLowerCase());members.push({handle:m.handle,role:m.role as Team['members'][number]['role']});}
  seen.add(t.id);out.push({id:t.id,name:t.name.trim(),repositories:[...t.repositories],members});
 }
 return out;
}
export function loadTeams(storage?:Pick<Storage,'getItem'>):Team[]{try{const raw=(storage??localStorage).getItem(TEAM_KEY);if(raw&&raw.length<128*1024)return validateTeams(JSON.parse(raw))??[];}catch{}return [];}
export function saveTeams(teams:Team[],storage?:Pick<Storage,'setItem'>):boolean{try{const valid=validateTeams(teams);if(!valid)return false;const raw=JSON.stringify(valid);if(raw.length>=128*1024)return false;(storage??localStorage).setItem(TEAM_KEY,raw);return true;}catch{return false;}}
