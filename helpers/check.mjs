import assert from 'node:assert/strict'
import {generate,presets,overlap,limit,palettes,sample,size} from './presets.mjs'
assert.equal(new Set(presets.map(p=>p.slug)).size,12)
assert.equal(Object.keys(palettes).length,8)
assert.deepEqual(sample([[0,0],[1,0],[4,0]],3),[[0,0],[2,0],[4,0]])
assert.throws(()=>sample([[1,1],[1,1]],3))
const counts=[20,120,60,80,120,100,100,120,140,150,160,200]
for(const [index,p] of presets.entries()){
 const paths=generate(p.slug),all=paths.flat()
 assert.equal(all.length,counts[index])
 assert.ok(all.length<=limit)
 assert.equal(new Set(all.map(d=>d.id)).size,all.length)
 assert.deepEqual(paths,generate(p.slug))
 for(const [i,a] of all.entries()){
  assert.ok([a.x,a.z,a.yaw].every(Number.isFinite)&&/^#[a-f0-9]{6}$/.test(a.color))
  for(const b of all.slice(i+1))assert.ok(!overlap(a,b),p.name+' '+a.id+' '+b.id)
 }
 for(const path of paths)for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i]
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<size.height,p.name)
 }
 console.log(p.name,all.length,paths.length+' path(s)')
}
import {clock,pose,fallen,resetProgress} from './playback.mjs'
assert.deepEqual(pose({x:100,z:0,yaw:0},size).position,[1,.02,0])
assert.ok(fallen({x:.5,z:0})&&!fallen({x:0,z:0}))
assert.equal(resetProgress(0,250,1220),1)
let ticks=0
clock().tick(1/60,2,()=>ticks++)
assert.equal(ticks,4)
