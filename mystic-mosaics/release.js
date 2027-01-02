// Unravel uses an empty board throughout, including in the developer dialog.
function previewRelease(entry){
  const ring=mosaicBoard.cloneNode(false);
  ring.style.cssText='aspect-ratio:1;max-width:none;margin:24px auto 0';
  const fabric=getComputedStyle(mosaicBoard);
  ring.style.background=fabric.background;
  ring.style.boxShadow=fabric.boxShadow;
  ring.setAttribute('aria-label','Empty mosaic stage');
  $('previewStage').replaceChildren(ring);
  $('previewName').textContent=entry.name;
  $('magicPreview').showModal();
  releaseMagic(entry,ring,true);
}

function releaseMagic(entry,ring=mosaicBoard,preview=false){
  stopAwakening();
  if(!awakenings.has(entry.id)||motionPreference.matches||document.hidden) return;
  const skip=preview?$('skipPreview'):$('skipMagic');
  const canvas=document.createElement('canvas');
  canvas.className='release-magic';
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:fixed;inset:0;width:100vw;height:100dvh;pointer-events:none;z-index:10001';
  skip.hidden=false;
  (preview?$('magicPreview'):document.body).append(canvas);
  const ratio=Math.min(2,devicePixelRatio);
  const width=canvas.clientWidth,height=canvas.clientHeight;
  canvas.width=width*ratio;
  canvas.height=height*ratio;
  const ctx=canvas.getContext('2d');
  const box=ring.getBoundingClientRect();
  const radius=ring.offsetWidth/2-12;
  const unit=radius/125;
  ctx.scale(ratio,ratio);
  ctx.translate(box.left+box.width/2,box.top+box.height/2);
  ctx.scale(unit,unit);
  const butterfly=entry.id===5, lantern=entry.id===17;
  const tint=lantern?'#ffad29':butterfly?'#69efff':'#ff699f';
  const palette=['#ffda67','#fff7cc',tint,lantern?'#ff822d':butterfly?'#d992ff':'#ffb0dd'];
  const duration=4400;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const tau=Math.PI*2;
  const ease=x=>{const u=clamp(x);return u*u*(3-2*u)};
  const dust=Array.from({length:360},(_,i)=>({
    angle:Math.random()*tau, start:Math.random()*.7, depth:Math.random(),
    size:i%11===0?3+Math.random()*3:.45+Math.random()*1.15, color:palette[i%4]
  }));
  function glow(r,color,opacity){
    const g=ctx.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,color);
    g.addColorStop(1,color+'00');
    ctx.fillStyle=g;
    ctx.globalAlpha=opacity;
    ctx.fillRect(-r,-r,r*2,r*2);
  }
  function spark(x,y,r,color,alpha){
    ctx.globalAlpha=clamp(alpha);
    ctx.fillStyle=color;
    ctx.beginPath();
    if(r>2.7){
      for(let j=0;j<8;j++){
        const a=j*tau/8,d=j%2?r*.24:r;
        ctx.lineTo(x+d*Math.cos(a),y+d*Math.sin(a));
      }
    } else ctx.arc(x,y,r,0,tau);
    ctx.fill();
  }
  const heart=new Path2D('M0 10 C-22 -4 -6 -16 0 -6 C6 -16 22 -4 0 10Z');
  const wing=new Path2D('M0 0 C15 -22 22 -5 9 1 C17 9 6 16 0 3Z');
  function drift(i,u){
    const phase=i*2.4+u*4.8;
    const spread=(i%2?1:-1)*(22+i*37%85);
    return [spread*Math.sin(u*1.65)+19*Math.sin(phase),
      33-(156+i%4*18)*(.48*u+.52*ease(u))+6*Math.cos(phase)];
  }
  function sprite(i,age,t){
    // Sample the same curve behind each light so the trail persists as it fades.
    const [x,y]=drift(i,age);
    const opacity=ease(age*5)*ease((1-age)*3.4);
    const size=(.48+(i%5)*.115)*(.65+.35*opacity);
    const length=butterfly?34:23;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(let j=length;j>0;j--){
      const past=age-j*.008;
      if(past<=0||past>=1) continue;
      const [tx,ty]=drift(i,past);
      const alpha=ease(past*6)*ease((1-past)*4)*(1-j/length);
      const shimmer=.6+.4*Math.sin(26*t+i+j*2);
      spark(tx+Math.sin(i+j*2)*j*.21,ty,j%9?1.15:3.6,palette[j%4],alpha*shimmer);
    }
    if(opacity>0){
      ctx.translate(x,y);
      ctx.rotate(.23*Math.sin(i+age*5));
      ctx.scale(size,size);
      glow(27,i%2?tint:'#ffce79',opacity*.32);
      ctx.globalCompositeOperation='source-over';
      ctx.globalAlpha=opacity;
      ctx.shadowBlur=5;
      ctx.shadowColor=tint+'b0';
      ctx.lineWidth=.7;
      ctx.strokeStyle='#fff0bc';
      const silk=ctx.createLinearGradient(0,-10,0,10);
      silk.addColorStop(0,'#fff6cc');
      silk.addColorStop(.46,i%2?tint:palette[3]);
      silk.addColorStop(1,butterfly?'#8654ce':'#ba3269');
      ctx.fillStyle=silk;
      if(butterfly){
        for(const side of [-1,1]){
          ctx.save();
          ctx.scale(side*(.66+.34*Math.sin(t*50+i)),1);
          ctx.fill(wing);
          ctx.stroke(wing);
          ctx.restore();
        }
        ctx.beginPath();
        ctx.moveTo(0,-5);
        ctx.lineTo(0,9);
        ctx.stroke();
      } else {
        ctx.fill(heart);
        ctx.stroke(heart);
      }
    }
    ctx.restore();
  }
  const start=performance.now();
  let frame;
  function paint(now){
    const t=(now-start)/duration;
    if(t>=1){finish();return}
    const fade=ease(t*5)*ease((1-t)*4);
    ctx.clearRect(-width/unit,-height/unit,2*width/unit,2*height/unit);
    ctx.globalAlpha=fade;
    ctx.beginPath();
    ctx.arc(0,0,124,0,tau);
    ctx.fillStyle=lantern?'#09051c':'#180c36e6';
    ctx.fill();
    const bloom=ease((t-.1)*2.8)*ease((.92-t)*2.4);
    glow(145,tint,fade*(lantern?bloom:.42));
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    const depth=ctx.createRadialGradient(0,0,15,0,0,125);
    depth.addColorStop(0,'#08042100');
    depth.addColorStop(.67,tint+'18');
    depth.addColorStop(.9,tint+'76');
    depth.addColorStop(1,'#fde7b000');
    ctx.globalAlpha=fade*(lantern?ease(t*4):1);
    ctx.fillStyle=depth;
    ctx.fillRect(-125,-125,250,250);
    // Broken, counter-rotating arcs recede into a darker centre.
    for(let i=0;i<12;i++){
      const phase=i*2.4+t*(i%2?-1:1)*2.1;
      const r=118-i*3.4+3*Math.sin(8*t+i);
      ctx.beginPath();
      ctx.arc(0,0,r,phase,phase+2.5);
      ctx.strokeStyle=i%3?tint:'#ffdb90';
      ctx.shadowColor=ctx.strokeStyle;
      ctx.shadowBlur=10;
      ctx.lineWidth=i%3 ? .75:1.65;
      ctx.globalAlpha=fade*(lantern?ease(t*4):1)*(.65-.046*i);
      ctx.stroke();
    }
    if(lantern){
      ctx.shadowBlur=0;
      ctx.rotate(t*.45);
      const rays=ctx.createRadialGradient(0,0,12,0,0,176);
      rays.addColorStop(0,'#ffb83c');
      rays.addColorStop(.55,'#ffcd5ec0');
      rays.addColorStop(1,'#ffb83c00');
      ctx.fillStyle=rays;
      for(let i=0;i<36;i++){
        ctx.rotate(tau/36);
        const length=(95+(i*43)%95)*bloom;
        ctx.globalAlpha=fade*bloom*.17;
        ctx.beginPath();
        ctx.moveTo(0,0);
        ctx.lineTo(-4,length);
        ctx.lineTo(4,length);
        ctx.fill();
      }
      glow(80*bloom+1,'#ffb127',fade*bloom);
      glow(43*bloom+1,'#fff6b8',fade*bloom);
    }
    ctx.restore();
    for(const p of dust){
      const age=(t-p.start)/.41;
      if(age<0||age>=1) continue;
      const a=p.angle+age*.82;
      const r=lantern?ease(age)*(85+145*p.depth):35+80*p.depth+45*age;
      const alpha=fade*Math.sin(age*Math.PI)*(.72+.28*Math.sin(31*t+p.angle));
      spark(r*Math.cos(a),r*Math.sin(a),p.size,p.color,alpha);
    }
    if(!lantern){
      for(let i=0;i<(butterfly?9:13);i++){
        const age=(t-.055-i*(butterfly ? .048 : .032))/.54;
        if(age>0&&age<1.28) sprite(i,age,t);
      }
    }
    frame=requestAnimationFrame(paint);
  }
  function finish(){
    cancelAnimationFrame(frame);
    canvas.remove();
    skip.hidden=true;
    stopAwakening=()=>{};
  }
  stopAwakening=finish;
  skip.onclick=finish;
  frame=requestAnimationFrame(paint);
}
