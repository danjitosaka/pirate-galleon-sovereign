import * as THREE from 'three';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, y, seed = 1) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x, y, octaves = 4, seed = 1) {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    v += amp * valueNoise2D(x * freq, y * freq, seed + i * 31);
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return v / norm;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Converts a grayscale height canvas into a crisp tangent-space Normal Map (Sobel filter)
 * for dramatic, photorealistic wood plank grooves, gilded reliefs, sail folds & basalt rock!
 */
function heightCanvasToNormalCanvas(heightCanvas, strength = 3.2) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const outC = makeCanvas(w, h);
  const outCtx = outC.getContext('2d');
  const dstImg = outCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255.0;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t  = sample(x,     y - 1);
      const tr = sample(x + 1, y - 1);
      const l  = sample(x - 1, y);
      const r  = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b  = sample(x,     y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;

      const idx = (y * w + x) * 4;
      dst[idx + 0] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(dstImg, 0, 0);
  return outC;
}

function finishTexture(canvas, { srgb = true, repeatX = 1, repeatY = 1, wrapS = THREE.RepeatWrapping, wrapT = THREE.RepeatWrapping, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rich HDR-feel procedural PMREM Environment Map matched to each weather mood
 */
export function createSeaEnvMap(renderer, mood = 'sunset') {
  const w = 512;
  const h = 256;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  const palettes = {
    sunset: {
      top: '#24173c',
      midSky: '#7d3f5e',
      horizon: '#ff9c4e',
      sunCore: '#fff8de',
      sunHalo: 'rgba(255, 198, 112, 0.82)',
      seaNear: '#3d3040',
      seaDeep: '#061526',
      sunX: 0.72,
      sunY: 0.43,
    },
    bloodmoon: {
      top: '#050712',
      midSky: '#140c1f',
      horizon: '#4a1220',
      sunCore: '#ff6e4e',
      sunHalo: 'rgba(210, 46, 36, 0.60)',
      seaNear: '#160d18',
      seaDeep: '#030812',
      sunX: 0.72,
      sunY: 0.38,
    },
    storm: {
      top: '#0b121c',
      midSky: '#1e2c3a',
      horizon: '#435362',
      sunCore: '#c4d8ea',
      sunHalo: 'rgba(155, 185, 210, 0.32)',
      seaNear: '#14202c',
      seaDeep: '#040a12',
      sunX: 0.68,
      sunY: 0.36,
    },
    dawn: {
      top: '#255a8f',
      midSky: '#789fbe',
      horizon: '#ffd29d',
      sunCore: '#fffbe6',
      sunHalo: 'rgba(255, 225, 165, 0.75)',
      seaNear: '#1f6478',
      seaDeep: '#072a3e',
      sunX: 0.74,
      sunY: 0.42,
    },
  };
  const p = palettes[mood] || palettes.sunset;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, p.top);
  grad.addColorStop(0.32, p.midSky);
  grad.addColorStop(0.49, p.horizon);
  grad.addColorStop(0.515, p.seaNear);
  grad.addColorStop(1.0, p.seaDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const sx = w * p.sunX;
  const sy = h * p.sunY;
  const sunGrad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 92);
  sunGrad.addColorStop(0, p.sunCore);
  sunGrad.addColorStop(0.18, p.sunHalo);
  sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, w, h);

  const waterGrad = ctx.createRadialGradient(sx, h * 0.62, 4, sx, h * 0.62, 115);
  waterGrad.addColorStop(0, p.sunHalo);
  waterGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, h * 0.5, w, h * 0.5);

  const equirect = new THREE.CanvasTexture(canvas);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();
  return envRT.texture;
}

/**
 * 1024x1024 Rich Sunlit Aged Oak Hull Planking (Albedo + Sobel Normal Map + Roughness)
 */
