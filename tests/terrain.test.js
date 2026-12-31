import {test} from 'node:test'
import assert from 'node:assert/strict'
import {terrain} from '../site/terrain.js'
import {world} from '../site/model.js'

test('worker produces packed WebGL buffers and an opaque fallback',()=>{
  const w=world(0)
  const {rgb,lines}=terrain(w)
  assert.equal(rgb.byteLength,512*256*4)
  assert.equal(lines.byteLength,512*256)
  assert.deepEqual(terrain(w).rgb,rgb)
  const fallback=terrain(w,true)
  for(let i=3;i<rgb.length;i+=4)assert.equal(fallback.rgb[i],255)
})
