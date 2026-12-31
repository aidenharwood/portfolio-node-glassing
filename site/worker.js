import {terrain} from './terrain.js'
self.onmessage=({data})=>{
  const map=terrain(data)
  self.postMessage({seed:data.seed,map},[map.buffer])
}
