// Unravel uses an empty hoop throughout, including in the developer dialog.
function previewRelease(entry){
  const ring=hoop.cloneNode(false);
  ring.style.cssText='aspect-ratio:1;max-width:none;margin:24px auto 0';
  const fabric=getComputedStyle(hoop);
  ring.style.background=fabric.background;
  ring.style.boxShadow=fabric.boxShadow;
  ring.setAttribute('aria-label','Empty embroidery hoop');
  $('previewStage').replaceChildren(ring);
  $('previewName').textContent=entry.name;
  $('magicPreview').showModal();
  releaseMagic(entry,ring,true);
}

function releaseMagic(entry,ring=hoop,preview=false){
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
  const duration=3700;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const tau=Math.PI*2;
  const dust=Array.from({length:360},(_,i)=>({
    angle:Math.random()*tau, start:Math.random()*.7, depth:Math.random(),
    size:i%8===0?3+Math.random()*4:1+Math.random()*1.6, color:palette[i%4]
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
  function sprite(i,age,t){
    const x=(i%2?1:-1)*(12+(i*37%100))*Math.sqrt(age)+18*Math.sin(i+age*7);
    const y=36-age*(172+i%4*24);
    const opacity=clamp(age*9)*clamp((1-age)*4);
    const size=(.58+(i%5)*.12)*clamp(age*12);
    if(butterfly){
      for(let j=1;j<=16;j++){
        const past=Math.max(0,age-j*.009);
        const tx=(i%2?1:-1)*(12+(i*37%100))*Math.sqrt(past)+18*Math.sin(i+past*7);
        spark(tx+4*Math.sin(j*i+j),36-past*(172+i%4*24),j%6?1.4:3.5,palette[j%4],opacity*(1-j/17));
      }
    }
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(.32*Math.sin(i+age*9));
    ctx.scale(size,size);
    ctx.globalAlpha=opacity;
    ctx.shadowBlur=10;
    ctx.shadowColor=palette[i%4];
    ctx.lineWidth=1.2;
    ctx.strokeStyle='#fff7c0';
    if(butterfly){
      for(const side of [-1,1]){
        ctx.save();
        ctx.scale(side*(.67+.33*Math.sin(t*82+i)),1);
        ctx.fillStyle=i%2?'#9b69f2':'#169fca';
        ctx.fill(wing);
        ctx.stroke(wing);
        ctx.fillStyle=i%2?'#ffd3ff':'#8effec';
        ctx.fillRect(6,-6,4,3);
        ctx.restore();
      }
      ctx.fillStyle='#ffec92';
      ctx.fillRect(-1,-5,2,12);
    } else {
      ctx.fillStyle=i%3?'#fb477e':'#ff976c';
      ctx.fill(heart);
      ctx.stroke(heart);
      ctx.fillStyle='#fff8e4';
      ctx.fillRect(-6,-6,3,2);
    }
    ctx.restore();
  }
  const start=performance.now();
  let frame;
  function paint(now){
    const t=(now-start)/duration;
    if(t>=1){finish();return}
    const fade=clamp(t*9)*clamp((1-t)*6);
    ctx.clearRect(-width/unit,-height/unit,2*width/unit,2*height/unit);
    ctx.globalAlpha=fade;
    ctx.beginPath();
    ctx.arc(0,0,124,0,tau);
    ctx.fillStyle=lantern?'#09051c':'#180c36e6';
    ctx.fill();
    const bloom=clamp((t-.12)*3.2)*clamp((.88-t)*3);
    glow(145,tint,fade*(lantern?bloom:.42));
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<4;i++){
      ctx.beginPath();
      ctx.arc(0,0,112+i*3+2*Math.sin(13*t+i),0,tau);
      ctx.strokeStyle=i%2?tint:'#ffcd66';
      ctx.shadowColor=ctx.strokeStyle;
      ctx.shadowBlur=12;
      ctx.lineWidth=i===2?2.5:1;
      ctx.globalAlpha=fade*(lantern?clamp(t*4):1)*(.5+.2*Math.sin(t*18+i));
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
        ctx.globalAlpha=fade*bloom*.24;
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
      const age=(t-p.start)/.32;
      if(age<0||age>=1) continue;
      const a=p.angle+age*.48;
      const r=lantern?age*(85+145*p.depth):35+80*p.depth+45*age;
      const alpha=fade*Math.sin(age*Math.PI)*(.72+.28*Math.sin(55*t+p.angle));
      spark(r*Math.cos(a),r*Math.sin(a),p.size,p.color,alpha);
    }
    if(!lantern){
      for(let i=0;i<(butterfly?10:17);i++){
        const age=(t-.055-i*(butterfly ? .054 : .031))/.43;
        if(age>0&&age<1) sprite(i,age,t);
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
