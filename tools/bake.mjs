import fs from 'fs';import zlib from 'zlib';import {MeshoptSimplifier as S,MeshoptEncoder as E} from 'meshoptimizer';import {mesh} from '../web/kart/sculpt.js';import {DRIVERS} from '../web/kart/drivers.js';import {ALL_KARTS as KARTS} from '../web/kart/karts-special.js';import {PROPS} from '../web/kart/garage-props.js';
await S.ready;await E.ready;fs.mkdirSync(new URL('../web/kart/baked',import.meta.url),{recursive:true});const ids=process.argv.slice(2);
for(const id of ids){const G=id==='garasi',D=DRIVERS.find(d=>d.id===id),def=G?{layers:groupProps()}:(D||KARTS.find(k=>k.id===id)).make(),bn=D&&def.bones.map(b=>b[0]);const ix=n=>{const i=bn?bn.indexOf(n):0;if(i<0)throw Error(n);return i};if(D)ix.skin=true;
const chunks=[],out=[];let V0=0,V1=0,T=0;const body=def.layers.filter(l=>!l.part);
for(const L of def.layers){if(L.geom){out.push(null);continue}const occ=D?def.layers.filter(l=>!l.noOcc):L.part?def.layers.filter(l=>l.part===L.part):body.filter(l=>!l.noOcc);
const g=G?L.g:mesh(L,(L.cell||.012)/(D?1.2:1.1),ix,occ),a=g.attributes;let n=a.position.count,I=new Uint32Array(g.index.array);V0+=n;
const at=new Float32Array(n*6);for(let i=0;i<n;i++){for(let k=0;k<3;k++){at[i*6+k]=a.normal.array[i*3+k];at[i*6+3+k]=Math.sqrt(Math.max(0,a.color.array[i*3+k]))}}
const err=G?.0026:D?.0011:.0014;let [J]=S.simplifyWithAttributes(I,a.position.array,3,at,6,[.02,.02,.02,.5,.5,.5],null,Math.floor(I.length*.12/3)*3,err,['ErrorAbsolute']);
J=new Uint32Array(J);const [remap,m]=E.reorderMesh(J,true,true);T+=J.length/3;V1+=m;
const R=(arr,st)=>{const o=new Float32Array(m*st);for(let i=0;i<n;i++){const q=remap[i];if(q<m)for(let k=0;k<st;k++)o[q*st+k]=arr[i*st+k]}return o};
const P=R(a.position.array,3),N=R(a.normal.array,3),C=R(a.color.array,3);let lo=[9,9,9],hi=[-9,-9,-9];for(let i=0;i<m*3;i++){lo[i%3]=Math.min(lo[i%3],P[i]);hi[i%3]=Math.max(hi[i%3],P[i])}
const c=lo.map((v,i)=>+((v+hi[i])/2).toFixed(4)),s=G?1/4096:1/8192;
const s16=(v,st)=>{const M=v.length/st,l=Buffer.alloc(v.length),h=Buffer.alloc(v.length);for(let k=0;k<st;k++){let p=0;for(let i=0;i<M;i++){const d=(v[i*st+k]-p)<<16>>16;p=v[i*st+k];const z=((d<<1)^(d>>31))&65535;l[k*M+i]=z&255;h[k*M+i]=z>>8}}chunks.push(l,h)};
const u8=(v,st)=>{const M=v.length/st,o=Buffer.alloc(v.length);for(let k=0;k<st;k++){let p=0;for(let i=0;i<M;i++){o[k*M+i]=(v[i*st+k]-p)&255;p=v[i*st+k]}}chunks.push(o)};
s16(Array.from(P,(v,i)=>Math.round((v-c[i%3])/s)),3);
const oc=[];for(let i=0;i<m;i++){let x=N[i*3],y=N[i*3+1],z=N[i*3+2],l=Math.abs(x)+Math.abs(y)+Math.abs(z)||1;x/=l;y/=l;if(z<0){const a=(1-Math.abs(y))*(x<0?-1:1),b=(1-Math.abs(x))*(y<0?-1:1);x=a;y=b}oc.push(Math.round(x*2047),Math.round(y*2047))}s16(oc,2);
u8(Array.from(C,v=>Math.round(Math.sqrt(Math.min(1,Math.max(0,v)))*255)),3);
if(D){u8(R(a.skinIndex.array,4),4);const w=R(a.skinWeight.array,4),o=[];for(let i=0;i<m;i++){const q=[0,1,2,3].map(k=>Math.round(w[i*4+k]*255));q[0]+=255-q[0]-q[1]-q[2]-q[3];o.push(...q)}u8(o,4)}
if(a.furLen)u8(Array.from(R(a.furLen.array,1),v=>Math.round(v*255)),1);
const b=[0,1,2].map(()=>Buffer.alloc(J.length));let h=0;for(let i=0;i<J.length;i++){const d=h-J[i];if(d<0)throw Error('order');if(d===0)h++;b[0][i]=d&255;b[1][i]=d>>8&255;b[2][i]=d>>16}chunks.push(...b);
out.push({n:m,t:J.length,c,s,...(D?{skin:1}:{}),...(G?{mat:L.mat}:{}),...(a.furLen?{fur:1}:{})})}
const z=zlib.deflateSync(Buffer.concat(chunks),{level:9});fs.writeFileSync(new URL(`../web/kart/baked/${id}.json`,import.meta.url),JSON.stringify({id,layers:out,data:z.toString('base64')}));console.log(id,'verts',V0,'->',V1,'tris',T,'KB',Math.round(z.length*4/3/1024))}

function groupProps(){const by={};for(const p of PROPS){const near=PROPS.filter(q=>q.at===p.at||(q.at[0]===p.at[0]&&q.at[2]===p.at[2]&&q.at[1]===p.at[1]));const g=mesh(p,p.cell,()=>0,near.filter(q=>!q.noOcc));const a=g.attributes,n=a.position.count,c=Math.cos(p.ry),s=Math.sin(p.ry),B=by[p.mat]||(by[p.mat]={P:[],N:[],C:[],I:[]}),o=B.P.length/3;
for(let i=0;i<n;i++){const [x,y,z]=[0,1,2].map(k=>a.position.array[i*3+k]),[u,v,w]=[0,1,2].map(k=>a.normal.array[i*3+k]);const gy=y+p.at[1],k=Math.min(1,.45+gy*2.2);B.P.push(x*c+z*s+p.at[0],gy,-x*s+z*c+p.at[2]);B.N.push(u*c+w*s,v,-u*s+w*c);for(let q=0;q<3;q++)B.C.push(a.color.array[i*3+q]*k)}for(const i of g.index.array)B.I.push(i+o)}
return Object.entries(by).map(([mat,B])=>({mat,g:{index:{array:B.I},attributes:{position:{count:B.P.length/3,array:new Float32Array(B.P)},normal:{array:new Float32Array(B.N)},color:{array:new Float32Array(B.C)}}}}))}
