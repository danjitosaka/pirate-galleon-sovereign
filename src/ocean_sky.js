import * as THREE from 'three';
import { mulberry32 } from './textures.js';

// ============================================================================
// UNIFIED 8-WAVE GERSTNER OCEAN MODEL (SHARED BETWEEN JS BUOYANCY & GLSL!)
// ============================================================================
// [dirX, dirZ, amplitude, wavelength, steepness, speedMul]
export const GERSTNER_WAVES = [
  [ 0.86,  0.51, 0.78, 44.0, 0.50, 1.00],
  [ 0.96, -0.28, 0.50, 27.0, 0.54, 1.08],
  [ 0.35,  0.94, 0.36, 18.5, 0.50, 1.15],
  [-0.45,  0.89, 0.25, 13.0, 0.46, 1.18],
  [ 0.78, -0.62, 0.17,  8.8, 0.42, 1.24],
  [-0.82, -0.57, 0.12,  5.8, 0.38, 1.30],
  [ 0.22, -0.97, 0.08,  3.8, 0.34, 1.36],
  [-0.94,  0.34, 0.05,  2.4, 0.30, 1.44],
];

const GRAVITY = 9.81;

export function sampleOceanHeight(x, z, time, waveScale = 1.0) {
  let y = 0;
  for (let i = 0; i < 6; i++) {
    const w = GERSTNER_WAVES[i];
    const k = (Math.PI * 2) / w[3];
    const c = Math.sqrt(GRAVITY / k) * w[5];
    const phase = k * (w[0] * x + w[1] * z) - c * k * time;
    y += w[2] * waveScale * Math.sin(phase);
  }
  return y;
}

// ============================================================================
// CINEMA-GRADE MOOD / WEATHER PRESETS
// ============================================================================
export const MOOD_PRESETS = {
  sunset: {
    name: 'Golden Sunset',
    sunDir: new THREE.Vector3(0.84, 0.148, 0.52).normalize(),
    sunColor: new THREE.Color(0xffbe6e),
    sunIntensity: 3.7,
    hemiSky: new THREE.Color(0xc88284),
    hemiGround: new THREE.Color(0x0c1e34),
    hemiIntensity: 1.02,
    zenithColor: new THREE.Color(0x23163b),
    midSkyColor: new THREE.Color(0x7c3e62),
    horizonColor: new THREE.Color(0xfc944c),
    glowColor: new THREE.Color(0xffcf78),
    cloudLit: new THREE.Color(0xffc78a),
    cloudDark: new THREE.Color(0x3a1e42),
    deepWater: new THREE.Color(0x031022),
    shallowWater: new THREE.Color(0x082a42),
    sssColor: new THREE.Color(0x0e585a),
    foamColor: new THREE.Color(0xf8f0e6),
    fogColor: new THREE.Color(0xc97b68),
    fogDensity: 0.0022,
    waveScale: 1.0,
    exposure: 1.08,
    moonMode: 0.0,
    stormMode: 0.0,
    lanternBoost: 1.15,
  },
  bloodmoon: {
    name: 'Blood Moon Raid',
    // Rich dark midnight obsidian sky with crimson-rimmed storm clouds & cratered blood moon (NOT flat red!)
    sunDir: new THREE.Vector3(0.962, 0.185, 0.155).normalize(),
    sunColor: new THREE.Color(0xff5a46),
    sunIntensity: 2.35,
    hemiSky: new THREE.Color(0x2c162e),
    hemiGround: new THREE.Color(0x040d18),
    hemiIntensity: 0.85,
    zenithColor: new THREE.Color(0x04050e),
    midSkyColor: new THREE.Color(0x160a1e),
    horizonColor: new THREE.Color(0x521220),
    glowColor: new THREE.Color(0xd93628),
    cloudLit: new THREE.Color(0xb83034),
    cloudDark: new THREE.Color(0x0b0712),
    deepWater: new THREE.Color(0x020814),
    shallowWater: new THREE.Color(0x061d2e),
    sssColor: new THREE.Color(0x0d5c5c),
    foamColor: new THREE.Color(0xdce6ea),
    fogColor: new THREE.Color(0x210b16),
    fogDensity: 0.0026,
    waveScale: 1.22,
    exposure: 1.14,
    moonMode: 1.0,
    stormMode: 0.0,
    lanternBoost: 2.3,
  },
  storm: {
    name: 'Tempest Storm',
    sunDir: new THREE.Vector3(0.82, 0.28, 0.25).normalize(),
    sunColor: new THREE.Color(0xa6bfd6),
    sunIntensity: 1.9,
    hemiSky: new THREE.Color(0x46586b),
    hemiGround: new THREE.Color(0x06111c),
    hemiIntensity: 1.15,
    zenithColor: new THREE.Color(0x0a111b),
    midSkyColor: new THREE.Color(0x1d2a38),
    horizonColor: new THREE.Color(0x415262),
    glowColor: new THREE.Color(0x829eb8),
    cloudLit: new THREE.Color(0x6c7f92),
    cloudDark: new THREE.Color(0x0d141d),
    deepWater: new THREE.Color(0x030e19),
    shallowWater: new THREE.Color(0x0a2c3c),
    sssColor: new THREE.Color(0x105e5c),
    foamColor: new THREE.Color(0xdbe5ee),
    fogColor: new THREE.Color(0x2f3e4d),
    fogDensity: 0.0036,
    waveScale: 1.72,
    exposure: 1.06,
    moonMode: 0.0,
    stormMode: 1.0,
    lanternBoost: 2.4,
  },
  dawn: {
    name: 'Caribbean Dawn',
    sunDir: new THREE.Vector3(0.95, 0.22, 0.20).normalize(),
    sunColor: new THREE.Color(0xffe0a3),
    sunIntensity: 3.4,
    hemiSky: new THREE.Color(0x9dc7e8),
    hemiGround: new THREE.Color(0x0d4558),
    hemiIntensity: 1.25,
    zenithColor: new THREE.Color(0x1f5388),
    midSkyColor: new THREE.Color(0x6c9dc4),
    horizonColor: new THREE.Color(0xffcfa0),
    glowColor: new THREE.Color(0xfff0c2),
    cloudLit: new THREE.Color(0xfff1dc),
    cloudDark: new THREE.Color(0x5c6e8c),
    deepWater: new THREE.Color(0x052840),
    shallowWater: new THREE.Color(0x0f6b7e),
    sssColor: new THREE.Color(0x1bb5a6),
    foamColor: new THREE.Color(0xffffff),
    fogColor: new THREE.Color(0xb8c5c8),
    fogDensity: 0.0018,
    waveScale: 0.78,
    exposure: 1.08,
    moonMode: 0.0,
    stormMode: 0.0,
    lanternBoost: 0.55,
  },
};

