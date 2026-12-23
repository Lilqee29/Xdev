export type TreeNode={path:string;name:string;folder:boolean;children:TreeNode[]};
export function buildTree(files:string[],folders:string[]):TreeNode[]{
 const roots:TreeNode[]=[];const map=new Map<string,TreeNode>();
 const insert=(path:string,folder:boolean)=>{let parent=roots;const parts=path.split('/');for(let i=0;i<parts.length;i++){const key=parts.slice(0,i+1).join('/');let node=map.get(key);if(!node){node={path:key,name:parts[i],folder:folder||i<parts.length-1,children:[]};parent.push(node);map.set(key,node);}parent=node.children;}};
 folders.forEach(p=>insert(p,true));files.forEach(p=>insert(p,false));
 const sort=(nodes:TreeNode[])=>{nodes.sort((a,b)=>Number(b.folder)-Number(a.folder)||a.name.localeCompare(b.name));nodes.forEach(n=>sort(n.children));};sort(roots);return roots;
}
