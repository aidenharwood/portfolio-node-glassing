import {createGlobe} from './gpu.js'
import {world,hp} from './model.js'
const tau=Math.PI*2, clamp=x=>Math.min(1,Math.max(0,x))
const canvas=document.querySelector('#space'), ctx=canvas.getContext('2d')
const background=document.createElement('canvas'), sky=background.getContext('2d')
let globe=document.createElement('canvas'),surface,gpu
const section=document.querySelector('section'), fire=document.querySelector('#fire')
let x,y,r,size,seed,angle=0,dirty=true,last=0
const W=1024,H=512
// Saves use the original 1024 x 512 coordinate space.
const width=W/2,height=H/2
function layer(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  return canvas.getContext('2d')
}
const impacts=layer(width,height),stamp=layer(64,64),map=layer(width,height)
const falloff=stamp.createRadialGradient(32,32,0,32,32,32)
falloff.addColorStop(0,'white')
falloff.addColorStop(.27,'white')
falloff.addColorStop(1,'rgba(255,255,255,0)')
stamp.fillStyle=falloff
stamp.fillRect(0,0,64,64)
let heatDirty=true
let beams=[],fragments=[]

function random(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(1,'transparent')
  c.fillStyle=g
  c.fillRect(x-r,y-r,r*2,r*2)
}
canvas.before(background,globe)
try {gpu=createGlobe(globe,width,height)} catch {}
function software(){
  const fallback=document.createElement('canvas')
  globe.replaceWith(fallback)
  globe=fallback
  surface=globe.getContext('2d')
  gpu=null
}
if(!gpu)software()
else globe.addEventListener('webglcontextlost',()=>{software();seed=null;prepared=null;resize()})
function resize() {
  const scale=Math.min(devicePixelRatio,1.35)
  const box=section.getBoundingClientRect()
  x=box.width/2
  y=box.top+box.height*.51
  r=Math.max(20,Math.min(box.width*.354,(box.height-document.querySelector('.target').offsetHeight-document.querySelector('.controls').offsetHeight)*.397))
  Object.assign(fire.style,{left:x-r+'px',top:y-box.top-r+'px',width:2*r+'px',height:2*r+'px'})
  canvas.width=background.width=innerWidth*scale
  canvas.height=background.height=innerHeight*scale
  for(const c of [ctx,sky]) c.scale(scale,scale)
  const rand=random(123)
  sky.fillStyle='#050610'
  sky.fillRect(0,0,innerWidth,innerHeight)
  glow(sky,x-r,y,r*2.6,'#16346588')
  glow(sky,x+r,y,r*2.7,'#47257888')
  for(let i=0;i<260;i++){
    const a=rand()*innerWidth
    glow(sky,a,y+(x-a)*.46+(rand()+rand()-1)*r*1.7,rand()*r*.78+3,i%3?'#773fbb09':'#489ace0b')
  }
  for(let i=0;i<innerWidth*innerHeight/470;i++){
    const a=rand()*innerWidth,b=rand()*innerHeight,z=rand()**5
    sky.fillStyle='rgba(225,226,255,'+(.25+z*.75)+')'
    sky.fillRect(a,b,.65+z,.65+z)
    if(z>.94) glow(sky,a,b,6,'#bbaaff99')
  }
  glow(sky,x,y,r*1.45,'#599fffab')
  sky.strokeStyle='#bbb5ff45'
  sky.beginPath()
  sky.ellipse(x,y,r*1.42,r*.36,-.22,0,tau)
  sky.stroke()
  sky.shadowColor='#65baff'
  sky.shadowBlur=22
  sky.fillStyle='#3765a2'
  sky.beginPath()
  sky.arc(x,y,r-1,0,tau)
  sky.fill()
  sky.shadowBlur=0
  size=Math.min(gpu?480:360,Math.ceil(r*2*Math.min(devicePixelRatio,2)))
  Object.assign(globe.style,{left:x-r+'px',top:y-r+'px',width:r*2+'px',height:r*2+'px'})
  globe.width=globe.height=size
  dirty=true
  if(!gpu){
    // Cache the lighting once. The CPU path only composites images during play.
    shade=surface.createRadialGradient(size*.26,size*.23,0,size*.5,size*.5,size*.51)
    shade.addColorStop(0,'#ffffff16')
    shade.addColorStop(.6,'#04112355')
    shade.addColorStop(.93,'#020420b0')
    shade.addColorStop(1,'#85d9ffdd')
  }
}
let shade
new ResizeObserver(resize).observe(section)