// ============================================================================
// MULTI-LAYER RAYMARCHED VOLUMETRIC CUMULUS SUNSET SKY DOME
// ============================================================================
export function createSkyDome() {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: MOOD_PRESETS.sunset.sunDir.clone() },
    uZenithColor: { value: MOOD_PRESETS.sunset.zenithColor.clone() },
    uMidSkyColor: { value: MOOD_PRESETS.sunset.midSkyColor.clone() },
    uHorizonColor: { value: MOOD_PRESETS.sunset.horizonColor.clone() },
    uGlowColor: { value: MOOD_PRESETS.sunset.glowColor.clone() },
    uCloudLit: { value: MOOD_PRESETS.sunset.cloudLit.clone() },
    uCloudDark: { value: MOOD_PRESETS.sunset.cloudDark.clone() },
    uMoonMode: { value: 0.0 },
    uStormMode: { value: 0.0 },
    uLightning: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */`
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uMidSkyColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGlowColor;
      uniform vec3 uCloudLit;
      uniform vec3 uCloudDark;
      uniform float uMoonMode;
      uniform float uStormMode;
      uniform float uLightning;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.12);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      // Billowy cumulus fBM (inverted ridged puffs for fluffy cotton-like sunset cloud tops!)
      float billowFbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < 5; i++) {
          float n = noise(p);
          // Puff-shaped sculpting
          float puff = 1.0 - abs(n * 2.0 - 1.0);
          v += a * mix(n, puff * puff, 0.42);
          p = rot * p * 2.04 + vec2(13.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sunDir = normalize(uSunDir);
        float elev = max(dir.y, 0.0);

        // Rich multi-band atmospheric sunset / midnight scattering gradient
        vec3 sky = mix(uHorizonColor, uMidSkyColor, pow(elev, 0.36));
        sky = mix(sky, uZenithColor, smoothstep(0.14, 0.72, elev));

        // Mie golden solar glow — tighter so left/upper sky retains lush deep violet-rose contrast!
        float sunDot = max(dot(dir, sunDir), 0.0);
        float horizonBand = exp(-elev * 7.2);
        sky += uGlowColor * pow(sunDot, 4.2) * (0.42 + 0.32 * horizonBand) * (1.0 - uStormMode * 0.70);
        sky += uGlowColor * pow(sunDot, 28.0) * 0.62 * (1.0 - uStormMode * 0.80);

        // Subtle crepuscular god-ray sun shafts
        float rayAng = atan(dir.y - sunDir.y, dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(cross(vec3(0.0, 1.0, 0.0), sunDir))));
        float shafts = pow(0.5 + 0.5 * sin(rayAng * 13.0 + uTime * 0.06) * cos(rayAng * 9.0 - 0.4), 2.0);
        sky += uGlowColor * shafts * pow(sunDot, 9.0) * 0.20 * (1.0 - uStormMode * 0.75);

        // Crisp Jewel-Like Sun Orb / Cratered Blood Moon Disk (never washes out sky!)
        float diskR = mix(0.99928, 0.9975, uMoonMode);
        float disk = smoothstep(diskR - 0.00038, diskR + 0.00025, sunDot);
        float corona = pow(sunDot, mix(240.0, 120.0, uMoonMode)) * mix(0.95, 0.62, uMoonMode);
        vec3 diskCol = mix(vec3(1.0, 0.96, 0.84) * 2.2, vec3(0.96, 0.24, 0.16) * 1.35, uMoonMode);
        if (uMoonMode > 0.5) {
          float crater = billowFbm(dir.xz * 62.0 + dir.y * 48.0);
          diskCol *= mix(0.32, 1.15, crater);
        }
        sky += (diskCol * disk + uGlowColor * corona) * (1.0 - uStormMode * 0.85);

        // Twinkling starfield in Blood Moon mode (crisp subtle pinpoints)
        if (uMoonMode > 0.05 && dir.y > 0.05) {
          vec2 sg = floor(dir.xz / (dir.y + 0.35) * 170.0);
          float s = hash21(sg);
          if (s > 0.9955) {
            float tw = 0.5 + 0.5 * sin(uTime * 2.8 + s * 240.0);
            sky += vec3(0.88, 0.93, 1.0) * tw * uMoonMode * smoothstep(0.05, 0.32, dir.y) * 0.85;
          }
        }

        // ------------------------------------------------------------------
        // VOLUMETRIC MULTI-SLICE 3D CUMULUS CLOUD BANKS (SCULPTED PUFFS!)
        // ------------------------------------------------------------------
        if (dir.y > 0.006) {
          vec3 cloudAccum = vec3(0.0);
          float transmittance = 1.0;

          // Clear a scenic golden window right around the sun orb so sun & godrays shine cleanly
          float sunWindow = 1.0 - smoothstep(0.955, 0.995, sunDot) * (1.0 - uStormMode) * 0.78;
          float horizonFade = smoothstep(0.008, 0.085, dir.y) * smoothstep(0.96, 0.18, dir.y);

          // 6 volumetric altitude slices (bottom shadowed belly -> puffy golden-lit tops!)
          for (int layer = 0; layer < 6; layer++) {
            float hFrac = float(layer) / 5.0; // 0 = cloud base, 1 = cloud crown
            float altitude = mix(1.05, 1.72, hFrac);
            vec2 p = dir.xz * (altitude / (dir.y + 0.24)) * 0.88 + vec2(uTime * 0.0045, uTime * 0.0022);
            vec2 pDetail = p * 2.15 - vec2(uTime * 0.003, -uTime * 0.004) + vec2(hFrac * 1.4, -hFrac * 0.9);

            float macro = billowFbm(p);
            float detail = billowFbm(pDetail);
            float shape = macro * 0.68 + detail * 0.32;

            // Cumulus anvil profile: broader at base, billowing domes higher up
            float cov = mix(0.45, 0.31, uStormMode) + hFrac * 0.09;
            float dens = smoothstep(cov, cov + 0.22, shape) * horizonFade * sunWindow;

            if (dens > 0.005) {
              // Directional self-shadowing sample stepped toward sun!
              vec2 sunStep = normalize(sunDir.xz + vec2(0.001)) * 0.13;
              float occ = billowFbm(p + sunStep) * 0.7 + billowFbm(pDetail + sunStep * 2.0) * 0.3;
              float sunLit = clamp((shape - occ) * 4.2 + hFrac * 0.55 + 0.25, 0.0, 1.0);

              // Silver-lining Henyey-Greenstein forward scatter glow on sunlit rims!
              float rimGlow = pow(sunDot, 4.5) * (1.0 - dens * 0.55) * (0.4 + 0.6 * hFrac);

              // Deep purple-violet shadowed bases -> rose-peach midtones -> bright golden crowns!
              vec3 baseTint = mix(uCloudDark * 0.82, uCloudDark * 1.25, hFrac);
              vec3 litTint = mix(uCloudLit * 0.90, uCloudLit * 1.24, hFrac);
              vec3 sliceCol = mix(baseTint, litTint, clamp(sunLit * 0.80 + pow(sunDot, 2.0) * 0.35, 0.0, 1.0));
              sliceCol += uGlowColor * rimGlow * (0.85 - uStormMode * 0.55);
              sliceCol += vec3(0.70, 0.86, 1.0) * uLightning * (0.35 + 0.65 * detail);

              float alpha = dens * mix(0.46, 0.60, uStormMode);
              cloudAccum += transmittance * sliceCol * alpha;
              transmittance *= (1.0 - alpha);
              if (transmittance < 0.04) break;
            }
          }

          sky = sky * transmittance + cloudAccum;
        }

        sky += vec3(0.42, 0.56, 0.78) * uLightning * 0.42;

        if (dir.y < 0.0) {
          sky = mix(uHorizonColor * 0.62, uZenithColor * 0.22, clamp(-dir.y * 4.0, 0.0, 1.0));
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(860, 48, 32), mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// ============================================================================
// CRISP CHOPPY GERSTNER OCEAN WITH LACY FOAM VEINS & RAZOR-SHARP SUN GLITTER!
// ============================================================================
export function createOceanMesh() {
  const segs = 240;
  const geo = new THREE.PlaneGeometry(2, 2, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const nz = pos.getZ(i);
    const sx = Math.sign(nx) * (Math.abs(nx) * 76.0 + Math.pow(Math.abs(nx), 3.15) * 744.0);
    const sz = Math.sign(nz) * (Math.abs(nz) * 76.0 + Math.pow(Math.abs(nz), 3.15) * 744.0);
    pos.setXYZ(i, sx, 0, sz);
  }
  geo.computeBoundingSphere();

  const waveVecA = [];
  const waveVecB = [];
  for (let i = 0; i < 8; i++) {
    const w = GERSTNER_WAVES[i];
    waveVecA.push(new THREE.Vector4(w[0], w[1], w[2], w[3]));
    waveVecB.push(new THREE.Vector4(w[4], w[5], 0, 0));
  }

  const uniforms = {
    uTime: { value: 0 },
    uWaveScale: { value: 1.0 },
    uWavesA: { value: waveVecA },
    uWavesB: { value: waveVecB },
    uSunDir: { value: MOOD_PRESETS.sunset.sunDir.clone() },
    uSunColor: { value: MOOD_PRESETS.sunset.sunColor.clone() },
    uZenithColor: { value: MOOD_PRESETS.sunset.zenithColor.clone() },
    uHorizonColor: { value: MOOD_PRESETS.sunset.horizonColor.clone() },
    uGlowColor: { value: MOOD_PRESETS.sunset.glowColor.clone() },
    uDeepWater: { value: MOOD_PRESETS.sunset.deepWater.clone() },
    uShallowWater: { value: MOOD_PRESETS.sunset.shallowWater.clone() },
    uSssColor: { value: MOOD_PRESETS.sunset.sssColor.clone() },
    uFoamColor: { value: MOOD_PRESETS.sunset.foamColor.clone() },
    uFogColor: { value: MOOD_PRESETS.sunset.fogColor.clone() },
    uFogDensity: { value: MOOD_PRESETS.sunset.fogDensity },
    uShipPos: { value: new THREE.Vector3(0, 0, 0) },
    uShipForward: { value: new THREE.Vector2(0, -1) },
    uShipSpeed: { value: 1.0 },
    uLightning: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      uniform float uTime;
      uniform float uWaveScale;
      uniform vec4 uWavesA[8];
      uniform vec4 uWavesB[8];

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vCrest;
      varying float vWaveHeight;

      const float PI2 = 6.28318530718;
      const float G = 9.81;

      void main() {
        vec4 worldBase = modelMatrix * vec4(position, 1.0);
        vec2 p = worldBase.xz;

        float distFromOrigin = length(position.xz);
        float farFade = 1.0 - smoothstep(260.0, 680.0, distFromOrigin);

        vec3 disp = vec3(0.0);
        vec3 tangent = vec3(1.0, 0.0, 0.0);
        vec3 binormal = vec3(0.0, 0.0, 1.0);
        float jacobian = 0.0;

        for (int i = 0; i < 8; i++) {
          vec2 d = uWavesA[i].xy;
          float amp = uWavesA[i].z * uWaveScale * farFade;
          float wl = uWavesA[i].w;
          float steep = uWavesB[i].x * farFade;
          float spd = uWavesB[i].y;

          float k = PI2 / wl;
          float c = sqrt(G / k) * spd;
          float f = k * dot(d, p) - c * k * uTime;
          float s = sin(f);
          float co = cos(f);

          float q = steep / max(k * amp * 4.2, 0.001);
          float qa = min(q * amp, amp * 1.18);

          disp.x += d.x * qa * co;
          disp.y += amp * s;
          disp.z += d.y * qa * co;

          float wa = k * amp;
          float qwa = k * qa;
          tangent += vec3(-d.x * d.x * qwa * s, d.x * wa * co, -d.x * d.y * qwa * s);
          binormal += vec3(-d.x * d.y * qwa * s, d.y * wa * co, -d.y * d.y * qwa * s);
          jacobian += qwa * s;
        }

        vec3 finalWorld = worldBase.xyz + disp;
        vWorldPos = finalWorld;
        vNormal = normalize(cross(binormal, tangent));
        vCrest = clamp(jacobian * 0.60 + disp.y * 0.30, 0.0, 1.6);
        vWaveHeight = disp.y;

        gl_Position = projectionMatrix * viewMatrix * vec4(finalWorld, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGlowColor;
      uniform vec3 uDeepWater;
      uniform vec3 uShallowWater;
      uniform vec3 uSssColor;
      uniform vec3 uFoamColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uShipPos;
      uniform vec2 uShipForward;
      uniform float uShipSpeed;
      uniform float uLightning;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vCrest;
      varying float vWaveHeight;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.12);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = m * p * 2.07 + vec2(5.2, 1.3);
          a *= 0.5;
        }
        return v;
      }

      // Sharp lacy sea-foam cellular vein pattern (replaces blurry gray smudges with crisp ocean foam lace!)
      float foamLace(vec2 p) {
        float n1 = fbm(p);
        float n2 = fbm(p * 2.35 + vec2(n1 * 1.8, -n1 * 1.4));
        float ridge = 1.0 - abs(n2 * 2.0 - 1.0);
        return clamp(pow(ridge, 2.2) * 0.72 + smoothstep(0.45, 0.82, n1) * 0.55, 0.0, 1.0);
      }

      // 3-scale crisp choppy ocean facets for sizzling diamond sun glitter!
      vec3 rippleNormal(vec2 p, float distFade) {
        float e = 0.065;
        vec2 p1 = p * 0.72 + vec2(uTime * 0.50, uTime * 0.26);
        vec2 p2 = p * 1.85 - vec2(uTime * 0.38, -uTime * 0.54);
        vec2 p3 = p * 4.20 + vec2(-uTime * 0.65, uTime * 0.42);
        float h0 = fbm(p1) * 0.48 + fbm(p2) * 0.34 + noise(p3) * 0.18;
        float hx = fbm(p1 + vec2(e, 0.0)) * 0.48 + fbm(p2 + vec2(e, 0.0)) * 0.34 + noise(p3 + vec2(e, 0.0)) * 0.18;
        float hz = fbm(p1 + vec2(0.0, e)) * 0.48 + fbm(p2 + vec2(0.0, e)) * 0.34 + noise(p3 + vec2(0.0, e)) * 0.18;
        float strength = mix(0.32, 0.09, distFade);
        return normalize(vec3((h0 - hx) * strength / e, 1.0, (h0 - hz) * strength / e));
      }

      void main() {
        vec3 viewVec = cameraPosition - vWorldPos;
        float viewDist = length(viewVec);
        vec3 V = viewVec / max(viewDist, 0.001);
        vec3 L = normalize(uSunDir);

        float distFade = smoothstep(42.0, 340.0, viewDist);
        vec3 rN = rippleNormal(vWorldPos.xz, distFade);
        vec3 N = normalize(vec3(vNormal.x + rN.x * 0.68, vNormal.y, vNormal.z + rN.z * 0.68));

        // Crisp Schlick Fresnel keeping dark navy Atlantic troughs rich & dramatic!
        float NdotV = max(dot(N, V), 0.001);
        float fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 5.2);
        fresnel = clamp(fresnel, 0.02, 0.90);

        // Sky & sunset cloud reflection
        vec3 R = reflect(-V, N);
        float reflElev = max(R.y, 0.0);
        vec3 skyRefl = mix(uHorizonColor * 0.72, uZenithColor * 1.05, pow(reflElev, 0.38));
        float rSun = max(dot(R, L), 0.0);
        skyRefl += uGlowColor * pow(rSun, 9.0) * 0.95;
        skyRefl += vec3(0.55, 0.72, 0.95) * uLightning * 0.65;

        // Deep Prussian-sapphire water absorption + crisp backlit jade crest SSS
        vec3 waterBody = mix(uDeepWater, uShallowWater, smoothstep(-0.7, 1.4, vWaveHeight));
        float backLight = pow(max(dot(V, -L + N * 0.55), 0.0), 3.8);
        float crestThin = smoothstep(0.22, 1.35, vWaveHeight + vCrest * 0.45);
        vec3 sss = uSssColor * (backLight * 0.95 + 0.12) * crestThin * (0.45 + 0.55 * max(dot(N, L), 0.0));
        waterBody += sss;

        vec3 col = mix(waterBody, skyRefl, fresnel * 0.72);

        // Razor-sharp sizzling Sun Glitter Highway across choppy micro-facets!
        vec3 H = normalize(L + V);
        float NdotH = max(dot(N, H), 0.0);
        float glitterDiamond = pow(NdotH, 680.0) * 11.5;
        float glitterSharp   = pow(NdotH, 120.0) * 2.1;
        float glitterSheen   = pow(NdotH, 24.0) * 0.24;
        col += uSunColor * (glitterDiamond + glitterSharp + glitterSheen) * (1.0 - distFade * 0.20);

        // ------------------------------------------------------------------
        // CRISP LACY SHIP WAKE, BOW BREAKING FOAM & TURBULENT STERN WASH!
        // ------------------------------------------------------------------
        vec2 fwd = normalize(uShipForward);
        vec2 right = vec2(-fwd.y, fwd.x);
        vec2 rel = vWorldPos.xz - uShipPos.xz;
        float along = dot(rel, fwd);
        float across = dot(rel, right);

        float lace = foamLace(vec2(across * 0.55, along * 0.38 + uTime * 2.6));
        float microLace = foamLace(vWorldPos.xz * 1.45 + vec2(uTime * 0.45, -uTime * 0.6));

        float wakeMask = 0.0;
        float speedFactor = clamp(uShipSpeed, 0.35, 1.5);

        // 1. Tight frothy bow-wave & hull waterline breaking foam
        float hullHalfW = 3.55 * (1.0 - smoothstep(3.5, 12.2, abs(along)) * 0.92);
        float hullMask = smoothstep(13.2, 8.8, along) * smoothstep(-13.0, -9.2, along);
        if (hullMask > 0.001) {
          float edgeDist = abs(abs(across) - hullHalfW);
          float collar = smoothstep(2.1, 0.0, edgeDist) * hullMask;
          float bowBreak = exp(-pow((along - 11.1) * 0.42, 2.0) - pow(across * 0.36, 2.0)) * 1.45;
          wakeMask = max(wakeMask, (collar * 0.92 + bowBreak) * smoothstep(0.24, 0.72, lace * 0.65 + microLace * 0.45) * speedFactor);
        }

        // 2. Sculpted lacy Kelvin V-wake arms & churning rudder trail
        float wakeFrontFade = smoothstep(10.5, 3.0, along);
        float wakeFarFade = smoothstep(-125.0, -18.0, along);
        if (wakeFrontFade > 0.001 && wakeFarFade > 0.001) {
          float distAft = max(0.0, 10.2 - along);
          float vHalfWidth = 1.7 + distAft * 0.32;
          float armDist = abs(abs(across) - vHalfWidth);
          float armWidth = 1.3 + distAft * 0.068;
          float vArm = smoothstep(armWidth, 0.0, armDist) * wakeFrontFade * wakeFarFade;

          float aftStern = max(0.0, -9.5 - along);
          float centerTrail = exp(-pow(across / (2.3 + aftStern * 0.105), 2.0))
                            * smoothstep(-6.5, -12.8, along)
                            * smoothstep(100.0, 8.0, aftStern);

          // Crisp cellular sea-foam break-up (high-contrast lacy white veins!)
          float pattern = smoothstep(0.30, 0.68, lace * 0.60 + microLace * 0.50);
          wakeMask = max(wakeMask, (vArm * 0.85 + centerTrail * 1.05) * pattern * speedFactor);
        }

        // 3. Natural Ocean Wave Crest Whitecaps (sharp crisp lace on steep crests!)
        float crestFoam = smoothstep(0.62, 1.18, vCrest + (microLace - 0.5) * 0.52);
        crestFoam *= smoothstep(0.36, 0.72, microLace) * (1.0 - distFade * 0.58);

        float totalFoam = clamp(wakeMask + crestFoam * 0.82, 0.0, 1.0);
        vec3 litFoam = uFoamColor * mix(vec3(0.56, 0.56, 0.68), uSunColor * 1.18, 0.50 + 0.50 * max(dot(N, L), 0.0));
        col = mix(col, litFoam, smoothstep(0.08, 0.88, totalFoam) * 0.94);

        // Seamless exponential atmospheric horizon haze
        float fogFactor = 1.0 - exp(-pow(viewDist * uFogDensity, 1.55));
        vec3 horizonFog = mix(uFogColor, uGlowColor, pow(max(dot(-V, L), 0.0), 3.2) * 0.50);
        col = mix(col, horizonFog, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// ============================================================================
// REAL HIGH-RES fBM VOLCANIC ARCHIPELAGO CLIFFS & SEA STACKS (ZERO TOY PRIMITIVES!)
// ============================================================================
function hash3(x, y, z) {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise3D(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const n000 = hash3(ix, iy, iz), n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz), n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1), n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1), n111 = hash3(ix + 1, iy + 1, iz + 1);
  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;
  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;
  return nxy0 + (nxy1 - nxy0) * uz;
}

function ridgedFbm3D(x, y, z, octaves = 4) {
  let v = 0, amp = 0.52, freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    const n = noise3D(x * freq, y * freq, z * freq);
    const r = 1.0 - Math.abs(n * 2.0 - 1.0);
    v += r * r * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return v;
}

/**
 * Generates a genuinely organic, craggy, stratified volcanic sea spire / island massif
 * from a high-subdivision icosahedron sculpted with 3D ridged multifractal noise!
 */
function createCraggyVolcanicSpire(radiusX, height, radiusZ, seed = 1.0, detail = 4) {
  const geo = new THREE.IcosahedronGeometry(1.0, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Map sphere [-1..1] into tall craggy cliff profile (broad submerged base -> jagged needle crown!)
    const ny = (y + 1.0) * 0.5; // 0 bottom -> 1 top
    const taper = Math.pow(1.0 - ny * 0.88, 0.72);
    const strata = Math.sin(ny * 22.0 + seed) * 0.055;
    const ridge = ridgedFbm3D(x * 1.9 + seed, y * 2.6 + seed * 0.7, z * 1.9 - seed, 4);
    const crag = 0.62 + ridge * 0.72 + strata;

    // Slight dramatic coastal overhang/lean
    const leanX = Math.pow(ny, 1.6) * Math.sin(seed * 2.1) * 0.28;
    const leanZ = Math.pow(ny, 1.6) * Math.cos(seed * 1.7) * 0.24;

    x = (x * taper * crag + leanX) * radiusX;
    z = (z * taper * crag + leanZ) * radiusZ;
    y = (ny * height * (0.76 + ridge * 0.38)) - 4.0;

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createDistantSilhouetteShip() {
  const g = new THREE.Group();
  const darkHullMat = new THREE.MeshStandardMaterial({ color: 0x241714, roughness: 0.9 });
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xd9a87e,
    roughness: 0.85,
    side: THREE.DoubleSide,
    emissive: 0x4a2210,
    emissiveIntensity: 0.25,
  });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.1, 11.5), darkHullMat);
  hull.position.y = 0.7;
  g.add(hull);
  const stern = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.0, 3.2), darkHullMat);
  stern.position.set(0, 2.2, 4.1);
  g.add(stern);
  const bow = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 5.2, 6), darkHullMat);
  bow.rotation.x = Math.PI * 0.38;
  bow.position.set(0, 2.3, -7.2);
  g.add(bow);

  for (const m of [{ z: -3.0, h: 11.0, sw: 4.2 }, { z: 0.4, h: 13.5, sw: 5.0 }, { z: 3.6, h: 9.8, sw: 3.4 }]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, m.h, 6), darkHullMat);
    mast.position.set(0, 1.5 + m.h * 0.5, m.z);
    g.add(mast);
    for (const [sy, sh, wMul] of [[m.h * 0.42, m.h * 0.33, 1.0], [m.h * 0.76, m.h * 0.26, 0.78]]) {
      const sGeo = new THREE.PlaneGeometry(m.sw * wMul, sh, 6, 6);
      const sp = sGeo.attributes.position;
      for (let i = 0; i < sp.count; i++) {
        const vx = sp.getX(i) / (m.sw * wMul * 0.5);
        const vy = sp.getY(i) / (sh * 0.5);
        sp.setZ(i, -(1.0 - vx * vx * 0.45) * (1.0 - vy * vy * 0.7) * 1.15);
      }
      sGeo.computeVertexNormals();
      const sMesh = new THREE.Mesh(sGeo, sailMat);
      sMesh.position.set(0, 1.4 + sy, m.z - 0.45);
      g.add(sMesh);
    }
  }
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffbe55 }));
  lantern.position.set(0, 3.6, 5.8);
  g.add(lantern);
  return g;
}

function createSeagullFlock() {
  const count = 26;
  const rng = mulberry32(8085);
  const positions = [
     0.0, 0.0,  0.14,  -0.55, 0.08,  0.04,   0.0, 0.0, -0.18,
    -0.55, 0.08, 0.04, -1.12, -0.02, -0.14,  0.0, 0.0, -0.18,
     0.0, 0.0,  0.14,   0.0, 0.0, -0.18,   0.55, 0.08,  0.04,
     0.55, 0.08, 0.04,  0.0, 0.0, -0.18,   1.12, -0.02, -0.14,
     0.0, 0.02,  0.42, -0.08, 0.0, -0.32,   0.08, 0.0, -0.32,
  ];
  const baseGeo = new THREE.BufferGeometry();
  baseGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  baseGeo.computeVertexNormals();

  const uniforms = {
    uTime: { value: 0 },
    uSunColor: { value: MOOD_PRESETS.sunset.sunColor.clone() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform float uTime;
      attribute float aPhase;
      varying float vWing;
      void main() {
        vec3 p = position;
        float span = abs(p.x);
        float flap = sin(uTime * 5.8 + aPhase) * 0.42 + sin(uTime * 2.9 + aPhase) * 0.12;
        p.y += span * span * flap - span * 0.06;
        vWing = span;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uSunColor;
      varying float vWing;
      void main() {
        vec3 col = mix(vec3(0.95, 0.90, 0.84), vec3(0.24, 0.22, 0.26), smoothstep(0.72, 1.08, vWing));
        col *= mix(vec3(0.72, 0.65, 0.70), uSunColor * 1.1, 0.55);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const phases = new Float32Array(count);
  const orbits = [];
  for (let i = 0; i < count; i++) {
    phases[i] = rng() * Math.PI * 2;
    orbits.push({
      radius: 18 + rng() * 44,
      height: 16 + rng() * 24,
      speed: (0.14 + rng() * 0.16) * (rng() > 0.35 ? 1 : -1),
      angle: rng() * Math.PI * 2,
      bobAmp: 1.0 + rng() * 2.4,
      bobFreq: 0.4 + rng() * 0.6,
      scale: 0.65 + rng() * 0.45,
      centerX: (rng() - 0.5) * 26,
      centerZ: (rng() - 0.5) * 32,
    });
  }
  baseGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  const mesh = new THREE.InstancedMesh(baseGeo, mat, count);
  mesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  function update(time, shipPos) {
    uniforms.uTime.value = time;
    for (let i = 0; i < count; i++) {
      const o = orbits[i];
      const a = o.angle + time * o.speed;
      const x = shipPos.x + o.centerX + Math.cos(a) * o.radius;
      const z = shipPos.z + o.centerZ + Math.sin(a) * o.radius;
      const y = o.height + Math.sin(time * o.bobFreq + o.angle) * o.bobAmp;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, Math.atan2(-Math.sin(a) * o.speed, Math.cos(a) * o.speed), -Math.sign(o.speed) * 0.24);
      dummy.scale.setScalar(o.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { mesh, uniforms, update };
}

/**
 * Filmic Custom-GLSL Rain Curtain (tapered soft translucent streaks fading at top & bottom, NOT harsh CAD lines!)
 */
function createFilmicRainCurtain() {
  const count = 2600;
  const rng = mulberry32(9214);
  const pos = new Float32Array(count * 6);
  const alphaAttr = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const rx = (rng() - 0.5) * 115;
    const ry = rng() * 58;
    const rz = (rng() - 0.5) * 115;
    const len = 1.6 + rng() * 1.4;
    pos[i * 6 + 0] = rx;
    pos[i * 6 + 1] = ry;
    pos[i * 6 + 2] = rz;
    pos[i * 6 + 3] = rx - 0.36 * len;
    pos[i * 6 + 4] = ry - len;
    pos[i * 6 + 5] = rz + 0.18 * len;
    // Fade top tip -> translucent mid -> soft bottom tail!
    alphaAttr[i * 2 + 0] = 0.08;
    alphaAttr[i * 2 + 1] = 0.72;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aTip', new THREE.BufferAttribute(alphaAttr, 1));

  const uniforms = {
    uOpacity: { value: 0.0 },
    uColor: { value: new THREE.Color(0xc4daec) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aTip;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float distFade = smoothstep(5.0, 18.0, -mv.z) * (1.0 - smoothstep(42.0, 95.0, -mv.z));
        vAlpha = aTip * distFade;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uOpacity;
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        float a = vAlpha * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });

  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  return { lines, geo, uniforms, count };
}

export function buildWorldEnvironment(scene, textures) {
  const sky = createSkyDome();
  scene.add(sky.mesh);

  const ocean = createOceanMesh();
  scene.add(ocean.mesh);

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.cliffRock.map,
    normalMap: textures.cliffRock.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.90,
    metalness: 0.05,
  });

  // 1. Misty Jagged Skull-Island Cathedral Massif (Framed cleanly in upper-left background of Hero Sunset View!)
  const cathedralIsle = new THREE.Group();
  cathedralIsle.position.set(190, 0, -125);
  const cPeak1 = new THREE.Mesh(createCraggyVolcanicSpire(28, 66, 24, 1.4, 4), rockMat);
  const cPeak2 = new THREE.Mesh(createCraggyVolcanicSpire(22, 46, 20, 3.7, 4), rockMat);
  cPeak2.position.set(-24, -2, 12);
  const cPeak3 = new THREE.Mesh(createCraggyVolcanicSpire(16, 36, 15, 6.2, 4), rockMat);
  cPeak3.position.set(22, -4, 14);
  const cNeedle = new THREE.Mesh(createCraggyVolcanicSpire(9, 44, 9, 9.1, 3), rockMat);
  cNeedle.position.set(-38, -2, -6);
  cathedralIsle.add(cPeak1, cPeak2, cPeak3, cNeedle);
  worldGroup.add(cathedralIsle);

  // 2. Distant Craggy Twin Sea Needles (Left Horizon Silhouette!)
  const stacksA = new THREE.Group();
  stacksA.position.set(88, 0, -275);
  const n1 = new THREE.Mesh(createCraggyVolcanicSpire(13, 44, 12, 11.4, 4), rockMat);
  const n2 = new THREE.Mesh(createCraggyVolcanicSpire(9, 28, 9, 14.8, 3), rockMat);
  n2.position.set(18, -2, 10);
  const n3 = new THREE.Mesh(createCraggyVolcanicSpire(15, 22, 14, 17.2, 3), rockMat);
  n3.position.set(-14, -4, 8);
  stacksA.add(n1, n2, n3);
  worldGroup.add(stacksA);

  // 3. Distant Volcanic Mountain Ridge (Far Port/Rear Horizon for 360-degree depth!)
  const headland = new THREE.Group();
  headland.position.set(-250, -2, -190);
  const h1 = new THREE.Mesh(createCraggyVolcanicSpire(56, 74, 44, 21.3, 4), rockMat);
  const h2 = new THREE.Mesh(createCraggyVolcanicSpire(38, 52, 32, 24.9, 4), rockMat);
  h2.position.set(-48, -4, 22);
  headland.add(h1, h2);
  worldGroup.add(headland);

  // 4. Aft Jagged Sea Stacks (Dramatic backdrop when orbiting starboard/stern!)
  const aftStack = new THREE.Group();
  aftStack.position.set(-145, 0, 215);
  const a1 = new THREE.Mesh(createCraggyVolcanicSpire(22, 52, 19, 31.2, 4), rockMat);
  const a2 = new THREE.Mesh(createCraggyVolcanicSpire(14, 32, 14, 34.5, 3), rockMat);
  a2.position.set(22, -3, -12);
  aftStack.add(a1, a2);
  worldGroup.add(aftStack);

  // 5. Two Distant Escort / Rival Galleons cruising gracefully across the golden horizon
  const escortShips = [];
  const escortConfigs = [
    { x: 205, z: -48, yaw: -0.45, scale: 1.15, phase: 0.4 },
    { x: -185, z: 42, yaw: 0.35, scale: 0.95, phase: 2.1 },
  ];
  for (const ec of escortConfigs) {
    const s = createDistantSilhouetteShip();
    s.position.set(ec.x, 0, ec.z);
    s.rotation.y = ec.yaw;
    s.scale.setScalar(ec.scale);
    worldGroup.add(s);
    escortShips.push({ mesh: s, cfg: ec });
  }

  // 6. Animated Flapping Seagull Flock
  const gulls = createSeagullFlock();
  scene.add(gulls.mesh);

  // 7. Filmic Depth-Faded Rain Curtain
  const rain = createFilmicRainCurtain();
  scene.add(rain.lines);

  function updateEnvironment(time, dt, shipPos, waveScale, stormMode) {
    sky.mesh.position.set(shipPos.x, 0, shipPos.z);
    const snap = 4.0;
    ocean.mesh.position.set(
      Math.round(shipPos.x / snap) * snap,
      0,
      Math.round(shipPos.z / snap) * snap
    );
    sky.uniforms.uTime.value = time;
    ocean.uniforms.uTime.value = time;
    ocean.uniforms.uWaveScale.value = waveScale;

    for (const e of escortShips) {
      e.mesh.position.y = Math.sin(time * 1.1 + e.cfg.phase) * 0.38 * waveScale - 0.15;
      e.mesh.rotation.z = Math.sin(time * 0.85 + e.cfg.phase) * 0.055 * waveScale;
      e.mesh.rotation.x = Math.cos(time * 0.72 + e.cfg.phase) * 0.035 * waveScale;
    }

    gulls.update(time, shipPos);

    // Delicate filmic rain streaks (subtle atmospheric depth fade!)
    rain.uniforms.uOpacity.value = Math.min(0.32, stormMode * 0.30);
    if (stormMode > 0.02) {
      rain.lines.position.set(shipPos.x, 0, shipPos.z);
      const arr = rain.geo.attributes.position.array;
      const fall = dt * 52.0;
      const driftX = -dt * 14.0;
      for (let i = 0; i < rain.count; i++) {
        let x = arr[i * 6 + 0] + driftX;
        let y = arr[i * 6 + 1] - fall;
        const dx = arr[i * 6 + 3] - arr[i * 6 + 0];
        const dy = arr[i * 6 + 4] - arr[i * 6 + 1];
        if (y < -2.0) y += 60.0;
        if (x < -57.5) x += 115.0;
        arr[i * 6 + 0] = x;
        arr[i * 6 + 1] = y;
        arr[i * 6 + 3] = x + dx;
        arr[i * 6 + 4] = y + dy;
      }
      rain.geo.attributes.position.needsUpdate = true;
    }
  }

  return { sky, ocean, gulls, worldGroup, updateEnvironment };
}
