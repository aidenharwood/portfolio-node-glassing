const W=1024,H=512, clamp=x=>Math.min(1,Math.max(0,x))
function random(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
// Tile each noise octave around longitude so the seam stays invisible.
export function terrain(w) {
  const rand=random(w.seed), field=new Float32Array(W*H)
  function octave(k,strength) {
    const grid=Float32Array.from({length:k*(k/2+1)},()=>rand()-.5)
    for(let j=0;j<H;j++){
      const v=j*k/W,row=Math.floor(v)*k,t=v%1,h=t*t*(3-2*t)
      for(let i=0;i<W;i++){
        const u=i*k/W,l=row+Math.floor(u),m=row+(Math.floor(u)+1)%k
        const a=u%1,f=a*a*(3-2*a)
        field[j*W+i]+=strength*((grid[l]*(1-f)+grid[m]*f)*(1-h)+(grid[l+k]*(1-f)+grid[m+k]*f)*h)
      }
    }
  }
  for(let k=4;k<=512;k*=2)octave(k,(4/k)**.69)
  const [name,sea,land]=w.type
  const data=new Uint8ClampedArray(W*H*5)
  for(let i=0;i<field.length;i++){
    const h=field[i]-(name==='Oceanic'?.22:0)
    const base=h>0?land:sea, lat=Math.abs(i/field.length-.5)*2
    const snow=clamp((lat-.79+h*.16)*10)
    const cloud=clamp((field[(i+130187)%field.length]+.038*Math.sin(i/W*.17)-.18)*3.3)*.86
    const rock=h>0?1+(field[i]-field[i-1])*8+rand()*.24:clamp(1+h)*.68+.28
    for(let c=0;c<3;c++)data[i*5+c]=(base[c]*rock*(1-snow)+234*snow)*(1-cloud)+245*cloud
    data[i*5+3]=h>0&&h<.18&&rand()<.095?rand()*255:0
    data[i*5+4]=Math.abs(field[(i+53000)%field.length])*500
  }
  return data
}
