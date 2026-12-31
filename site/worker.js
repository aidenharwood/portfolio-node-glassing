import {terrain} from './terrain.js'
self.onmessage=({data})=>{
  const {rgb,lines}=terrain(data.world,data.opaque)
  self.postMessage({seed:data.world.seed,rgb,lines},[rgb.buffer,lines.buffer])
}
