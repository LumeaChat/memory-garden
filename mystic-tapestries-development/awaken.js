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

// Particles stay in screen space as the butterfly moves away from each trail.
function magicDust(id,layer,host,duration){
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'fixed',inset:'0',width:'100vw',height:'100dvh',
    pointerEvents:'none',zIndex:10001});
  host.append(canvas);
  const ratio=Math.min(devicePixelRatio,2);
  canvas.width=innerWidth*ratio;
  canvas.height=innerHeight*ratio;
  const ctx=canvas.getContext('2d');
  ctx.scale(ratio,ratio);
  const accents={1:['#ff81ad','#ffc2d9'],5:['#64f8ec','#ce96ff','#ff8bbb'],17:['#ff9533','#ffcc7c']};
  const palette=['#ffce52','#fff6bd','#ffdf85',...accents[id]];
  const particles=[];
  const flight=id===5;
  const start=performance.now();
  let frame,last=0;
  function paint(now){
    const t=now-start;
    if(t>=duration) return;
    const rect=layer.getBoundingClientRect();
    const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
    ctx.clearRect(0,0,innerWidth,innerHeight);
    // Time-based emission keeps the density consistent across refresh rates.
    const interval=flight?4:id===1?2.8:t>2700?1.5:5;
    while(last<t && last<duration-430){
      const angle=Math.random()*Math.PI*2;
      const radius=.32+.19*Math.random();
      const side=Math.random()<.5?-1:1;
      const x=flight?side*(.06+.33*Math.random()):id===17?(Math.random()-.5)*.12:Math.cos(angle)*radius;
      const y=flight ? .06+.26*Math.random():Math.sin(angle)*radius;
      const star=Math.random()<(id===1?.43:id===17?.32:.21);
      const flame=id===17?layer.querySelector('.lantern-light svg')?.getBoundingClientRect():null;
      const burst=id===17&&last>2700;
      particles.push({born:last,life:480+Math.random()*580,
        x:flame?flame.left+flame.width*(.5+(Math.random()-.5)*.7):cx+rect.width*x,y:flame?flame.top+flame.height*(.08+Math.random()*.24):cy+rect.height*y,
        dx:burst?(Math.random()-.5)*150:x*55+Math.random()*18-9,dy:flight?30+Math.random()*44:id===17?-45-Math.random()*75:y*48-15,
        size:star?3+Math.random()*5:.65+Math.random()*1.55,star,
        color:palette[Math.floor(Math.random()*palette.length)]});
      if(id===17&&Math.random()<.45){
        const a=Math.random()*Math.PI*2,r=.32+.18*Math.random();
        particles.push({born:last,life:650+Math.random()*350,x:cx+rect.width*Math.cos(a)*r,y:cy+rect.height*Math.sin(a)*r,dx:Math.cos(a)*12,dy:Math.sin(a)*12,size:1+Math.random()*2.5,star:Math.random()<.35,color:'#fff6bd'});
      }
      last+=interval;
    }
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i],age=(t-p.born)/p.life;
      if(age>=1){particles.splice(i,1);continue}
      const x=p.x+p.dx*age,y=p.y+p.dy*age;
      const pulse=Math.sin(Math.PI*age);
      const size=p.size*(.75+.35*Math.cos(12*age))*pulse;
      ctx.globalAlpha=Math.min(1,(duration-t)/440)*pulse;
      ctx.fillStyle=ctx.shadowColor=p.color;
      ctx.shadowBlur=p.star?9:4;
      ctx.beginPath();
      if(p.star){
        for(let k=0;k<8;k++){
          const a=k*Math.PI/4+age*.6,r=k%2?size*.25:size;
          ctx.lineTo(x+r*Math.cos(a),y+r*Math.sin(a));
        }
      } else if(flight){
        // Taper each falling fleck into a short glint along its drift.
        ctx.moveTo(x-size,y);
        ctx.lineTo(x-p.dx*.13,y-p.dy*.13);
        ctx.lineTo(x+size,y);
        ctx.arc(x,y,size,0,Math.PI);
      } else ctx.arc(x,y,size,0,Math.PI*2);
      ctx.fill();
    }
    if(t<duration) frame=requestAnimationFrame(paint);
  }
  frame=requestAnimationFrame(paint);
  return ()=>{cancelAnimationFrame(frame);canvas.remove()};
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
  const duration=entry.id===1?2400:entry.id===17?4200:3200;
  const clearDust=magicDust(entry.id,layer,host,duration);
  const restore=play(source,[{opacity:0},{opacity:0,offset:.87},{opacity:1}],duration);
  play(layer,[{opacity:1},{opacity:1,offset:.87},{opacity:0}],duration);
  if(entry.id===1){
    play(layer,[{transform:'scale(1)'},{transform:'scale(1.13)',offset:.23},
      {transform:'scale(.98)',offset:.44},{transform:'scale(1)',offset:.60},{transform:'scale(1)'}],
      1050,{iterations:2,easing:'ease-in-out'});
    for(let i=0;i<48;i++){
      const star=document.createElement('span');
      star.className='thread-star';
      star.textContent='✦';
      const angle=i*2.4;
      star.style.left=50+39*Math.cos(angle)+'%';
      star.style.top=46+36*Math.sin(angle)+'%';
      layer.append(star);
      play(star,[{opacity:0,transform:'scale(.1)'},{opacity:1,offset:.32,transform:'scale(1)'},
        {opacity:0,transform:`translate(${22*Math.cos(angle)}px,-26px) rotate(85deg) scale(.25)`}],
        780,{delay:100+i%24*23+Math.floor(i/24)*1050});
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
    light.style.transformOrigin='50% 95%';
    light.style.overflow='visible';
    const halo=document.createElement('span');
    Object.assign(halo.style,{position:'absolute',left:'50%',top:'45%',width:'420%',height:'290%',transform:'translate(-50%,-50%)',background:'radial-gradient(ellipse,rgba(255,249,195,.88) 0%,rgba(255,199,62,.48) 22%,rgba(255,158,24,.19) 48%,transparent 72%)',pointerEvents:'none',mixBlendMode:'screen'});
    light.prepend(halo);
    const flameSvg=light.querySelector('svg');
    flameSvg.style.position='relative';
    play(light,[{opacity:0,transform:'scale(.06)'},{opacity:.65,transform:'scale(.22)',offset:.18},{opacity:1,transform:'scale(.65)',offset:.43},{opacity:1,transform:'scale(1)',offset:.64},{opacity:1,transform:'scale(1.05)',offset:.69},{opacity:0,transform:'scale(.25)',offset:.84},{opacity:0}],duration);
    play(halo,[{opacity:0},{opacity:.35,offset:.25},{opacity:1,offset:.65},{opacity:.85,offset:.74},{opacity:0}],duration);
    play(flameSvg,[0,1,-1,2,-2,0].map(d=>({
      transform:`rotate(${d*4}deg) scale(${1+d*.07},${1-d*.09})`,
      filter:`brightness(${1+d*.09}) drop-shadow(0 0 8px #ffdf73) drop-shadow(0 0 16px #ff9e22)`})),520,{iterations:8,easing:'ease-in-out'});
  }
  function finish(){
    clearDust();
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
