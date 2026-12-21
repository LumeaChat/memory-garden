// Render a separate copy of the stitched motif. The live tiles and campaign
// state are never replaced, including when a player skips the effect.
const awakenings=new Map([[1,'Heart'],[5,'Butterfly'],[17,'Enchanted Lantern']]);
let stopAwakening=()=>{};

function embroidery(entry){
  const rows=designRows(entry);
  const w=rows[0].length,h=rows.length;
  const parts=['','',''];
  rows.forEach((row,y)=>row.forEach((token,x)=>{
    if(token[0]==='.') return;
    const part=entry.id===5?Math.sign(x-12)+1:1;
    parts[part]+=stitch(token[0],0,token[1]||'X',entry.colors)
      .replace('<svg ',`<svg x="${x}" y="${y}" width="1" height="1" overflow="visible" `);
  }));
  const art=document.createElement('div');
  art.className='thread-art';
  art.style.aspectRatio=w+'/'+h;
  art.innerHTML=parts.map((part,i)=>part?`<svg class="panel panel-${i}" viewBox="0 0 ${w} ${h}">${part}</svg>`:'').join('');
  return art;
}

function previewAwakening(entry){
  const stage=$('previewStage');
  stage.replaceChildren(embroidery(entry));
  $('previewName').textContent=entry.name;
  $('magicPreview').showModal();
  awaken(entry,stage,true);
}

function awaken(entry,source,preview=false){
  stopAwakening();
  if(!awakenings.has(entry.id)||motionPreference.matches||mode!=='weave') return;
  const box=source.getBoundingClientRect();
  const layer=embroidery(entry);
  layer.classList.add('awakening');
  Object.assign(layer.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
  const host=preview?$('magicPreview'):document.body;
  const skip=preview?$('skipPreview'):$('skipMagic');
  host.append(layer);
  skip.hidden=false;
  const animations=[];
  function play(el,frames,duration,options={}){
    const anim=el.animate(frames,{duration,fill:'both',...options});
    animations.push(anim);
    return anim;
  }
  const duration=entry.id===1?2400:3200;
  const restore=play(source,[{opacity:0},{opacity:0,offset:.87},{opacity:1}],duration);
  play(layer,[{opacity:1},{opacity:1,offset:.87},{opacity:0}],duration);
  if(entry.id===1){
    play(layer,[{transform:'scale(1)'},{transform:'scale(1.13)',offset:.23},
      {transform:'scale(.98)',offset:.44},{transform:'scale(1)',offset:.60},{transform:'scale(1)'}],
      1050,{iterations:2,easing:'ease-in-out'});
    for(let i=0;i<24;i++){
      const star=document.createElement('span');
      star.className='thread-star';
      star.textContent='✦';
      const angle=i*2.4;
      star.style.left=50+39*Math.cos(angle)+'%';
      star.style.top=46+36*Math.sin(angle)+'%';
      layer.append(star);
      play(star,[{opacity:0,transform:'scale(.1)'},{opacity:1,offset:.32,transform:'scale(1)'},
        {opacity:0,transform:`translate(${22*Math.cos(angle)}px,-26px) rotate(85deg) scale(.25)`}],
        780,{delay:180+i%12*42+Math.floor(i/12)*1050});
    }
  } else if(entry.id===5){
    for(const side of [-1,1]){
      const wing=layer.querySelector('.panel-'+(side+1));
      play(wing,[0,68,0].map(a=>({transform:`perspective(650px) rotateY(${side*a}deg)`})),
        370,{iterations:7,easing:'ease-in-out'});
    }
    play(layer,[
      {transform:'none',opacity:1},
      {transform:'translate(-8%,-6%) scale(.82) rotate(-8deg)',offset:.22},
      {transform:'translate(18%,-29%) scale(.65) rotate(14deg)',offset:.43},
      {transform:'translate(-22%,-60%) scale(.5) rotate(-18deg)',offset:.62},
      {transform:'translate(12%,-90%) scale(.42)',opacity:1,offset:.77},
      {transform:'translate(46%,-125%) scale(.25) rotate(24deg)',opacity:0}
    ],2670,{easing:'ease-in-out'});
  } else {
    // The lantern window occupies columns 12–20 and rows 16–24.
    const light=document.createElement('div');
    light.className='lantern-light';
    light.innerHTML=`<svg viewBox="0 0 36 58" aria-hidden="true">
      <path fill="#f3710e" d="M17 57C-9 49 14 26 15 1C30 17 20 25 30 20C42 44 31 56 17 57Z"/>
      <path fill="#ffe44b" d="M18 55C1 48 16 32 17 14C21 31 33 32 29 44Q27 54 18 55Z"/>
      <path fill="#fffde1" d="M18 54Q7 48 19 32Q31 51 18 54Z"/>
    </svg>`;
    layer.append(light);
    play(light,[{opacity:0},{opacity:1,offset:.18},{opacity:1,offset:.85},{opacity:0}],duration);
    play(light.firstChild,[0,1,-1,2,-2,0].map(d=>({
      transform:`rotate(${d*4}deg) scale(${1+d*.07},${1-d*.09})`,
      filter:`brightness(${1+d*.09}) drop-shadow(0 0 4px #ffae00)`})),520,{iterations:6,easing:'ease-in-out'});
  }
  function finish(){
    animations.forEach(a=>a.cancel());
    layer.remove();
    skip.hidden=true;
    stopAwakening=()=>{};
  }
  stopAwakening=finish;
  skip.onclick=finish;
  restore.onfinish=()=>{if(stopAwakening===finish) finish()};
}

function celebrate(){
  const entry=level.id==='nature-16'?campaign[16]:level;
  if(mode!=='weave'||!awakenings.has(entry.id)||motionPreference.matches) return;
  const turn=hoopAngle%360;
  resetHoop();
  awaken(entry,$('picture'));
  const layer=document.querySelector('body > .awakening');
  if(layer) layer.animate([{rotate:(turn>180?turn-360:turn)+'deg'},{rotate:'0deg'}],{duration:420,easing:'ease-out'});
}
