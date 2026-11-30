(() => {
  const link = document.querySelector('#enter-catalog');
  if (!link) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function restoreHome() {
    const home = document.getElementById('home-view');
    if (home && home.parentElement !== document.body) document.body.prepend(home);
    document.querySelectorAll('[data-melt], iframe[data-preload]').forEach(node => node.remove());
    delete link.dataset.leaving;
    document.title = '星图索引 · 工具与文章收藏星图';
    window.dispatchEvent(new Event('orbit-redraw'));
  }
  window.addEventListener('pageshow', () => {
    if (!location.pathname.endsWith('catalog.html')) restoreHome();
  });
  window.addEventListener('popstate', () => {
    if (location.pathname.endsWith('catalog.html')) location.assign(location.href);
    else restoreHome();
  });
  // 离开首页时不进往返缓存，返回会重新打开首页，不会带回过渡画面。
  window.addEventListener('unload', () => {});

  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (reduced) return;
    if (link.dataset.leaving === '1') {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    link.dataset.leaving = '1';
    const destination = link.href;
    const warm = document.createElement('link');
    warm.rel = 'modulepreload';
    warm.href = '/src/main.js';
    document.head.appendChild(warm);
    runStar(link).then(() => meltInto(destination));
  });

  function runStar(button) {
    const width = button.clientWidth;
    const height = button.clientHeight;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'portal-star');
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('aria-hidden', 'true');
    const inset = 0.5;
    const w = width - 1;
    const h = height - 1;
    const r = Math.max(0, h / 2);
    const d = [
      'M', inset + r, inset,
      'H', inset + w - r,
      'A', r, r, 0, 0, 1, inset + w, inset + r,
      'V', inset + h - r,
      'A', r, r, 0, 0, 1, inset + w - r, inset + h,
      'H', inset + r,
      'A', r, r, 0, 0, 1, inset, inset + h - r,
      'V', inset + r,
      'A', r, r, 0, 0, 1, inset + r, inset
    ].join(' ');
    const defs = document.createElementNS(ns, 'defs');
    const filter = document.createElementNS(ns, 'filter');
    filter.id = 'portal-star-glow';
    filter.setAttribute('x', '-40%');
    filter.setAttribute('y', '-40%');
    filter.setAttribute('width', '180%');
    filter.setAttribute('height', '180%');
    const blur = document.createElementNS(ns, 'feGaussianBlur');
    blur.setAttribute('stdDeviation', '1.6');
    blur.setAttribute('result', 'blur');
    const merge = document.createElementNS(ns, 'feMerge');
    for (const source of ['blur', 'SourceGraphic']) {
      const node = document.createElementNS(ns, 'feMergeNode');
      node.setAttribute('in', source);
      merge.appendChild(node);
    }
    filter.append(blur, merge);
    defs.appendChild(filter);
    svg.appendChild(defs);

    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'none');
    svg.appendChild(path);
    const ribbon = document.createElementNS(ns, 'path');
    ribbon.setAttribute('fill', '#d7fbff');
    svg.appendChild(ribbon);
    const head = document.createElementNS(ns, 'circle');
    head.setAttribute('r', '2.7');
    head.setAttribute('fill', '#ffffff');
    head.setAttribute('filter', 'url(#portal-star-glow)');
    svg.appendChild(head);
    button.appendChild(svg);

    const length = path.getTotalLength();
    const trailLength = length * 0.34;
    const duration = 520;
    const samples = 48;

    function sample(distance) {
      const wrapped = (distance % length + length) % length;
      const point = path.getPointAtLength(wrapped);
      const ahead = path.getPointAtLength((wrapped + 1.25) % length);
      const dx = ahead.x - point.x;
      const dy = ahead.y - point.y;
      const mag = Math.hypot(dx, dy) || 1;
      return { x: point.x, y: point.y, nx: -dy / mag, ny: dx / mag };
    }

    return new Promise(resolve => {
      const start = performance.now();
      function frame(now) {
        const t = Math.min(1, (now - start) / duration);
        const headDistance = length * t;
        const left = [];
        const right = [];
        for (let i = 0; i <= samples; i++) {
          const along = i / samples;
          const point = sample(headDistance - trailLength * (1 - along));
          const width = 0.04 + along * along * 1.25;
          left.push((point.x + point.nx * width).toFixed(2) + ' ' + (point.y + point.ny * width).toFixed(2));
          right.push((point.x - point.nx * width).toFixed(2) + ' ' + (point.y - point.ny * width).toFixed(2));
        }
        right.reverse();
        ribbon.setAttribute('d', 'M ' + left.join(' L ') + ' L ' + right.join(' L ') + ' Z');
        ribbon.setAttribute('opacity', '0.92');
        const point = path.getPointAtLength(Math.min(length, headDistance));
        head.setAttribute('cx', String(point.x));
        head.setAttribute('cy', String(point.y));
        if (t < 1) requestAnimationFrame(frame);
        else {
          svg.remove();
          resolve();
        }
      }
      requestAnimationFrame(frame);
    });
  }

  function meltInto(destination) {
    const frame = document.createElement('iframe');
    frame.dataset.preload = 'catalog';
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.src = 'catalog.html';
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:10;background:#080e1b';
    document.body.appendChild(frame);

    const home = document.getElementById('home-view');
    const layer = document.createElement('div');
    layer.dataset.melt = 'home';
    layer.style.cssText = 'position:fixed;inset:0;z-index:20;overflow:hidden;pointer-events:none;background:transparent';
    document.body.appendChild(layer);
    layer.appendChild(home);

    const homeWarp = meltFilter('melt-home', '3');
    const catalogWarp = meltFilter('melt-catalog', '3');
    const canvas = document.createElement('canvas');
    canvas.dataset.melt = 'mask';
    canvas.width = Math.min(1100, Math.max(640, window.innerWidth));
    canvas.height = Math.max(360, Math.round(canvas.width * window.innerHeight / window.innerWidth));
    canvas.style.cssText = 'position:fixed;left:-200vw;top:0';
    document.body.appendChild(canvas);
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) {
      location.assign(destination);
      return;
    }
    const program = gl.createProgram();
    function shader(type, source) {
      const item = gl.createShader(type);
      gl.shaderSource(item, source);
      gl.compileShader(item);
      return item;
    }
    gl.attachShader(program, shader(gl.VERTEX_SHADER, `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
      precision mediump float;
      varying vec2 vUv;
      uniform float uProgress;
      float hash21(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p *= 2.0;
          a *= 0.5;
        }
        return v;
      }
      void main() {
        float p = clamp(uProgress, 0.0, 1.0);
        float nn = fbm(vUv * 2.4);
        float m = smoothstep(nn - 0.15, nn + 0.15, p);
        gl_FragColor = vec4(vec3(1.0 - m), 1.0);
      }
    `));
    gl.linkProgram(program);
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const attrib = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(attrib);
    gl.vertexAttribPointer(attrib, 2, gl.FLOAT, false, 0, 0);
    const progress = gl.getUniformLocation(program, 'uProgress');
    gl.viewport(0, 0, canvas.width, canvas.height);

    function draw(value) {
      const clamped = Math.min(1, Math.max(0, value));
      const reach = window.innerWidth * 0.16;
      homeWarp.disp.setAttribute('scale', (clamped * reach).toFixed(2));
      catalogWarp.disp.setAttribute('scale', ((1 - clamped) * -reach).toFixed(2));
      gl.uniform1f(progress, clamped);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const mask = 'url("' + canvas.toDataURL() + '")';
      layer.style.maskImage = mask;
      layer.style.webkitMaskImage = mask;
      layer.style.maskMode = 'luminance';
      layer.style.webkitMaskMode = 'luminance';
      layer.style.maskSize = '100% 100%';
      layer.style.webkitMaskSize = '100% 100%';
      layer.style.maskRepeat = 'no-repeat';
      layer.style.webkitMaskRepeat = 'no-repeat';
    }

    const started = performance.now();
    function begin() {
      draw(0);
      layer.style.filter = 'url(#melt-home)';
      frame.style.filter = 'url(#melt-catalog)';
      const duration = 3000;
      const start = performance.now();
      function tick(now) {
        const t = Math.min(1, (now - start) / duration);
        const eased = t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
        draw(eased);
        if (t < 1) requestAnimationFrame(tick);
        else finish();
      }
      function finish() {
        homeWarp.disp.setAttribute('scale', '0');
        catalogWarp.disp.setAttribute('scale', '0');
        layer.style.visibility = 'hidden';
        frame.style.filter = 'none';
        document.title = (frame.contentDocument && frame.contentDocument.title) || '收藏馆 · 星图索引';
        history.pushState({ orbit: 'catalog' }, '', destination);
      }
      requestAnimationFrame(tick);
    }

    const timer = setInterval(() => {
      const doc = frame.contentDocument;
      const ready = doc && doc.querySelector('.cards article');
      if (ready || performance.now() - started > 5000) {
        clearInterval(timer);
        if (ready) begin();
        else location.assign(destination);
      }
    }, 40);
  }

  function meltFilter(id, seed) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.dataset.melt = 'filter';
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.cssText = 'position:absolute;width:0;height:0';
    const filter = document.createElementNS(ns, 'filter');
    filter.id = id;
    filter.setAttribute('x', '-20%');
    filter.setAttribute('y', '-20%');
    filter.setAttribute('width', '140%');
    filter.setAttribute('height', '140%');
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    const turb = document.createElementNS(ns, 'feTurbulence');
    turb.setAttribute('type', 'fractalNoise');
    turb.setAttribute('baseFrequency', (2.4 / Math.max(window.innerWidth, 1)).toFixed(5) + ' ' + (2.4 / Math.max(window.innerHeight, 1)).toFixed(5));
    turb.setAttribute('numOctaves', '2');
    turb.setAttribute('seed', seed);
    turb.setAttribute('result', 'noise');
    const disp = document.createElementNS(ns, 'feDisplacementMap');
    disp.setAttribute('in', 'SourceGraphic');
    disp.setAttribute('in2', 'noise');
    disp.setAttribute('scale', '0');
    disp.setAttribute('xChannelSelector', 'R');
    disp.setAttribute('yChannelSelector', 'G');
    filter.append(turb, disp);
    svg.appendChild(filter);
    document.body.appendChild(svg);
    return { disp };
  }
})();
