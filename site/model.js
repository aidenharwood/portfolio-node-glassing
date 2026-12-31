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
export const fortress = n => n%5===4
export const hp = s => Math.round((fortress(s.n)?1.6:1)*240*1.39**Math.min(s.n,100)*(1+Math.max(0,s.n-100)*0.25)**3)
export const price = (s,i,extra=0) => Math.ceil(i<0 ? 25*1.85**(s.tap+extra) : guns[i][1]*1.15**(s.fleet[i]+extra))
export const mult = s => (1+s.entropy*0.5)*1.5**s.research
export const output = (s,i,count=s.fleet[i]) => mult(s)*1.75**(s.command??0)*guns[i][2]*count*2**Math.floor(count/10)
export function marginal(s,i,qty){
  if(i<0)return mult(s)*3*1.65**s.tap*(1.65**qty-1)
  return output(s,i,s.fleet[i]+qty)-output(s,i)
}
export const dps = s => guns.reduce((v,_,i)=>v+output(s,i),0)
export const power = s => mult(s)*3*1.65**s.tap + (s.link??0)*.05*dps(s)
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
    s.matter+=fortress(s.n-1)?3:1
    s.scars=[]
  }
  return s.n-start
}
export const autoUnlocked=s=>s.total>=5
export const cometValue=s=>Math.ceil(Math.max(12*power(s),15*dps(s)))
export function collapse(s){
  if(!reward(s))return s
  const next=fresh(s.entropy+reward(s),s.total)
  next.fleet[0]=1
  next.auto=!!s.auto
  return next
}
export function activate(s){
  if(s.time<s.ready)return false
  s.until=s.time+15000
  s.ready=s.time+60000
  return true
}
// Integrate repeated boosts arithmetically, including partial cycles at both ends.
// Time beyond the offline cap advances the cooldown without awarding damage.
function boostedTime(s,elapsed,now){
  const active=Math.max(0,Math.min(elapsed,s.until-s.time))
  if(!s.auto||!autoUnlocked(s))return active
  const first=Math.max(s.time,s.ready)
  if(now<first)return active
  const duration=Math.max(0,s.time+elapsed-first)
  const latest=first+Math.floor((now-first)/60000)*60000
  s.until=latest+15000
  s.ready=latest+60000
  return active+Math.floor(duration/60000)*15000+Math.min(duration%60000,15000)
}
export function advance(s,now) {
  const elapsed=Math.min(28800000,Math.max(0,now-s.time))
  const boosted=boostedTime(s,elapsed,now)
  const amount=dps(s)*(elapsed+boosted*9)/1000
  s.time=now
  return {amount, worlds:hit(s,amount), elapsed}
}

export const techs=[
  ['Fusion reactor','research',6,'×1.5 all damage'],
  ['Fleet command','command',3,'×1.75 fleet DPS'],
  ['Neural link','link',7,'Add 5% of fleet DPS to each tap']
]
export function upgrade(s,key){
  if(!techs.some(t=>t[1]===key))return false
  const cost=(s[key]??0)+1
  if(s.matter<cost)return false
  s.matter-=cost
  s[key]=cost
  return true
}

// One complete chain fires a broadside worth two seconds of fleet damage.
export function aimedShot(s,critical,chain){
  const boost=s.time<s.until?10:1
  const salvo=critical&&chain===2&&dps(s)>0
  const damage=boost*(power(s)*(critical?4:1)+(salvo?dps(s)*2:0))
  return {damage,salvo,worlds:hit(s,damage)}
}
export function bundle(s,i,batch){
  const limit=batch?10-(i<0?s.tap:s.fleet[i])%10:1
  let total=0,count=0
  for(;count<limit;count++){
    const cost=price(s,i,count)
    if(total+cost>s.energy)break
    total+=cost
  }
  return {count,cost:count?total:price(s,i)}
}
export function purchase(s,i,batch){
  const {count}=bundle(s,i,batch)
  for(let n=0;n<count;n++)buy(s,i)
  return count
}
