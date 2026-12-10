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
const scene = new T.Scene();
scene.fog = new T.Fog(0x9bd6e5,54,112);
const camera = new T.PerspectiveCamera(36,720/410,.1,220);
scene.add(new T.HemisphereLight(0xe1f6ff,0x697349,1.7));
const sun = new T.DirectionalLight(0xffe1a3,3.15);
sun.position.set(-5,9,3);
sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.1,far:26});
sun.shadow.normalBias = .035;
sun.shadow.bias = -.00015;
sun.shadow.radius = 3;
scene.add(sun);
const rim = new T.DirectionalLight(0xffdf83,1.45);
rim.position.set(-1,4,-7);
scene.add(rim);

let seed = 82;
function rnd() {
  seed = (Math.imul(seed,1664525)+1013904223)>>>0;
  return seed / 4294967296;
}

const backdropColors = {
  horizon:{value:new T.Color(0xadddea)},
  zenith:{value:new T.Color(0x338cce)},
  sunlight:{value:new T.Color(0xffe4b7)},
  sunDirection:{value:new T.Vector3(-.44,.22,-.87).normalize()}
};
const skyLighting = `
  uniform vec3 horizon, zenith, sunlight, sunDirection;
  vec3 air(vec3 direction) {
    float altitude=smoothstep(-.075,.38,direction.y);
    float warmth=pow(max(0.,dot(direction,sunDirection)),7.);
    return mix(horizon,zenith,altitude)+sunlight*warmth*.19;
  }
`;
const sky = new T.Mesh(new T.SphereGeometry(125,28,16),new T.ShaderMaterial({
  uniforms:backdropColors, side:T.BackSide, depthWrite:false, toneMapped:false,
  vertexShader:`
    varying vec3 direction;
    void main() {
      direction=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec3 direction;
    ${skyLighting}
    float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p) {
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    void main() {
      vec3 d=normalize(direction);
      vec2 p=d.xz/max(.13,d.y+.22)*2.7;
      float cloud=noise(p)*.58+noise(p*2.15)*.27+noise(p*4.4)*.15;
      float cover=smoothstep(.43,.69,cloud)*smoothstep(-.025,.095,d.y);
      vec3 color=mix(air(d),mix(vec3(.64,.77,.83),vec3(.99,.97,.9),smoothstep(.48,.65,cloud)),cover*.71);
      float sunDisk=smoothstep(.9988,.9995,dot(d,sunDirection));
      gl_FragColor=vec4(color+sunlight*sunDisk*.7,1.);
      #include <colorspace_fragment>
    }`
}));
sky.frustumCulled = false;
scene.add(sky);

const island = new T.Group();
scene.add(island);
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
const mats = new Map();
function mat(color) {
  if (!mats.has(color)) mats.set(color,new T.MeshStandardMaterial({color,roughness:.8}));
  return mats.get(color);
}
const sphere = new T.SphereGeometry(1,10,7);
const box = new T.BoxGeometry(1,1,1);
const cyl = new T.CylinderGeometry(1,1,1,10);
const rockGeometry = new T.IcosahedronGeometry(1,0);
function mesh(geometry,color,x,y,z,sx,sy,sz,parent=scene) {
  const object = new T.Mesh(geometry,mat(color));
  object.position.set(x,y,z);
  object.scale.set(sx,sy,sz);
  object.castShadow = object.receiveShadow = true;
  parent.add(object);
  return object;
}
function ball(color,x,y,z,sx,sy,sz,parent) {
  return mesh(sphere,color,x,y,z,sx,sy,sz,parent);
}
function groundMesh(geometry,color,x,y,z,sx,sy,sz) {
  return mesh(geometry,color,x,y,z,sx,sy,sz,island);
}

