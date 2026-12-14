/* Preview-only: stationary painting, soft water highlights. No pixel displacement. */
window.startTreeWater = function(scene,zones) {
  const image=scene.querySelector(':scope > img'),canvas=scene.querySelector('canvas');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let stopped=false,visible=true,frame,last=-Infinity,draw;
  canvas.hidden=true;
  function refresh(){
    cancelAnimationFrame(frame);canvas.hidden=true;last=-Infinity;
    if(draw&&!stopped&&visible&&!document.hidden&&!reduced.matches&&!document.body.classList.contains('no-motion'))frame=requestAnimationFrame(tick);
  }
  function tick(t){
    if(t-last>=50){try{draw(t/1000);canvas.hidden=false;last=t;}catch(e){stop();return;}}
    frame=requestAnimationFrame(tick);
  }
  function setup(){
    if(stopped||!image.naturalWidth||!zones.length)return;
    try{
      const ctx=canvas.getContext('2d',{alpha:true}),scratch=document.createElement('canvas'),read=scratch.getContext('2d',{willReadFrequently:true});
      if(!ctx||!read)return;
      const h=Math.min(760,image.naturalHeight),w=Math.round(image.naturalWidth*h/image.naturalHeight);
      canvas.width=scratch.width=w;canvas.height=scratch.height=h;
      read.drawImage(image,0,0,w,h);
      const art=read.getImageData(0,0,w,h).data;
      const output=ctx.createImageData(w,h),out=output.data,points=[];
      let left=w,top=h,right=0,bottom=0;
      for(const [kind,poly,angle] of zones){
        read.clearRect(0,0,w,h);read.fillStyle='#fff';read.beginPath();
        poly.split(' ').forEach((p,i)=>{const [x,y]=p.split(',').map(Number);read[i?'lineTo':'moveTo'](x*w/100,y*h/100);});
        read.closePath();read.fill();
        const mask=read.getImageData(0,0,w,h).data;
        const a=angle*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a);
        for(let y=4;y<h-4;y++)for(let x=4;x<w-4;x++){
          const i=(y*w+x)*4;
          if(mask[i+3]!==255)continue;
          // Conservative inset; exclude vegetation, stone, warm highlights.
          let inside=true;
          for(let yy=-3;yy<=3&&inside;yy++)for(let xx=-3;xx<=3;xx++)if(mask[((y+yy)*w+x+xx)*4+3]!==255){inside=false;break;}
          if(!inside)continue;
          const r=art[i],g=art[i+1],b=art[i+2];
          const cool=b>r+10&&g>r+5&&b>85&&g>65;
          const foam=kind==='fall'&&b>170&&g>170&&r>145&&b>=r-5;
          if(!cool&&!foam)continue;
          // Only add faint light to existing cool water pixels. Never copy or move painting pixels.
          const along=x*dx+y*dy,across=-x*dy+y*dx;
          const brightness=Math.min(1,Math.max(0,(b-70)/160));
          const strength=(kind==='fall'?105:65)*(.65+.35*brightness);
          points.push({i,along,across,strength,fall:kind==='fall'});
          out[i]=213;out[i+1]=247;out[i+2]=255;
          left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
        }
      }
      if(!points.length)return;
      draw=t=>{
        for(const p of points){
          const wave=Math.max(0,Math.sin(p.along*(p.fall?.25:.14)-t*(p.fall?3.5:1.55)+Math.sin(p.across*.17)*1.9));
          const shimmer=.65+.35*Math.pow(Math.max(0,Math.sin(p.across*.37+p.along*.045-t*.54)),2);
          out[p.i+3]=Math.round(p.strength*wave*shimmer);
        }
        ctx.putImageData(output,0,0,left,top,right-left+1,bottom-top+1);
        canvas.dataset.water='ready';
      };
      refresh();
    }catch(e){stop();}
  }
  const motion=new MutationObserver(refresh);
  const viewport='IntersectionObserver' in window?new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh();}):null;
  function stop(){
    if(stopped)return;stopped=true;refresh();draw=undefined;delete canvas.dataset.water;
    viewport?.disconnect();motion.disconnect();reduced.removeEventListener('change',refresh);
    document.removeEventListener('visibilitychange',refresh);image.removeEventListener('load',setup);canvas.removeEventListener('contextlost',stop);
  }
  motion.observe(document.body,{attributes:true,attributeFilter:['class']});viewport?.observe(scene);
  reduced.addEventListener('change',refresh);document.addEventListener('visibilitychange',refresh);canvas.addEventListener('contextlost',stop,{once:true});
  if(image.complete)setup();else image.addEventListener('load',setup,{once:true});return stop;
};