export function createHullPlankTextures() {
  const W = 1024;
  const H = 1024;
  const colC = makeCanvas(W, H);
  const hgtC = makeCanvas(W, H);
  const roughC = makeCanvas(W, H);
  const ctx = colC.getContext('2d');
  const hCtx = hgtC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  const rng = mulberry32(1715);

  ctx.fillStyle = '#362114';
  ctx.fillRect(0, 0, W, H);
  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, W, H);

  const rows = 16;
  const rowH = H / rows;

  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    const buttCount = 3;
    const offset = ((r * 211) % 340);

    for (let seg = -1; seg <= buttCount; seg++) {
      const segW = W / buttCount;
      const x0 = seg * segW + offset;
      const tone = (rng() - 0.5) * 30;
      // Richer warm mahogany-oak hue so hull details pop dramatically in sunset light!
      const red = Math.max(42, Math.min(126, Math.round(86 + tone)));
      const grn = Math.max(26, Math.min(82, Math.round(54 + tone * 0.72)));
      const blu = Math.max(16, Math.min(54, Math.round(33 + tone * 0.52)));

      ctx.fillStyle = `rgb(${red},${grn},${blu})`;
      ctx.fillRect(x0, y0 + 2, segW - 3, rowH - 4);

      // Sculpted rounded plank bevel shading
      const pg = ctx.createLinearGradient(0, y0, 0, y0 + rowH);
      pg.addColorStop(0.0, 'rgba(255,215,165,0.16)');
      pg.addColorStop(0.16, 'rgba(255,215,165,0.04)');
      pg.addColorStop(0.80, 'rgba(0,0,0,0.06)');
      pg.addColorStop(1.0, 'rgba(0,0,0,0.48)');
      ctx.fillStyle = pg;
      ctx.fillRect(x0, y0 + 2, segW - 3, rowH - 4);

      const hGrad = hCtx.createLinearGradient(0, y0, 0, y0 + rowH);
      const hv = Math.round(145 + (rng() - 0.5) * 35);
      hGrad.addColorStop(0.0, '#181818');
      hGrad.addColorStop(0.12, `rgb(${hv},${hv},${hv})`);
      hGrad.addColorStop(0.88, `rgb(${hv},${hv},${hv})`);
      hGrad.addColorStop(1.0, '#181818');
      hCtx.fillStyle = hGrad;
      hCtx.fillRect(x0, y0, segW - 2, rowH);

      const roughVal = Math.round(135 + rng() * 62);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(x0, y0 + 2, segW - 3, rowH - 4);

      // Deep expressive wood grain & knots
      for (let g = 0; g < 22; g++) {
        const gy = y0 + 4 + rng() * (rowH - 8);
        const alpha = 0.08 + rng() * 0.16;
        ctx.strokeStyle = rng() > 0.42 ? `rgba(22,12,6,${alpha})` : `rgba(165,112,68,${alpha * 0.75})`;
        ctx.lineWidth = 0.9 + rng() * 1.9;
        ctx.beginPath();
        ctx.moveTo(x0, gy);
        const wave = (rng() - 0.5) * 6;
        ctx.bezierCurveTo(x0 + segW * 0.33, gy + wave, x0 + segW * 0.66, gy - wave, x0 + segW - 3, gy);
        ctx.stroke();

        hCtx.strokeStyle = `rgba(60,60,60,${alpha * 1.4})`;
        hCtx.lineWidth = 1.2;
        hCtx.beginPath();
        hCtx.moveTo(x0, gy);
        hCtx.lineTo(x0 + segW - 3, gy);
        hCtx.stroke();
      }

      // Deep tarred butt joint + iron treenails
      ctx.fillStyle = '#110804';
      ctx.fillRect(x0 - 2, y0, 4, rowH);
      hCtx.fillStyle = '#121212';
      hCtx.fillRect(x0 - 2, y0, 4, rowH);

      for (const nx of [x0 + 16, x0 + segW - 20]) {
        for (const ny of [y0 + rowH * 0.3, y0 + rowH * 0.72]) {
          ctx.fillStyle = '#140b06';
          ctx.beginPath();
          ctx.arc(nx, ny, 3.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(205,155,95,0.42)';
          ctx.beginPath();
          ctx.arc(nx - 0.8, ny - 0.8, 1.4, 0, Math.PI * 2);
          ctx.fill();
          hCtx.fillStyle = '#303030';
          hCtx.beginPath();
          hCtx.arc(nx, ny, 3.0, 0, Math.PI * 2);
          hCtx.fill();
        }
      }
    }

    // Horizontal caulking groove
    ctx.fillStyle = '#0d0603';
    ctx.fillRect(0, y0, W, 3.5);
    hCtx.fillStyle = '#101010';
    hCtx.fillRect(0, y0, W, 3.5);
    rCtx.fillStyle = '#555555';
    rCtx.fillRect(0, y0, W, 3.5);
  }

  // Subtle wet waterline salt patina & weathering streaks
  for (let i = 0; i < 80; i++) {
    const sx = rng() * W;
    const sy = rng() * H;
    const rad = 20 + rng() * 65;
    const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, rad);
    sg.addColorStop(0, rng() > 0.5 ? 'rgba(185,168,142,0.07)' : 'rgba(20,12,8,0.08)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
  }

  const normalC = heightCanvasToNormalCanvas(hgtC, 3.6);
  return {
    map: finishTexture(colC, { srgb: true, repeatX: 3.5, repeatY: 2.2 }),
    normalMap: finishTexture(normalC, { srgb: false, repeatX: 3.5, repeatY: 2.2 }),
    roughnessMap: finishTexture(roughC, { srgb: false, repeatX: 3.5, repeatY: 2.2 }),
  };
}

