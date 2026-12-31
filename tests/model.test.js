import test from 'node:test'
import assert from 'node:assert/strict'
import {marginal,activate,autoUnlocked,cometValue,collapse,fresh,hit,power,hp,buy,advance,reward,dps,aimedShot,upgrade,bundle,purchase} from '../site/model.js'

test('five taps buy automation',()=>{
  const s=fresh()
  for(let i=0;i<5;i++)hit(s,power(s))
  assert.ok(buy(s,0))
  assert.equal(s.energy,0)
  assert.equal(buy(s,0),false)
  assert.equal(dps(s),1)
})
test('overkill carries across planets and clears scars',()=>{
  const s=fresh()
  s.scars.push([4,5,6])
  assert.equal(hit(s,hp(s)+hp({n:1})+3),2)
  assert.equal(s.damage,3)
  assert.equal(s.matter,2)
  assert.deepEqual(s.scars,[])
})
test('offline credit respects boost expiry and eight hour cap',()=>{
  const s=fresh()
  s.fleet[0]=1
  s.until=s.time+15000
  const end=s.time+86400000
  assert.equal(advance(s,end).amount,28800+135)
  assert.equal(advance(s,end).amount,0)
})
test('milestones and entropy multiply weapon damage',()=>{
  const s=fresh(1)
  s.fleet[0]=10
  assert.equal(dps(s),30)
  assert.equal(reward({n:9}),0)
  assert.equal(reward({n:10}),1)
})

test('a fortress gives three matter, online or away',()=>{
  const s=fresh()
  s.n=4
  s.fleet[0]=1
  const clone=structuredClone(s)
  hit(s,hp(s)+1)
  advance(clone,clone.time+(hp(clone)+1)*1000)
  assert.equal(s.matter,3)
  assert.equal(clone.matter,3)
  assert.equal(clone.damage,1)
})
test('the third aimed hit adds two seconds of fleet damage under overcharge',()=>{
  const s=fresh()
  s.fleet[0]=3
  s.until=s.time+1000
  assert.equal(aimedShot(s,true,2).damage,180)
  assert.equal(s.energy,180)
})
test('research works on old saves and respects matter balance',()=>{
  const s=fresh()
  s.fleet[0]=4
  s.matter=2
  assert.ok(upgrade(s,'command'))
  assert.equal(dps(s),7)
  assert.ok(upgrade(s,'link'))
  assert.equal(power(s),3.35)
  assert.equal(upgrade(s,'command'),false)
})
test('bulk buys stop at the next ten and charge each individual price',()=>{
  const s=fresh()
  s.energy=33
  assert.deepEqual(bundle(s,0,true),{count:2,cost:33})
  purchase(s,0,true)
  assert.equal(s.energy,0)
  s.energy=1e6
  assert.equal(purchase(s,0,true),8)
  assert.equal(dps(s),20)
})


test('auto Overcharge requires a cleared fortress and accounts for partial cycles',()=>{
  const s=fresh()
  s.fleet[0]=1
  s.auto=true
  assert.equal(advance(s,s.time+1000).amount,1)
  s.total=5
  const start=s.time
  assert.equal(advance(s,start+65000).amount,245)
  assert.equal(s.until,start+75000)
  assert.equal(s.ready,start+120000)
  assert.equal(advance(s,start+80000).amount,105)
})
test('automatic mode honours an existing manual boost and the offline cap',()=>{
  const s=fresh(0,6)
  s.fleet[0]=1
  activate(s)
  advance(s,s.time+5000)
  s.auto=true
  assert.equal(advance(s,s.time+60000).amount,195)
  assert.equal(advance(s,s.time+86400000).amount,28800*3.25)
})
test('collapse retains automation and starts a new fleet',()=>{
  const s=fresh(0,10)
  s.n=10
  s.auto=true
  s.research=4
  const next=collapse(s)
  assert.ok(autoUnlocked(next)&&next.auto)
  assert.equal(next.n,0)
  assert.equal(next.research,0)
  assert.equal(dps(next),1.5)
  assert.equal(cometValue(next),54)
  next.fleet[0]=5
  assert.equal(cometValue(next),113)
})

test('arsenal shows the actual gain, including milestones, bulk buys and linked damage',()=>{
  const s=fresh(2)
  s.command=2
  s.link=2
  s.fleet[0]=9
  s.energy=90000
  for(const i of [0,1,-1]){
    const stat=i<0?power:dps
    const gain=marginal(s,i,bundle(s,i,true).count)
    const before=stat(s)
    purchase(s,i,true)
    assert.ok(Math.abs(stat(s)-before-gain)<1e-8)
  }
})
