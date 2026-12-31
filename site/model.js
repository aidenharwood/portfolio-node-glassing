export const guns = [
  ['Plasma lance', 15, 1, 1],
  ['Orbital laser', 100, 6, 0.6],
  ['Kinetic driver', 500, 32, 2],
  ['Plasma battery', 2500, 165, 0.4],
  ['Antimatter silo', 12000, 850, 2.4],
  ['Ion storm', 60000, 4500, 0.8],
  ['Gravity well', 300000, 24000, 3],
  ['Core drill', 1500000, 125000, 0.5],
  ['Stellar cannon', 10000000, 875000, 1.5],
  ['Singularity', 75000000, 7000000, 3.5]
]
export const types = [
  ['Temperate', [48,118,156], [91,150,109]],
  ['Glacial', [42,88,146], [173,219,232]],
  ['Volcanic', [76,23,38], [246,91,33]],
  ['Oceanic', [13,104,156], [80,201,165]],
  ['Arid', [114,46,51], [228,154,84]],
  ['Crystal', [60,38,106], [177,108,217]]
]
export function world(n) {
  const names = ['Vesper','Nivara','Kharon','Nereid','Solan','Amaris','Eos','Oryn','Kepler','Lyra','Caelum','Thessa','Rhea']
  return {name:names[n%names.length]+' '+(1+Math.floor(n/names.length)), type:types[(n+Math.floor(n/6))%6], seed:53+n*9381}
}
export function fresh(entropy=0,total=0) {
  return {n:0, total, entropy, energy:0, matter:0, research:0, tap:0, damage:0,
    fleet:guns.map(()=>0), scars:[], ready:0, until:0, time:Date.now()}
}
export const hp = s => Math.round(240*1.39**Math.min(s.n,100)*(1+Math.max(0,s.n-100)*0.25)**3)
export const price = (s,i) => Math.ceil(i<0 ? 25*1.85**s.tap : guns[i][1]*1.15**s.fleet[i])
export const mult = s => (1+s.entropy*0.5)*1.5**s.research
export const output = (s,i) => mult(s)*guns[i][2]*s.fleet[i]*2**Math.floor(s.fleet[i]/10)
export const dps = s => guns.reduce((v,_,i)=>v+output(s,i),0)
export const power = s => mult(s)*3*1.65**s.tap
export const reward = s => Math.floor(Math.sqrt(s.n/10))
export function buy(s,i) {
  const cost = price(s,i)
  if(s.energy<cost) return false
  s.energy-=cost
  if(i<0) s.tap++
  else s.fleet[i]++
  return true
}
// Carry excess damage into the next target, including while the tab is asleep.
export function hit(s,amount) {
  const start=s.n
  s.energy+=amount
  s.damage+=amount
  while(s.damage>=hp(s)) {
    s.damage-=hp(s)
    s.n++
    s.total++
    s.matter++
    s.scars=[]
  }
  return s.n-start
}
export function advance(s,now) {
  const elapsed=Math.min(28800000,Math.max(0,now-s.time))
  const boosted=Math.max(0,Math.min(elapsed,s.until-s.time))
  const amount=dps(s)*(elapsed+boosted*9)/1000
  s.time=now
  return {amount, worlds:hit(s,amount), elapsed}
}
