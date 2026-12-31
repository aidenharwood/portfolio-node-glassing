import {createGlobe} from './gpu.js'
import {terrain} from './terrain.js'
import {world,hp} from './model.js'
const tau=Math.PI*2, clamp=x=>Math.min(1,Math.max(0,x))
const canvas=document.querySelector('#space'), ctx=canvas.getContext('2d')
const background=document.createElement('canvas'), sky=background.getContext('2d')
let globe=document.createElement('canvas'),surface,gpu
const section=document.querySelector('section'), fire=document.querySelector('#fire')
let x,y,r,size,pixels,coords,texture,seed,angle=0,dirty=true,last=0
const W=1024,H=512
const heat=new Uint8ClampedArray(W*H)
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
try {gpu=createGlobe(globe,W,H)} catch {}
function software(){
  const fallback=document.createElement('canvas')
  globe.replaceWith(fallback)
  globe=fallback
  surface=globe.getContext('2d')
  gpu=null
}
if(!gpu)software()
else globe.addEventListener('webglcontextlost',()=>{software();resize()})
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
  for(let i=0;i<700;i++){
    const a=rand()*innerWidth
    glow(sky,a,y+(x-a)*.46+(rand()+rand()-1)*r*1.7,rand()*r*.55+3,i%3?'#773fbb09':'#489ace0b')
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
  size=Math.min(gpu?768:304,Math.ceil(r*2*Math.min(devicePixelRatio,2)))
  Object.assign(globe.style,{left:x-r+'px',top:y-r+'px',width:r*2+'px',height:r*2+'px'})
  globe.width=globe.height=size
  dirty=true
  if(gpu)return
  pixels=surface.createImageData(size,size)
  coords=new Float32Array(size*size*5)
  // Cache the orthographic projection, sunlight and atmosphere for every pixel.
  for(let i=0;i<size*size;i++){
    const a=(i%size+.5)*2/size-1,b=(Math.floor(i/size)+.5)*2/size-1
    if(a*a+b*b>1)continue
    const z=Math.sqrt(1-a*a-b*b)
    coords.set([Math.atan2(a,z)*W/tau,(.5+Math.asin(b)/Math.PI)*H,
      clamp(.19-.71*a-.63*b+.38*z), (1-z)**3, z],i*5)
    pixels.data[i*4+3]=255
  }
  dirty=true
}
new ResizeObserver(resize).observe(section)

// Prepare the next terrain while the current planet is still in play.
let worker,prepared
try {
  worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})
  worker.onmessage=e=>{prepared=e.data}
  worker.onerror=()=>{worker.terminate();worker=null}
} catch {}
function drawGlobe(s) {
  const shift=Math.floor(angle*W/tau),damage=s.damage/hp(s)
  if(heatDirty){
    heat.fill(0)
    for(const [u,v,width] of s.scars) {
      const stretch=Math.min(4,1/Math.sin(Math.PI*v/H))
      const span=Math.ceil(width*stretch)
      for(let j=Math.max(-width,-v);j<=Math.min(width,H-1-v);j++){
        const row=(v+j)*W
        for(let i=-span;i<=span;i++){
          const squared=(i/stretch)**2+j*j
          if(squared>width*width)continue
          const index=row+((u+i)&1023)
          heat[index]=Math.max(heat[index],(1-Math.sqrt(squared)/width)*350)
        }
      }
    }
    gpu?.heat(new Uint8Array(heat.buffer))
    heatDirty=false
  }
  if(gpu)return gpu.draw(angle%tau,damage)
  const d=pixels.data
  for(let i=0;i<size*size;i++){
    const p=i*5
    if(!coords[p+4])continue
    const index=(Math.floor(coords[p+1])*W+((Math.floor(coords[p])+shift)&1023))
    const k=index*5,l=coords[p+2],rim=coords[p+3],night=texture[k+3]*(1-l)**4*(1-damage)
    const crack=texture[k+4], local=heat[index], rough=texture[k+2]*.18
    const burn=clamp((local+damage*damage*154-crack*.52-rough)/82)
    const edge=clamp(1-Math.abs(local-100-crack*.4-rough)/53)*clamp(1-texture[((index+48153)%524288)*5+4]/110)
    const lava=burn*(.1+1.55*clamp(1-crack/32)+edge*1.3+clamp((local-218)/37)*.46)
    const light=(.115+l*1.12)*(1-burn*.96)*(1-damage*.6)
    const j=i*4
    d[j]=texture[k]*light+rim*99+night+lava*287+6
    d[j+1]=texture[k+1]*light+rim*180+night*.7+lava*92+3
    d[j+2]=texture[k+2]*light+rim*290+night*.27+lava*18+18
  }
  surface.putImageData(pixels,0,0)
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
  fragments=Array.from({length:140},()=>[Math.random()*tau,Math.random()*1.7,performance.now()])
}
function orbit(t,i){
  const a=t*.00028*(i%2?-1:1)+i*2.4
  return [x+r*1.36*Math.cos(a),y+r*(.37*Math.sin(a)-.29*Math.cos(a))]
}
let effectsVisible=false
let lastDraw=-Infinity,previousShift=-1,previousDamage=-1
export function render(s,t,dragging){
  if(!size)return
  const w=world(s.n)
  if(seed!==w.seed){
    seed=w.seed
    texture=prepared?.seed===seed?prepared.map:terrain(w)
    prepared=null
    worker?.postMessage(world(s.n+1))
    gpu?.terrain(texture)
    dirty=heatDirty=true
  }
  if(!dragging)angle+=Math.min(80,t-last)*.000083
  last=t
  const shift=Math.floor(angle*W/tau)
  const damage=Math.round(s.damage/hp(s)*255)
  if((gpu && (!dragging||dirty||damage!==previousDamage)) || (!gpu && (dirty||shift!==previousShift||damage!==previousDamage)&&t-lastDraw>=45)){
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
