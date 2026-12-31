import {createGlobe} from './gpu.js'
import {world,hp,fortress} from './model.js'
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
const farRing=layer(1,1),nearRing=layer(1,1)
canvas.before(background,farRing.canvas,globe,nearRing.canvas)
// Separate front/back arcs preserve occlusion without redrawing the belt every frame.
function environment(n){
  const sector=Math.floor(n/5)
  background.style.filter='hue-rotate('+[0,82,-56,-22,127,41][sector%6]+'deg)'
  const visible=n%5===1||n%5===3
  const tilt=n%5===1?-.33:.36
  const rand=random(812+n)
  const palette=world(n).type[2]
  for(const context of [farRing,nearRing]){
    const c=context.canvas
    c.hidden=!visible
    if(!visible)continue
    const scale=Math.min(1.5,devicePixelRatio)
    c.width=Math.ceil(r*3.1*scale)
    c.height=Math.ceil(r*1.9*scale)
    Object.assign(c.style,{left:x-1.55*r+'px',top:y-.95*r+'px',width:3.1*r+'px',height:1.9*r+'px'})
    context.scale(scale,scale)
    context.translate(1.55*r,.95*r)
    context.rotate(tilt)
    context.scale(1,.26)
    const start=context===nearRing?0:Math.PI
    for(let j=0;j<44;j++){
      if(j===9||j===10||j===31)continue
      const dist=r*(1.07+.009*j)
      const colour=j%3?'rgb('+palette+')':'#f7eaff'
      context.globalAlpha=.18+rand()*.42
      context.strokeStyle=colour
      context.lineWidth=r*.009
      context.beginPath()
      context.arc(0,0,dist,start,start+Math.PI)
      context.stroke()
    }
    context.fillStyle='#fff7d9'
    for(let i=0;i<180;i++){
      const a=start+rand()*Math.PI,dist=r*(1.06+rand()*.44)
      context.globalAlpha=rand()*.65
      context.fillRect(Math.cos(a)*dist,Math.sin(a)*dist,1,4)
    }
  }
}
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
  sky.fillStyle='#040812'
  sky.fillRect(0,0,innerWidth,innerHeight)
  glow(sky,x-r,y,r*2.6,'#16346588')
  glow(sky,x+r,y,r*2.7,'#3247737a')
  for(let i=0;i<260;i++){
    const a=rand()*innerWidth
    glow(sky,a,y+(x-a)*.46+(rand()+rand()-1)*r*1.7,rand()*r*.78+3,i%3?'#346c950b':'#489ace0b')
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
  sky.strokeStyle='#75cfff55'
  sky.beginPath()
  sky.arc(x,y,r-1,0,tau)
  sky.stroke()
  sky.shadowBlur=0
  // An eclipsed satellite and navigation ticks live on the static layer.
  sky.save()
  sky.translate(x-r*1.04,y-r*.69)
  const moon=r*.125
  glow(sky,0,0,moon*1.45,'#9acfff9c')
  const lunar=sky.createRadialGradient(moon*.37,moon*.24,0,moon*.18,moon*.18,moon*1.24)
  lunar.addColorStop(0,'#070a19')
  lunar.addColorStop(.76,'#11152b')
  lunar.addColorStop(.93,'#6575ae')
  lunar.addColorStop(1,'#daedff')
  sky.fillStyle=lunar
  sky.beginPath();sky.arc(0,0,moon,0,tau);sky.fill()
  sky.restore()
  sky.save()
  sky.translate(x,y)
  sky.lineWidth=1
  for(let i=0;i<96;i++){
    sky.rotate(tau/96)
    if(i%48>15&&i%48<33)continue
    sky.strokeStyle=i%4?'#a6dfff44':'#d6e3ffbb'
    sky.beginPath();sky.moveTo(r+10,0);sky.lineTo(r+(i%4?13:18),0);sky.stroke()
  }
  sky.restore()
  size=Math.min(gpu?480:360,Math.ceil(r*2*Math.min(devicePixelRatio,2)))
  Object.assign(globe.style,{left:x-r+'px',top:y-r+'px',width:r*2+'px',height:r*2+'px'})
  globe.width=globe.height=size
  section.style.setProperty("--travel",box.width+"px")
  if(current>=0)environment(current)
  dirty=true
  if(!gpu){
    // Cache the lighting once. The CPU path only composites images during play.
    shade=surface.createRadialGradient(size*.29,size*.21,0,size*.5,size*.5,size*.51)
    shade.addColorStop(0,'#ffffff16')
    shade.addColorStop(.49,'#04112315')
    shade.addColorStop(.90,'#010623bf')
    shade.addColorStop(1,'#85d9ffff')
  }
}
const magma=layer(width,height)
let shade
new ResizeObserver(resize).observe(section)

