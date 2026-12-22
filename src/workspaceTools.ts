export type Buffer={source:string;saved:string};
export type SearchHit={path:string;line:number;column:number};
export function searchBuffers(files:ReadonlyMap<string,Buffer>,query:string,max=200):SearchHit[]{
 if(!query||query.includes('\n')||query.includes('\r'))return [];
 const hits:SearchHit[]=[];
 for(const [path,b] of files){const lines=b.source.split(/\r\n|\n|\r/);for(let i=0;i<lines.length;i++){let offset=0;while(offset<=lines[i].length){const col=lines[i].indexOf(query,offset);if(col===-1)break;hits.push({path,line:i+1,column:col+1});if(hits.length>=max)return hits;offset=col+query.length;}}}
 return hits;
}
