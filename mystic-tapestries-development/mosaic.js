// Pick a glass family from the actual dye, including campaign variants.
// The inset gem and contents carry the exact board colour within that family.
function glass(c){
  const family=names[c].toLowerCase().split(' / ')[0];
  if(['ivory','green','purple','blue','teal','orange','yellow','pink','ruby'].includes(family))return family;
  if(family==='red')return 'ruby';
  const [r,g,b]=colors[c].slice(1).match(/../g).map(x=>parseInt(x,16));
  const d=Math.max(r,g,b)-Math.min(r,g,b);
  if(d<20 || Math.min(r,g,b)>184) return 'ivory';
  const h=(360+parseFloat(silkColors[c].slice(4)))%360;
  return h<14?'ruby':h<41?'orange':h<69?'yellow':h<160?'green':h<195?'teal':
    h<254?'blue':h<314?'purple':h<348&&r>190?'pink':'ruby';
}
function sprite(c,type){
  return '../mystic-tapestries-development/mosaic/'+glass(c)+'-'+type+'.png';
}
function vessel(m,docked){
  const n=dockProgress(m), dye=m.picks?paint('spectrum'):silkColors[m.c];
  const h=26*n/m.cap;
  return `<svg class="spool" viewBox="0 0 76 58" aria-hidden="true">
    <image href="${sprite(m.c,'vessel')}" x="14" width="48" height="57"/>
    <path d="M${31-h*.32} ${37-h}H${45+h*.32}Q55 39 38 40Q21 39 ${31-h*.32} ${37-h}Z" fill="${dye}" opacity="${n ? .72 : 0}"/>
    <ellipse cx="38" cy="${37-h}" rx="${7+h*.32}" ry="3" fill="${dye}" stroke="#fff9" opacity="${n?1:0}"/>
    <path d="M12 12L19 4L26 12L19 20Z" fill="${dye}" stroke="#fff2b0" stroke-width="1.5"/>
    <text x="38" y="52" text-anchor="middle" font-size="${docked?17:21}" font-weight="900" fill="white" stroke="#291335" stroke-width="4" paint-order="stroke">${docked?n+'/'+m.cap:m.cap}</text>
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
  const gem='<g><path d="M-6 -2L-2 -6L5 -4L6 2L0 6L-5 3Z" fill="'+silkColors[m.c]+'" stroke="white" stroke-width=".6"/><path d="M-6 -2L-2 -6L5 -4L0 0Z" fill="#fff9"/><path d="M0 0L6 2L0 6Z" fill="#190c4266"/></g>';
  layer.innerHTML=restore?gem+'<rect x="-5" y="-5" width="10" height="10" fill="'+silkColors[m.c]+'" stroke="white"/>':
    gem.repeat(5)+'<image href="'+sprite(m.c,'hammer')+'" x="-13" y="-10" width="26" height="40"/>';
  document.body.append(layer);
  return layer;
}
function pull(i,m,token){
  return animateStitch(m,i,token,stitchDuration,(slot,layer,t)=>{
    const a=stitchPoint(i), b=gripPoint(slot), p=Math.max(0,(t-.25)/.75);
    const hammer=layer.lastElementChild;
    hammer.setAttribute('transform',`translate(${a.x} ${a.y-15*Math.abs(t-.25)*2}) rotate(${135+65*(t-.25)})`);
    hammer.style.opacity=1-p;
    const cube=$('picture').children[i].firstElementChild;
    if(cube&&p)cube.style.opacity=0;
    for(let k=0;k<5;k++){
      const fragment=layer.children[k], spread=20*Math.sin(Math.PI*p);
      fragment.style.opacity=p?1:0;
      fragment.setAttribute('transform',`translate(${a.x+(b.x-a.x)*p+spread*Math.cos(k*1.26)} ${a.y+(b.y-a.y)*p+spread*Math.sin(k*1.26)}) scale(.46) rotate(${k*72+p*200})`);
    }
  });
}
function sewBatch([i],m,token){
  return animateStitch(m,i,token,stitchDuration,(slot,layer,t)=>{
    const a=gripPoint(slot),b=stitchPoint(i);
    const x=a.x+(b.x-a.x)*t+15*Math.sin(Math.PI*t),y=a.y+(b.y-a.y)*t-32*Math.sin(Math.PI*t);
    const square=Math.min(1,Math.max(0,(t-.55)*3));
    layer.firstElementChild.setAttribute('transform',`translate(${x} ${y}) rotate(${t*180})`);
    layer.firstElementChild.style.opacity=1-square;
    layer.lastElementChild.setAttribute('transform',`translate(${x} ${y})`);
    layer.lastElementChild.style.opacity=square;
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
