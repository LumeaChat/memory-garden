/* Preview-only water. The source painting always remains below this overlay. */
window.startTreeWater = function(scene, zones) {
  const image = scene.querySelector(':scope > img');
  const canvas = scene.querySelector('canvas');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame, last = -Infinity, visible = true, stopped = false, draw;

  function refresh() {
    cancelAnimationFrame(frame);
    frame = undefined;
    canvas.hidden = true;
    if (draw && !stopped && visible && !document.hidden &&
        !reduced.matches && !document.body.classList.contains('no-motion')) {
      last = -Infinity;
      frame = requestAnimationFrame(tick);
    }
  }
  function tick(time) {
    if (time - last >= 50) {
      try {
        draw(time / 1000);
        canvas.hidden = false;
        last = time;
      } catch {
        stop();
        return;
      }
    }
    frame = requestAnimationFrame(tick);
  }

  function setup() {
    if (stopped || !image.naturalWidth || !zones.length) return;
    try {
      const ctx = canvas.getContext('2d', {alpha:true});
      const scratch = document.createElement('canvas');
      const reader = scratch.getContext('2d', {willReadFrequently:true});
      if (!ctx || !reader) return;
      const scale = Math.min(1, 760 / image.naturalHeight);
      const width = Math.round(image.naturalWidth * scale);
      const height = Math.round(image.naturalHeight * scale);
      canvas.width = scratch.width = width;
      canvas.height = scratch.height = height;
      reader.drawImage(image,0,0,width,height);
      const original = reader.getImageData(0,0,width,height).data;
      const output = ctx.createImageData(width,height);
      const target = output.data;
      const region = new Uint8Array(width*height);
      const directions = [null];

      for (const [kind,polygon,angle] of zones) {
        const a = angle * Math.PI / 180;
        const id = directions.push({
          dx:Math.cos(a), dy:Math.sin(a), rate:kind==='fall'?6.5:3.3,
          distance:kind==='fall'?2.8:1.9
        })-1;
        reader.clearRect(0,0,width,height);
        reader.beginPath();
        polygon.split(' ').forEach((point,index)=>{
          const [x,y] = point.split(',').map(Number);
          reader[index===0?'moveTo':'lineTo'](x*width/100,y*height/100);
        });
        reader.closePath();
        reader.fill();
        const alpha = reader.getImageData(0,0,width,height).data;
        // Antialiased boundary pixels cannot be valid source samples.
        for (let i=0;i<region.length;i++) if (alpha[i*4+3]===255) region[i]=id;
      }

      const points = [];
      let left=width, top=height, right=0, bottom=0;
      const touchesEdge = (x,y,id,radius) => {
        for (let dy=-radius;dy<=radius;dy++) {
          const row = (y+dy)*width+x;
          for (let dx=-radius;dx<=radius;dx++) if (region[row+dx]!==id) return true;
        }
        return false;
      };
      for (let y=4;y<height-4;y++) {
        for (let x=4;x<width-4;x++) {
          const id=region[y*width+x];
          if (!id || touchesEdge(x,y,id,1)) continue;
          const {dx,dy,rate,distance}=directions[id];
          const weight=touchesEdge(x,y,id,2)?.27:touchesEdge(x,y,id,3)?.59:1;
          points.push({x,y,id,dx,dy,rate,distance:distance*weight,
            phase:(x*dx+y*dy)*.26+Math.sin((x*dy-y*dx)*.088)*1.5});
          target[(y*width+x)*4+3]=Math.round(255*weight);
          left=Math.min(left,x);top=Math.min(top,y);
          right=Math.max(right,x);bottom=Math.max(bottom,y);
        }
      }
      if (!points.length) return;
      draw = time => {
        for (const {x,y,id,dx,dy,rate,distance,phase} of points) {
          const shift=Math.sin(phase-time*rate)*distance;
          const sx=x+shift*dx, sy=y+shift*dy;
          const fx=Math.floor(sx), fy=Math.floor(sy);
          const base=fy*width+fx;
          const dst=(y*width+x)*4;
          // All four bilinear taps must belong to this same water patch.
          if (region[base]!==id || region[base+1]!==id ||
              region[base+width]!==id || region[base+width+1]!==id) {
            target[dst]=original[dst];target[dst+1]=original[dst+1];target[dst+2]=original[dst+2];
            continue;
          }
          const tx=sx-fx, ty=sy-fy;
          for (let channel=0;channel<3;channel++) {
            const a=base*4+channel,b=a+width*4;
            target[dst+channel]=(original[a]*(1-tx)+original[a+4]*tx)*(1-ty)+
              (original[b]*(1-tx)+original[b+4]*tx)*ty;
          }
        }
        ctx.putImageData(output,0,0,left,top,right-left+1,bottom-top+1);
        canvas.dataset.water='ready';
      };
      refresh();
    } catch { stop(); }
  }

  const motion = new MutationObserver(refresh);
  const viewport = 'IntersectionObserver' in window ? new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;refresh();
  }) : null;
  function stop() {
    if (stopped) return;
    stopped=true;
    refresh();
    draw=undefined;
    delete canvas.dataset.water;
    viewport?.disconnect();
    motion.disconnect();
    reduced.removeEventListener('change',refresh);
    document.removeEventListener('visibilitychange',refresh);
    image.removeEventListener('load',setup);
    canvas.removeEventListener('contextlost',stop);
  }
  motion.observe(document.body,{attributes:true,attributeFilter:['class']});
  viewport?.observe(scene);
  reduced.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  canvas.addEventListener('contextlost',stop,{once:true});
  if (image.complete) setup();
  else image.addEventListener('load',setup,{once:true});
  return stop;
};
