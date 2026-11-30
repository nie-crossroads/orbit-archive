(() => {
  const cover = document.getElementById('orbit-arrive');
  if (!cover) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  Promise.all([waitForCatalog(), waitForImage(cover)]).then(() => {
    if (reduced || !cover.isConnected) {
      cover.remove();
      return;
    }
    try { dissolve(cover); }
    catch { cover.remove(); }
  });

  function waitForImage(image) {
    if (image.complete && image.naturalWidth) return Promise.resolve();
    return new Promise(resolve => {
      image.addEventListener('load', () => resolve(), { once: true });
      image.addEventListener('error', () => resolve(), { once: true });
    });
  }

  function waitForCatalog() {
    const start = performance.now();
    return new Promise(resolve => {
      const timer = setInterval(() => {
        if (document.querySelector('.cards article') || performance.now() - start > 4000) {
          clearInterval(timer);
          resolve();
        }
      }, 30);
    });
  }

  function dissolve(image) {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:90;pointer-events:none;visibility:hidden';
    document.body.appendChild(canvas);
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: false });
    if (!gl) {
      image.remove();
      canvas.remove();
      return;
    }
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * ratio);
    canvas.height = Math.round(innerHeight * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    function shader(type, source) {
      const item = gl.createShader(type);
      gl.shaderSource(item, source);
      gl.compileShader(item);
      if (!gl.getShaderParameter(item, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(item));
      return item;
    }
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = vec2(aPos.x * 0.5 + 0.5, aPos.y * 0.5 + 0.5);
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
      precision mediump float;
      varying vec2 vUv;
      uniform sampler2D uFrom;
      uniform float uProgress;
      uniform float uIntensity;
      uniform float uScale;
      uniform float uAberration;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }
      float fbm(vec2 p) {
        float value = 0.0;
        float weight = 0.5;
        for (int i = 0; i < 4; i++) {
          value += noise(p) * weight;
          p = p * 2.02 + 1.7;
          weight *= 0.5;
        }
        return value;
      }
      void main() {
        float progress = clamp(uProgress, 0.0, 1.0);
        float env = sin(progress * 3.14159265);
        float grain = fbm(vUv * uScale);
        float warp = fbm(vUv * uScale * 1.7 + 3.0);
        vec2 flow = vec2(grain, warp) - 0.5;
        float reveal = smoothstep(grain * 0.65, grain * 0.65 + 0.35, progress * 1.2);
        vec2 fromUv = vUv + flow * uIntensity * 0.5 * reveal;
        float split = uAberration * env * 0.03;
        gl_FragColor = vec4(
          texture2D(uFrom, fromUv + vec2(split, 0.0)).r,
          texture2D(uFrom, fromUv).g,
          texture2D(uFrom, fromUv - vec2(split, 0.0)).b,
          1.0 - reveal
        );
      }
    `));
    gl.linkProgram(program);
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const location = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.uniform1i(gl.getUniformLocation(program, 'uFrom'), 0);
    gl.uniform1f(gl.getUniformLocation(program, 'uIntensity'), 0.55);
    gl.uniform1f(gl.getUniformLocation(program, 'uScale'), 2.4);
    gl.uniform1f(gl.getUniformLocation(program, 'uAberration'), 0.35);
    const progress = gl.getUniformLocation(program, 'uProgress');

    function draw(value) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(progress, value);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    draw(0);
    canvas.style.visibility = 'visible';
    image.remove();

    const duration = 4000;
    const start = performance.now();
    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
      draw(eased);
      if (t < 1) requestAnimationFrame(frame);
      else canvas.remove();
    }
    requestAnimationFrame(frame);
  }
})();
