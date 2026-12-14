/* Preview-only displacement of original pixels inside registered water polygons. */
window.startTreeWater = function(scene, zones) {
  const image = scene.querySelector(':scope > img');
  const canvas = scene.querySelector('canvas');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let gl, frame, last = 0, visible = true, stopped = false, draw;
  const resources = [];
  function refresh() {
    cancelAnimationFrame(frame);
    frame = undefined;
    const animate = draw && !stopped && visible && !document.hidden &&
      !reduced.matches && !document.body.classList.contains('no-motion');
    canvas.hidden = !animate;
    if (animate) frame = requestAnimationFrame(tick);
  }
  function tick(time) {
    if (time - last >= 40) {
      last = time;
      draw(time / 1000);
    }
    frame = requestAnimationFrame(tick);
  }
  function setup() {
    if (stopped || !image.naturalWidth || !zones.length) return;
    try {
      gl = canvas.getContext('webgl', { alpha:true, antialias:false, depth:false, stencil:false, powerPreference:'low-power' });
      if (!gl) return;
      const scale = Math.min(1, 960 / image.naturalHeight);
      canvas.width = Math.round(image.naturalWidth * scale);
      canvas.height = Math.round(image.naturalHeight * scale);
      gl.viewport(0,0,canvas.width,canvas.height);
      const field = document.createElement('canvas');
      field.width = canvas.width;
      field.height = canvas.height;
      const ink = field.getContext('2d');
      ink.filter = 'blur(1.3px)';
      for (const [kind, polygon, angle] of zones) {
        const a = (kind === 'fall' ? 90 + angle : angle) * Math.PI / 180;
        const x = Math.round(127.5 + 122 * Math.cos(a));
        const y = Math.round(127.5 - 122 * Math.sin(a));
        ink.fillStyle = 'rgb('+x+' '+y+' '+(kind === 'fall' ? 240 : 130)+')';
        ink.beginPath();
        polygon.split(' ').forEach((point,index)=>{
          const [px,py] = point.split(',').map(Number);
          ink[index === 0 ? 'moveTo' : 'lineTo'](px*field.width/100,py*field.height/100);
        });
        ink.closePath();
        ink.fill();
      }
      function shader(type, source) {
        const item = gl.createShader(type);
        resources.push(()=>gl.deleteShader(item));
        gl.shaderSource(item, source);
        gl.compileShader(item);
        if (!gl.getShaderParameter(item,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(item));
        return item;
      }
      const program = gl.createProgram();
      resources.push(()=>gl.deleteProgram(program));
      gl.attachShader(program,shader(gl.VERTEX_SHADER,`
        attribute vec2 position;
        varying vec2 uv;
        void main() { uv=position*.5+.5; gl_Position=vec4(position,0.,1.); }
      `));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
        precision mediump float;
        varying vec2 uv;
        uniform sampler2D painting, flow;
        uniform float time;
        void main() {
          vec4 f=texture2D(flow,uv);
          if(f.a<.02){gl_FragColor=vec4(0.);return;}
          vec2 dir=normalize(f.rg-.5+vec2(.0001));
          vec2 across=vec2(-dir.y,dir.x);
          vec2 p=uv*vec2(.5625,1.);
          float along=dot(p,dir), lateral=dot(p,across);
          float traveling=sin(along*210.-time*6.2+sin(lateral*97.)*1.3);
          float ripple=sin(along*115.-time*3.1+lateral*56.);
          vec2 shift=(dir*(traveling*.0032+ripple*.0015)+across*traveling*.0016)
             * f.b * smoothstep(.2,.82,f.a);
          vec2 sampleUv=uv+shift/vec2(.5625,1.);
          float safe=texture2D(flow,sampleUv).a;
          vec3 color=texture2D(painting,mix(uv,sampleUv,smoothstep(.35,.9,safe))).rgb;
          gl_FragColor=vec4(color*f.a,f.a);
        }
      `));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const buffer = gl.createBuffer();
      resources.push(()=>gl.deleteBuffer(buffer));
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program,'position');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      // Upload only display-scale textures. The unchanged image remains the fallback.
      const photo = document.createElement('canvas');
      photo.width=canvas.width; photo.height=canvas.height;
      photo.getContext('2d').drawImage(image,0,0,photo.width,photo.height);
      for (const [index,[name,source]] of [['painting',photo],['flow',field]].entries()) {
        const texture = gl.createTexture();
        resources.push(()=>gl.deleteTexture(texture));
        gl.activeTexture(gl.TEXTURE0+index);
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
        gl.uniform1i(gl.getUniformLocation(program,name),index);
      }
      const clock = gl.getUniformLocation(program,'time');
      draw = time => {
        gl.uniform1f(clock,time%120);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      };
      canvas.dataset.water = 'ready';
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
    viewport?.disconnect();
    motion.disconnect();
    reduced.removeEventListener('change',refresh);
    document.removeEventListener('visibilitychange',refresh);
    image.removeEventListener('load',setup);
    canvas.removeEventListener('webglcontextlost',stop);
    resources.forEach(release=>release());
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  motion.observe(document.body,{attributes:true,attributeFilter:['class']});
  viewport?.observe(scene);
  reduced.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  canvas.addEventListener('webglcontextlost',stop,{once:true});
  if (image.complete) setup();
  else image.addEventListener('load',setup,{once:true});
  return stop;
};
