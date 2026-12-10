import('./three.module.min.js').then(T=>setup(T)).catch(fallback);
function fallback() {
  const world = $('world');
  world.classList.remove('webgl-ready');
  world.classList.add('fallback');
  loadIslandArt($('island-picture'));
  $('scene-note').hidden = false;
  $('orbit-help').hidden = $('orbit-controls').hidden = true;
}
function setup(T){
try{
const canvas = $('garden'), world = $('world');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));renderer.setSize(720,410,false);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
const scene=new T.Scene();scene.background=new T.Color(0x79a69d);scene.fog=new T.Fog(0x79a69d,23,48);
const camera=new T.PerspectiveCamera(34,720/410,.1,80);camera.position.set(0,7.6,12.8);camera.lookAt(0,.55,0);
scene.add(new T.HemisphereLight(0xe5f1ff,0x546044,1.45));const sun=new T.DirectionalLight(0xffe4b6,2.5);sun.position.set(-5,10,5);sun.castShadow=true;sun.shadow.mapSize.set(768,768);Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.1,far:30});sun.shadow.bias=-.00035;sun.shadow.normalBias=.025;sun.shadow.radius=3;scene.add(sun);
const rim = new T.DirectionalLight(0xffe6ae,1.35);
rim.position.set(1,5,-7);
scene.add(rim);
const mats=new Map();function mat(c){if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.72}));return mats.get(c)}
const sphere=new T.SphereGeometry(1,10,7),box=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,12),rockGeometry=new T.IcosahedronGeometry(1,0);function mesh(geo,c,x,y,z,sx,sy,sz,parent=scene){const m=new T.Mesh(geo,mat(c));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function ball(c,x,y,z,sx,sy,sz,p){return mesh(sphere,c,x,y,z,sx,sy,sz,p)}
// Landscape floating island, sculpted terraces and a central tree of life.
let seed=82;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const colors=[0xe68c97,0x9f83cf,0xeac05b,0xf5e5d1,0x6e9fd0];
const island=new T.Group();scene.add(island);
// Animated ocean in world space. Shader animation avoids CPU mesh updates.
const oceanUniforms={uTime:{value:0},uHaze:{value:scene.background},uDeep:{value:new T.Color(0x165b75)},uShallow:{value:new T.Color(0x58bfc2)},uFoam:{value:new T.Color(0xe5faf3)}};
const ocean=new T.Mesh(new T.PlaneGeometry(100,100,36,36),new T.ShaderMaterial({uniforms:oceanUniforms,vertexShader:`
uniform float uTime; varying vec2 vOcean; varying float vDepth;
void main(){vec3 p=position;vOcean=p.xy;p.z+=.035*sin(p.x*2.8+uTime*.8)+.025*cos(p.y*3.3-uTime*.65);vec4 view=modelViewMatrix*vec4(p,1.);vDepth=-view.z;gl_Position=projectionMatrix*view;}
`,fragmentShader:`
uniform float uTime;uniform vec3 uDeep,uShallow,uFoam,uHaze;varying vec2 vOcean;varying float vDepth;
void main(){vec2 p=vOcean;float r=length(p/vec2(5.85,2.6));float nearShore=exp(-max(r-.82,0.)*2.7);float wave=sin(p.x*2.4+p.y*3.2+uTime*.9+sin(p.y*1.7-uTime*.4))*.5+.5;float crossWave=sin(p.y*6.0-p.x*1.8-uTime*.7)*.5+.5;float ripple=sin(r*43.-uTime*1.8+sin(atan(p.y,p.x)*7.)*.65)*.5+.5;float surf=smoothstep(.94,.995,ripple)*exp(-abs(r-1.02)*9.);vec3 c=mix(uDeep,uShallow,clamp(nearShore*.76+wave*.13+crossWave*.08,0.,1.));c=mix(c,uFoam,surf*.46+pow(wave*crossWave,12.)*.10);c=mix(c,uHaze*1.6,smoothstep(16.,49.,vDepth));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}
`}));
ocean.rotation.x=-Math.PI/2;ocean.position.y=-.58;scene.add(ocean);
const stages = [];
let stageStart = 0;
function markStage() {
  const objects = island.children.slice(stageStart);
  const group = new T.Group();
  island.add(group);
  group.add(...objects);
  stages.push(group);
  stageStart = island.children.length;
}
function groundMesh(geo,c,x,y,z,sx,sy,sz){return mesh(geo,c,x,y,z,sx,sy,sz,island)}
function land(rx,rz,top,depth,c){let n=64,vertices=[0,top,0],idx=[],rings=[ [1,top],[1.04,top-.12],[.87,top-depth*.55],[.48,top-depth] ];for(let [rad,y] of rings)for(let i=0;i<n;i++){let a=i*6.283/n,f=1+.045*Math.sin(a*5)+.025*Math.cos(a*9);vertices.push(Math.cos(a)*rx*rad*f,y,Math.sin(a)*rz*rad*f)}for(let i=0;i<n;i++){let j=(i+1)%n;idx.push(0,1+j,1+i);for(let k=0;k<3;k++){let a=1+k*n+i,b=1+k*n+j;idx.push(a,b,a+n,b,b+n,a+n)}}let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(idx);g.computeVertexNormals();let m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:1,side:T.DoubleSide}));m.castShadow=true;m.receiveShadow=true;island.add(m);return m}
land(5.85,2.6,-.12,1.05,0x897363);land(5.72,2.53,.03,.18,0x6d963e);stageStart=island.children.length;
function terrace(x,z,rx,rz,y){let m=groundMesh(cyl,0x8a8170,x,y*.5,z,rx,y,rz);let top=groundMesh(cyl,0x719b42,x,y+.02,z,rx*.98,.13,rz*.98);return top}
terrace(0,-.65,2.1,1.35,.73);terrace(-3.15,-.55,1.6,1.18,.43);terrace(3.05,-.53,1.55,1.2,.48);markStage();
const bark = mat(0x76513a);
function branch(points, base, tip) {
  const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
  const segments = 12, sides = 8;
  const frames = curve.computeFrenetFrames(segments, false);
  const position = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = curve.getPointAt(t);
    const radius = T.MathUtils.lerp(base, tip, t);
    for (let j = 0; j < sides; j++) {
      const angle = j * Math.PI * 2 / sides;
      const ridge = 1 + .13 * Math.cos(angle * 3 + t * 5);
      const point = center.clone()
        .addScaledVector(frames.normals[i], radius * ridge * Math.cos(angle))
        .addScaledVector(frames.binormals[i], radius * ridge * Math.sin(angle));
      position.push(point.x, point.y, point.z);
      if (i === segments) continue;
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      indices.push(a,b,a+sides,b,b+sides,a+sides);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // The curve's tube winds outward from its tangent.
  const trunk = new T.Mesh(geometry,bark);
  trunk.castShadow = trunk.receiveShadow = true;
  island.add(trunk);
}
branch([[0,.66,-.65],[-.26,1.38,-.53],[.12,2.14,-.69],[.05,3.35,-.65]],.42,.045);
const canopy = [[.05,3.30,-.65]];
for (let k = 0; k < 10; k++) {
  const angle = k * 2.399;
  const x = Math.cos(angle) * (1.22+rnd()*.5);
  const z = -.65 + Math.sin(angle) * (.8+rnd()*.52);
  const y = 2.3+rnd()*.95;
  branch([[-.12,1.38+k*.074,-.64],[x*.48,y-.34,-.65+(z+.65)*.55],[x,y,z]],.15,.027);
  canopy.push([x,y,z]);
}
for (let k = 0; k < 7; k++) {
  const angle = k * Math.PI * 2 / 7, x = Math.cos(angle), z = Math.sin(angle);
  branch([[0,1.11,-.65],[x*.48,.86,-.65+z*.43],[x*1.16,.78,-.65+z*.8]],.16,.022);
}
let leafGeo=new T.IcosahedronGeometry(1,1),leafMat=new T.MeshStandardMaterial({roughness:.9}),leafCount=canopy.length*28,leafInst=new T.InstancedMesh(leafGeo,leafMat,leafCount),ob=new T.Object3D(),col=new T.Color();for(let i=0;i<leafCount;i++){let p=canopy[Math.floor(i/28)],a=rnd()*6.283,rad=Math.sqrt(rnd())*.73;ob.position.set(p[0]+Math.cos(a)*rad,p[1]+(rnd()-.5)*.7,p[2]+Math.sin(a)*rad);let s=.15+rnd()*.22;ob.scale.set(s,s*.55,s*.85);ob.rotation.set(rnd()*3,rnd()*3,rnd()*3);ob.updateMatrix();leafInst.setMatrixAt(i,ob.matrix);leafInst.setColorAt(i,col.set([0x315b2c,0x4b7834,0x6e963c,0x92ad4e,0xd3c96c][i%5]))}leafInst.castShadow=true;leafInst.receiveShadow=true;island.add(leafInst);markStage();
function flower(x,z,color,scale=1,parent=island,y=.05) {
  const plant = new T.Group();
  plant.position.set(x,y,z);
  plant.scale.setScalar(scale);
  plant.rotation.y = rnd() * Math.PI * 2;
  parent.add(plant);
  mesh(cyl,0x50813c,0,.16,0,.021,.32,.021,plant);
  ball(0x6b9c45,.08,.12,0,.11,.027,.06,plant).rotation.z = .38;
  ball(0x408047,-.07,.2,0,.09,.028,.055,plant).rotation.z = -.45;
  for (let k = 0; k < 6; k++) {
    const angle = k * Math.PI / 3;
    const petal = ball(color,Math.cos(angle)*.095,.35,Math.sin(angle)*.095,.102,.037,.057,plant);
    petal.rotation.y = -angle;
    petal.rotateZ(.43);
  }
  ball(0xffcf62,0,.36,0,.063,.048,.063,plant);
  return plant;
}
// Batch decorative flowers by geometry and material.
const flowerBeds = new T.Group();
for (let i = 0; i < 36; i++) {
  const angle = rnd()*Math.PI*2, radius=.74+rnd()*.18;
  flower(Math.cos(angle)*5.5*radius,Math.sin(angle)*2.4*radius,colors[i%5],.72+rnd()*.7,flowerBeds);
}
for (let i = 0; i < 12; i++) {
  const angle = i * Math.PI / 6;
  flower(Math.cos(angle)*1.75,-.65+Math.sin(angle)*1.05,colors[i%5],.92,flowerBeds,.78);
}
flowerBeds.updateMatrixWorld(true);
const flowerBatches = new Map();
flowerBeds.traverse(part => {
  if (!part.isMesh) return;
  const key = part.geometry.id + ':' + part.material.id;
  if (!flowerBatches.has(key)) flowerBatches.set(key,[]);
  flowerBatches.get(key).push(part);
});
for (const parts of flowerBatches.values()) {
  const batch = new T.InstancedMesh(parts[0].geometry,parts[0].material,parts.length);
  parts.forEach((part,index) => batch.setMatrixAt(index,part.matrixWorld));
  batch.receiveShadow = true;
  island.add(batch);
}
markStage();
// Pavilion with a raised stone base, posts and a tiered roof.
function pavilion(x,z,y){groundMesh(box,0xc3b9a2,x,y+.08,z,1.65,.18,1.35);for(let dx of [-.63,.63])for(let dz of [-.48,.48])groundMesh(cyl,0xf1e3c8,x+dx,y+.58,z+dz,.055,.86,.055);let roof=groundMesh(new T.ConeGeometry(1,1,4),0x315f5d,x,y+1.18,z,1.24,.53,1.02);roof.rotation.y=Math.PI/4;let cap=groundMesh(new T.ConeGeometry(1,1,4),0x447b74,x,y+1.43,z,.57,.4,.5);cap.rotation.y=Math.PI/4;groundMesh(sphere,0xe9c77d,x,y+1.69,z,.07,.12,.07);for(let i=0;i<4;i++)groundMesh(box,0xc4b79e,x,y-.02-i*.1,z+.76+i*.15, .68,.12,.17)}
pavilion(-3.12,-.72,.51);markStage();
function pine(x,z,y,s){groundMesh(cyl,0x785841,x,y+.48*s,z,.08*s,.96*s,.08*s);for(let i=0;i<4;i++)groundMesh(new T.ConeGeometry(1,1,12),[0x35643b,0x467b40,0x5a8b46,0x709b50][i],x,y+(.65+i*.31)*s,z,(.57-i*.095)*s,.68*s,(.57-i*.095)*s)}
pine(4.0,-.85,.54,1.1);pine(3.3,-1.55,.54,.8);pine(-4.55,-.75,.05,.85);markStage();
const waterMat=new T.MeshPhysicalMaterial({color:0x319ea4,roughness:.18,metalness:.12,clearcoat:1});function pool(x,z,y,rx,rz){let m=groundMesh(cyl,0x318c91,x,y,z,rx,.055,rz);m.material=waterMat;return m}
pool(2.9,-.3,.58,1.01,.66);pool(2.8,1.42,.105,1.15,.54);pool(-1.85,1.33,.105,1.12,.61);
const waterTime = {value:0};
const fallingWater = new T.ShaderMaterial({
  uniforms:{time:waterTime},
  side:T.DoubleSide,
  vertexShader:`
    varying vec2 flow;
    void main() {
      flow=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    uniform float time;
    varying vec2 flow;
    void main() {
      float lane=sin(flow.x*72.+sin(flow.y*14.-time*2.)*1.4);
      float rush=sin(flow.y*38.-time*10.+lane);
      float spray=pow(.5+.5*lane*rush,3.);
      vec3 color=mix(vec3(.12,.58,.55),vec3(.86,1.,.94),.2+spray*.68+flow.y*.12);
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
const ripples = [], spray = [];
const rippleGeo = new T.RingGeometry(.87,1,32);
function waterfall(x,z,top,bottom,width,length) {
  const curve = new T.CatmullRomCurve3([
    new T.Vector3(x,top,z),new T.Vector3(x,top-.08,z+length*.26),
    new T.Vector3(x,bottom+.12,z+length*.68),new T.Vector3(x,bottom,z+length)
  ]);
  const geometry = new T.PlaneGeometry(1,1,8,18);
  const vertices = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < vertices.count; i++) {
    const t = uv.getY(i), offset = uv.getX(i)-.5;
    const center = curve.getPoint(t);
    vertices.setXYZ(i,center.x+offset*width*(.87+.28*t),center.y,center.z-Math.cos(offset*Math.PI)*.11);
  }
  vertices.needsUpdate = true;
  const curtain = new T.Mesh(geometry,fallingWater);
  island.add(curtain);
  for (let i = 0; i < 3; i++) {
    const ring = new T.Mesh(rippleGeo,new T.MeshBasicMaterial({color:0xc6f9e7,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide}));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x,bottom+.026,z+length);
    island.add(ring);
    ripples.push(ring);
  }
  for (let i = 0; i < 5; i++) {
    const drop = ball(0xdff9e7,x,bottom+.04,z+length,.055,.038,.045,island);
    drop.castShadow = false;
    spray.push({drop,x,y:bottom,z:z+length,phase:i/5});
  }
}
waterfall(2.9,.27,.61,.12,.87,1.13);
waterfall(-1.85,.34,.79,.12,.66,.97);
waterfall(3.72,1.66,.25,-.53,.52,.83);
for(let i=0;i<15;i++){let a=i*.44,x=Math.sin(a)*1.55,z=.2+Math.cos(a)*.63;groundMesh(sphere,0xd4c3a1,x,.11,z,.18,.065,.15)}
for(let i=0;i<26;i++){let a=rnd()*6.283,x=Math.cos(a)*5.15,z=Math.sin(a)*2.18;let stone=groundMesh(rockGeometry,i%3===0?0xa9a48d:0x80796b,x,-.05,z,.26+rnd()*.32,.24+rnd()*.37,.26+rnd()*.18);stone.rotation.set(rnd(),rnd()*6,rnd())}
markStage();function lantern(x,z){groundMesh(box,0x847866,x,.14,z,.32,.28,.32);let m=groundMesh(box,0xffdc91,x,.43,z,.25,.24,.25);m.material=new T.MeshStandardMaterial({color:0xffdc91,emissive:0xe3a044,emissiveIntensity:.8});groundMesh(new T.ConeGeometry(.25,.19,4),0x6f6a60,x,.63,z,1,1,1).rotation.y=Math.PI/4}
const butterflies = [0xf3ae66,0xe29bbf,0x9fafd9].map(color => {
  const body = new T.Group(), wings = [];
  for (const sign of [-1,1]) {
    const wing = new T.Group();
    body.add(wing);
    ball(color,sign*.124,0,-.045,.154,.018,.137,wing);
    ball(color,sign*.087,0,.10,.104,.018,.102,wing);
    ball(0xffefd7,sign*.16,.018,-.095,.033,.007,.032,wing);
    wings.push(wing);
  }
  ball(0x50322c,0,0,.02,.026,.032,.144,body);
  body.traverse(part => { part.castShadow = false; });
  scene.add(body);
  return {body,wings};
});
// Central lotus pool with a ring of stepping stones, a small meditation pavilion and warm lanterns.
lantern(-1.1,1.75);lantern(.9,1.65);markStage();
// Reveal terraces, tree, pavilion, woodland, water and paths, flowers and lanterns in that order.
const revealOrder=[0,1,3,4,5,2,6];function revealGarden() {
  const total = deck.length / 2, count = found.length / 2;
  const active = count === total ? 7 : Math.floor(count * 7 / total);
  revealOrder.forEach((stage, index) => {
    stages[stage].visible = index < active;
  });
  const labels = ['Your sanctuary awaits','The land awakens','The Tree of Life grows','A place for reflection','The woodland returns','Water and pathways appear','Flowers bloom','Your sanctuary shines'];
  world.querySelector('.sanctuary-label').textContent = labels[active];
  butterflies.forEach(({body}) => body.visible = count / total >= .8);
  lights.forEach((light, i) => light.visible = i < Math.ceil(lights.length * count / total));
}
const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=64;let gc=glowCanvas.getContext('2d'),gr=gc.createRadialGradient(32,32,1,32,32,32);gr.addColorStop(0,'rgba(255,245,185,1)');gr.addColorStop(.2,'rgba(255,223,126,.65)');gr.addColorStop(1,'rgba(255,205,85,0)');gc.fillStyle=gr;gc.fillRect(0,0,64,64);let gt=new T.CanvasTexture(glowCanvas);let lights=[];for(let i=0;i<22;i++){let m=new T.Sprite(new T.SpriteMaterial({map:gt,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));m.scale.setScalar(.17);scene.add(m);lights.push(m)}
function grow(i){let x=(i%2?1:-1)*(3.4+(i%3)*.45),z=.8+Math.floor(i/2)*.22;const bloom=flower(x,z,colors[i%5],1.25);bloom.traverse(part=>{part.castShadow=false});flowers.push(bloom)}

const flowers = [];
const target = new T.Vector3(0,.82,0);
const initialYaw = .24, initialPitch = .34;
let yaw = initialYaw, pitch = initialPitch, distanceScale = 1;
let lastDeck, lastMatches = -1, lastWidth = 0, lastHeight = 0, lastFull;
let lastFrame = 0, needsRender = true;
const pointers = new Map();
const isComplete = () => document.body.classList.contains('complete');

function setView(nextYaw,nextPitch,nextDistance) {
  yaw = nextYaw;
  pitch = T.MathUtils.clamp(nextPitch,.11,.92);
  distanceScale = T.MathUtils.clamp(nextDistance,.62,1.6);
  needsRender = true;
}
function resetView() {
  setView(initialYaw,initialPitch,1);
}
function movePointer(event) {
  if (!isComplete() || !pointers.has(event.pointerId)) return;
  const old = pointers.get(event.pointerId);
  let other;
  for (const [id, point] of pointers) {
    if (id !== event.pointerId) other = point;
  }
  const next = {x:event.clientX,y:event.clientY};
  pointers.set(event.pointerId,next);
  if (other) {
    const distance = Math.hypot(next.x-other.x,next.y-other.y);
    const previous = Math.hypot(old.x-other.x,old.y-other.y);
    if (distance > 8 && previous > 8) setView(yaw,pitch,distanceScale*previous/distance);
    return;
  }
  setView(yaw-(next.x-old.x)*.008,pitch+(next.y-old.y)*.006,distanceScale);
}
canvas.addEventListener('pointerdown',event => {
  if (!isComplete() || pointers.size >= 2 || event.button > 0) return;
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
});
canvas.addEventListener('pointermove',movePointer);
for (const type of ['pointerup','pointercancel','lostpointercapture']) {
  canvas.addEventListener(type,event => pointers.delete(event.pointerId));
}
$('orbit-left').onclick = () => setView(yaw+.24,pitch,distanceScale);
$('orbit-right').onclick = () => setView(yaw-.24,pitch,distanceScale);
$('orbit-reset').onclick = resetView;

function animateWorld(time) {
  oceanUniforms.uTime.value = waterTime.value = time;
  ripples.forEach((ring,i) => {
    const phase = (time*.6+i*.333)%1;
    ring.scale.setScalar(.11+phase*.49);
    ring.material.opacity = (1-phase)*.44;
  });
  for (const {drop,x,y,z,phase} of spray) {
    const progress = (time*1.2+phase)%1;
    drop.position.set(x+Math.sin(phase*40)*progress*.37,y+.035+Math.sin(progress*Math.PI)*.13,z+progress*.27);
  }
  butterflies.forEach(({body,wings},i) => {
    const angle = time*.52 + i*2.15;
    body.position.set(Math.sin(angle)*(2.1+i*.7),1.27+i*.32+.24*Math.sin(time*1.8+i),Math.cos(angle)*(1.55+i*.24));
    body.rotation.y = angle + .55;
    wings.forEach((wing,index) => wing.rotation.z=(index?1:-1)*(.35+Math.sin(time*19+i)*.76));
  });
  lights.forEach((light,i) => {
    const angle = i*2.4+time*.15;
    light.position.set(Math.cos(angle)*(1.25+i%4*.55),.45+i%5*.33+.14*Math.sin(time+i),.35+Math.sin(angle)*(1.1+i%3*.45));
    light.material.opacity=.26+.52*(.5+.5*Math.sin(time*2+i));
  });
}

let animation;
function frame(timestamp) {
  animation = requestAnimationFrame(frame);
  if (document.hidden || document.body.classList.contains('menu-open')) return;
  const full = isComplete();
  const width = world.clientWidth, height = world.clientHeight;
  const deckChanged = lastDeck !== deck;
  if (deckChanged || full !== lastFull) {
    resetView();
    pointers.clear();
    lastFull = full;
  }
  if (deckChanged || lastMatches !== found.length) {
    if (deckChanged) {
      flowers.forEach(plant=>plant.removeFromParent());
      flowers.length = 0;
      lastDeck = deck;
    }
    while (flowers.length < found.length/2) grow(flowers.length);
    lastMatches = found.length;
    revealGarden();
    renderer.shadowMap.needsUpdate = true;
    needsRender = true;
  }
  if (width !== lastWidth || height !== lastHeight) {
    renderer.setSize(width,height,false);
    camera.aspect = width/Math.max(1,height);
    camera.updateProjectionMatrix();
    lastWidth = width;
    lastHeight = height;
    needsRender = true;
  }
  const reduced = reducedMotion.matches;
  if (!needsRender && (reduced || timestamp-lastFrame<33)) return;
  lastFrame = timestamp;
  animateWorld(reduced?0:timestamp/1000);
  const fit = full ? Math.max(13.5,20.2/camera.aspect) : Math.max(12.5,19.5/camera.aspect);
  const distance = fit * distanceScale;
  camera.position.set(
    target.x + distance*Math.cos(pitch)*Math.sin(yaw),
    target.y + distance*Math.sin(pitch),
    target.z + distance*Math.cos(pitch)*Math.cos(yaw)
  );
  camera.lookAt(target);
  renderer.render(scene,camera);
  needsRender = false;
}
reducedMotion.addEventListener('change', () => { needsRender = true; });
canvas.addEventListener('webglcontextlost',event => {
  event.preventDefault();
  cancelAnimationFrame(animation);
  fallback();
}, {once:true});
world.classList.add('webgl-ready');
$('orbit-help').hidden = $('orbit-controls').hidden = false;
animation = requestAnimationFrame(frame);
} catch(error) {
  console.error(error);
  fallback();
}}
