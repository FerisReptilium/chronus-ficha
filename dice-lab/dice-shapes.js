/* CHRONUS dice laboratory — convex polyhedra and face maps.
 * Geometry is generated from vertex sets; no production game rules are used.
 */
const PHI=(1+Math.sqrt(5))/2;
const cyclic=([x,y,z])=>[[x,y,z],[y,z,x],[z,x,y]];
const signed=([x,y,z])=>{const out=[];for(const sx of [1,-1])for(const sy of [1,-1])for(const sz of [1,-1])out.push([sx*x,sy*y,sz*z]);return out;};
const dedupe=points=>{const seen=new Map();for(const p of points){const k=p.map(v=>(Math.abs(v)<1e-9?0:v).toFixed(6)).join(",");if(!seen.has(k))seen.set(k,p);}return [...seen.values()];};
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.sqrt(dot(a,a));
const norm=a=>{const l=len(a);return a.map(v=>v/l);};

function trapezohedron(n=5,ringY=.105){
 const ring=[];for(let i=0;i<2*n;i++){const a=Math.PI*i/n;ring.push([Math.cos(a),i%2===0?ringY:-ringY,Math.sin(a)]);}
 const err=h=>{const A=[0,h,0],[U,L,V]=[ring[0],ring[1],ring[2]],a=sub(U,A),b=sub(L,A),c=sub(V,A),cr=cross(b,c);return dot(a,cr);};
 let lo=ringY+1e-6,hi=20;for(let i=0;i<200;i++){const mid=(lo+hi)/2;if(err(lo)*err(mid)<=0)hi=mid;else lo=mid;}
 const h=(lo+hi)/2;return [...ring,[0,h,0],[0,-h,0]];
}
const vertexSets={
 d4:()=>[[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]],
 d6:()=>signed([1,1,1]),
 d8:()=>[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],
 d10:()=>trapezohedron(),
 d12:()=>dedupe([...signed([1,1,1]),...cyclic([0,1/PHI,PHI]).flatMap(signed)])
};
function findFaces(vertices,eps=1e-6){
 const seen=new Set(),faces=[];
 for(let i=0;i<vertices.length;i++)for(let j=i+1;j<vertices.length;j++)for(let k=j+1;k<vertices.length;k++){
  let n=cross(sub(vertices[j],vertices[i]),sub(vertices[k],vertices[i]));
  if(len(n)<eps)continue;n=norm(n);let d=dot(n,vertices[i]);
  if(d<0){n=n.map(v=>-v);d=-d;}if(d<eps)continue;
  if(vertices.some(v=>dot(n,v)>d+eps))continue;
  const id=[...n,d].map(v=>(Math.abs(v)<1e-9?0:v).toFixed(5)).join(",");
  if(seen.has(id))continue;seen.add(id);
  const indices=[];vertices.forEach((v,index)=>{if(Math.abs(dot(n,v)-d)<eps)indices.push(index);});
  const centroid=[0,1,2].map(axis=>indices.reduce((s,index)=>s+vertices[index][axis],0)/indices.length);
  const u=norm(sub(vertices[indices[0]],centroid)),w=cross(n,u);
  indices.sort((a,b)=>{const va=sub(vertices[a],centroid),vb=sub(vertices[b],centroid);return Math.atan2(dot(va,w),dot(va,u))-Math.atan2(dot(vb,w),dot(vb,u));});
  faces.push({normal:n,offset:d,indices,centroid});
 }
 faces.sort((a,b)=>b.normal[1]-a.normal[1]||b.normal[0]-a.normal[0]||b.normal[2]-a.normal[2]);
 return faces;
}
function numberFaces(kind,faces){
 const count=faces.length,values=new Array(count).fill(null);
 if(kind==="d4"){faces.forEach((f,i)=>values[i]=i+1);return values;}
 const pairList=kind==="d6"?[[1,6],[2,5],[3,4]]:kind==="d8"?[[1,8],[2,7],[3,6],[4,5]]:kind==="d10"?[[1,10],[2,9],[3,8],[4,7],[5,6]]:[[1,12],[2,11],[3,10],[4,9],[5,8],[6,7]];
 let pair=0;
 for(let i=0;i<count;i++){
  if(values[i]!==null)continue;
  const n=faces[i].normal;
  const opposite=faces.findIndex((f,j)=>j!==i&&values[j]===null&&Math.abs(f.normal[0]+n[0])<1e-5&&Math.abs(f.normal[1]+n[1])<1e-5&&Math.abs(f.normal[2]+n[2])<1e-5);
  if(opposite<0)throw new Error(kind+" face has no opposite");
  const [a,b]=pairList[pair++];values[i]=a;values[opposite]=b;
 }
 return values;
}
export function createDieDefinition(kind){
 if(!vertexSets[kind])throw new Error("Unsupported die: "+kind);
 const raw=vertexSets[kind](),radius=Math.max(...raw.map(len));
 const vertices=raw.map(v=>v.map(c=>c/radius));
 const faces=findFaces(vertices);
 if(faces.length!==Number(kind.slice(1)))throw new Error(kind+" geometry expected "+kind.slice(1)+" faces; found "+faces.length);
 const inradius=Math.min(...faces.map(f=>f.offset));
 return {kind,vertices,faces,values:numberFaces(kind,faces),inradius};
}
