// Optional local regression check. Requires Playwright and a local static server.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')

async function main(){
  const {fresh}=await import('../site/model.js')
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH,
    args:['--js-flags=--jitless']
  })
  try{
    for(const software of [false,true]){
      const page=await browser.newPage({viewport:{width:412,height:915},deviceScaleFactor:2.6})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      const state=fresh()
      state.n=65
      state.fleet.fill(5)
      state.scars=Array.from({length:80},(_,i)=>[i*157%1024,i*97%512,34])
      await page.addInitScript(({state,software})=>{
        localStorage.setItem('glassing.v1',JSON.stringify(state))
        const get=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(type,...args){
          if(type==='webgl2'&&software)return null
          const result=get.call(this,type,...args)
          if(result&&type==='webgl2')window.gpu=true
          return result
        }
        window.samples=[]
        const raf=window.requestAnimationFrame
        window.requestAnimationFrame=fn=>raf(t=>{
          const start=performance.now()
          fn(t)
          window.samples.push(performance.now()-start)
        })
      },{state,software})
      await page.goto('http://127.0.0.1:8080/')
      await page.waitForTimeout(1200)
      await page.evaluate(()=>{window.samples=[]})
      await page.waitForTimeout(3200)
      const {samples,gpu}=await page.evaluate(()=>({samples:window.samples,gpu:!!window.gpu}))
      assert.deepEqual(errors,[])
      assert.ok(samples.length)
      samples.sort((a,b)=>a-b)
      const percentile=q=>samples[Math.floor(q*samples.length)].toFixed(2)
      console.log({gpu,callbacks:samples.length,medianMs:percentile(.5),p95Ms:percentile(.95)})
      await page.close()
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