/**
 * 1024x1024 Holystoned Teak Deck Planking (Albedo + Sobel Normal Map + Roughness)
 */
export function createDeckPlankTextures() {
  const W = 1024;
  const H = 1024;
  const colC = makeCanvas(W, H);
  const hgtC = makeCanvas(W, H);
  const roughC = makeCanvas(W, H);
  const ctx = colC.getContext('2d');
  const hCtx = hgtC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  const rng = mulberry32(2804);

  const cols = 22;
  const colW = W / cols;

  for (let c = 0; c < cols; c++) {
    const x0 = c * colW;
    const segs = 4;
    const off = (c * 163) % 256;
    for (let s = -1; s <= segs; s++) {
      const segH = H / segs;
      const y0 = s * segH + off;
      const v = (rng() - 0.5) * 26;
      ctx.fillStyle = `rgb(${Math.round(132 + v)},${Math.round(96 + v * 0.78)},${Math.round(62 + v * 0.58)})`;
      ctx.fillRect(x0 + 1.5, y0 + 1.5, colW - 3, segH - 3);

      const rv = Math.round(118 + rng() * 58);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x0 + 1.5, y0 + 1.5, colW - 3, segH - 3);

      const hv = Math.round(150 + (rng() - 0.5) * 28);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(x0 + 1.5, y0 + 1.5, colW - 3, segH - 3);

      for (let g = 0; g < 9; g++) {
        const gx = x0 + 3 + rng() * (colW - 6);
        ctx.strokeStyle = `rgba(42,26,14,${0.08 + rng() * 0.12})`;
        ctx.lineWidth = 0.8 + rng() * 1.1;
        ctx.beginPath();
        ctx.moveTo(gx, y0);
        ctx.lineTo(gx + (rng() - 0.5) * 2, y0 + segH);
        ctx.stroke();
      }
      ctx.fillStyle = '#180f08';
      ctx.fillRect(x0, y0, colW, 2.8);
      hCtx.fillStyle = '#181818';
      hCtx.fillRect(x0, y0, colW, 2.8);
    }
    ctx.fillStyle = '#150c06';
    ctx.fillRect(x0, 0, 2.8, H);
    hCtx.fillStyle = '#181818';
    hCtx.fillRect(x0, 0, 2.8, H);
    rCtx.fillStyle = '#484848';
    rCtx.fillRect(x0, 0, 2.8, H);
  }

  const normalC = heightCanvasToNormalCanvas(hgtC, 3.0);
  return {
    map: finishTexture(colC, { srgb: true, repeatX: 2.2, repeatY: 4.5 }),
    normalMap: finishTexture(normalC, { srgb: false, repeatX: 2.2, repeatY: 4.5 }),
    roughnessMap: finishTexture(roughC, { srgb: false, repeatX: 2.2, repeatY: 4.5 }),
  };
}