const oceanLevel = -1.02;
const oceanUniforms = {
  ...backdropColors, uTime:{value:0},
  deep:{value:new T.Color(0x198fb8)}, shallow:{value:new T.Color(0x4fe9d6)}
};
const ocean = new T.Mesh(new T.PlaneGeometry(340,340),new T.ShaderMaterial({
  uniforms:oceanUniforms,toneMapped:false,
  vertexShader:`
    varying vec3 world;
    void main() {
      world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    uniform float uTime; uniform vec3 deep, shallow; varying vec3 world;
    ${skyLighting}
    void main() {
      vec2 p=world.xz;
      vec3 ray=normalize(world-cameraPosition);
      float dist=length(world-cameraPosition);
      float theta=atan(p.y/3.75,p.x/5.6);
      float edge=length(p/vec2(5.6,3.75))-1.-.065*sin(theta*5.+.7)-.04*cos(theta*9.);
      float coast=exp(-max(edge+.02,0.)*4.4);
      float a=sin(dot(p,vec2(2.8,4.7))-uTime*1.6+.6*sin(p.x*3.1));
      float b=sin(dot(p,vec2(-4.2,3.3))+uTime*1.25);
      float lace=pow(.5+.5*a*b,7.);
      float swash=pow(.5+.5*cos(edge*53.-uTime*2.4+sin(theta*13.)*.8),9.);
      float foam=swash*exp(-abs(edge-.06)*22.)*.64;
      vec3 normal=normalize(vec3(a*.079,1.,b*.105));
      float glitter=pow(max(0.,dot(reflect(ray,normal),sunDirection)),42.);
      float nearDetail=1.-smoothstep(24.,63.,dist);
      vec3 color=mix(deep,shallow,coast*.94)+vec3(.11,.23,.22)*lace*nearDetail;
      color=mix(color,vec3(.66,.97,.95),foam);
      color+=sunlight*glitter*.42*nearDetail;
      color=mix(color,air(ray),smoothstep(33.,110.,dist));
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`
}));
ocean.rotation.x = -Math.PI/2;
ocean.position.y = oceanLevel;
scene.add(ocean);

function layeredCliff(x,z,rx,rz,top,depth,phase) {
  const count = 58;
  const rings = [[.40,-1],[.74,-.87],[.91,-.64],[.83,-.44],[1.02,-.31],[.93,-.13],[1,0],[.85,.030]];
  const rock = [0x424844,0x59645f,0x838775,0x6f7567,0xa39a81,0x8e8d70,0x6b833f,0x72954a];
  const vertices = [], colors = [], indices = [];
  const color = new T.Color();
  rings.forEach(([radius,elevation],row) => {
    for (let i=0;i<count;i++) {
      const angle = i*Math.PI*2/count;
      const shape = 1+.067*Math.sin(angle*5+phase)+.051*Math.cos(angle*9-phase)+.033*Math.sin(angle*17+row*.7);
      const ledge = .035*Math.cos(angle*7+row*.87)+.032*Math.sin(angle*18+row*1.6);
      const y = top+depth*elevation+ledge;
      vertices.push(x+Math.cos(angle)*rx*radius*shape,y,z+Math.sin(angle)*rz*radius*shape);
      color.set(rock[row]).multiplyScalar(.77+rnd()*.42);
      colors.push(color.r,color.g,color.b);
      if (row === rings.length-1) continue;
      const a=row*count+i,b=row*count+(i+1)%count;
      indices.push(a,a+count,b,b,a+count,b+count);
    }
  });
  const center=vertices.length/3, edge=(rings.length-1)*count;
  vertices.push(x,top+.018,z);
  color.set(0x779944);
  colors.push(color.r,color.g,color.b);
  for (let i=0;i<count;i++) indices.push(center,edge+(i+1)%count,edge+i);

  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  // Individual facets catch the sun at different angles along each stratum.
  const facets = geometry.toNonIndexed();
  geometry.dispose();
  facets.computeVertexNormals();
  const cliff = new T.Mesh(facets,new T.MeshStandardMaterial({vertexColors:true,roughness:.96}));
  cliff.castShadow = cliff.receiveShadow = true;
  island.add(cliff);
}
layeredCliff(0,0,5.55,3.63,-.11,2.1,.7);
stageStart = island.children.length;
layeredCliff(-1.3,-.74,2.53,1.86,.70,1.3,.5);
layeredCliff(2.45,-1.23,1.92,1.74,1.02,1.5,2);
layeredCliff(2.62,.92,1.74,1.32,.37,.87,1.8);
layeredCliff(.65,1.7,1.39,1.26,.15,.6,3.2);
markStage();

