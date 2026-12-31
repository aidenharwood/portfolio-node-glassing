// The terrain and crack maps are constant for a whole world. Only upload
// the impact canvas when a weapon hits.
export function createGlobe(canvas, width, height) {
  const gl=canvas.getContext('webgl2',{alpha:true,depth:false,antialias:false})
  if(!gl)return null
  const program=gl.createProgram()
  function attach(type,source){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  attach(gl.VERTEX_SHADER,`#version 300 es
    out vec2 pos;
    void main(){
      vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(p,0.,1.);
      pos=vec2(p.x,-p.y);
    }`)
  attach(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    in vec2 pos;
    uniform sampler2D terrain,cracks,heat;
    uniform float angle,damage,preview;
    out vec4 color;
    float sat(float x){return clamp(x,0.,1.);}
    void main(){
      float z2=1.-dot(pos,pos);
      if(z2<=0.){color=vec4(0.);return;}
      float z=sqrt(z2);
      vec2 uv=vec2((atan(pos.x,z)+angle)/6.2831853,.5+asin(pos.y)/3.14159265);
      vec4 base=texture(terrain,uv);
      float crack=texture(cracks,uv).r*255.;
      float impact=texture(heat,uv).r*255.;
      float rough=base.b*45.9;
      float burn=sat((impact+damage*damage*154.-crack*.52-rough)/82.);
      float edge=sat(1.-abs(impact-100.-crack*.4-rough)/53.)*sat(1.-texture(cracks,uv+vec2(.0244,.0918)).r*2.32);
      float lava=burn*(.1+1.55*sat(1.-crack/32.)+edge*1.3+sat((impact-218.)/37.)*.46);
      float l=sat(.19+dot(vec3(pos,z),vec3(-.71,-.63,.38)));
      float light=(.115+l*1.12)*(1.-burn*.96)*(1.-damage*.6);
      float night=(1.-preview)*base.a*pow(1.-l,4.)*(1.-damage);
      float rim=pow(1.-z,3.);
      vec3 rgb=base.rgb*light+night*vec3(1.,.7,.27)
        +(rim*vec3(99.,180.,290.)+lava*vec3(287.,92.,18.)+vec3(6.,3.,18.))/255.;
      color=vec4(rgb,1.);
    }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const uniform=name=>gl.getUniformLocation(program,name)
  const rotation=uniform('angle'),damage=uniform('damage')
  function map(name,unit,rgba=false){
    const target=gl.TEXTURE_2D
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(target,gl.createTexture())
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texStorage2D(target,1,rgba?gl.RGBA8:gl.R8,width,height)
    gl.uniform1i(uniform(name),unit)
    return data=>{
      gl.activeTexture(gl.TEXTURE0+unit)
      if(!ArrayBuffer.isView(data))gl.texSubImage2D(target,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
      else gl.texSubImage2D(target,0,0,0,width,height,rgba?gl.RGBA:gl.RED,gl.UNSIGNED_BYTE,data)
    }
  }
  const base=map('terrain',0,true),cracks=map('cracks',1),heat=map('heat',2,true)
  return {
    preview(canvas){
      gl.uniform1f(uniform('preview'),1)
      base(canvas)
      cracks(new Uint8Array(width*height).fill(128))
    },
    terrain({rgb,lines}){
      gl.uniform1f(uniform('preview'),0)
      base(new Uint8Array(rgb.buffer))
      cracks(lines)
    },
    heat,
    draw(a,d){
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.uniform1f(rotation,a)
      gl.uniform1f(damage,d)
      gl.drawArrays(gl.TRIANGLES,0,3)
    }
  }
}