// Only one job in flight. Skip obsolete worlds when a strong fleet chains kills.
let worker,prepared,pending=false,current=-1,ready=false
try {
  worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})
  worker.onmessage=({data})=>{
    pending=false
    if(!gpu&&!data.molten){prepare();return}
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
    magma.putImageData(new ImageData(data.molten,width,height),0,0)
    map.putImageData(new ImageData(data.rgb,width,height),0,0)
  }
  dirty=ready=true
}
function startWorld(n){
  current=n
  environment(n)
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
  if(ready&&damage>.18){
    surface.globalAlpha=clamp((damage-.18)*1.21)**1.6
    surface.drawImage(magma.canvas,left,0,size*2,size)
    surface.drawImage(magma.canvas,left+size*2,0,size*2,size)
    surface.globalAlpha=1
  }
  for(const [u,v,radius] of s.scars){
    const lon=u*tau/W-angle,lat=(v/H-.5)*Math.PI
    if(Math.cos(lon)<0)continue
    const a=half*(1+Math.sin(lon)*Math.cos(lat)),b=half*(1+Math.sin(lat))
    const span=radius*size*2.25/W
    surface.drawImage(crater.canvas,a-span,b-span,span*2,span*2)
  }
  surface.restore()
}
const crater=layer(64,64)
// Break up the crater edge once and reuse the sprite at every impact.
const randomRock=random(806)
const rim=crater.createRadialGradient(32,32,0,32,32,31)
rim.addColorStop(0,'#ffbd56')
rim.addColorStop(.27,'#e3490b')
rim.addColorStop(.48,'#290d19')
rim.addColorStop(.71,'#4e100e')
rim.addColorStop(1,'#3c090500')
crater.fillStyle=rim
crater.fillRect(0,0,64,64)
crater.translate(32,32)
for(let i=0;i<56;i++){
  crater.rotate(tau/56)
  const dist=12+randomRock()*9
  crater.strokeStyle=i%3?'#ff8627af':'#ffda7fbb'
  crater.lineWidth=1+randomRock()*1.5
  crater.beginPath()
  crater.moveTo(dist,0)
  crater.lineTo(dist+randomRock()*5,3)
  if(i%5===0)crater.lineTo(27,1)
  crater.stroke()
}
function drawGlobe(s) {
  const damage=s.damage/hp(s)
  if(!gpu)return drawSoftware(s,damage)
  if(heatDirty)paintImpacts(s)
  gpu.draw(angle%tau,damage)
}
export function turn(dx){angle-=dx/r;dirty=true}
export function strike(s,a,b,i=-1,salvo=false) {
  const z=Math.sqrt(Math.max(0,1-a*a-b*b))
  const u=Math.floor((angle+Math.atan2(a,z))*W/tau)&1023
  const v=Math.floor((.5+Math.asin(b)/Math.PI)*H)
  heatDirty=true
  s.scars.push([u,v,salvo?36:i<0?17:12+i*3])
  if(s.scars.length>80)s.scars.shift()
  const start=performance.now()
  beams.push({a,b,i,start})
  if(salvo)s.fleet.forEach((count,index)=>{
    if(count)beams.push({a,b,i:index,start})
  })
  if(beams.length>26)beams.splice(0,beams.length-26)
  dirty=true
}
const colours=['#6bfffa','#9fa5ff','#ffbc67','#eb7ffe','#ff7155','#9c88ff','#48bfef','#ff9f55','#ffd774','#f56eff']
const ships=colours.map((colour,i)=>{
  const ship=layer(96,80)
  ship.translate(46,40)
  glow(ship,-20,0,20,colour+'bb')
  const hulls=[
    'M34 0 0 -7 -21 -18 -15 -4 -25 0 -15 4 -21 18 0 7Z',
    'M32 -10 6 -12 -8 -23 -19 -19 -15 -5 -24 0 -15 5 -19 19 -8 23 6 12 32 10 8 0Z',
    'M32 0 14 -10 10 -19 -23 -16 -13 -8 -22 0 -13 8 -23 16 10 19 14 10Z'
  ]
  const hull=new Path2D(hulls[i%3])
  ship.fillStyle='#1d2346'
  ship.strokeStyle=colour
  ship.lineWidth=2.8
  ship.fill(hull);ship.stroke(hull)
  ship.fillStyle='#edf6ff'
  ship.fill(new Path2D('M22 0 -13 -6 -5 0 -13 6Z'))
  ship.fillStyle=colour
  ship.fillRect(-21,-3,9,6)
  return ship.canvas
})
const ember=layer(36,36)
glow(ember,18,18,18,'#ff993c')
glow(ember,18,18,7,'#fff1a1')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const remnant=layer(288,288)
let shards=[]
let blast=-Infinity
// Clip a square against the bisectors of nearby points to build irregular
// fracture cells. Reuse the paths across worlds, even when the viewport changes.
function crust(){
  const rand=random(842)
  const sites=Array.from({length:17},(_,i)=>{
    const a=i*2.4,dist=Math.sqrt((i+.3)/17)
    return [Math.cos(a)*dist,Math.sin(a)*dist]
  })
  return sites.map(([u,v])=>{
    let poly=[[-1,-1],[1,-1],[1,1],[-1,1]]
    for(const [a,b] of sites){
      if(a===u&&b===v)continue
      const side=([px,py])=>(px-(a+u)/2)*(a-u)+(py-(b+v)/2)*(b-v)
      const next=[]
      for(let i=0;i<poly.length;i++){
        const p=poly[i],q=poly[(i+1)%poly.length],d=side(p),e=side(q)
        if(d<=0)next.push(p)
        if((d<=0)!==(e<=0)){
          const t=d/(d-e)
          next.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])
        }
      }
      poly=next
    }
    const cut=new Path2D()
    for(const [px,py] of poly)cut.lineTo(px,py)
    cut.closePath()
    return {cut,u,v,speed:.8+rand()*.84,spin:(rand()-.5)*.68}
  })
}
export function explode(){
  beams=[]
  const now=performance.now()
  if(!size||now-blast<900||reduced.matches)return
  blast=now
  if(!shards.length)shards=crust()
  if(gpu)gpu.draw(angle%tau,.78)
  remnant.clearRect(0,0,288,288)
  remnant.drawImage(globe,0,0,288,288)
  for(const item of [globe,farRing.canvas,nearRing.canvas]){
    item.animate([{opacity:0,transform:'scale(.82)'},{opacity:0,transform:'scale(.84)',offset:.22},{opacity:1,transform:'scale(1)'}],{duration:640,easing:'ease-out'})
  }
  fragments=Array.from({length:54},()=>[Math.random()*tau,.3+Math.random()*1.45,blast])
}
function orbit(t,i){
  const a=t*.00028*(i%2?-1:1)+i*2.4
  return [x+r*1.33*Math.cos(a),y+r*(.37*Math.sin(a)-.29*Math.cos(a))]
}
function ring(a,b,radius,colour,width){
  ctx.strokeStyle=colour
  ctx.lineWidth=width
  ctx.beginPath();ctx.arc(a,b,radius,0,tau);ctx.stroke()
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
  const fort=fortress(s.n)
  if(!fort&&!beams.length&&!fragments.length&&!s.fleet.some(Boolean)&&!effectsVisible)return
  ctx.clearRect(0,0,innerWidth,innerHeight)
  effectsVisible=fort||!!(beams.length||fragments.length||s.fleet.some(Boolean))
  const age=clamp((t-blast)/900)
  if(age<.68&&shards.length&&!reduced.matches){
    const f=age/.68
    ctx.globalAlpha=(1-f*f)**2
    for(const piece of shards){
      ctx.save()
      ctx.translate(x+piece.u*r*f*piece.speed,y+piece.v*r*f*piece.speed)
      ctx.rotate(piece.spin*f)
      ctx.scale(r,r)
      ctx.beginPath()
      ctx.arc(0,0,.995,0,tau)
      ctx.clip()
      ctx.clip(piece.cut)
      ctx.drawImage(remnant.canvas,-1,-1,2,2)
      ctx.strokeStyle='#ff8844'
      ctx.lineWidth=.022
      ctx.stroke(piece.cut)
      ctx.restore()
    }
    ctx.globalAlpha=1
  }
  if(fort){
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(t*.00018)
    ctx.setLineDash([r*.21,r*.06])
    ring(0,0,r+5,'#ffbc65',3)
    ring(0,0,r+9,'#ff9f5477',1)
    ctx.restore()
  }
  for(let i=0;i<s.fleet.length;i++)if(s.fleet[i]){
    const [a,b]=orbit(t,i)
    ctx.save()
    ctx.translate(a,b)
    ctx.rotate(Math.atan2(y-b,x-a))
    const scale=Math.min(1.12,r/136)*(.78+Math.min(3,Math.floor(s.fleet[i]/10))*.13)
    ctx.scale(scale,scale)
    ctx.drawImage(ships[i],-23,-20,48,40)
    ctx.restore()
  }
  beams=beams.filter(o=>t-o.start<380)
  ctx.globalCompositeOperation='lighter'
  for(const o of beams){
    const [a,b]=o.i<0?[x+r*1.75,y-r*1.55]:orbit(t,o.i)
    const endX=x+o.a*r,endY=y+o.b*r
    const f=clamp(1-(t-o.start)/380)
    const colour=colours[o.i]??(s.until>s.time?'#ffbc4d':'#72e9ff')
    ctx.globalAlpha=f
    if(o.i>=0&&o.i%3===2)ctx.setLineDash([9,6])
    for(const [width,color] of [[13,colour+'32'],[4,colour],[1.3,'#ffffff']]){
      ctx.strokeStyle=color;ctx.lineWidth=width*f
      ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(endX,endY);ctx.stroke()
    }
    ctx.setLineDash([])
    ring(endX,endY,3+25*(1-f),colour,1.5*f)
    const radius=32*f
    ctx.drawImage(ember.canvas,endX-radius,endY-radius,radius*2,radius*2)
  }
  if(age<1&&!reduced.matches){
    ctx.globalAlpha=(1-age)**2
    ring(x,y,r*(.45+age*1.6),'#ffe8ae',2+r*.075*(1-age))
    glow(ctx,x,y,r*1.34,'#ffae79')
    ctx.globalAlpha=1-age
    for(const [a,v] of fragments){
      const radius=r*.09*(1-age)+2
      const distance=r*v*(.2+age)
      ctx.drawImage(ember.canvas,x+Math.cos(a)*distance-radius,y+Math.sin(a)*distance-radius,radius*2,radius*2)
    }
  }else fragments=[]
  ctx.globalAlpha=1
  ctx.globalCompositeOperation='source-over'
}
