import { requestFrame, cancelFrame } from './animationFrames'

// Adapted from the owner's reference/alpaca-hop-loader-v6.html.
// Geometry, palette and hop timing are preserved; lifecycle belongs to React.
/** @param {HTMLCanvasElement} canvas */
export function createAlpacaLoader(canvas, options = {}) {
const page = typeof document === 'undefined' ? null : document;
const devicePixelRatio = options.pixelRatio ?? globalThis.devicePixelRatio ?? 1;
let frameId = 0, disposed = false, rendered = false;
const shaders = []; let program;

const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
const ctx=gl?null:canvas.getContext('2d');
const V=`attribute vec3 aP,aN,aL,aC;attribute float aM;uniform vec2 uView;varying vec3 n,p,c;varying float m;void main(){vec3 q=aP-vec3(0.,.82,0.);gl_Position=vec4(dot(q,vec3(.7071068,0.,-.7071068))/uView.x,dot(q,vec3(-.386, .838,-.386))/uView.y,-dot(q,vec3(.592,.546,.592))/10.,1.);n=aN;p=aL;c=aC;m=aM;}`;
const F=`precision mediump float;varying vec3 n,p,c;varying float m;float h(vec3 x){return fract(sin(dot(x,vec3(127.1,311.7,74.7)))*43758.5453);}void main(){if(m>3.5){float d=length(p.xz);gl_FragColor=vec4(.25,.39,.25,.19*(1.-smoothstep(.05,1.,d)));return;}vec3 nn=normalize(n);float lit=.81+.19*max(0.,dot(nn,normalize(vec3(-.55,1.,.85))));lit+=.045*max(nn.y,0.);float grain=(h(floor(p*52.))-.5)*.032;float fleck=(h(floor(p*13.))-.5)*.033;float texture=m<.5?grain+fleck:m<1.5?grain*.60+fleck*.48:grain*.20;vec3 col=c*(lit+texture);col+=vec3(.025,.035,.017)*(1.-max(nn.y,0.));gl_FragColor=vec4(clamp(col,0.,1.),1.);}`;
let view,buf;if(gl){const shader=(type,src)=>{const s=gl.createShader(type);shaders.push(s);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};const pr=gl.createProgram();program=pr;gl.attachShader(pr,shader(gl.VERTEX_SHADER,V));gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,F));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);[['aP',3,0],['aN',3,3],['aL',3,6],['aC',3,9],['aM',1,12]].forEach(([k,l,o])=>{let i=gl.getAttribLocation(pr,k);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,l,gl.FLOAT,false,52,o*4);});view=gl.getUniformLocation(pr,'uView');gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);}
const color=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);const pal={grass:color('a6c78a'),grass2:color('b6d39a'),grass3:color('a0c286'),stone:color('94a997'),stone2:color('a3b4a1'),base:color('c4d2b5'),wool:color('fff0d8'),wool2:color('fff7e6'),cream:color('f7e4c8'),muzzle:color('e9d3b6'),pink:color('e6afa7'),eye:color('45433d'),hoof:color('b8a68f'),scarf:color('81ad79'),leaf:color('709a66'),petal:color('fff6e4'),yellow:color('efc77d'),lilac:color('d5b9df'),peach:color('f0bbb1')};
let out=[];const cache=new Map();
const meshCacheLimit = 128;
let dynamicVertices = new Float32Array(0);
function mesh(w,h,d,r){let key=[w,h,d,r].join(',');if(cache.has(key))return cache.get(key);const half=[w/2,h/2,d/2];r=Math.min(r,...half.map(v=>v*.98));const core=half.map(v=>v-r);const detail=Math.max(w,h,d)>.25?5:3;const coords=half.map((v,i)=>detail===5?[-v,-v+r*.48,-core[i],core[i],v-r*.48,v]:[-v,-core[i],core[i],v]);let data=[];
function sample(q){let base=q.map((v,i)=>Math.max(-core[i],Math.min(core[i],v)));let nn=q.map((v,i)=>v-base[i]);const l=Math.hypot(...nn)||1;nn=nn.map(v=>v/l);return [...base.map((v,i)=>v+nn[i]*r),...nn];}
for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){let u=(axis+1)%3,v=(axis+2)%3;for(let i=0;i<detail;i++)for(let j=0;j<detail;j++){let quad=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([a,b])=>{let q=[0,0,0];q[axis]=half[axis]*sign;q[u]=coords[u][a];q[v]=coords[v][b];return sample(q);});for(let k of [0,1,2,0,2,3])data.push(...quad[k]);}}
// Squash changes leg dimensions continuously. Keep reusable meshes without
// retaining every intermediate pose for the duration of the loading screen.
if (cache.size >= meshCacheLimit) cache.delete(cache.keys().next().value);
cache.set(key,data);return data;}
function box(x,y,z,w,h,d,r,col,mat=0,ang=0,origin=null,pitch=0){const data=mesh(w,h,d,r), cs=Math.cos(ang),sn=Math.sin(ang),cp=Math.cos(pitch),sp=Math.sin(pitch);for(let i=0;i<data.length;i+=6){let a=x+data[i],b=y+data[i+1]*cp-data[i+2]*sp,e=z+data[i+1]*sp+data[i+2]*cp,nx=data[i+3],ny=data[i+4]*cp-data[i+5]*sp,nz=data[i+4]*sp+data[i+5]*cp;out.push((origin?origin[0]:0)+a*cs+e*sn,(origin?origin[1]:0)+b,(origin?origin[2]:0)-a*sn+e*cs,nx*cs+nz*sn,ny,-nx*sn+nz*cs,data[i],data[i+1],data[i+2],...col,mat);}}
const q=.73, tile=1.41, nodes=[[-q,0,q],[q,.46,q],[q,.92,-q],[-q,1.38,-q]];
function flower(x,y,z,s,col){s*=1.24;box(x,y+.066*s,z,.028*s,.132*s,.028*s,.012*s,pal.leaf,2);box(x-.034*s,y+.05*s,z,.075*s,.025*s,.043*s,.012*s,pal.leaf,2);for(let i=0;i<5;i++){let a=i*2*Math.PI/5;box(x+Math.cos(a)*.047*s,y+.145*s,z+Math.sin(a)*.047*s,.067*s,.036*s,.067*s,.024*s,col,2);}box(x,y+.164*s,z,.054*s,.034*s,.054*s,.018*s,pal.yellow,2);}
function tuft(x,y,z,s){for(let i=0;i<3;i++)box(x+(i-1)*.033*s,y+(.036+(i===1?.024:0))*s,z+(i%2)*.024*s,.028*s,(i===1?.12:.072)*s,.032*s,.013*s,pal.leaf,2);}
function terrain(){box(0,-.21,0,3.02,.28,3.02,.125,pal.base,0);box(0,-.072,0,2.96,.144,2.96,.065,pal.grass2,1);for(let i=1;i<4;i++){let [x,h,z]=nodes[i];box(x,h/2-.042,z,tile,h-.084,tile,.085,i===2?pal.stone2:pal.stone,0);box(x,h-.062,z,tile+.015,.124,tile+.015,.059,i===2?pal.grass2:pal.grass,1);}
const blooms=[[0,-.49,.40,.82,pal.petal],[0,-.34,.48,.61,pal.peach],[0,.44,.49,.73,pal.petal],[1,.46,.46,.79,pal.petal],[1,.53,.25,.57,pal.peach],[2,.43,-.48,.76,pal.lilac],[2,.22,-.51,.63,pal.petal],[3,.42,.43,.83,pal.petal],[3,.48,.19,.63,pal.peach],[3,-.43,-.41,.73,pal.lilac],[2,.48,.46,.72,pal.peach],[2,.28,.48,.60,pal.petal]];for(let [i,x,z,s,c] of blooms){let n=nodes[i];flower(n[0]+x,n[1],n[2]+z,s,c);}for(let [i,x,z,s] of [[0,-.48,-.36,.72],[1,-.44,.48,.7],[2,.5,.42,.7],[3,.4,-.48,.7],[0,.5,.1,.5]]){let n=nodes[i];tuft(n[0]+x,n[1],n[2]+z,s);}}
terrain();const staticGeometry=out.slice();
const staticVertices=new Float32Array(staticGeometry);
let gpuCapacity=0;
function alpaca(pos,angle,t,air,f){
const pulse=x=>Math.sin(Math.PI*Math.max(0,Math.min(1,x)));
const squash=air?0:f<.18?.037*pulse(f/.18):.042*pulse((f-.86)/.14);
const b=(x,y,z,w,h,d,r,c,m=1,pitch=0)=>box(x,y,z,w,h,d,r,c,m,angle,pos,pitch);
// Parallel leg swing: all four legs follow the same direction, with subtle amplitude variation.
for(let x of [-1,1])for(let z of [-1,1]){
 const front=z===1, phase=Math.max(0,Math.min(1,t)), envelope=air?pulse(phase):0;
 const swing=-.76*Math.cos(Math.PI*phase)+.13;
 const amplitude=(front?1:.88)*(x===1?1:.94);
 const hip=envelope*swing*amplitude, knee=hip*1.22;
 const scale=1-squash/.27, a=.13*scale, c=.14*scale;
 const px=x*.187, py=.27-squash, pz=z*.245;
 const ky=py-a*Math.cos(hip), kz=pz-a*Math.sin(hip);
 b(px,py-a*.5*Math.cos(hip),pz-a*.5*Math.sin(hip),.175,.15*scale,.175,.046,pal.cream,1,hip);
 b(px,ky-c*.47*Math.cos(knee),kz-c*.47*Math.sin(knee),.166,.15*scale,.166,.042,pal.cream,1,knee);
 b(px,ky-c*.59*Math.cos(knee),kz-c*.59*Math.sin(knee),.179,.112*scale,.179,.039,pal.hoof,2,knee);
}
b(0,.393-squash,0,.61,.39,.77,.13,pal.wool);b(0,.67-squash,.255,.32,.66,.35,.09,pal.wool2);b(0,.552-squash,.255,.36,.115,.385,.047,pal.scarf,2);b(.14,.44-squash,.39,.11,.19,.075,.032,pal.scarf,2);
const head=(x,y,z,w,h,d,r,c,m=1)=>{const k=.78, cy=1.030-squash, cz=.30;b(x*k,cy+(y-cy)*k,cz+(z-cz)*k,w*k,h*k,d*k,r*k,c,m);};
head(0,1.030-squash,.30,.53,.43,.49,.12,pal.wool2);head(0,.970-squash,.51,.34,.23,.20,.075,pal.muzzle,2);head(0,1.013-squash,.613,.087,.044,.025,.012,pal.eye,2);head(0,.974-squash,.612,.021,.038,.018,.008,pal.eye,2);
for(let s of [-1,1]){head(s*.17,1.294-squash,.265,.135,.25,.14,.052,pal.wool2);head(s*.17,1.307-squash,.335,.070,.155,.027,.013,pal.pink,2);head(s*.175,1.075-squash,.526,.065,.083,.027,.012,pal.eye,2);head(s*.166,1.095-squash,.541,.021,.022,.012,.005,pal.wool2,2);head(s*.227,.981-squash,.506,.079,.039,.024,.010,pal.pink,2);}
head(0,1.186-squash,.35,.31,.15,.30,.065,pal.wool);b(0,.44-squash,-.416,.19,.20,.17,.064,pal.wool2);}
const reduced=options.motion ?? matchMedia('(prefers-reduced-motion: reduce)'), start=performance.now(), period=870, angles=[Math.PI/2,Math.PI,-Math.PI/2,0];const smooth=x=>x*x*(3-2*x),mix=(a,b,t)=>a+(b-a)*t;
function shadow(p){let y=0;for(let n of nodes)if(Math.abs(p[0]-n[0])<tile/2&&Math.abs(p[2]-n[2])<tile/2&&p[1]>=n[1]-.02)y=Math.max(y,n[1]);let r=.34-.09*Math.min(1,p[1]-y);for(let i=0;i<32;i++){let a=i*Math.PI/16,b=(i+1)*Math.PI/16;for(let [x,z] of [[0,0],[Math.cos(a),Math.sin(a)],[Math.cos(b),Math.sin(b)]])out.push(p[0]+r*x,y+.004,p[2]+r*z,0,1,0,x,0,z,0,0,0,4);}}
function resize(){let d=Math.min(3,devicePixelRatio||1),s=Math.round(canvas.clientWidth*d);if(canvas.width!==s||canvas.height!==s){canvas.width=s;canvas.height=s;if(gl)gl.viewport(0,0,s,s);}if(gl)gl.uniform2f(view,2.28,2.28);}
let grainCanvas;
function fallback(){// Software projection of the same softly rounded 3D mesh.
const s=canvas.width,k=s/4.56,faces=[];ctx.clearRect(0,0,s,s);const project=(x,y,z)=>[s/2+(x-z)*.7071*k,s/2-(-.386*x+.838*(y-.82)-.386*z)*k];for(let i=0;i<out.length;i+=39){let nx=(out[i+3]+out[i+16]+out[i+29])/3,ny=(out[i+4]+out[i+17]+out[i+30])/3,nz=(out[i+5]+out[i+18]+out[i+31])/3;if(nx*.592+ny*.546+nz*.592<=0)continue;let ps=[],depth=0;for(let j=0;j<3;j++){let a=i+j*13;ps.push(project(out[a],out[a+1],out[a+2]));depth+=out[a]+out[a+1]*.922+out[a+2];}let lit=.81+.19*Math.max(0,(-.55*nx+ny+.85*nz)/1.423)+.045*Math.max(ny,0);let c=out.slice(i+9,i+12).map(v=>Math.min(255,Math.round((v*lit+.025*(1-Math.max(ny,0)))*255)));if(out[i+12]>3.5)continue;faces.push({ps,depth,c});}faces.sort((a,b)=>a.depth-b.depth);for(let f of faces){ctx.beginPath();ctx.moveTo(...f.ps[0]);ctx.lineTo(...f.ps[1]);ctx.lineTo(...f.ps[2]);ctx.closePath();ctx.fillStyle=`rgb(${f.c.join(',')})`;ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.45;ctx.fill();ctx.stroke();}if(!grainCanvas||grainCanvas.width!==s){grainCanvas=page ? page.createElement("canvas") : new OffscreenCanvas(s,s);grainCanvas.width=grainCanvas.height=s;let g=grainCanvas.getContext("2d"),im=g.createImageData(s,s),seed=7643;for(let i=0;i<im.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;let v=seed>>>24;im.data[i]=im.data[i+1]=im.data[i+2]=v>127?255:0;im.data[i+3]=Math.abs(v-128)*.09;}g.putImageData(im,0,0);}ctx.globalCompositeOperation="source-atop";ctx.drawImage(grainCanvas,0,0);ctx.globalCompositeOperation="source-over";}
function frame(now){frameId=0;if(disposed || page?.hidden)return;resize();out=gl?[]:staticGeometry.slice();let time=reduced.matches?0:Math.max(0,now-start)/period,i=Math.floor(time)%4,f=time%1,t=Math.max(0,Math.min(1,(f-.18)/.68)),a=nodes[i],b=nodes[(i+1)%4],p=[mix(a[0],b[0],t),mix(a[1],b[1],t)+Math.sin(Math.PI*t)*(i===3?.43:.48),mix(a[2],b[2],t)];let prev=angles[(i+3)%4],next=angles[i],angle=prev+Math.atan2(Math.sin(next-prev),Math.cos(next-prev))*smooth(Math.min(1,f/.18));if(reduced.matches)angle=Math.PI/3;shadow(p);alpaca(p,angle,t,t>0&&t<1,f);if(gl){gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const required=staticVertices.length+out.length;
if(required>gpuCapacity){gpuCapacity=required;gl.bufferData(gl.ARRAY_BUFFER,gpuCapacity*4,gl.DYNAMIC_DRAW);gl.bufferSubData(gl.ARRAY_BUFFER,0,staticVertices);}
if (dynamicVertices.length < out.length) dynamicVertices = new Float32Array(out.length);
dynamicVertices.set(out);
gl.bufferSubData(gl.ARRAY_BUFFER,staticVertices.byteLength,dynamicVertices.subarray(0,out.length));gl.drawArrays(gl.TRIANGLES,0,required/13);}else fallback();if(!rendered){rendered=true;options.onFirstFrame?.();}if(!reduced.matches)frameId=requestFrame(frame);}
function redraw(){if(!disposed && !frameId && !page?.hidden)frameId=requestFrame(frame);}
function visibility(){if(page?.hidden){cancelFrame(frameId);frameId=0;}else redraw();}
const observer=typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(redraw);observer?.observe(canvas);
reduced.addEventListener('change',redraw);
page?.addEventListener('visibilitychange',visibility);
redraw();
return () => {disposed=true;cancelFrame(frameId);observer?.disconnect();reduced.removeEventListener('change',redraw);page?.removeEventListener('visibilitychange',visibility);if(gl){gl.deleteBuffer(buf);gl.deleteProgram(program);for(const shader of shaders)gl.deleteShader(shader);}cache.clear();out=[];};
}