function mountainRidges() {
  const vertices=[], indices=[], colors=[];
  const palette=[0x80b1cb,0x8ab9d1,0x9dc9dc];
  const baseColor=backdropColors.horizon.value;
  for (let layer=0;layer<3;layer++) {
    const radius=59+layer*16, points=118, start=vertices.length/3;
    const color=new T.Color(palette[layer]);
    for (let i=0;i<points;i++) {
      const angle = i*Math.PI*2/points;
      const ridge = Math.max(0,Math.sin(angle*3+layer*.8)+.39*Math.cos(angle*9+layer)+.16*Math.sin(angle*25+layer*3));
      const height = -.2+ridge*(3.75+layer*1.10)+rnd()*ridge*1.8;
      for (const y of [-1.4,height]) {
        vertices.push(Math.cos(angle)*radius,y,Math.sin(angle)*radius);
        const tint = y< -1 ? baseColor : color;
        colors.push(tint.r,tint.g,tint.b);
      }
      const a=start+i*2,b=start+((i+1)%points)*2;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false,toneMapped:false})));
}
mountainRidges();

const bark = new T.MeshStandardMaterial({vertexColors:true,roughness:.95});
function branch(points,base,tip,gilded=false) {
  const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
  const segments = 17,sides = 10;
  const frames = curve.computeFrenetFrames(segments,false);
  const vertices=[], colors=[], indices=[];
  const color=new T.Color();
  for (let i=0;i<=segments;i++) {
    const t=i/segments,center=curve.getPointAt(t);
    const radius=tip+(base-tip)*Math.pow(1-t,1.28);
    for (let j=0;j<sides;j++) {
      const a=j*Math.PI*2/sides;
      const rib=.13*Math.sin(a*3+t*4)+.09*Math.cos(a*5-t*6);
      const point=center.clone()
        .addScaledVector(frames.normals[i],radius*(1+rib)*Math.cos(a))
        .addScaledVector(frames.binormals[i],radius*(1+rib)*Math.sin(a));
      vertices.push(point.x,point.y,point.z);
      color.set(gilded&&j===3?0xcb9149:[0x735037,0x97633d,0x624730][j%3]).multiplyScalar(.88+.21*Math.sin(a*2+t*9));
      colors.push(color.r,color.g,color.b);
      if (i===segments) continue;
      const k=i*sides+j,l=i*sides+(j+1)%sides;
      indices.push(k,l,k+sides,l,l+sides,k+sides);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const wood = new T.Mesh(geo,bark);
  wood.castShadow = wood.receiveShadow = true;
  island.add(wood);
}
branch([[-1.42,.66,-.76],[-1.62,1.53,-.68],[-1.10,2.47,-.92],[-1.23,3.53,-.69],[-.65,4.88,-1.26]],.71,.075,true);
branch([[-1.68,.78,-.77],[-1.99,1.71,-.58],[-1.55,2.35,-.67]],.35,.03,true);
branch([[-1.10,.81,-.55],[-.96,1.61,-.48],[-1.13,2.51,-.66]],.28,.032,true);
for (let k=0;k<8;k++) {
  const angle=k*Math.PI/4+.22,x=Math.cos(angle),z=Math.sin(angle);
  const reach=1.35+rnd()*.48;
  branch([[-1.44,1.41,-.76],[-1.45+x*.64,.91,-.76+z*.55],[-1.42+x*reach,.71,-.76+z*reach*.82]],.26,.025,true);
}
const canopy=[];
for (let k=0;k<12;k++) {
  const a=k*2.399, reach=1.52+rnd()*1.24;
  const x=-1.05+Math.cos(a)*reach,z=-.90+Math.sin(a)*reach*.68;
  const y=3.45+rnd()*1.27+(2.6-reach)*.42;
  const joint=[-1.23+(x+1.23)*.51,y-.63,z*.48-.47];
  branch([[-1.26,2.28+k*.116,-.77],joint,[x,y,z]],.235-k*.009,.031,k%3===0);
  branch([joint,[x*.88+.22,y+.18,z-.29],[x+.26,y+.39,z-.46]],.094,.019);
  canopy.push([x,y+.07,z],[x+.26,y+.36,z-.46]);
  if (k%2===0) {
    const fork=[x*.77-.29,y-.24,z*.80+.14];
    branch([joint,fork,[fork[0]+.12,fork[1]+.28,fork[2]+.32]],.081,.017);
    canopy.push([fork[0]+.10,fork[1]+.38,fork[2]+.25]);
  }
}
canopy.push([-.69,4.99,-1.18],[-1.77,4.67,-1.15],[-.34,4.51,-1.9]);

const leaf = new T.BufferGeometry();
leaf.setAttribute('position',new T.Float32BufferAttribute([
  0,0,-1, -.62,0,-.20, -.43,0,.46, 0,0,1, .43,0,.46, .62,0,-.20, 0,.27,.03
],3));
leaf.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);
leaf.computeVertexNormals();
const plantMaterial = new T.MeshStandardMaterial({roughness:.88,side:T.DoubleSide});
const pose = new T.Object3D();
const tint = new T.Color();
function foliage(clusters,count,scale) {
  const leaves = new T.InstancedMesh(leaf,plantMaterial,clusters.length*count);
  const greens = [0x466f28,0x57812b,0x7d9d2c,0x9ab239,0xbacc51,0xd7d973];
  clusters.forEach(([x,y,z,spread=1],cluster) => {
    for (let i=0;i<count;i++) {
      const angle=rnd()*Math.PI*2,r=Math.sqrt(rnd())*spread;
      const size=(.49+rnd()*.83)*scale;
      pose.position.set(x+Math.cos(angle)*r,y+(rnd()-.55)*spread*.78,z+Math.sin(angle)*r*.85);
      pose.rotation.set((rnd()-.45)*2.65,rnd()*Math.PI*2,(rnd()-.5)*2.55);
      pose.scale.set(size*.73,size,size*1.72);
      pose.updateMatrix();
      const index=cluster*count+i;
      leaves.setMatrixAt(index,pose.matrix);
      leaves.setColorAt(index,tint.set(greens[Math.floor(rnd()*greens.length)]));
    }
  });
  leaves.castShadow = leaves.receiveShadow = true;
  island.add(leaves);
}
foliage(canopy.map(([x,y,z],i)=>[x,y,z,.48+i%4*.13]),76,.205);
markStage();

const colors = [0xf08cb7,0xa892ec,0xf5c54c,0xffeee0,0x6daee3,0xde6d7c];
function flower(x,z,color,scale=1,parent=island,y=.02) {
  const plant=new T.Group();
  plant.position.set(x,y,z);
  plant.scale.setScalar(scale);
  plant.rotation.y=rnd()*Math.PI*2;
  parent.add(plant);
  mesh(cyl,0x557c31,0,.15,0,.018,.29,.018,plant);
  const blade=mesh(leaf,0x5c943d,.065,.13,0,.113,.11,.14,plant);
  blade.rotation.z=-.42;
  blade.rotation.y=-.8;
  blade.material=plantMaterial;
  for (let k=0;k<5;k++) {
    const angle=k*Math.PI*2/5;
    const petal=ball(color,Math.cos(angle)*.079,.30,Math.sin(angle)*.079,.087,.033,.049,plant);
    petal.rotation.y=-angle;
    petal.rotateZ(.43);
  }
  ball(0xffce56,0,.326,0,.048,.03,.048,plant);
  return plant;
}
function batchPlants(group) {
  group.updateMatrixWorld(true);
  const parts=new Map();
  group.traverse(part=>{
    if (!part.isMesh) return;
    const key=part.geometry.id+':'+part.material.id;
    if (!parts.has(key)) parts.set(key,[]);
    parts.get(key).push(part);
  });
  for (const members of parts.values()) {
    const batch=new T.InstancedMesh(members[0].geometry,members[0].material,members.length);
    members.forEach((part,index)=>{
      batch.setMatrixAt(index,part.matrixWorld);
      batch.setColorAt(index,part.userData.tint??tint.set(0xffffff));
    });
    batch.receiveShadow=true;
    island.add(batch);
  }
}
const flowerBeds=new T.Group();
const border=[
  [-4.6,-.12,-.08],[-4.37,1.22,-.11],[-3.63,2.34,-.10],[-2.47,2.68,-.10],
  [-1,2.93,-.11],[.06,2.26,.15],[1.7,1.74,.37],[3.77,.89,.38],
  [4.42,-.95,-.09],[2.98,-2.16,1.05],[1.07,-1.92,1.05],[-2.79,-.67,.73],
  [-1.76,.58,.72],[-.40,-1.81,.74]
];
border.forEach(([x,z,y],i)=>{
  for (let j=0;j<7;j++) flower(x+(rnd()-.5)*.51,z+(rnd()-.5)*.46,colors[(i+j%2)%colors.length],.58+rnd()*.5,flowerBeds,y);
});
batchPlants(flowerBeds);
markStage();

function pavilion() {
  const x=2.18,z=-1.52,y=1.08;
  groundMesh(cyl,0x817d67,x,y+.05,z,.94,.13,.86);
  groundMesh(cyl,0xd3c2a0,x,y+.13,z,.91,.095,.83);
  for (let i=0;i<6;i++) {
    const angle=i*Math.PI/3;
    const px=x+Math.cos(angle)*.68,pz=z+Math.sin(angle)*.68;
    groundMesh(cyl,0xb67943,px,y+.61,pz,.042,.98,.042);
    groundMesh(cyl,0xe5b86b,px,y+.21,pz,.069,.11,.069);
    groundMesh(cyl,0xe7be77,px,y+1.02,pz,.067,.095,.067);
  }
  const rings=[[1.03,1.08],[.93,1.12],[.72,1.20],[.45,1.39],[.11,1.64],[.02,1.71]];
  const position=[],color=[],index=[];
  for (let row=0;row<rings.length;row++) {
    const [radius,height]=rings[row];
    for (let i=0;i<24;i++) {
      const a=i*Math.PI/12,corner=.5+.5*Math.cos(a*6);
      position.push(x+Math.cos(a)*radius*(.89+.11*corner),y+height+.075*corner*(1-row/7),z+Math.sin(a)*radius*(.89+.11*corner));
      tint.set(row===0?0xc1944e:(i%4===0?0x378776:0x225d59));
      color.push(tint.r,tint.g,tint.b);
      if (row<rings.length-1) {
        const k=row*24+i,n=row*24+(i+1)%24;
        index.push(k,k+24,n,n,k+24,n+24);
      }
    }
  }
  const roof=new T.BufferGeometry();
  roof.setAttribute('position',new T.Float32BufferAttribute(position,3));
  roof.setAttribute('color',new T.Float32BufferAttribute(color,3));
  roof.setIndex(index);
  roof.computeVertexNormals();
  const top=new T.Mesh(roof,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,metalness:.18,roughness:.43}));
  top.castShadow=top.receiveShadow=true;
  island.add(top);
  ball(0xf1c975,x,y+1.79,z,.085,.136,.085,island);
  for (let i=0;i<3;i++) groundMesh(box,0xb5aa8b,x,y+.055-i*.04,z+.79+i*.11,.66,.095,.16);
}
pavilion();
markStage();

