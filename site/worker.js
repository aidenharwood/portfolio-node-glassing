import {terrain} from './terrain.js'
self.onmessage=({data})=>{
  const {rgb,lines,molten}=terrain(data.world,data.opaque)
  self.postMessage({seed:data.world.seed,rgb,lines,molten},molten?[rgb.buffer,lines.buffer,molten.buffer]:[rgb.buffer,lines.buffer])
}