/**
 * 512x256 Ornate Gilded Baroque Scrollwork Frieze (Albedo + Sobel Normal Map)
 */
export function createGildedScrollTextures() {
  const W = 512;
  const H = 256;
  const colC = makeCanvas(W, H);
  const hgtC = makeCanvas(W, H);
  const ctx = colC.getContext('2d');
  const hCtx = hgtC.getContext('2d');

  // Deep royal Prussian-ebony recessed panel behind hammered gold relief!
  ctx.fillStyle = '#161b26';
  ctx.fillRect(0, 0, W, H);
  hCtx.fillStyle = '#242424';
  hCtx.fillRect(0, 0, W, H);

  const railGrad = ctx.createLinearGradient(0, 0, 0, 26);
  railGrad.addColorStop(0, '#ffe08a');
  railGrad.addColorStop(0.5, '#c48a28');
  railGrad.addColorStop(1, '#6e4410');
  ctx.fillStyle = railGrad;
  ctx.fillRect(0, 8, W, 18);
  ctx.fillRect(0, H - 26, W, 18);
  hCtx.fillStyle = '#ededed';
  hCtx.fillRect(0, 8, W, 18);
  hCtx.fillRect(0, H - 26, W, 18);

  const units = 4;
  const uw = W / units;
  for (let i = 0; i < units; i++) {
    const cx = i * uw + uw * 0.5;
    const cy = H * 0.5;

    for (const target of [ctx, hCtx]) {
      target.save();
      target.translate(cx, cy);
      target.lineCap = 'round';
      target.strokeStyle = target === ctx ? '#dfb04b' : '#f2f2f2';
      target.lineWidth = 10;

      target.beginPath();
      target.moveTo(-uw * 0.45, 36);
      target.bezierCurveTo(-uw * 0.25, -55, uw * 0.25, 55, uw * 0.45, -36);
      target.stroke();

      target.strokeStyle = target === ctx ? '#f7cf70' : '#ffffff';
      target.lineWidth = 6;
      target.beginPath();
      target.moveTo(-uw * 0.45, -36);
      target.bezierCurveTo(-uw * 0.2, 48, uw * 0.2, -48, uw * 0.45, 36);
      target.stroke();

      target.fillStyle = target === ctx ? '#ffda78' : '#ffffff';
      target.beginPath();
      target.arc(0, 0, 20, 0, Math.PI * 2);
      target.fill();

      target.strokeStyle = target === ctx ? '#8a5812' : '#505050';
      target.lineWidth = 3;
      target.beginPath();
      target.arc(0, 0, 11, 0, Math.PI * 2);
      target.stroke();

      for (const sx of [-uw * 0.3, uw * 0.3]) {
        target.fillStyle = target === ctx ? '#e8b954' : '#e0e0e0';
        target.beginPath();
        target.arc(sx, 0, 10, 0, Math.PI * 2);
        target.fill();
      }
      target.restore();
    }
  }

  const normalC = heightCanvasToNormalCanvas(hgtC, 4.2);
  return {
    map: finishTexture(colC, { srgb: true, repeatX: 4, repeatY: 1 }),
    normalMap: finishTexture(normalC, { srgb: false, repeatX: 4, repeatY: 1 }),
  };
}

/**
 * 1024x1024 Painter-Grade Weathered Hand-Stitched Canvas Sails + Baked Crease Normal Map!
 * Features organic wind-tension wrinkles, salt stains, patched cloth panels, faded antique crimson,
 * reef-point rope knots, and a weathered hand-painted Skull & Crossed Cutlasses crest.
 */
