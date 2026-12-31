import {world,hp} from './model.js'
const tau=Math.PI*2, clamp=x=>Math.min(1,Math.max(0,x))
const canvas=document.querySelector('#space'), ctx=canvas.getContext('2d')
const background=document.createElement('canvas'), sky=background.getContext('2d')
const globe=document.createElement('canvas'), surface=globe.getContext('2d')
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
function resize() {
  const scale=Math.min(devicePixelRatio,2)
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
  size=Math.min(640,Math.ceil(r*2*scale))
  globe.width=globe.height=size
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
resize()

// Tile each noise octave around longitude so the seam stays invisible.
function terrain(w) {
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
function drawGlobe(s) {
  const d=pixels.data,shift=Math.floor(angle*W/tau),damage=s.damage/hp(s)
  if(heatDirty){
  heat.fill(0)
  for(const [u,v,width] of s.scars) {
    const stretch=Math.min(4,1/Math.sin(Math.PI*v/H))
    for(let j=-width;j<=width;j++)for(let i=-Math.ceil(width*stretch);i<=width*stretch;i++){
      const dist=Math.hypot(i/stretch,j)/width
      if(dist>1) continue
      const index=(v+j)*W+((u+i)&1023)
      heat[index]=Math.max(heat[index],(1-dist)*350)
    }
  }
  heatDirty=false
  }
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
export function render(s,t,dragging){
  const w=world(s.n)
  if(seed!==w.seed){seed=w.seed;texture=terrain(w);dirty=heatDirty=true}
  if(!dragging)angle+=Math.min(80,t-last)*.000083
  last=t
  if(dirty||!dragging)drawGlobe(s)
  dirty=false
  ctx.drawImage(background,0,0,innerWidth,innerHeight)
  glow(ctx,x,y,r*1.45,'#599fffab')
  ctx.strokeStyle='#bbb5ff45'
  ctx.lineWidth=1
  ctx.beginPath()
  ctx.ellipse(x,y,r*1.42,r*.36,-.22,0,tau)
  ctx.stroke()
  ctx.shadowColor='#65baff'
  ctx.shadowBlur=22
  ctx.drawImage(globe,x-r,y-r,r*2,r*2)
  ctx.shadowBlur=0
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
