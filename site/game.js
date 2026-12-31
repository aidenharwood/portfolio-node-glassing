import {marginal,activate,autoUnlocked,collapse,cometValue,guns,world,fresh,hp,dps,power,reward,advance,techs,upgrade,fortress,bundle,purchase,aimedShot} from './model.js'
import {strike,explode,turn,render} from './scene.js'

const $=id=>document.getElementById(id)
const key='glassing.v1'
let s=fresh(),tab=0,timer,audio,sound=false
let floater
try {s=JSON.parse(localStorage.getItem(key))||s} catch {}
function save(){
  try{localStorage.setItem(key,JSON.stringify(s))}
  catch{$('storage').textContent='Storage unavailable. Progress will be lost on reload.'}
}
const compact=new Intl.NumberFormat('en-GB',{notation:'compact',maximumFractionDigits:1})
const priceFormat=new Intl.NumberFormat('en-GB')
const fmtPrice=v=>v<10000?priceFormat.format(v):fmt(v)
const fmt=v=>v>=1e15?v.toExponential(2):compact.format(v)
function notice(msg){
  $('toast').textContent=msg
  clearTimeout(timer)
  timer=setTimeout(()=>$('toast').textContent='',1800)
}
function fx(freq,duration=.15){
  if(!sound)return
  const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime
  osc.type=duration>.5?'triangle':'sine' 
  osc.frequency.value=freq
  osc.frequency.exponentialRampToValueAtTime(32,t+duration)
  gain.gain.value=.001
  gain.gain.exponentialRampToValueAtTime(duration>.5?.24:.082,t+.006)
  gain.gain.exponentialRampToValueAtTime(.001,t+duration)
  osc.connect(gain).connect(audio.destination)
  osc.start();osc.stop(t+duration)
}
$('sound').onclick=()=>{
  audio??=new AudioContext()
  audio.resume()
  sound=!sound
  $('sound').setAttribute('aria-pressed',String(sound))
  fx(680)
}
const manual=$('manual'),atlas=$('atlas')
$('info').onclick=()=>{
  $('record').textContent='Worlds glassed · '+s.total+' lifetime / '+s.n+' this run'
  manual.showModal()
}
$('close').onclick=()=>manual.close()
function bounty(count){
  return count+2*(Math.floor(s.n/5)-Math.floor((s.n-count)/5))
}
function destroyed(count){
  if(!count)return
  fire.querySelectorAll('.hit').forEach(node=>node.remove())
  floater=null
  explode()
  fx(135,.85)
  if(s.total>=5&&s.total-count<5)notice('Auto Overcharge unlocked in Research')
  else notice(world(s.n-1).name+' glassed · +'+bounty(count)+' matter')
}
function tick(){
  const {worlds,amount,elapsed}=advance(s,Date.now())
  if(elapsed>30000&&amount)notice('Away · +'+fmt(amount)+' energy · +'+bounty(worlds)+' matter')
  else destroyed(worlds)
}
const factor=()=>Date.now()<s.until?10:1
let chain=0,expires=0,targetWorld=-1,spot={a:0,b:0},batch=false
const field=document.querySelector('section')
function moveSpot(){
  targetWorld=s.n
  const phase=Math.atan2(spot.b,spot.a)+(0.32+Math.random()*.36)*Math.PI*2
  spot={a:Math.cos(phase)*.56,b:Math.sin(phase)*.5}
  const weak=$('weak')
  weak.style.left=(50+spot.a*50)+'%'
  weak.style.top=(50+spot.b*50)+'%'
}
function popup(a,b,damage,critical,salvo){
  const now=performance.now()
  const same=floater&&now-floater.time<300&&Math.hypot(a-floater.a,b-floater.b)<.55
  const total=same?damage+floater.total:damage
  if(same)floater.node.remove()
  const node=document.createElement('div')
  node.className=critical?'hit crit':'hit'
  node.textContent=(salvo?'SALVO ':same?'':critical?'4× ':'')+'+'+fmt(total)
  node.style.left=(50+38*a+(a>0?-8:8))+'%'
  node.style.top=(50+34*b)+'%'
  fire.append(node)
  floater={a,b,total,node,time:now}
  setTimeout(()=>node.remove(),580)
}
function shoot(a=0,b=0,reach=0){
  tick()
  if(s.time>=expires)chain=0
  const critical=reach>0&&targetWorld===s.n&&Math.hypot(a-spot.a,b-spot.b)<=reach
  const shot=aimedShot(s,critical,chain)
  if(critical){
    chain=dps(s)?(chain+1)%3:0
    expires=s.time+8000
    moveSpot()
  }
  if(!shot.worlds)strike(s,a,b,-1,shot.salvo)
  fx(shot.salvo?1200:critical?870:490)
  popup(a,b,shot.damage,critical,shot.salvo)
  destroyed(shot.worlds)
  update()
  if(s.time-lastTapSave>500){save();lastTapSave=s.time}
}
let lastTapSave=0
const fire=$('fire')
fire.append($('weak'))
let drag=null
fire.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  const rect=fire.getBoundingClientRect()
  const a=(e.clientX-rect.left)*2/rect.width-1,b=(e.clientY-rect.top)*2/rect.height-1
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const point=document.createElement('i')
    point.className='contact'
    point.style.left=(50+50*a)+'%'
    point.style.top=(50+50*b)+'%'
    fire.append(point)
    setTimeout(()=>point.remove(),220)
  }
  drag={start:e.clientX,startY:e.clientY,last:e.clientX,moved:false,a,b,reach:Math.max(.105,50/rect.width),repeat:performance.now()+400,fired:false}
  fire.setPointerCapture(e.pointerId)
}
fire.onpointermove=e=>{
  if(!drag||!e.isPrimary)return
  if(Math.hypot(e.clientX-drag.start,e.clientY-drag.startY)>8)drag.moved=true
  if(drag.moved)turn(e.clientX-drag.last)
  drag.last=e.clientX
}
fire.onpointerup=e=>{
  if(!drag||!e.isPrimary)return
  const rect=fire.getBoundingClientRect()
  const a=(e.clientX-rect.left)*2/rect.width-1,b=(e.clientY-rect.top)*2/rect.height-1
  if(!drag.moved&&!drag.fired&&a*a+b*b<=1)shoot(a,b,Math.max(.105,50/rect.width))
  drag=null
}
fire.oncontextmenu=e=>e.preventDefault()
fire.onpointercancel=fire.onlostpointercapture=()=>drag=null
window.addEventListener('blur',()=>drag=null)
fire.onclick=e=>{if(!e.detail)shoot(spot.a,spot.b,.1)}
document.onkeydown=e=>{
  if(e.code==='Space'&&!document.querySelector('dialog[open]')&&e.target===document.body){
    e.preventDefault()
    shoot(spot.a,spot.b,.1)
  }
}
$('boost').onclick=()=>{
  tick()
  if(!activate(s))return
  fx(1000,.45)
  update()
  save()
}
const paths=[
'M7 34 21 20M12 15 26 29M21 20 34 7M22 9 30 5 35 10 31 18',
'M21 3 7 24H19L16 37 33 15H21Z',
'M5 35 30 10M17 5 35 23M14 13 27 26M5 26 14 35',
'M6 26 25 7 33 15 14 34ZM14 17 23 26M3 37 9 31',
'M3 25 23 5M9 31 29 11M15 37 35 17M9 19 21 31',
'M7 32 15 20Q15 5 35 5Q35 25 20 25ZM22 12 28 18M3 26 8 21M14 37 19 32',
'M4 20 20 4 36 20 20 36Z M12 20 20 12 28 20 20 28Z',
'M20 3A17 17 0 1 1 3 20A11 11 0 1 1 14 31A6 6 0 1 1 20 25',
'M4 36 21 19M10 36 27 19M4 30 21 13M17 9 31 23 37 3Z',
'M20 3V37M3 20H37M8 8 32 32M8 32 32 8M20 11 29 20 20 29 11 20Z',
'M3 20A17 17 0 1 0 37 20A17 17 0 1 0 3 20M1 28 39 12'
]
const list=$('list'),tabs=[...document.querySelectorAll('nav button')]
let rows=[]
function row(name,i,action){
  const el=document.createElement('div')
  el.className='row'
  el.innerHTML='<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" style="color:hsl('+(174+i*24)+' 90% 78%)"><path d="'+paths[i]+'"/></svg><div>'+name+'<span></span></div><button class="cost"></button>'
  const button=el.querySelector('button')
  button.setAttribute('aria-label',name)
  const title=el.querySelector('div')
  const badge=document.createElement('em')
  title.insertBefore(badge,title.firstElementChild)
  el.addEventListener('click',e=>{
    if(!button.contains(e.target)&&!button.disabled)button.click()
  })
  button.onclick=()=>{
    tick()
    action()
    if(el.isConnected&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      el.animate([{backgroundColor:'#205051'},{backgroundColor:'transparent'}],{duration:380})
    }
    fx(740)
    update()
    save()
  }
  list.append(el)
  const caption=el.querySelector('span')
  const meter=document.createElement('i')
  if(tab===0&&name!=='Tap amplifier'){
    meter.className='meter'
    caption.after(meter)
  }
  let previous
  rows.push((sub,cost,locked,count,owned)=>{
    labelText(badge,owned??'')
    if(count!==previous){
      meter.hidden=!count
      previous=count
      meter.style.setProperty('--pct',((count%10)*10)+'%')
      meter.title=(10-count%10)+' until double output'
    }
    labelText(caption,sub)
    if(button.disabled!==locked)button.disabled=locked
    labelText(button,cost)
  })
}
const order=[0,-1,...guns.slice(1).map((_,i)=>i+1)]
function show(n){
  tab=n
  $('batch').hidden=n!==0
  tabs.forEach((b,i)=>{b.classList.toggle('active',i===n);b.setAttribute('aria-pressed',String(i===n))})
  list.replaceChildren()
  list.scrollTop=0
  rows=[]
  if(n===0){
    for(const i of order)row(i<0?'Tap amplifier':guns[i][0],i+1,()=>{
      const bought=purchase(s,i,batch)
      if(i===0&&bought&&s.fleet[0]===1)notice('Plasma lance online · Firing automatically')
      if(i>=0&&bought&&s.fleet[i]%10===0)notice(guns[i][0]+' · Double output')
    })
  }else if(n===1){
    list.innerHTML='<small>Automation</small>'
    row('Auto Overcharge',1,()=>{
      if(!autoUnlocked(s))return
      s.auto=!s.auto
      if(s.auto)activate(s)
      notice(s.auto?'Auto Overcharge on':'Auto Overcharge off')
    })
    list.insertAdjacentHTML('beforeend','<small>Research · Lasts this run</small>')
    for(const [name,key,icon] of techs)row(name,icon,()=>upgrade(s,key))
    list.insertAdjacentHTML('beforeend','<p>Every fifth world is a fortress. Break through its armour for three matter.</p>')
  }else{
    list.innerHTML='<small>The great collapse</small><p>Glass 10 worlds to gain your first entropy. Each entropy adds 50% permanent damage. Restart with one plasma lance. Keep entropy and automation. Other weapons, research and resources reset.</p>'
    row('Collapse',10,()=>{
      if(!reward(s))return
      $('offer').textContent='Gain '+reward(s)+' entropy and raise permanent damage from ×'+fmt(1+s.entropy*.5)+' to ×'+fmt(1+(s.entropy+reward(s))*.5)+'.'
      $('reset').showModal()
    })
  }
  update()
}
$('cancel').onclick=()=>$('reset').close()
$('accept').onclick=()=>{
  $('reset').close()
  s=collapse(s)
  chain=expires=0
  targetWorld=-1
  explode()
  show(0)
  notice('New run · Plasma lance online')
  save()
}
$('batch').onclick=()=>{
  batch=!batch
  $('batch').setAttribute('aria-pressed',String(batch))
  $('batch').textContent=batch?'Buy 10':'Buy ×1'
  notice(batch?'Buy up to the next multiple of 10':'Buy one at a time')
  update()
}
tabs.forEach((b,i)=>b.onclick=()=>show(i))
function labelText(node,value){
  if(node.textContent!==value)node.textContent=value
}
function update(){
  const w=world(s.n),left=hp(s)-s.damage,f=factor()
  if(targetWorld!==s.n)moveSpot()
  if(mapWorld!==s.n){
    drawRoute()
    $('trail').getAnimations().forEach(anim=>anim.cancel())
    $('bar').getAnimations().forEach(anim=>anim.cancel())
  }
  if(atlas.open)mapStatus()
  const fort=fortress(s.n)
  field.classList.toggle('fort',fort)
  labelText($('sector'),'World '+String(s.n+1).padStart(3,'0')+'  /  '+(fort?'Fortress · 3 ◆':w.type[0]))
  if(s.time>=expires)chain=0
  const armed=s.fleet.some(Boolean)
  const hint=!armed
    ? s.energy>=15?'Automatic fire ready · Buy your first lance':s.energy?'Plasma lance · '+Math.ceil(15-s.energy)+' more energy':'Tap to fire · Aim for gold for 4× damage'
    :chain?(3-chain)+' more gold '+(chain===1?'hits':'hit')+' for a salvo · '+Math.ceil((expires-s.time)/1000)+'s'
    :s.matter&&!s.research&&!s.command&&!s.link?'Spend matter in Research':fort?'Fortress · Worth 3 matter':'Hold to fire · 3 gold hits trigger a salvo'
  labelText($('hint'),hint)
  list.classList.toggle('starter',tab===0&&!armed&&s.energy>=15)
  tabs[1].classList.toggle('available',techs.some(([,key])=>s.matter>(s[key]??0)))
  tabs[2].classList.toggle('available',reward(s)>0)
  $('boost').classList.toggle('online',f>1)
  if(s.ready>s.time)$('boost').style.setProperty('--charge',Math.max(0,100-(s.ready-s.time)/450)+'%')
  labelText($('planet'),w.name)
  const progress=(left/hp(s)*100).toFixed(2)+'%'
  if(progress!==lastProgress){
    $('trail').style.width=$('bar').style.width=progress
    lastProgress=progress
  }
  labelText($('health'),fmt(Math.ceil(left))+' / '+fmt(hp(s)))
  labelText($('energy'),fmt(Math.floor(s.energy)))
  labelText($('matter'),fmt(s.matter))
  labelText($('power'),fmt(power(s)*f))
  labelText($('rate'),fmt(dps(s)*f))
  $('boost').disabled=s.ready>s.time
  labelText($('boostLabel'),(s.auto?'Auto · ':'')+(f>1?'10× · '+Math.ceil((s.until-s.time)/1000)+'s':s.ready>s.time?'Cooling · '+Math.ceil((s.ready-s.time)/1000)+'s':'Overcharge ×10'))
  if(tab===0)order.forEach((i,j)=>{
    const pack=bundle(s,i,batch)
    const quantity=pack.count||1
    const count=i<0?s.tap:s.fleet[i]
    const gain=marginal(s,i,quantity)*f
    const label=i<0?'+'+(gain<100?Number(gain.toFixed(2)):fmt(gain))+' per tap':!armed&&i===0?'Automatic fire · +'+fmt(gain)+' DPS':'+'+fmt(gain)+' DPS'+(count&&count%10+quantity>=10?' · Double output':'')
    rows[j](label,(batch&&pack.count?'×'+pack.count+' · ':'')+'ϟ '+fmtPrice(pack.cost),!pack.count,i<0?undefined:count,count?(i<0?'Lv ':'×')+count:'')
  })
  if(tab===1){
    const unlocked=autoUnlocked(s)
    rows[0](unlocked?'Every minute · Works offline':'Clear your first fortress',unlocked?(s.auto?'On':'Off'):'Locked',!unlocked)
    if(unlocked)list.querySelector('.cost').setAttribute('aria-pressed',String(!!s.auto))
  }
  if(tab===1)techs.forEach(([,key,,description],j)=>{
    const level=s[key]??0
    rows[j+1]('Lv '+level+' · '+description,'◆ '+(level+1),s.matter<=level)
  })
  if(tab===2)rows[0](s.entropy+' entropy · '+(10*(reward(s)+1)**2-s.n)+' worlds to next reward','+'+reward(s)+' entropy',!reward(s))
}
let mapWorld=-1,lastProgress=''
const regions=['Orion Drift','Cinder Belt','Veil Nebula','Frost Reach','Hollow Sun','Eventide']
function drawRoute(){
  mapWorld=s.n
  const index=Math.floor(s.n/5),start=index*5
  $('mapTitle').textContent='Sector '+String(index+1).padStart(2,'0')
  $('region').textContent=regions[index%regions.length]
  $('route').replaceChildren()
  $('worlds').replaceChildren()
  for(let n=start;n<start+5;n++){
    const w=world(n)
    const status=n<s.n?'cleared':n===s.n?'here':'ahead'
    const item=document.createElement('li')
    item.className=status
    item.style.setProperty('--sea','rgb('+w.type[1]+')')
    item.style.setProperty('--land','rgb('+w.type[2]+')')
    item.innerHTML='<i></i><div>'+w.name+'<span>'+w.type[0]+(fortress(n)?' · Fortress':'')+'</span></div><b></b>'
    item.querySelector('b').textContent=n<s.n?'Glassed':n===s.n?'In orbit':fortress(n)?'3 ◆':'1 ◆'
    $('worlds').append(item)
    const dot=document.createElement('i')
    dot.className=status
    $('route').append(dot)
  }
}
function mapStatus(){
  const goal=!autoUnlocked(s)?'Clear world 5 to unlock Auto Overcharge.':s.n<10?'Clear world 10 to unlock Collapse.':'Collapse now for '+reward(s)+' entropy.'
  const seconds=(hp(s)-s.damage)/dps(s)
  const time=seconds<60?Math.ceil(seconds)+'s':seconds<3600?Math.ceil(seconds/60)+'m':fmt(Math.ceil(seconds/3600))+'h'
  labelText($('objective'),goal+(dps(s)?' Current world at base DPS · '+time:''))
}
$('chart').onclick=()=>{mapStatus();atlas.showModal()}
$('back').onclick=$('resume').onclick=()=>atlas.close()

