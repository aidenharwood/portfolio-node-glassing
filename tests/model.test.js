import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,hit,power,hp,buy,advance,reward,dps} from '../site/model.js'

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
