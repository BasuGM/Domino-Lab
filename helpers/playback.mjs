// Pure helpers. Rapier positions use metres, default generation uses centimetres.
export const speeds=[.25,.5,1,2]
export function pose({x,z,yaw},{width,height,thickness}){
 return {position:[x/100,height/200,z/100],rotation:[0,yaw,0],
  halfExtents:[width/200,height/200,thickness/200],
  forward:[Math.sin(yaw),0,Math.cos(yaw)]}
}
// Normalised body quaternion. Count a tile at >=60 degrees from upright.
export const fallen=({x,z})=>1-2*(x*x+z*z)<=.5+1e-8
export function resetProgress(index,total,elapsedMs,reduced=false){
 if(reduced)return 1
 const delay=780*(1-index/Math.max(1,total-1))
 const t=Math.min(1,Math.max(0,(elapsedMs-delay)/440))
 return t*t*(3-2*t)
}
export function clock(step=1/120){
 let remainder=0
 return {reset(){remainder=0},tick(seconds,speed,advance){
  remainder+=Math.min(.05,Math.max(0,seconds))*speed
  while(remainder+1e-10>=step){advance(step);remainder-=step}
 }}
}