foliage([
  [-4.25,.36,-1.66,.57],[-4.25,.48,-1.91,.37],[-3.65,.53,-2.55,.61],
  [4.14,.36,-1.58,.59],[3.78,1.35,-2.02,.52],[3.54,1.47,-2.42,.41],
  [1.32,1.22,-2.56,.54],[-4.15,.12,1.88,.50],[4.18,.12,1.42,.50],
  [-2.9,.26,2.45,.38],[-.91,.08,3.01,.38],[.25,.45,1.75,.34]
],46,.105);
markStage();

const waterTime={value:0};
const waterMaterial=new T.ShaderMaterial({
  uniforms:{time:waterTime},
  side:T.DoubleSide, transparent:true, depthWrite:false,
  vertexShader:`
    varying vec2 flow;
    varying vec3 world;
    void main() {
      flow=uv; world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    uniform float time;
    varying vec2 flow;
    varying vec3 world;
    void main() {
      float lane=sin(flow.x*65.+1.4*sin(flow.y*18.-time*2.7));
      float ripple=sin(flow.y*37.-time*9.+lane*.6);
      float silk=pow(.5+.5*lane*ripple,2.7);
      float silver=pow(.5+.5*sin(flow.x*91.+flow.y*4.-time*.7),5.);
      float impact=smoothstep(.72,1.,flow.y);
      vec3 color=mix(vec3(.009,.34,.44),vec3(.61,.96,.96),min(1.,.09+.58*silk+.33*silver+impact*.56));
      float margin=.095+.04*sin(flow.y*42.-time*2.1);
      float edge=smoothstep(.01,margin,min(flow.x,1.-flow.x));
      gl_FragColor=vec4(color,edge*(.75+silk*.24));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
const poolMaterial=new T.ShaderMaterial({
  uniforms:{time:waterTime},side:T.DoubleSide,
  vertexShader:`
    varying vec3 world;
    void main() {
      world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    uniform float time; varying vec3 world;
    void main() {
      float a=sin(world.x*10.+world.z*8.-time*1.7);
      float b=sin(world.z*16.-world.x*4.+time*1.9);
      float sparkle=pow(.5+.5*a*b,5.);
      gl_FragColor=vec4(mix(vec3(.018,.39,.42),vec3(.53,.87,.79),sparkle*.57),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
function pool(x,y,z,rx,rz) {
  const position=[x,y,z],indices=[];
  for (let i=0;i<38;i++) {
    const a=i*Math.PI*2/38,r=1+.09*Math.sin(a*5)+.055*Math.cos(a*7);
    position.push(x+Math.cos(a)*rx*r,y,z+Math.sin(a)*rz*r);
    indices.push(0,(i+1)%38+1,i+1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geo.setIndex(indices);
  island.add(new T.Mesh(geo,poolMaterial));
}
const mistCanvas=document.createElement('canvas');
mistCanvas.width=mistCanvas.height=48;
const mistContext=mistCanvas.getContext('2d');
const mistGradient=mistContext.createRadialGradient(24,24,1,24,24,23);
mistGradient.addColorStop(0,'rgba(233,255,255,.63)');
mistGradient.addColorStop(.55,'rgba(227,255,254,.24)');
mistGradient.addColorStop(1,'rgba(229,255,254,0)');
mistContext.fillStyle=mistGradient;
mistContext.fillRect(0,0,48,48);
const mistTexture=new T.CanvasTexture(mistCanvas);
mistTexture.colorSpace=T.SRGBColorSpace;
const ripples=[], spray=[], mist=[];
const rippleGeo=new T.RingGeometry(.87,1,32);
function waterfall(points,width) {
  const curve = new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
  const geo = new T.PlaneGeometry(1,1,9,24);
  const vertices=geo.attributes.position,uv=geo.attributes.uv;
  for (let i=0;i<vertices.count;i++) {
    const t=uv.getY(i),offset=uv.getX(i)-.5;
    const p=curve.getPoint(t),tangent=curve.getTangent(t);
    const heading=Math.atan2(tangent.x,tangent.z);
    const span=offset*width*(.83+t*.39);
    const wobble = .019*Math.sin(t*37+offset*22);
    vertices.setXYZ(i,p.x+span*Math.cos(heading),p.y+.065*Math.sin(Math.PI*(offset+.5))+wobble,p.z-span*Math.sin(heading));
  }
  const curtain=new T.Mesh(geo,waterMaterial);
  island.add(curtain);
  const [x,y,z]=points.at(-1);
  for (let i=0;i<3;i++) {
    const ring=new T.Mesh(rippleGeo,new T.MeshBasicMaterial({color:0xbefff7,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide}));
    ring.rotation.x=-Math.PI/2;
    ring.position.set(x,y+.017,z);
    island.add(ring);
    ripples.push(ring);
    const plume=new T.Sprite(new T.SpriteMaterial({map:mistTexture,transparent:true,depthWrite:false}));
    plume.position.set(x,y+.16,z);
    island.add(plume);
    mist.push({plume,x,y,z,phase:i/3});
  }
  for (let i=0;i<4;i++) {
    const drop=ball(0xdff9e7,x,y+.04,z,.028,.021,.024,island);
    drop.castShadow=false;
    spray.push({drop,x,y,z,phase:i/4});
  }
}
pool(2.94,1.096,-.55,.72,.69);
pool(2.89,.44,1.25,1.11,1.07);
pool(2.89,-.035,2.72,.87,.47);
waterfall([[2.92,1.099,-.22],[2.91,1.09,.21],[2.92,1.05,.48],[2.97,.70,.64],[2.91,.44,.91]],.75);
waterfall([[3.04,.444,1.73],[3.04,.436,2.01],[3.02,.39,2.26],[2.95,.11,2.42],[2.92,-.035,2.62]],.72);
waterfall([[2.95,-.033,2.83],[2.98,-.03,3.05],[3.00,-.15,3.29],[3.04,-.76,3.40],[3.08,oceanLevel,3.63]],.69);

const stones=new T.Group();
const path = new T.CatmullRomCurve3([
  [-2.23,-.063,3.06],[-1.60,-.057,2.45],[-1.42,-.052,1.82],[-1.94,.09,1.40],
  [-2.37,.36,1.12],[-2.38,.73,.65],[-1.65,.77,.46],[-.90,.79,.43],[-.32,.76,.14]
].map(point=>new T.Vector3(...point)));
const stoneColors=[0x8a867c,0xaca38e,0xb6ad97,0xc0ad8e];
for (let i=0;i<26;i++) {
  const t=i/25,p=path.getPointAt(t),direction=path.getTangentAt(t);
  const stone=mesh(rockGeometry,0xffffff,p.x,p.y,p.z,.30+rnd()*.11,.059,.17+rnd()*.05,stones);
  stone.rotation.y=Math.atan2(direction.x,direction.z)+(rnd()-.5)*.42;
  stone.userData.tint=new T.Color(stoneColors[i%stoneColors.length]);
}
for (let i=0;i<58;i++) {
  const a=i*2.399,r=.87+rnd()*.12;
  const x=Math.cos(a)*5.35*r,z=Math.sin(a)*3.48*r;
  const y=-.35+rnd()*.27;
  const rock=mesh(rockGeometry,0xffffff,x,y,z,.23+rnd()*.33,.22+rnd()*.48,.18+rnd()*.34,stones);
  rock.rotation.set(rnd()*1.7,rnd()*6.28,rnd()*1.7);
  rock.userData.tint=new T.Color(stoneColors[i%stoneColors.length]);
}
batchPlants(stones);
markStage();

function lantern(x,y,z) {
  groundMesh(box,0x847762,x,y+.08,z,.19,.16,.19);
  const light=groundMesh(box,0xffd69a,x,y+.24,z,.135,.18,.135);
  light.material=new T.MeshStandardMaterial({color:0xffe6a3,emissive:0xf8a535,emissiveIntensity:1.04});
  groundMesh(cyl,0x5a6e57,x,y+.36,z,.14,.08,.14);
}
lantern(-2.35,.72,.38);
lantern(-.30,.72,.48);
lantern(-2.03,-.05,2.32);
lantern(1.63,.37,1.30);
markStage();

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
function grow(i) {
  const x = -4.25 + i*.27;
  const z = .96 + i*.15;
  const bloom = flower(x,z,colors[i%colors.length],.92,island,-.07);
  bloom.traverse(part=>{part.castShadow=false});
  flowers.push(bloom);
}

const flowers = [];
const target = new T.Vector3(0,1.5,0);
const initialYaw = .23;
let yaw = initialYaw, pitch = .29, distanceScale = 1;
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
  setView(initialYaw,isComplete() ? .23 : .34,1);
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
  for (const {plume,x,y,z,phase} of mist) {
    const age=(time*.46+phase)%1;
    plume.position.set(x+(phase-.33)*.64*age,y+.15+age*.40,z+.15+age*.39);
    plume.scale.set(.30+age*.90,.15+age*.33,1);
    plume.material.opacity=(1-age)*.65;
  }
  butterflies.forEach(({body,wings},i) => {
    const angle = time*.52 + i*2.15;
    body.position.set(Math.sin(angle)*(2.1+i*.7),1.65+i*.62+.24*Math.sin(time*1.8+i),Math.cos(angle)*(1.55+i*.24));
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
  const fit = full ? Math.max(13.6,20.6/camera.aspect) : Math.max(14.1,19.8/camera.aspect);
  target.y = full ? 1.44 : 1.56;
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
