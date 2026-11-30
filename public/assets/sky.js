const orbitRingTilt = -.29;

function orbitRadius(width, height) {
  const mobile = width < 650;
  return Math.min(height * (mobile ? .16 : .25), width * (mobile ? .255 : .16));
}

function paintOrbitalMap(ctx, cx, cy, r) {
  let seed=93127;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const tau=Math.PI*2;
  ctx.save();ctx.translate(cx,cy);ctx.scale(r,r);
  const glow=ctx.createRadialGradient(0,0,.65,0,0,1.65);
  glow.addColorStop(0,'rgba(66,188,227,.28)');glow.addColorStop(.64,'rgba(32,133,177,.12)');glow.addColorStop(1,'rgba(9,36,54,0)');
  ctx.fillStyle=glow;ctx.fillRect(-1.7,-1.7,3.4,3.4);
  function orbit(a,b,tilt,start,end,color,line){
    ctx.beginPath();ctx.ellipse(0,0,a,b,tilt,start,end);ctx.strokeStyle=color;ctx.lineWidth=line/r;ctx.lineCap='round';ctx.stroke();
  }
  const tilt=orbitRingTilt;
  for(let i=0;i<23;i++){
    const f=i/22, a=1.35+.69*f, b=.29+.219*f;
    orbit(a,b,tilt,Math.PI,tau,'rgba(132,217,235,'+(.12+.42*Math.pow(Math.sin(Math.PI*f),2))+')',i%6===0?1.1:.65);
  }
  const sphere=ctx.createRadialGradient(-.42,-.63,.02,.05,.09,1.2);
  sphere.addColorStop(0,'#6498a5');sphere.addColorStop(.38,'#326474');sphere.addColorStop(.73,'#123446');sphere.addColorStop(.93,'#091b2b');sphere.addColorStop(1,'#132c3d');
  ctx.beginPath();ctx.arc(0,0,1,0,tau);ctx.fillStyle=sphere;ctx.fill();
  // Project fine grain into latitude bands with a slanted axis and directional light.
  ctx.save();ctx.rotate(-.27);
  for(let i=0;i<39000;i++){
    const x=random()*2-1,y=random()*2-1,z2=1-x*x-y*y;if(z2<=0)continue;
    const z=Math.sqrt(z2),lat=Math.asin(y),lon=Math.atan2(x,z);
    const wave=lat*95+3*Math.sin(lon*4+lat*8)+2*Math.sin(lon*8-lat*5);
    const stripe=.5+.5*Math.sin(wave), light=Math.max(.04,.6*z-.49*x-.62*y);
    const alpha=.04+.68*light*(.2+.8*stripe)*random();
    ctx.fillStyle='rgba(180,244,246,'+alpha+')';
    ctx.fillRect(x,y,(.4+random()*1.1)/r,(.35+random()*.85)/r);
  }
  ctx.restore();
  for(let i=0;i<23;i++){
    const f=i/22, a=1.35+.69*f,b=.29+.219*f;
    orbit(a,b,tilt,0,Math.PI,'rgba(144,226,238,'+(.12+.42*Math.pow(Math.sin(Math.PI*f),2))+')',i%6===0?1.1:.65);
  }
  orbit(2.29,.64,tilt,0,tau,'rgba(132,203,226,.25)',.7);
  for(const [x,y] of [[-1.85,.82],[1.88,-.76],[.49,-1.29]]){
    ctx.shadowBlur=10;ctx.shadowColor='#91efff';ctx.fillStyle='#bdedfc';ctx.beginPath();ctx.arc(x,y,2.3/r,0,tau);ctx.fill();
  }
  ctx.restore();
}

// Redraw the home illustration only when its canvas changes size.
const sky = document.getElementById('sky');
function drawAtlas() {
  const {width, height} = sky.getBoundingClientRect();
  if (!width || !height) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  sky.width = Math.round(width * dpr);
  sky.height = Math.round(height * dpr);
  const ctx = sky.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);

  let seed = 93127;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  for (let i = 0; i < width * .39; i++) {
    const x = random() * width, y = random() * height, size = .28 + random() * .95;
    ctx.fillStyle = 'rgba(180,220,246,' + (.12 + random() * .6) + ')';
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    if (i % 34 === 0) {
      ctx.fillRect(x - 3, y - .35, 6, .7);
      ctx.fillRect(x - .35, y - 3, .7, 6);
    }
  }

  const mobile = width < 650;
  paintOrbitalMap(ctx, width * (mobile ? .5 : .744), height * (mobile ? .59 : .41),
    orbitRadius(width, height));
}
new ResizeObserver(drawAtlas).observe(sky);
function redrawSky() {
  requestAnimationFrame(() => requestAnimationFrame(drawAtlas));
}
window.addEventListener('pageshow', redrawSky);
window.addEventListener('orbit-redraw', redrawSky);