export function createSailTexturePack(variant = 'striped') {
  const W = 1024;
  const H = 1024;
  const colC = makeCanvas(W, H);
  const hgtC = makeCanvas(W, H);
  const ctx = colC.getContext('2d');
  const hCtx = hgtC.getContext('2d');
  const rng = mulberry32(variant === 'skull' ? 9901 : variant === 'jib' ? 4412 : 7731);

  // Rich aged unbleached sailcloth canvas gradient (darker weathered head & foot)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0.0, '#cbb48e');
  baseGrad.addColorStop(0.18, '#e3d0ad');
  baseGrad.addColorStop(0.54, '#eadac0');
  baseGrad.addColorStop(0.85, '#d5be97');
  baseGrad.addColorStop(1.0, '#b59a72');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, W, H);

  // Faded painterly antique Venetian-oxblood crimson stripes (weathered, NEVER neon red!)
  if (variant === 'striped' || variant === 'skull') {
    const stripeSpecs = variant === 'striped'
      ? [[0.20, 0.135], [0.665, 0.135]]
      : [[0.08, 0.085], [0.835, 0.085]];
    for (const [sx, sw] of stripeSpecs) {
      const x = W * sx;
      const w = W * sw;
      const sg = ctx.createLinearGradient(x, 0, x + w, 0);
      sg.addColorStop(0.0, 'rgba(116, 36, 30, 0.72)');
      sg.addColorStop(0.5, 'rgba(138, 42, 34, 0.80)');
      sg.addColorStop(1.0, 'rgba(108, 32, 26, 0.72)');
      ctx.fillStyle = sg;
      ctx.fillRect(x, 0, w, H);

      // Sun-bleached horizontal wear streaks across painted stripe
      for (let i = 0; i < 35; i++) {
        ctx.fillStyle = `rgba(232, 212, 180, ${0.04 + rng() * 0.09})`;
        ctx.fillRect(x + rng() * w * 0.4, rng() * H, w * (0.3 + rng() * 0.6), 4 + rng() * 14);
      }
    }
  }

  // Subtle mismatched stitched sailcloth patch rectangles (authentic tall-ship repairs!)
  for (let p = 0; p < 7; p++) {
    const px = 80 + rng() * (W - 260);
    const py = 80 + rng() * (H - 260);
    const pw = 75 + rng() * 110;
    const ph = 70 + rng() * 105;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(175, 146, 106, 0.18)' : 'rgba(246, 232, 206, 0.16)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(72, 50, 28, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);
    hCtx.strokeStyle = '#505050';
    hCtx.lineWidth = 3;
    hCtx.strokeRect(px, py, pw, ph);
  }

  // Fine woven canvas linen texture (color + height)
  ctx.strokeStyle = 'rgba(85, 62, 36, 0.065)';
  ctx.lineWidth = 1;
  for (let y = 0; y < H; y += 5) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  for (let x = 0; x < W; x += 6) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }

  // Stitched vertical cloth panel seams (both color shadow & normal groove!)
  const panels = 9;
  for (let i = 1; i < panels; i++) {
    const px = (W / panels) * i;
    ctx.strokeStyle = 'rgba(62, 42, 22, 0.36)';
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, H); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 245, 224, 0.24)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(px + 3, 0); ctx.lineTo(px + 3, H); ctx.stroke();

    hCtx.strokeStyle = '#383838';
    hCtx.lineWidth = 4;
    hCtx.beginPath(); hCtx.moveTo(px, 0); hCtx.lineTo(px, H); hCtx.stroke();
  }

  // Organic Wind-Tension Cloth Folds & Diagonal Corner Creases (HUGE Realism Upgrade!)
  const corners = [[0, 0], [W, 0], [0, H], [W, H]];
  for (const [cx, cy] of corners) {
    for (let k = 0; k < 12; k++) {
      const ang = Math.atan2(H * 0.5 - cy, W * 0.5 - cx) + (rng() - 0.5) * 0.85;
      const len = 180 + rng() * 340;
      const ex = cx + Math.cos(ang) * len;
      const ey = cy + Math.sin(ang) * len;

      const cg = ctx.createLinearGradient(cx, cy, ex, ey);
      cg.addColorStop(0.0, 'rgba(54, 36, 20, 0.14)');
      cg.addColorStop(0.5, 'rgba(54, 36, 20, 0.06)');
      cg.addColorStop(1.0, 'rgba(54, 36, 20, 0.0)');
      ctx.strokeStyle = cg;
      ctx.lineWidth = 8 + rng() * 14;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();

      hCtx.strokeStyle = k % 2 === 0 ? 'rgba(220,220,220,0.32)' : 'rgba(50,50,50,0.32)';
      hCtx.lineWidth = 10 + rng() * 16;
      hCtx.beginPath(); hCtx.moveTo(cx, cy); hCtx.lineTo(ex, ey); hCtx.stroke();
    }
  }

  // Soft undulating horizontal cloth billow ripples in normal map
  for (let i = 0; i < 18; i++) {
    const ry = 60 + rng() * (H - 120);
    hCtx.strokeStyle = i % 2 === 0 ? 'rgba(205,205,205,0.22)' : 'rgba(65,65,65,0.22)';
    hCtx.lineWidth = 14 + rng() * 22;
    hCtx.beginPath();
    hCtx.moveTo(0, ry);
    hCtx.bezierCurveTo(W * 0.33, ry + (rng() - 0.5) * 45, W * 0.66, ry + (rng() - 0.5) * 45, W, ry);
    hCtx.stroke();
  }

  // Horizontal reef bands + dangling reef-point rope knots
  for (const ry of [0.24, 0.50, 0.76]) {
    const y = H * ry;
    ctx.fillStyle = 'rgba(72, 48, 26, 0.22)';
    ctx.fillRect(0, y - 6, W, 12);
    hCtx.fillStyle = '#a8a8a8';
    hCtx.fillRect(0, y - 5, W, 10);
    for (let k = 1; k < 12; k++) {
      const kx = (W / 12) * k;
      ctx.strokeStyle = 'rgba(48, 32, 18, 0.62)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(kx, y);
      ctx.quadraticCurveTo(kx + (rng() - 0.5) * 8, y + 14, kx + (rng() - 0.5) * 10, y + 26);
      ctx.stroke();
    }
  }

  // Weathered Charcoal-Painted Pirate Skull & Crossed Cutlasses Emblem on Main Course
  if (variant === 'skull') {
    ctx.save();
    ctx.translate(W * 0.5, H * 0.49);
    ctx.globalAlpha = 0.76;

    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.rotate(dir * 0.62);
      ctx.fillStyle = '#241c17';
      ctx.beginPath();
      ctx.moveTo(-205, -13);
      ctx.quadraticCurveTo(0, -32, 210, -5);
      ctx.lineTo(190, 15);
      ctx.quadraticCurveTo(0, -3, -205, 11);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-230, -32, 16, 64);
      ctx.fillRect(-278, -11, 50, 22);
      ctx.restore();
    }

    ctx.fillStyle = '#1c1511';
    ctx.beginPath();
    ctx.arc(0, -28, 112, Math.PI * 0.85, Math.PI * 2.15);
    ctx.quadraticCurveTo(110, 46, 68, 66);
    ctx.lineTo(58, 128);
    ctx.lineTo(-58, 128);
    ctx.lineTo(-68, 66);
    ctx.quadraticCurveTo(-110, 46, -104, 18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e5d4b4';
    ctx.beginPath();
    ctx.ellipse(-42, -14, 26, 31, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(42, -14, 26, 31, 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(-16, 52);
    ctx.lineTo(16, 52);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#e5d4b4';
    ctx.lineWidth = 7;
    for (let tx = -40; tx <= 40; tx += 20) {
      ctx.beginPath(); ctx.moveTo(tx, 80); ctx.lineTo(tx, 132); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-54, 104); ctx.lineTo(54, 104); ctx.stroke();

    ctx.fillStyle = '#87241e';
    ctx.beginPath();
    ctx.ellipse(0, -102, 104, 24, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Salt grime, mildew & sun-bleached mottling across entire sail
  for (let i = 0; i < 120; i++) {
    const sx = rng() * W;
    const sy = rng() * H;
    const r = 35 + rng() * 110;
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
    const dark = rng() > 0.34;
    g.addColorStop(0, dark ? 'rgba(78, 54, 30, 0.105)' : 'rgba(255, 246, 226, 0.09)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  }

  // Heavy rope bolt-rope border
  ctx.strokeStyle = 'rgba(64, 42, 22, 0.72)';
  ctx.lineWidth = 20;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  const normalC = heightCanvasToNormalCanvas(hgtC, 2.6);
  return {
    map: finishTexture(colC, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
    normalMap: finishTexture(normalC, { srgb: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
  };
}

/**
 * 512x340 Tattered Black Jolly Roger Flag Texture
 */
export function createJollyRogerTexture() {
  const W = 512;
  const H = 340;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const rng = mulberry32(6661);
  ctx.clearRect(0, 0, W, H);

  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(W - 22, 12);
  for (let y = 12; y <= H - 12; y += 16) {
    const notch = (rng() > 0.55 ? 28 + rng() * 34 : rng() * 14);
    ctx.lineTo(W - notch, y);
  }
  ctx.lineTo(0, H - 8);
  ctx.closePath();
  ctx.fillStyle = '#141317';
  ctx.fill();

  ctx.save();
  ctx.clip();
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.015 + rng() * 0.025})`;
    ctx.fillRect(rng() * W, rng() * H, 20 + rng() * 70, 2 + rng() * 5);
  }
  ctx.translate(W * 0.44, H * 0.5);
  ctx.fillStyle = '#efe4cc';
  for (const ang of [-0.52, 0.52]) {
    ctx.save();
    ctx.rotate(ang);
    ctx.fillRect(-130, -11, 260, 22);
    for (const ex of [-132, 132]) {
      ctx.beginPath();
      ctx.arc(ex, -11, 14, 0, Math.PI * 2);
      ctx.arc(ex, 11, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, -18, 62, Math.PI * 0.82, Math.PI * 2.18);
  ctx.lineTo(38, 66);
  ctx.lineTo(-38, 66);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#141317';
  ctx.beginPath();
  ctx.ellipse(-22, -12, 15, 18, -0.1, 0, Math.PI * 2);
  ctx.ellipse(22, -12, 15, 18, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 6); ctx.lineTo(-10, 26); ctx.lineTo(10, 26); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#141317';
  ctx.lineWidth = 4;
  for (let tx = -22; tx <= 22; tx += 11) {
    ctx.beginPath(); ctx.moveTo(tx, 40); ctx.lineTo(tx, 68); ctx.stroke();
  }
  ctx.restore();

  return finishTexture(c, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

/**
 * 512x128 Crimson Forked Swallowtail Pennant
 */
export function createPennantTexture() {
  const W = 512;
  const H = 128;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(W, 24);
  ctx.lineTo(W - 85, H * 0.5);
  ctx.lineTo(W, H - 24);
  ctx.lineTo(0, H - 6);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, '#8f1e1a');
  grad.addColorStop(0.6, '#b32820');
  grad.addColorStop(1, '#701512');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = '#dfb152';
  ctx.lineWidth = 5;
  ctx.stroke();

  return finishTexture(c, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

/**
 * 512x512 Ornate Baroque Leaded Stern Cabin Windows (Deep warm amber glass, NOT flat neon orange!)
 */
export function createCabinWindowTextures() {
  const W = 512;
  const H = 512;
  const colC = makeCanvas(W, H);
  const emC = makeCanvas(W, H);
  const ctx = colC.getContext('2d');
  const eCtx = emC.getContext('2d');

  // Rich recessed interior candlelight falloff
  for (const t of [ctx, eCtx]) {
    const g = t.createRadialGradient(W * 0.5, H * 0.58, 12, W * 0.5, H * 0.5, W * 0.58);
    g.addColorStop(0.0, '#ffefba');
    g.addColorStop(0.28, '#f5aa42');
    g.addColorStop(0.65, '#9e4714');
    g.addColorStop(1.0, '#2c1106');
    t.fillStyle = g;
    t.fillRect(0, 0, W, H);
  }

  // Subtle dark wood interior silhouettes inside cabin for realism
  ctx.fillStyle = 'rgba(26, 12, 6, 0.35)';
  ctx.fillRect(0, 0, W, 72);
  eCtx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  eCtx.fillRect(0, 0, W, 72);

  // Crisp dark wrought-iron diamond muntin lattice
  for (const t of [ctx, eCtx]) {
    t.strokeStyle = t === ctx ? '#1c110a' : '#000000';
    t.lineWidth = 14;
    const step = 76;
    for (let i = -H; i < W + H; i += step) {
      t.beginPath(); t.moveTo(i, 0); t.lineTo(i + H, H); t.stroke();
      t.beginPath(); t.moveTo(i, H); t.lineTo(i + H, 0); t.stroke();
    }
    // Heavy carved timber window casement frame & arched top spandrel!
    t.strokeStyle = t === ctx ? '#24140a' : '#000000';
    t.lineWidth = 36;
    t.strokeRect(18, 18, W - 36, H - 36);
    t.lineWidth = 22;
    t.beginPath();
    t.moveTo(W * 0.5, 0); t.lineTo(W * 0.5, H);
    t.moveTo(0, H * 0.5); t.lineTo(W, H * 0.5);
    t.stroke();
  }

  return {
    map: finishTexture(colC, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
    emissiveMap: finishTexture(emC, { srgb: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
  };
}

/**
 * 512x512 Stratified Volcanic Sea-Cliff Rock Texture (Albedo + Sobel Normal Map)
 */
export function createCliffRockTextures() {
  const W = 512;
  const H = 512;
  const colC = makeCanvas(W, H);
  const hgtC = makeCanvas(W, H);
  const colCtx = colC.getContext('2d');
  const hgtCtx = hgtC.getContext('2d');
  const colImg = colCtx.createImageData(W, H);
  const hgtImg = hgtCtx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / H;
      const strata = fbm2D(u * 4.5, v * 15.0, 5, 19);
      const cracks = Math.abs(fbm2D(u * 12.0, v * 12.0, 4, 73) - 0.5) * 2.0;
      const n = strata * 0.62 + cracks * 0.38;

      const wet = Math.max(0, Math.min(1, (v - 0.74) * 3.8));
      const moss = Math.max(0, Math.min(1, (0.34 - v) * 3.2)) * Math.max(0, strata - 0.48) * 1.5;

      const r = Math.round(((58 + n * 62) * (1 - moss * 0.35)) * (1 - wet * 0.58));
      const g = Math.round(((52 + n * 52) + moss * 34) * (1 - wet * 0.54));
      const b = Math.round(((50 + n * 48) * (1 - moss * 0.3)) * (1 - wet * 0.44));

      const idx = (y * W + x) * 4;
      colImg.data[idx] = Math.min(255, r);
      colImg.data[idx + 1] = Math.min(255, g);
      colImg.data[idx + 2] = Math.min(255, b);
      colImg.data[idx + 3] = 255;

      const hv = Math.round(n * 255);
      hgtImg.data[idx] = hv;
      hgtImg.data[idx + 1] = hv;
      hgtImg.data[idx + 2] = hv;
      hgtImg.data[idx + 3] = 255;
    }
  }
  colCtx.putImageData(colImg, 0, 0);
  hgtCtx.putImageData(hgtImg, 0, 0);

  const normalC = heightCanvasToNormalCanvas(hgtC, 4.2);
  return {
    map: finishTexture(colC, { srgb: true, repeatX: 2.5, repeatY: 2.5 }),
    normalMap: finishTexture(normalC, { srgb: false, repeatX: 2.5, repeatY: 2.5 }),
  };
}

export function createAllTextures(renderer) {
  return {
    envMaps: {
      sunset: createSeaEnvMap(renderer, 'sunset'),
      bloodmoon: createSeaEnvMap(renderer, 'bloodmoon'),
      storm: createSeaEnvMap(renderer, 'storm'),
      dawn: createSeaEnvMap(renderer, 'dawn'),
    },
    hull: createHullPlankTextures(),
    deck: createDeckPlankTextures(),
    gilded: createGildedScrollTextures(),
    sailStriped: createSailTexturePack('striped'),
    sailSkull: createSailTexturePack('skull'),
    sailJib: createSailTexturePack('jib'),
    jollyRoger: createJollyRogerTexture(),
    pennant: createPennantTexture(),
    cabinWindow: createCabinWindowTextures(),
    cliffRock: createCliffRockTextures(),
  };
}
