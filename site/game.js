import {guns,world,fresh,hp,price,output,dps,power,reward,buy,hit,advance} from './model.js'
import {strike,explode,turn,render} from './scene.js'

const $=id=>document.getElementById(id)
const key='glassing.v1'
let s=fresh(),tab=0,timer,audio,sound=false
try {s=JSON.parse(localStorage.getItem(key))||s} catch {}
function save(){
  try{localStorage.setItem(key,JSON.stringify(s))}
  catch{$('storage').textContent='Storage unavailable. Progress will be lost on reload.'}
}
const compact=new Intl.NumberFormat('en-GB',{notation:'compact',maximumFractionDigits:1})
const fmt=v=>v>=1e15?v.toExponential(2):compact.format(v)
function notice(msg){
  $('toast').textContent=msg
  clearTimeout(timer)
  timer=setTimeout(()=>$('toast').textContent='',3000)
}
function fx(freq,duration=.15){
  if(!sound)return
  const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime
  osc.frequency.value=freq
  osc.frequency.exponentialRampToValueAtTime(32,t+duration)
  gain.gain.value=.085
  gain.gain.exponentialRampToValueAtTime(.001,t+duration)
  osc.connect(gain).connect(audio.destination)
  osc.start();osc.stop(t+duration)
}
$('sound').onclick=()=>{
  audio??=new AudioContext()
  audio.resume()
  sound=!sound
  $('sound').textContent=sound?'Sound on':'Sound off'
  fx(680)
}
const manual=document.querySelector('dialog')
$('info').onclick=()=>{
  $('record').textContent='Worlds glassed · '+s.total+' lifetime / '+s.n+' this run'
  manual.showModal()
}
$('close').onclick=()=>manual.close()
function destroyed(count){
  if(!count)return
  explode()
  fx(135,.85)
  notice(world(s.n-1).name+' glassed · +'+count+' matter')
}
function tick(){
  const {worlds,amount,elapsed}=advance(s,Date.now())
  if(elapsed>30000&&amount)notice('Away · +'+fmt(amount)+' energy · +'+worlds+' matter')
  else destroyed(worlds)
}
const factor=()=>Date.now()<s.until?10:1
function shoot(a=0,b=0){
  tick()
  strike(s,a,b)
  fx(490)
  destroyed(hit(s,power(s)*factor()))
  update()
  if(s.time-lastTapSave>500){save();lastTapSave=s.time}
}
let lastTapSave=0
const fire=$('fire')
let drag=null
fire.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  drag={start:e.clientX,last:e.clientX,moved:false}
  fire.setPointerCapture(e.pointerId)
}
fire.onpointermove=e=>{
  if(!drag||!e.isPrimary)return
  if(Math.abs(e.clientX-drag.start)>5)drag.moved=true
  if(drag.moved)turn(e.clientX-drag.last)
  drag.last=e.clientX
}
fire.onpointerup=e=>{
  if(!drag||!e.isPrimary)return
  const rect=fire.getBoundingClientRect()
  const a=(e.clientX-rect.left)*2/rect.width-1,b=(e.clientY-rect.top)*2/rect.height-1
  if(!drag.moved&&a*a+b*b<=1)shoot(a,b)
  drag=null
}
fire.onpointercancel=()=>drag=null
fire.onclick=e=>{if(!e.detail)shoot()}
document.onkeydown=e=>{
  if(e.code==='Space'&&!manual.open&&e.target===document.body){
    e.preventDefault()
    shoot()
  }
}
$('boost').onclick=()=>{
  tick()
  if(s.time<s.ready)return
  s.until=s.time+15000
  s.ready=s.time+60000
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
  button.onclick=()=>{
    tick()
    action()
    fx(740)
    update()
    save()
  }
  list.append(el)
  const caption=el.querySelector('span')
  rows.push((sub,cost,locked)=>{
    labelText(caption,sub)
    if(button.disabled!==locked)button.disabled=locked
    labelText(button,cost)
  })
}
const order=[0,-1,...guns.slice(1).map((_,i)=>i+1)]
function show(n){
  tab=n
  tabs.forEach((b,i)=>b.classList.toggle('active',i===n))
  list.replaceChildren()
  list.scrollTop=0
  rows=[]
  if(n===0){
    for(const i of order)row(i<0?'Tap amplifier':guns[i][0],i+1,()=>buy(s,i))
  }else if(n===1){
    list.innerHTML='<small>Fleet research</small><p>Each planet yields one matter. Every reactor level multiplies tap and fleet damage by 1.5 for this run.</p>'
    row('Fusion reactor',6,()=>{
      if(s.matter>s.research){s.matter-=s.research+1;s.research++}
    })
  }else{
    list.innerHTML='<small>The great collapse</small><p>Glass 10 worlds to gain your first entropy. Each entropy adds 50% permanent damage. Collapse resets all weapons, research and resources except entropy.</p>'
    row('Collapse',10,()=>{
      if(reward(s)&&confirm('Reset this run for '+reward(s)+' entropy?')){
        s=fresh(s.entropy+reward(s),s.total)
        explode()
        show(0)
      }
    })
  }
  update()
}
tabs.forEach((b,i)=>b.onclick=()=>show(i))
function labelText(node,value){
  if(node.textContent!==value)node.textContent=value
}
function update(){
  const w=world(s.n),left=hp(s)-s.damage,f=factor()
  labelText($('sector'),'World '+String(s.n+1).padStart(3,'0')+'  /  '+w.type[0])
  labelText($('planet'),w.name)
  $('bar').style.width=left/hp(s)*100+'%'
  labelText($('health'),fmt(Math.ceil(left))+' / '+fmt(hp(s)))
  labelText($('energy'),fmt(Math.floor(s.energy)))
  labelText($('matter'),fmt(s.matter))
  labelText($('power'),fmt(power(s)*f))
  labelText($('rate'),fmt(dps(s)*f))
  $('boost').disabled=s.ready>s.time
  labelText($('boost'),f>1?'10× · '+Math.ceil((s.until-s.time)/1000)+'s':s.ready>s.time?'Cooling · '+Math.ceil((s.ready-s.time)/1000)+'s':'Overcharge ×10')
  if(tab===0)order.forEach((i,j)=>{
    const count=s.fleet[i]
    const label=i<0?'Lv '+s.tap+' · +65% per tap':count+' owned · '+(count?fmt(output(s,i))+' DPS':'+'+fmt(guns[i][2]*power(s)/(3*1.65**s.tap))+' DPS')
    rows[j](label,'ϟ '+fmt(price(s,i)),s.energy<price(s,i))
  })
  if(tab===1)rows[0]('Lv '+s.research+' · ×'+fmt(1.5**s.research),'◆ '+(s.research+1),s.matter<=s.research)
  if(tab===2)rows[0](s.entropy+' entropy · '+s.n+' worlds','+'+reward(s)+' entropy',!reward(s))
}
let lastFrame=0,lastUI=0
const next=guns.map(()=>0)
function frame(t){
  requestAnimationFrame(frame)
  if(document.hidden||t-lastFrame<15)return
  lastFrame=t
  tick()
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
document.addEventListener('visibilitychange',()=>{tick();save()})
window.addEventListener('pagehide',save)
