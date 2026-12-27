// Pick a glass family from the actual dye, including campaign variants.
// The inset gem and contents carry the exact board colour within that family.
function glass(c){
  const family=names[c].toLowerCase().split(' / ')[0];
  if(['charcoal','ivory','green','purple','blue','teal','orange','yellow','pink','ruby'].includes(family))return family;
  if(family==='red')return 'ruby';
  const [r,g,b]=colors[c].slice(1).match(/../g).map(x=>parseInt(x,16));
  const d=Math.max(r,g,b)-Math.min(r,g,b);
  if(d<20 || Math.min(r,g,b)>184) return 'ivory';
  const h=(360+parseFloat(silkColors[c].slice(4)))%360;
  return h<14?'ruby':h<41?'orange':h<69?'yellow':h<160?'green':h<195?'teal':
    h<254?'blue':h<314?'purple':h<348&&r>190?'pink':'ruby';
}
function sprite(c,type){
  if(adaptive)return "../mystic-tapestries-development/mosaic/blue-"+type+".png";
  return '../mystic-tapestries-development/mosaic/'+(glass(c)==='charcoal'?'blue':glass(c))+'-'+type+'.png';
}
function glassFilter(c){
  if(adaptive)return ' filter="'+paint("glass-"+c)+'"';
  return glass(c)==='charcoal'?' filter="'+paint('graphite')+'"':'';
}
function wandArt(m){
  const dye=m.picks?paint('spectrum'):silkColors[m.c];
  return '<path d="M-1 15L1 15L2 -7L-2 -7Z" fill="#d99b35" stroke="#80501e" stroke-width=".7"/><path d="M0 13V-6" stroke="#fff1b1" stroke-width=".8"/><path d="M-3 -7L0 -4L3 -7L3 -10L-3 -10Z" fill="#f7cf71" stroke="#a56c26" stroke-width=".6"/><path d="M0 -18L5 -12L3 -7L-3 -7L-5 -12Z" fill="'+dye+'" stroke="#ffe8a3" stroke-width=".9"/><path d="M0 -18L0 -10L-5 -12Z" fill="#fff9"/><path d="M0 -10L5 -12L3 -7Z" fill="#0004"/>';
}
function vessel(m,docked){
  const n=dockProgress(m), dye=m.picks?paint('spectrum'):silkColors[m.c];
  const gems=Array.from({length:Math.ceil(24*n/m.cap)},(_,i)=>{
    const row=Math.floor(i/5),col=i%5,x=25+col*6.4+(row%2?1.5:0),y=37-row*5.2;
    return `<g transform="translate(${x} ${y}) rotate(${i*47%90-45})"><path d="M-3 -1L-1 -3.4L2.7 -2L3.4 1L0 3L-2.8 2Z" fill="${dye}" stroke="#34203b" stroke-width=".45"/><path d="M-3 -1L-1 -3.4L2.7 -2L0 0Z" fill="#fff9"/><path d="M0 0L3.4 1L0 3Z" fill="#0005"/></g>`;
  }).join('');
  return `<svg class="spool" viewBox="0 0 76 58" aria-hidden="true">
    <image${glassFilter(m.c)} href="${sprite(m.c,'vessel')}" x="${mode==='unravel'?7:14}" width="48" height="57" transform="${mode==='unravel'?'translate(7 0)':''}"/>
    <svg x="14" y="0" width="48" height="57" viewBox="0 0 48 57"><defs><radialGradient id="plain-bowl-${docked?'d':'q'}-${m.c}" cx="34%" cy="24%" r="80%"><stop stop-color="#fff" stop-opacity=".48"/><stop offset=".36" stop-color="#fff" stop-opacity=".08"/><stop offset=".72" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".48"/></radialGradient></defs><path d="M5 14 Q24 21 43 14 C47 23 44 36 36 41 Q24 48 12 41 C4 36 1 23 5 14Z" fill="${dye}"/><path d="M5 14 Q24 21 43 14 C47 23 44 36 36 41 Q24 48 12 41 C4 36 1 23 5 14Z" fill="url(#plain-bowl-${docked?'d':'q'}-${m.c})"/></svg>
    ${m.picks?'<ellipse cx="38" cy="24" rx="17" ry="12" fill="'+paint('spectrum')+'" stroke="#ffda71" stroke-width="2"/>':''}
    ${mode==='unravel'?'<image class="resting-hammer"'+glassFilter(m.c)+' href="'+sprite(m.c,'hammer')+'" x="54" y="12" width="20" height="31"/>':''}
    ${mode==='weave'?'<g class="resting-wand" transform="translate(64 28) rotate(18) scale(.85)">'+wandArt(m)+'</g>':''}
    <svg x="0" y="0" width="76" height="58" viewBox="0 0 76 58"><defs><clipPath id="gem-bowl-${docked?'d':'q'}-${m.c}-${m.cap}"><path d="M20 17Q38 12 56 17L55 29Q52 42 38 43Q24 42 21 29Z"/></clipPath></defs><g clip-path="url(#gem-bowl-${docked?'d':'q'}-${m.c}-${m.cap})">${gems}</g></svg>
    <text x="38" y="52" text-anchor="middle" font-size="${docked?13:16}" font-weight="700" fill="white" stroke="#291335" stroke-width="2.8" paint-order="stroke">${docked?n+'/'+m.cap:m.cap}</text>
  </svg>`;
}
function dockSpool(m){return vessel(m,true)}
function piece(m){
  return '<span class="piece" aria-hidden="true">'+dockSpool(m)+'</span>';
}
function spool(m){
  if(m.ice||enchantedLock(m))return '<svg class="spool" viewBox="0 0 76 58">'+spoolDecoration(m)+'</svg>';
  return vessel(m,false);
}
function gripPoint(slot){
  const r=slot.querySelector('.spool').getBoundingClientRect();
  return {x:r.left+r.width/2,y:r.top+r.height*.22};
}
function flightLayer(m,restore){
  const layer=document.createElementNS('http://www.w3.org/2000/svg','svg');
  layer.setAttribute('class','yarnflight');
  layer.setAttribute('aria-hidden','true');
  const gem='<g><path d="M-8 -2L-3 -8L6 -5L8 1L1 8L-6 4Z" fill="'+silkColors[m.c]+'" stroke="white" stroke-width=".6"/><path d="M-6 -2L-2 -6L5 -4L0 0Z" fill="#fff9"/><path d="M0 0L6 2L0 6Z" fill="#190c4266"/></g>';
  layer.innerHTML=restore?gem+'<rect x="-5" y="-5" width="10" height="10" fill="'+silkColors[m.c]+'" stroke="white"/>':
    gem.repeat(5)+'<image'+glassFilter(m.c)+' href="'+sprite(m.c,'hammer')+'" x="-13" y="-10" width="26" height="40"/>';
  if(restore){
    layer.innerHTML+='<g class="wand-dust">'+Array.from({length:5},()=>'<path d="M0 -3L.8 -.8L3 0L.8 .8L0 3L-.8 .8L-3 0L-.8 -.8Z" fill="#ffe7a0"/>').join('')+'</g><g class="flying-wand">'+wandArt(m)+'</g>';
  }
  document.body.append(layer);
  return layer;
}
function pull(i,m,token){
  return animateStitch(m,i,token,Math.max(stitchDuration,200),(slot,layer,t)=>{
    const a=stitchPoint(i), b=gripPoint(slot), p=Math.max(0,(t-.25)/.75);
    const hammer=layer.lastElementChild;
    {
      const rest=slot.querySelector('.resting-hammer')?.getBoundingClientRect();
      const home=rest?{x:rest.left+rest.width/2,y:rest.top+rest.height/2}:b;
      const travel=t<.25?t/.25:Math.max(0,1-(t-.25)/.75);
      hammer.setAttribute('transform',`translate(${home.x+(a.x-home.x)*travel} ${home.y+(a.y-home.y)*travel-12*Math.sin(Math.PI*travel)}) rotate(${135*travel}) scale(${.77+.23*travel})`);
      hammer.style.opacity=1;
    }
    const cube=$('picture').children[i].firstElementChild;
    if(cube&&p)cube.style.opacity=0;
    for(let k=0;k<5;k++){
      const fragment=layer.children[k], spread=28*Math.sin(Math.PI*p);
      fragment.style.opacity=p?1:0;
      fragment.setAttribute('transform',`translate(${a.x+(b.x-a.x)*p+spread*Math.cos(k*1.26)} ${a.y+(b.y-a.y)*p+spread*Math.sin(k*1.26)}) scale(.85) rotate(${k*72+p*200})`);
    }
  });
}
function sewBatch([i],m,token){
  return animateStitch(m,i,token,Math.max(stitchDuration,200),(slot,layer,t)=>{
    const a=gripPoint(slot),b=stitchPoint(i);
    const x=a.x+(b.x-a.x)*t+15*Math.sin(Math.PI*t),y=a.y+(b.y-a.y)*t-32*Math.sin(Math.PI*t);
    const square=Math.min(1,Math.max(0,(t-.78)*5));
    layer.firstElementChild.setAttribute('transform',`translate(${x} ${y}) rotate(${t*180})`);
    layer.firstElementChild.style.opacity=1-square;
    const placed=layer.children[1];
    placed.setAttribute('transform',`translate(${x} ${y})`);
    placed.style.opacity=square;
    {
      const rest=slot.querySelector('.resting-wand')?.getBoundingClientRect();
      const home=rest?{x:rest.left+rest.width/2,y:rest.top+rest.height/2}:a;
      const lift=Math.sin(Math.PI*t);
      const wx=home.x+(a.x-home.x)*lift,wy=home.y-24*lift;
      layer.lastElementChild.setAttribute('transform',`translate(${wx} ${wy}) rotate(${18-55*lift}) scale(${.85+.2*lift})`);
      const dust=layer.children[2];
      Array.from(dust.children).forEach((spark,k)=>{
        const q=Math.max(0,t-(k+1)*.055);
        spark.setAttribute('transform',`translate(${a.x+(b.x-a.x)*q+15*Math.sin(Math.PI*q)} ${a.y+(b.y-a.y)*q-32*Math.sin(Math.PI*q)+(k%2?4:-4)}) scale(${1-k*.12})`);
        spark.style.opacity=q?Math.sin(Math.PI*t):0;
      });
    }
  },true);
}
function vanish(m){
  if(motionPreference.matches)return;
  const r=workSlot(m).querySelector('.spool').getBoundingClientRect();
  const el=document.createElement('div');
  el.className='spool-flight';
  el.innerHTML=dockSpool(m);
  Object.assign(el.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',filter:'drop-shadow(0 0 6px gold)'});
  el.firstChild.style.cssText='width:100%;height:100%;margin:0';
  document.body.append(el);
  el.animate([{opacity:1},{transform:'scale(1.12)',filter:'brightness(2) drop-shadow(0 0 9px gold)'},{opacity:0,transform:'translateY(-20px) scale(.1) rotate(25deg)'}],{duration:280}).finished.finally(()=>el.remove());
}

// Keep the parked hammer visible only when its matching flying hammer is idle.
if(new URLSearchParams(location.search).get('dev')==='1'){
 const style=document.createElement('style');style.textContent='.slot.working .resting-hammer,.slot.working .resting-wand{opacity:0}';document.head.append(style);
}

// Isolate the blue glass, retaining the original gold frame and reflections.
function installGlassTints(palette){
  let defs=document.getElementById('glass-tints');
  if(!defs){
    defs=document.createElementNS('http://www.w3.org/2000/svg','svg');
    defs.id='glass-tints';
    defs.style.cssText='position:absolute;width:0;height:0;pointer-events:none';
    document.body.append(defs);
  }
  defs.innerHTML=palette.map((hex,i)=>{
    const channels=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255);
    const rows=channels.map(v=>'0 '+(v*1.65)+' 0 0 0').join(' ');
    return `<filter id="glass-${i}" color-interpolation-filters="sRGB">
      <feColorMatrix in="SourceGraphic" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -12 0 12 0 0" result="mask"/>
      <feColorMatrix in="SourceGraphic" values="${rows} 0 0 0 1 0"/>
      <feComposite in2="mask" operator="in"/>
      <feComposite in2="SourceGraphic" operator="atop"/>
    </filter>`;
  }).join('');
}

// The map only stores cluster membership. Sample actual artwork on load so
// the vessel, tools and playable tiles share one colour even after recolouring.
function sampleGlass(group,source){
  const sums=group.names.map(()=>[0,0,0,0]);
  design.forEach((c,i)=>{
    if(c===null)return;
    const hex=source[i];
    for(let k=0;k<3;k++)sums[c][k]+=parseInt(hex.slice(1+2*k,3+2*k),16);
    sums[c][3]++;
  });
  // Lift deep shadows for legibility against the dark hoop and wooden shelf.
  return sums.map(sum=>{
    const rgb=sum.slice(0,3).map(v=>v/sum[3]);
    const peak=Math.max(...rgb);
    const lift=Math.max(0,1-peak/150);
    return '#'+rgb.map(v=>Math.round(v+(255-v)*lift*.23).toString(16).padStart(2,'0')).join('');
  });
}
