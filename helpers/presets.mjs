// Plan coordinates [x,z] in cm. Local +Z faces the following piece.
export const size={width:1.6,height:4,thickness:.55}, limit=250
export const palettes={
 Rainbow:'ff5548 ff9329 ffce37 48bb81 299df1 6551df b456da',
 Sunset:'ffdf76 ff9853 ff5945 e93574',
 Ocean:'9df2ea 29c7dd 287be7 203374',
 Candy:'ff91b8 c699ff 83e2ef ffdba0',
 Citrus:'c9e536 ffe137 ff9523',
 Forest:'c4dc95 70b87d 218568 13493d',
 Aurora:'9940d6 5853f4 27acdb 31dfae',
 Monochrome:'fafafa cacbd1 777986 252630'}
for(const key in palettes) palettes[key]=palettes[key].split(' ').map(c=>'#'+c)
export function color(palette,t,mode='gradient',i=0){
 const a=palettes[palette]
 if(mode==='solid')return a[0]
 if(mode==='alternating')return a[i%a.length]
 const u=Math.min(1,Math.max(0,t))*(a.length-1), k=Math.floor(u)
 return '#'+[1,3,5].map(j=>{
  const read=n=>parseInt(a[n].slice(j,j+2),16)
  return Math.round(read(k)+(read(Math.ceil(u))-read(k))*(u-k)).toString(16).padStart(2,'0')
 }).join('')
}
const {sin,cos,PI}=Math,T=PI*2
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export function sample(points,n,loop=false){
 if(!Number.isInteger(n)||n<(loop?3:2)||n>limit)throw RangeError('Invalid count')
 const p=loop?[...points,points[0]]:points
 const lengths=[0]
 for(let i=1;i<p.length;i++)lengths.push(lengths[i-1]+distance(p[i],p[i-1]))
 const length=lengths.at(-1)
 if(!(length>0&&Number.isFinite(length)))throw RangeError('Empty or invalid stroke')
 let j=1
 return Array.from({length:n},(_,i)=>{
  const d=length*(i/(loop?n:n-1))
  while(j<p.length-1&&lengths[j]<d)j++
  const t=(d-lengths[j-1])/(lengths[j]-lengths[j-1]||1)
  return p[j-1].map((v,k)=>v+(p[j][k]-v)*t)
 })
}
export function orient(points,loop=false){
 return points.map(([x,z],i)=>{
  const a=points[i-1]??(loop?points.at(-1):points[i])
  const b=points[i+1]??(loop?points[0]:points[i])
  return {x,z,yaw:Math.atan2(b[0]-a[0],b[1]-a[1])}
 })
}
const curve=(n,fn,loop=false)=>orient(sample(Array.from({length:1024},(_,i)=>fn(i/(loop?1024:1023))),n,loop),loop)
const polar=(a,r)=>[cos(a)*r,sin(a)*r]
const ring=(n,r)=>curve(n,t=>polar(T*t,r),true)
const wave=(n,z)=>curve(n,t=>[108*t,z+7*sin(2*T*t)])
const many=(n,f)=>Array.from({length:n},(_,i)=>f(i))
function maze(){
 const p=[[0,0]]
 for(let j=0;j<5;j++){
  const x=j%2?0:43
  p.push([x,j*9])
  if(j<4)for(let i=1;i<=50;i++)p.push([x+(j%2?-1:1)*4.5*sin(PI*i/50),j*9+4.5*(1-cos(PI*i/50))])
 }
 return orient(sample(p,150))
}
const defs=[
 ['The First Push','Geometric','Sunset',()=>[curve(20,t=>[38*t,0])]],
 ['Rainbow Spiral','Geometric','Rainbow',()=>[curve(120,t=>polar(3*T*t,20-14*t))]],
 ['Sine Wave','Patterns','Ocean',()=>[wave(60,0)]],
 ['Heart','Organic','Candy',()=>[curve(80,t=>{
  const a=T*t
  return [26*sin(a)*(1-.46*cos(a)**2),-23*cos(a)+12*cos(2*a)]
 },true)]],
 ['Concentric Circles','Geometric','Aurora',()=>[ring(24,8),ring(40,13),ring(56,18)]],
 ['Double Wave','Patterns','Citrus',()=>[wave(50,0),wave(50,8)]],
 ['Infinity','Geometric','Ocean',()=>many(2,j=>curve(50,t=>{
  const a=T*t+j*PI
  return [(j?19:-19)+17*cos(a),12*sin(a)*(1-.55*cos(T*t))*(j?-1:1)]
 },true))],
 ['Starburst','Patterns','Sunset',()=>many(12,i=>curve(10,t=>polar(i*T/12,6+18*t)))],
 ['Butterfly','Organic','Candy',()=>many(4,i=>curve(35,t=>{
  const r=i<2?13:10,a=t*T
  return [(i%2?1:-1)*(r+2+r*cos(a)+.26*r*sin(a)),(i<2?-1:1)*(r+2+r*sin(a)+.26*r*cos(a))]
 },true))],
 ['Maze','Geometric','Forest',()=>[maze()]],
 ['Flower','Organic','Aurora',()=>[curve(160,t=>polar(T*t,36+8*cos(6*T*t)),true)]],
 ['Grand Finale','Patterns','Rainbow',()=>many(8,i=>curve(25,t=>[48*t,5*i+4*sin(T*t)]))]
]
export const presets=defs.map(([name,category,palette,build])=>({name,category,palette,slug:name.toLowerCase().replaceAll(' ','-'),build}))
export function generate(slug){
 const {build,palette}=presets.find(p=>p.slug===slug)
 const paths=build(),all=paths.flat()
 const centre=k=>(Math.min(...all.map(d=>d[k]))+Math.max(...all.map(d=>d[k])))/2
 const x=centre('x'),z=centre('z')
 let i=0
 return paths.map((path,j)=>path.map((d,k)=>({...d,x:d.x-x,z:d.z-z,id:j+'-'+k,color:color(palette,i++/(all.length-1))})))
}
// Separating axis test on upright footprints only.
export function overlap(a,b,s=size){
 const axes=d=>[[cos(d.yaw),-sin(d.yaw)],[sin(d.yaw),cos(d.yaw)]]
 const dot=(u,v)=>Math.abs(u[0]*v[0]+u[1]*v[1])
 const radius=(d,v)=>{const [w,h]=axes(d);return (s.width*dot(w,v)+s.thickness*dot(h,v))/2}
 return [...axes(a),...axes(b)].every(v=>dot([a.x-b.x,a.z-b.z],v)<radius(a,v)+.001+radius(b,v))
}
