// The older motif and flight routines remain available for special rewards.
const endings={cascade:'Golden Cascade',vortex:'Mystic Vortex',burst:'Crystal Burst',
  ascension:'Enchanted Ascension',shatter:'Shatter flourish'};
const restoreEndings=Object.keys(endings).filter(key=>key!=='shatter');

function previewEnding(entry,effect){
  stopAwakening();
  const dialog=$('magicPreview'),stage=$('previewStage'),select=$('endingStyle');
  select.value=effect;
  $('previewName').textContent=entry.name;
  $('restartPreview').hidden=false;
  select.onchange=$('restartPreview').onclick=()=>previewEnding(entry,select.value);
  stage.replaceChildren();
  if(!dialog.open)dialog.showModal();
  playEnding(entry,effect,true);
}

function finishWithMagic(effect,advance){
  const token=epoch;
  let advanced=false;
  function once(){
    if(advanced||paused||token!==epoch)return;
    advanced=true;
    advance();
  }
  try{playEnding(level,effect,false,once)}
  catch(error){console.error(error);stopAwakening();once()}
}

function playEnding(entry,effect,preview,complete=()=>{}){
  stopAwakening();
  const shatter=effect==='shatter',stage=preview?$('previewStage'):mosaicBoard;
  const frame=preview?stage:mosaicBoard.closest('.mosaic-frame');
  const picture=preview?null:$('picture'),skip=$(preview?'skipPreview':'skipMagic');
  const host=preview?$('magicPreview'):document.body;
  const canvas=document.createElement('canvas');
  canvas.dataset.ending=effect;
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:10001';
  const w=innerWidth,h=innerHeight,ratio=Math.min(devicePixelRatio,2,1600/Math.max(w,h));
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  const ctx=canvas.getContext('2d');
  ctx.scale(ratio,ratio);
  const rect=stage.getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
  const radius=stage.offsetWidth/2,angle=preview?0:boardAngle*Math.PI/180;
  const gems=[];
  let size=0;
  if(!shatter){
    const rows=designRows(entry),art=entry.artworkRows?.map(row=>row.split(' '));
    const cols=rows[0].length;
    // Preview fits the occupied cells inside the circle. Live play samples
    // transformed cell centres once, including any manual board rotation.
    let extent=1;
    rows.forEach((row,y)=>row.forEach((token,x)=>{
      if(token[0]==='.')return;
      const dx=x+.5-cols/2,dy=y+.5-rows.length/2;
      extent=Math.max(extent,Math.hypot(Math.abs(dx)+.5,Math.abs(dy)+.5));
      const colour=art?entry.artworkColors[parseInt(art[y][x],10)]:entry.colors[token[0]];
      gems.push({x:dx,y:dy,colour,i:y*cols+x,seed:Math.random()});
    }));
    size=preview?radius*.9/extent:picture.offsetWidth/cols;
    for(const g of gems){
      if(preview){g.x*=size;g.y*=size}
      else{
        const box=picture.children[g.i].getBoundingClientRect();
        g.x=box.left+box.width/2-cx;g.y=box.top+box.height/2-cy;
      }
    }
  }
  const tau=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x));
  const dust=Array.from({length:220},(_,i)=>({a:i*2.4,s:Math.random(),v:Math.random()}));
  let raf,ended=false;
  function finish(){
    if(ended)return;
    ended=true;
    cancelAnimationFrame(raf);
    canvas.remove();
    frame.style.removeProperty('opacity');
    if(picture)picture.style.removeProperty('visibility');
    skip.hidden=true;skip.onclick=null;
    stopAwakening=()=>{};
    complete();
  }
  if(motionPreference.matches&&!preview)return finish();
  host.append(canvas);
  stopAwakening=finish;
  if(picture)picture.style.visibility='hidden';
  skip.hidden=false;
  skip.onclick=finish;
  const start=performance.now();
  function star(x,y,r){
    ctx.fillStyle='#ffcf54';ctx.fillRect(x-r,y-.55,r*2,1.1);
    ctx.fillStyle='#fff7c0';ctx.fillRect(x-.65,y-r,1.3,2*r);
  }
  function draw(now){
    const ms=now-start;
    const t=shatter?ms/1580:(ms-1050)/2070;
    if(t>=1)return finish();
    ctx.clearRect(0,0,w,h);
    ctx.save();ctx.translate(cx,cy);
    const fade=clamp((t-(shatter ? .15 : 0))/.49);
    frame.style.opacity=String(1-fade);
    if(!preview){
      ctx.fillStyle='rgba(28,9,38,'+(.36*clamp(ms/320)*clamp((1-t)*4))+')';
      ctx.fillRect(-cx,-cy,w,h);
    }
    const shine=clamp(ms/320)*(1-fade);
    ctx.globalAlpha=shine;
    ctx.shadowColor='#ffad09';ctx.shadowBlur=18;
    ctx.strokeStyle='#ffdf86';ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(0,0,radius*.98,-1.6,-1.6+tau*clamp(ms/500));ctx.stroke();
    ctx.shadowBlur=0;
    if(effect==='vortex'&&t>0){
      const r=radius*.38*Math.sin(Math.PI*t);
      const grad=ctx.createRadialGradient(0,0,0,0,0,r*1.35);
      for(const [p,c] of [[0,'#000'],[.61,'#090316'],[.72,'#fff7bc'],[.75,'#ed990c'],[1,'#ffb40000']])grad.addColorStop(p,c);
      ctx.globalAlpha=1;ctx.fillStyle=grad;ctx.fillRect(-2*r,-2*r,4*r,4*r);
      for(let j=0;j<3;j++){
        ctx.beginPath();ctx.lineWidth=1.5;ctx.strokeStyle='#ffe18a';
        ctx.ellipse(0,0,r*1.6,r*.87,5*t+j,0,4);ctx.stroke();
      }
    }
    const sweep=(ms/900*2.8-1.4)*radius;
    for(const g of gems){
      const u=clamp((t-.18*g.seed)/.82),a=g.seed*tau;
      let x=g.x,y=g.y,scale=1,spin=angle;
      if(u>0){
        spin+=u*(g.seed-.5)*14;
        if(effect==='cascade'){
          x+=Math.sin(a+u*5)*radius*.24*u;y+=u*u*(h-cy+radius+size)-radius*.13*Math.sin(u*Math.PI);
        }else if(effect==='vortex'){
          const turn=9*u*u+u*2,s=Math.sin(turn),c=Math.cos(turn);
          scale=1-u;x=(g.x*c-g.y*s)*scale;y=(g.y*c+g.x*s)*scale;
        }else if(effect==='burst'){
          const dir=Math.atan2(g.y,g.x)+.48*Math.sin(a),distance=radius*(1+2*g.seed)*(2*u-u*u);
          x+=distance*Math.cos(dir);y+=distance*Math.sin(dir)+radius*u*u*.65;
        }else{
          x+=radius*.25*(Math.sin(a+u*6)-Math.sin(a))*u;y-=u*(cy+radius)*(.6+g.seed*.55);scale=1-u*u;
        }
      }
      const d=size*.95*scale;
      ctx.globalAlpha=clamp((1-u)*3);
      if(gems.length<2000){
        ctx.save();ctx.translate(x,y);ctx.rotate(spin);
        if(effect==='cascade')ctx.scale(1,Math.max(.18,Math.abs(Math.cos(u*11))));
        ctx.fillStyle=g.colour;ctx.fillRect(-d/2,-d/2,d,d);
        ctx.fillStyle='#ffffff65';ctx.fillRect(-d/2,-d/2,d,d*.16);
        ctx.fillStyle='#26072c55';ctx.fillRect(-d/2,d*.34,d,d*.16);
        ctx.restore();
      }else{
        ctx.fillStyle=g.colour;ctx.fillRect(x-d/2,y-d/2,d,d);
      }
      if(t<0){
        ctx.globalAlpha=.72*clamp(1-Math.abs(x+y*.36-sweep)/(radius*.24));
        ctx.fillStyle='#fff4ab';ctx.fillRect(x-d/2,y-d/2,d,d);
      }else if(g.i%Math.max(4,Math.ceil(gems.length/130))===0){
        star(x,y,1.5+2*Math.sin(u*Math.PI));
      }
    }
    for(const p of dust){
      const u=clamp((t+.1-p.s*.34)/.76);
      if(!u||u===1)continue;
      const a=p.a+u*.44,r=radius*(.98+u*(p.v-.42));
      ctx.globalAlpha=Math.sin(Math.PI*u);
      star(r*Math.cos(a),r*Math.sin(a)-radius*u*u*.54,1+p.s*3);
    }
    ctx.restore();
    if(!motionPreference.matches)raf=requestAnimationFrame(draw);
  }
  draw(start);
}