// Comets only run in the foreground and are optional, with no idle penalty.
const comet=$('comet')
let arrival=performance.now()+16000,departure=0
function retireComet(){
  comet.hidden=true
  arrival=performance.now()+30000+Math.random()*18000
}
function visit(t){
  if(!comet.hidden){
    if(t>=departure)retireComet()
  }else if(t>=arrival&&!manual.open&&!atlas.open&&!drag){
    departure=t+10500
    comet.hidden=false
    comet.classList.toggle('reverse',Math.random()<.5)
  }
}
comet.onclick=()=>{
  if(comet.hidden||performance.now()>=departure)return
  retireComet()
  tick()
  const value=cometValue(s)
  s.energy+=value
  notice('Comet caught · +'+fmt(value)+' energy')
  fx(1100,.25)
  save()
  update()
}
let lastFrame=0,lastUI=0
const next=guns.map(()=>0)
function frame(t){
  requestAnimationFrame(frame)
  if(document.hidden||t-lastFrame<15)return
  lastFrame=t
  visit(t)
  if(drag&&!drag.moved&&t>=drag.repeat&&!manual.open&&!atlas.open){
    shoot(drag.a,drag.b,drag.fired?0:drag.reach)
    drag.fired=true
    drag.repeat=t+245
  }else tick()
  s.fleet.forEach((count,i)=>{
    if(count&&t>=next[i]){
      next[i]=t+guns[i][3]*1000/Math.min(count,3)
      const angle=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*.93
      strike(s,r*Math.cos(angle),r*Math.sin(angle),i)
    }
  })
  render(s,t,!!drag)
  if(t-lastUI>140){update();lastUI=t}
}
tick()
show(0)
requestAnimationFrame(frame)
setInterval(()=>{if(!document.hidden)save()},3000)
document.addEventListener('visibilitychange',()=>{drag=null;retireComet();tick();save()})
window.addEventListener('pagehide',save)
