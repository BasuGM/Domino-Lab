import {presets,generate} from './presets.mjs'
import {writeFileSync} from 'node:fs'
const rows=presets.map(({slug,name},i)=>{
 const a=generate(slug).flat(), scale=Math.min(159/(1+Math.max(...a.map(d=>Math.abs(d.x)))),99/(1+Math.max(...a.map(d=>Math.abs(d.z)))))
 return `<g transform="translate(${20+i%3*394} ${106+Math.floor(i/3)*298})"><rect width="372" height="276" rx="20" fill="white"/><g transform="translate(186 116) scale(${scale})">${a.map(d=>`<rect transform="translate(${d.x} ${d.z}) rotate(${-d.yaw*180/Math.PI})" x="-.8" y="-.275" width="1.6" height=".55" rx=".08" fill="${d.color}"/>`).join('')}</g><text x="24" y="252" font-size="22">${name}</text><text x="348" y="252" font-family="sans-serif" text-anchor="end" font-size="14">${a.length} pcs</text></g>`
})
writeFileSync(new URL('../Preset-Sheet.svg',import.meta.url),`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1300" viewBox="0 0 1200 1300"><rect width="1200" height="1300" fill="#f5f5f5"/><text x="28" y="66" font-size="44">DominoLab</text><text x="1174" y="64" text-anchor="end" font-family="sans-serif" font-size="16">12 arrangements  /  plan views  /  individual scales</text>${rows.join('')}</svg>`)