// Only one job in flight. Skip obsolete worlds when a strong fleet chains kills.
let worker,prepared,pending=false,current=-1,ready=false
try {
  worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})
  worker.onmessage=({data})=>{
    pending=false
    if(data.seed===seed){
      install(data)
      prepare()
    }else if(ready && data.seed===world(current+1).seed)prepared=data
    else prepare()
  }
  worker.onerror=()=>{worker.terminate();worker=null}
} catch {}
function prepare(){
  if(!worker||pending||prepared)return
  pending=true
  worker.postMessage({world:world(current+(ready?1:0)),opaque:!gpu})
}
function install(data){
  if(gpu)gpu.terrain(data)
  else {
    // A WebGL context can be lost while the worker is producing a city-light alpha map.
    map.putImageData(new ImageData(data.rgb,width,height),0,0)
    map.globalCompositeOperation='destination-over'
    map.fillStyle='#264466'
    map.fillRect(0,0,width,height)
    map.globalCompositeOperation='source-over'
  }
  dirty=ready=true
}
function startWorld(n){
  current=n
  const w=world(n)
  seed=w.seed
  ready=false
  if(prepared?.seed===seed)install(prepared)
  prepared=null
  if(!ready){
    // Immediate low-cost terrain, also usable if worker creation is blocked.
    const rand=random(seed)
    map.fillStyle='rgb('+w.type[1].join(',')+')'
    map.fillRect(0,0,width,height)
    map.fillStyle='rgb('+w.type[2].join(',')+')'
    for(let i=0;i<16;i++){
      const a=rand()*width,b=rand()*height
      for(let j=0;j<18;j++){
        map.beginPath()
        map.arc(a+rand()*55-27,b+rand()*36-18,rand()*13,0,tau)
        map.fill()
      }
    }
  }
  prepare()
  if(gpu&&!ready)gpu.preview(map.canvas)
  dirty=heatDirty=true
}
function paintImpacts(s){
  // Keep alpha opaque so WebGL reads the gradient intensity even after unpremultiplication.
  impacts.fillStyle='black'
  impacts.fillRect(0,0,width,height)
  for(const [u,v,radius] of s.scars){
    const span=radius*Math.min(4,1/Math.sin(Math.PI*v/H))
    const left=(u-span)/2,top=(v-radius)/2
    impacts.drawImage(stamp.canvas,left,top,span,radius)
    if(left<0||left+span>width)
      impacts.drawImage(stamp.canvas,left+(left<0?width:-width),top,span,radius)
  }
  gpu.heat(impacts.canvas)
  heatDirty=false
}
function drawSoftware(s,damage){
  const half=size/2,offset=((angle/tau+.75)%1+1)%1*width
  surface.save()
  surface.beginPath()
  surface.arc(half,half,half,0,tau)
  surface.clip()
  // Wrap half the atlas across the visible hemisphere, using native canvas blits.
  const left=-offset*size*2/width
  surface.drawImage(map.canvas,left,0,size*2,size)
  surface.drawImage(map.canvas,left+size*2,0,size*2,size)
  surface.fillStyle=shade
  surface.fillRect(0,0,size,size)
  surface.fillStyle='rgba(218,54,12,'+damage*damage*.7+')'
  surface.fillRect(0,0,size,size)
  for(const [u,v,radius] of s.scars){
    const lon=u*tau/W-angle,lat=(v/H-.5)*Math.PI
    if(Math.cos(lon)<0)continue
    const a=half*(1+Math.sin(lon)*Math.cos(lat)),b=half*(1+Math.sin(lat))
    const span=radius*size*Math.PI/W
    surface.drawImage(crater.canvas,a-span,b-span,span*2,span*2)
  }
  surface.restore()
}
const crater=layer(64,64)
glow(crater,32,32,32,'#ff752b')
glow(crater,32,32,21,'#320808')
function drawGlobe(s) {
  const damage=s.damage/hp(s)
  if(!gpu)return drawSoftware(s,damage)
  if(heatDirty)paintImpacts(s)
  gpu.draw(angle%tau,damage)
}
export function turn(dx){angle-=dx/r;dirty=true}
export function strike(s,a,b,i=-1) {
  const z=Math.sqrt(Math.max(0,1-a*a-b*b))
  const u=Math.floor((angle+Math.atan2(a,z))*W/tau)&1023
  const v=Math.floor((.5+Math.asin(b)/Math.PI)*H)
  heatDirty=true
  s.scars.push([u,v,i<0?17:12+i*3])
  if(s.scars.length>80)s.scars.shift()
  beams.push({a,b,i,start:performance.now()})
  dirty=true
}
export function explode(){
  beams=[]
  fragments=Array.from({length:54},()=>[Math.random()*tau,Math.random()*1.7,performance.now()])
}
function orbit(t,i){
  const a=t*.00028*(i%2?-1:1)+i*2.4
  return [x+r*1.36*Math.cos(a),y+r*(.37*Math.sin(a)-.29*Math.cos(a))]
}
let effectsVisible=false
let lastDraw=-Infinity,previousShift=-1,previousDamage=-1
export function render(s,t,dragging){
  if(!size)return
  if(s.n!==current||seed===null)startWorld(s.n)
  if(!dragging)angle+=Math.min(80,t-last)*.000083
  last=t
  const shift=Math.floor(angle*W/tau)
  const damage=Math.round(s.damage/hp(s)*255)
  if(dirty||damage!==previousDamage||shift!==previousShift||(!dragging&&t-lastDraw>=32)){
    drawGlobe(s)
    previousShift=shift
    previousDamage=damage
    lastDraw=t
    dirty=false
  }
  if(!beams.length&&!fragments.length&&!s.fleet.some(Boolean)&&!effectsVisible)return
  ctx.clearRect(0,0,innerWidth,innerHeight)
  effectsVisible=!!(beams.length||fragments.length||s.fleet.some(Boolean))
  for(let i=0;i<s.fleet.length;i++)if(s.fleet[i]){
    const [a,b]=orbit(t,i)
    ctx.save()
    ctx.translate(a,b)
    ctx.rotate(Math.atan2(y-b,x-a))
    ctx.fillStyle='#bc9cff'
    ctx.beginPath()
    ctx.moveTo(12,0);ctx.lineTo(-10,-7);ctx.lineTo(-5,0);ctx.lineTo(-10,7);ctx.closePath();ctx.fill()
    glow(ctx,-7,0,11,'#a666ff')
    ctx.restore()
  }
  beams=beams.filter(o=>t-o.start<380)
  ctx.globalCompositeOperation='lighter'
  for(const o of beams){
    const [a,b]=o.i<0?[x+r*1.8,-10]:orbit(t,o.i)
    const endX=x+o.a*r,endY=y+o.b*r
    const f=clamp(1-(t-o.start)/380)
    ctx.globalAlpha=f
    for(const [width,color] of [[20,'#8722ff44'],[7,'#b133ff'],[2,'#ffffff']]){
      ctx.strokeStyle=color;ctx.lineWidth=width*f
      ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(endX,endY);ctx.stroke()
    }
    glow(ctx,endX,endY,48*f,'#ff7a34')
    glow(ctx,endX,endY,20*f,'#fff')
  }
  fragments=fragments.filter(o=>t-o[2]<900)
  for(const [a,v,start] of fragments){
    const f=clamp((t-start)/900)
    ctx.globalAlpha=1-f
    glow(ctx,x+Math.cos(a)*r*v*(.45+f),y+Math.sin(a)*r*v*(.45+f),r*.14*(1-f)+1,'#ff953a')
  }
  ctx.globalAlpha=1
  ctx.globalCompositeOperation='source-over'
}
