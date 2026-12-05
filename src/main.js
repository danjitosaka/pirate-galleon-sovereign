import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { createAllTextures } from './textures.js';
import { sampleOceanHeight, MOOD_PRESETS, buildWorldEnvironment } from './ocean_sky.js';
import { createPirateGalleon } from './ship.js';
import { createCombatAndVFX } from './combat_vfx.js';
import { createPirateAudio } from './audio.js';

// Global diagnostics hook for headless verification
window.__PIRATE_ERRORS__ = [];
window.addEventListener('error', (e) => window.__PIRATE_ERRORS__.push(String(e.message || e.error)));
window.addEventListener('unhandledrejection', (e) => window.__PIRATE_ERRORS__.push(String(e.reason)));

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

const loadBar = document.getElementById('load-bar');
const loadVeil = document.getElementById('loading');
const setLoad = (pct) => { if (loadBar) loadBar.style.width = `${pct}%`; };

// ============================================================================
// 1. WEBGL2 RENDERER, SCENE, CAMERA & CINEMATIC POST-PROCESSING COMPOSER
// ============================================================================
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(MOOD_PRESETS.sunset.fogColor.getHex(), MOOD_PRESETS.sunset.fogDensity);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / Math.max(1, window.innerHeight), 0.25, 1200);
scene.add(camera);

setLoad(32);
const textures = createAllTextures(renderer);
scene.environment = textures.envMaps.sunset;
scene.environmentIntensity = 1.15;

// HalfFloatType MSAA -> RenderPass -> UnrealBloomPass -> OutputPass -> CinematicSeaGradeShader
const initW = Math.max(1, Math.floor(window.innerWidth * renderer.getPixelRatio()));
const initH = Math.max(1, Math.floor(window.innerHeight * renderer.getPixelRatio()));
const composerRT = new THREE.WebGLRenderTarget(initW, initH, {
  type: THREE.HalfFloatType,
  samples: renderer.capabilities.isWebGL2 ? 4 : 0,
});
const composer = new EffectComposer(renderer, composerRT);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.34,  // Silky sunset sun, glittering water, stern lanterns & cannon flash bloom
  0.56,  // Soft optical halation
  0.94   // Clean threshold so sails & hull stay razor-sharp
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const CinematicSeaGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);

      // Subtle anamorphic edge chromatic aberration
      vec2 caOff = centered * r2 * 0.0036;
      float r = texture2D(tDiffuse, clamp(vUv + caOff, 0.001, 0.999)).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, clamp(vUv - caOff, 0.001, 0.999)).b;
      vec3 col = max(vec3(r, g, b), vec3(0.0));

      // Filmic sunset shadow-highlight polish & rich saturation harmony
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(lum), col, 1.10);
      col = mix(col, pow(max(col, vec3(0.0)), vec3(0.97, 0.995, 1.025)), 0.18);

      // Soft cinema vignette
      float vig = 1.0 - smoothstep(0.32, 0.98, sqrt(max(r2, 0.0)) * 1.32);
      col *= mix(0.74, 1.0, vig);

      // Ultra-fine organic 35mm grain
      float grain = (hash12(vUv * uResolution + fract(uTime * 11.3)) - 0.5) * 0.013;
      col = clamp(col + grain, 0.0, 1.0);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
const gradePass = new ShaderPass(CinematicSeaGradeShader);
composer.addPass(gradePass);

// ============================================================================
// 2. LIGHTING, ENVIRONMENT, GALLEON, VFX & AUDIO
// ============================================================================
const sunLight = new THREE.DirectionalLight(0xffb866, 3.6);
sunLight.position.copy(MOOD_PRESETS.sunset.sunDir).multiplyScalar(120);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 260;
const d = 34;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);

const hemiLight = new THREE.HemisphereLight(0xd99282, 0x14283e, 1.05);
scene.add(hemiLight);

// Subtle warm rim fill from opposite horizon so dark hull planks & gilded carvings stay legible!
const rimLight = new THREE.DirectionalLight(0x886490, 0.65);
rimLight.position.set(-70, 24, 60);
scene.add(rimLight);

setLoad(64);
const env = buildWorldEnvironment(scene, textures);
const ship = createPirateGalleon(textures);
scene.add(ship.root);

const audio = createPirateAudio();
const vfx = createCombatAndVFX(scene, ship, audio);
setLoad(95);

// ============================================================================
// 3. SHIP NAVIGATION, BUOYANCY & MOOD TRANSITION STATE
// ============================================================================
const state = {
  time: 0,
  paused: false,
  moodKey: 'sunset',
  shipPos: new THREE.Vector3(0, 0, 0),
  heading: -0.35,          // Sails heroically forward-right toward the golden sunset & sea arch!
  steerInput: 0,
  steerSmoothed: 0,
  sailTrim: 0.92,
  speed: 6.2,
  tourMode: false,
  tourTime: 0,
  lightning: 0,
  nextLightning: 4.0,
};

// Active smoothly-interpolated mood values
const activeMood = {
  sunDir: MOOD_PRESETS.sunset.sunDir.clone(),
  sunColor: MOOD_PRESETS.sunset.sunColor.clone(),
  sunIntensity: MOOD_PRESETS.sunset.sunIntensity,
  hemiSky: MOOD_PRESETS.sunset.hemiSky.clone(),
  hemiGround: MOOD_PRESETS.sunset.hemiGround.clone(),
  hemiIntensity: MOOD_PRESETS.sunset.hemiIntensity,
  zenithColor: MOOD_PRESETS.sunset.zenithColor.clone(),
  midSkyColor: MOOD_PRESETS.sunset.midSkyColor.clone(),
  horizonColor: MOOD_PRESETS.sunset.horizonColor.clone(),
  glowColor: MOOD_PRESETS.sunset.glowColor.clone(),
  cloudLit: MOOD_PRESETS.sunset.cloudLit.clone(),
  cloudDark: MOOD_PRESETS.sunset.cloudDark.clone(),
  deepWater: MOOD_PRESETS.sunset.deepWater.clone(),
  shallowWater: MOOD_PRESETS.sunset.shallowWater.clone(),
  sssColor: MOOD_PRESETS.sunset.sssColor.clone(),
  foamColor: MOOD_PRESETS.sunset.foamColor.clone(),
  fogColor: MOOD_PRESETS.sunset.fogColor.clone(),
  fogDensity: MOOD_PRESETS.sunset.fogDensity,
  waveScale: MOOD_PRESETS.sunset.waveScale,
  exposure: MOOD_PRESETS.sunset.exposure,
  moonMode: MOOD_PRESETS.sunset.moonMode,
  stormMode: MOOD_PRESETS.sunset.stormMode,
  lanternBoost: MOOD_PRESETS.sunset.lanternBoost,
};

function setMood(key, instant = false) {
  if (!MOOD_PRESETS[key]) return;
  state.moodKey = key;
  scene.environment = textures.envMaps[key] || textures.envMaps.sunset;
  document.querySelectorAll('[data-mood]').forEach((b) => {
    b.classList.toggle('active', b.dataset.mood === key);
  });
  if (instant) {
    const p = MOOD_PRESETS[key];
    activeMood.sunDir.copy(p.sunDir);
    activeMood.sunColor.copy(p.sunColor);
    activeMood.sunIntensity = p.sunIntensity;
    activeMood.hemiSky.copy(p.hemiSky);
    activeMood.hemiGround.copy(p.hemiGround);
    activeMood.hemiIntensity = p.hemiIntensity;
    activeMood.zenithColor.copy(p.zenithColor);
    activeMood.midSkyColor.copy(p.midSkyColor);
    activeMood.horizonColor.copy(p.horizonColor);
    activeMood.glowColor.copy(p.glowColor);
    activeMood.cloudLit.copy(p.cloudLit);
    activeMood.cloudDark.copy(p.cloudDark);
    activeMood.deepWater.copy(p.deepWater);
    activeMood.shallowWater.copy(p.shallowWater);
    activeMood.sssColor.copy(p.sssColor);
    activeMood.foamColor.copy(p.foamColor);
    activeMood.fogColor.copy(p.fogColor);
    activeMood.fogDensity = p.fogDensity;
    activeMood.waveScale = p.waveScale;
    activeMood.exposure = p.exposure;
    activeMood.moonMode = p.moonMode;
    activeMood.stormMode = p.stormMode;
    activeMood.lanternBoost = p.lanternBoost;
  }
}

// ============================================================================
// 4. SMOOTH DAMPED ORBIT CAMERA + 5 PRESETS + CINEMATIC AUTO-TOUR
// ============================================================================
const CAMERA_PRESETS = {
  // Hero 3/4 Port-Stern-Broadside showing FULL overlapping skull & striped sails, glowing stern, volcanic cliffs & sunset sun!
  hero:   { yaw: -1.16, pitch: 0.13, dist: 42.5, targetOffset: new THREE.Vector3(0, 8.8, -0.8) },
  // True Low Starboard-Bow Skim showcasing gilded sea-dragon figurehead, anchors, lacy bow foam & soaring backlit jibs!
  bow:    { yaw: 2.44,  pitch: 0.11, dist: 27.5, targetOffset: new THREE.Vector3(0, 6.2, -5.6) },
  // Quarterdeck Helm POV right behind the spinning Ship's Wheel looking forward over the full rigging!
  helm:   { yaw: 0.08,  pitch: 0.07, dist: 4.3,  targetOffset: new THREE.Vector3(0, 5.4, 5.8) },
  // High cinematic aerial orbit looking down across teak deck, longboat, 12 billowing sails & lacy Kelvin V-wake!
  aerial: { yaw: -0.92, pitch: 0.74, dist: 50.0, targetOffset: new THREE.Vector3(0, 5.8, 0.2) },
  // Dramatic Starboard-Stern Broadside showcasing ornate recessed stern windows, 3 lanterns & roaring cannons!
  stern:  { yaw: 0.68,  pitch: 0.14, dist: 35.5, targetOffset: new THREE.Vector3(0, 7.0, 0.8) },
};

const camCtrl = {
  yaw: CAMERA_PRESETS.hero.yaw,
  pitch: CAMERA_PRESETS.hero.pitch,
  dist: CAMERA_PRESETS.hero.dist,
  targetYaw: CAMERA_PRESETS.hero.yaw,
  targetPitch: CAMERA_PRESETS.hero.pitch,
  targetDist: CAMERA_PRESETS.hero.dist,
  targetOffset: CAMERA_PRESETS.hero.targetOffset.clone(),
  curOffset: CAMERA_PRESETS.hero.targetOffset.clone(),
  dragging: false,
  lastX: 0,
  lastY: 0,
  preset: 'hero',
};

function setCameraPreset(name, instant = false) {
  const p = CAMERA_PRESETS[name];
  if (!p) return;
  camCtrl.preset = name;
  state.tourMode = false;
  document.getElementById('btn-tour')?.classList.remove('active');
  document.querySelectorAll('[data-cam]').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === name);
  });
  camCtrl.targetYaw = p.yaw;
  camCtrl.targetPitch = p.pitch;
  camCtrl.targetDist = p.dist;
  camCtrl.targetOffset.copy(p.targetOffset);
  if (instant) {
    camCtrl.yaw = p.yaw;
    camCtrl.pitch = p.pitch;
    camCtrl.dist = p.dist;
    camCtrl.curOffset.copy(p.targetOffset);
  }
}

// Mouse / Touch Orbit + Wheel Zoom
canvas.addEventListener('pointerdown', (e) => {
  camCtrl.dragging = true;
  camCtrl.lastX = e.clientX;
  camCtrl.lastY = e.clientY;
  if (state.tourMode) {
    state.tourMode = false;
    document.getElementById('btn-tour')?.classList.remove('active');
  }
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!camCtrl.dragging) return;
  const dx = e.clientX - camCtrl.lastX;
  const dy = e.clientY - camCtrl.lastY;
  camCtrl.lastX = e.clientX;
  camCtrl.lastY = e.clientY;
  camCtrl.targetYaw -= dx * 0.0062;
  camCtrl.targetPitch = clamp(camCtrl.targetPitch + dy * 0.0052, 0.03, 1.38);
});
const endDrag = () => { camCtrl.dragging = false; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  camCtrl.targetDist = clamp(camCtrl.targetDist * (1 + Math.sign(e.deltaY) * 0.09), 7.5, 98.0);
}, { passive: false });

// ============================================================================
// 5. KEYBOARD & HUD CONTROLS
// ============================================================================
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const k = e.key.toLowerCase();
  keys.add(k);

  if (e.code === 'Space') {
    e.preventDefault();
    vfx.fireBroadside('both');
  } else if (k === '1') setCameraPreset('hero');
  else if (k === '2') setCameraPreset('bow');
  else if (k === '3') setCameraPreset('helm');
  else if (k === '4') setCameraPreset('aerial');
  else if (k === '5') setCameraPreset('stern');
  else if (k === 'c') {
    state.tourMode = !state.tourMode;
    document.getElementById('btn-tour')?.classList.toggle('active', state.tourMode);
  } else if (k === 'h') {
    toggleHud();
  } else if (k === 'm') {
    toggleAudio();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

function toggleHud(forceHidden = null) {
  const hud = document.getElementById('hud');
  const next = forceHidden !== null ? forceHidden : !hud.classList.contains('hud-hidden');
  hud.classList.toggle('hud-hidden', next);
  document.body.classList.toggle('clean-mode', next);
}

function toggleAudio() {
  const on = audio.setEnabled(!audio.isEnabled());
  const btn = document.getElementById('btn-audio');
  if (btn) {
    btn.textContent = on ? 'Audio: On' : 'Audio: Off';
    btn.classList.toggle('active', on);
  }
}

document.querySelectorAll('[data-cam]').forEach((b) => b.addEventListener('click', () => setCameraPreset(b.dataset.cam)));
document.querySelectorAll('[data-mood]').forEach((b) => b.addEventListener('click', () => setMood(b.dataset.mood)));
document.getElementById('btn-tour')?.addEventListener('click', () => {
  state.tourMode = !state.tourMode;
  document.getElementById('btn-tour').classList.toggle('active', state.tourMode);
});
document.getElementById('btn-fire')?.addEventListener('click', () => vfx.fireBroadside('both'));
document.getElementById('btn-audio')?.addEventListener('click', toggleAudio);
document.getElementById('btn-hide-hud')?.addEventListener('click', () => toggleHud(true));
document.getElementById('hud-restore')?.addEventListener('click', () => toggleHud(false));

const sailSlider = document.getElementById('sail-slider');
if (sailSlider) {
  sailSlider.addEventListener('input', () => {
    state.sailTrim = clamp(Number(sailSlider.value) / 100, 0.15, 1.0);
  });
}

const elHeading = document.getElementById('val-heading');
const elKnots = document.getElementById('val-knots');
const elSails = document.getElementById('val-sails');
const COMPASS_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

// ============================================================================
// 6. MAIN SIMULATION & RENDER LOOP
// ============================================================================
function stepSimulation(dt) {
  state.time += dt;
  const t = state.time;

  // 1. Smoothly blend active weather mood
  const targetMood = MOOD_PRESETS[state.moodKey];
  const blend = 1.0 - Math.exp(-dt * 2.4);
  activeMood.sunDir.lerp(targetMood.sunDir, blend).normalize();
  activeMood.sunColor.lerp(targetMood.sunColor, blend);
  activeMood.sunIntensity = lerp(activeMood.sunIntensity, targetMood.sunIntensity, blend);
  activeMood.hemiSky.lerp(targetMood.hemiSky, blend);
  activeMood.hemiGround.lerp(targetMood.hemiGround, blend);
  activeMood.hemiIntensity = lerp(activeMood.hemiIntensity, targetMood.hemiIntensity, blend);
  activeMood.zenithColor.lerp(targetMood.zenithColor, blend);
  activeMood.midSkyColor.lerp(targetMood.midSkyColor, blend);
  activeMood.horizonColor.lerp(targetMood.horizonColor, blend);
  activeMood.glowColor.lerp(targetMood.glowColor, blend);
  activeMood.cloudLit.lerp(targetMood.cloudLit, blend);
  activeMood.cloudDark.lerp(targetMood.cloudDark, blend);
  activeMood.deepWater.lerp(targetMood.deepWater, blend);
  activeMood.shallowWater.lerp(targetMood.shallowWater, blend);
  activeMood.sssColor.lerp(targetMood.sssColor, blend);
  activeMood.foamColor.lerp(targetMood.foamColor, blend);
  activeMood.fogColor.lerp(targetMood.fogColor, blend);
  activeMood.fogDensity = lerp(activeMood.fogDensity, targetMood.fogDensity, blend);
  activeMood.waveScale = lerp(activeMood.waveScale, targetMood.waveScale, blend);
  activeMood.exposure = lerp(activeMood.exposure, targetMood.exposure, blend);
  activeMood.moonMode = lerp(activeMood.moonMode, targetMood.moonMode, blend);
  activeMood.stormMode = lerp(activeMood.stormMode, targetMood.stormMode, blend);
  activeMood.lanternBoost = lerp(activeMood.lanternBoost, targetMood.lanternBoost, blend);

  // Tempest Storm occasional forked lightning flash + thunder
  if (activeMood.stormMode > 0.5) {
    state.nextLightning -= dt;
    if (state.nextLightning <= 0) {
      state.lightning = 1.0;
      state.nextLightning = 4.2 + Math.random() * 6.5;
      audio.playThunder();
    }
  }
  state.lightning = Math.max(0, state.lightning - dt * 3.8);

  // Sync Sky, Ocean, Fog & Scene Lights
  const su = env.sky.uniforms;
  su.uSunDir.value.copy(activeMood.sunDir);
  su.uZenithColor.value.copy(activeMood.zenithColor);
  su.uMidSkyColor.value.copy(activeMood.midSkyColor);
  su.uHorizonColor.value.copy(activeMood.horizonColor);
  su.uGlowColor.value.copy(activeMood.glowColor);
  su.uCloudLit.value.copy(activeMood.cloudLit);
  su.uCloudDark.value.copy(activeMood.cloudDark);
  su.uMoonMode.value = activeMood.moonMode;
  su.uStormMode.value = activeMood.stormMode;
  su.uLightning.value = state.lightning;

  const ou = env.ocean.uniforms;
  ou.uSunDir.value.copy(activeMood.sunDir);
  ou.uSunColor.value.copy(activeMood.sunColor);
  ou.uZenithColor.value.copy(activeMood.zenithColor);
  ou.uHorizonColor.value.copy(activeMood.horizonColor);
  ou.uGlowColor.value.copy(activeMood.glowColor);
  ou.uDeepWater.value.copy(activeMood.deepWater);
  ou.uShallowWater.value.copy(activeMood.shallowWater);
  ou.uSssColor.value.copy(activeMood.sssColor);
  ou.uFoamColor.value.copy(activeMood.foamColor);
  ou.uFogColor.value.copy(activeMood.fogColor);
  ou.uFogDensity.value = activeMood.fogDensity;
  ou.uLightning.value = state.lightning;

  env.gulls.uniforms.uSunColor.value.copy(activeMood.sunColor);

  sunLight.color.copy(activeMood.sunColor);
  sunLight.intensity = activeMood.sunIntensity + state.lightning * 2.5;
  sunLight.position.copy(state.shipPos).addScaledVector(activeMood.sunDir, 120);
  sunLight.target.position.copy(state.shipPos);
  hemiLight.color.copy(activeMood.hemiSky);
  hemiLight.groundColor.copy(activeMood.hemiGround);
  hemiLight.intensity = activeMood.hemiIntensity + state.lightning * 1.4;
  scene.fog.color.copy(activeMood.fogColor);
  scene.fog.density = activeMood.fogDensity;
  renderer.toneMappingExposure = activeMood.exposure;

  // 2. Interactive Sailing Controls (W/S Sail Trim, A/D Helm Steering)
  if (keys.has('w') || keys.has('arrowup')) {
    state.sailTrim = clamp(state.sailTrim + dt * 0.45, 0.15, 1.0);
    if (sailSlider) sailSlider.value = String(Math.round(state.sailTrim * 100));
  }
  if (keys.has('s') || keys.has('arrowdown')) {
    state.sailTrim = clamp(state.sailTrim - dt * 0.45, 0.15, 1.0);
    if (sailSlider) sailSlider.value = String(Math.round(state.sailTrim * 100));
  }
  const steerTarget = (keys.has('a') || keys.has('arrowleft') ? 1 : 0) - (keys.has('d') || keys.has('arrowright') ? 1 : 0);
  state.steerSmoothed = lerp(state.steerSmoothed, steerTarget, 1.0 - Math.exp(-dt * 4.0));

  const targetSpeed = lerp(1.6, 7.8, state.sailTrim) * (1.0 + activeMood.stormMode * 0.25);
  state.speed = lerp(state.speed, targetSpeed, 1.0 - Math.exp(-dt * 1.8));
  state.heading += state.steerSmoothed * dt * 0.32 * (0.45 + 0.55 * state.sailTrim);

  // Keep ship sailing gracefully in open water during offline 20s showoff so sea arch stays majestic
  const moveSpeed = offlineMode ? Math.min(state.speed, 2.8) : state.speed;
  const fwdX = -Math.sin(state.heading);
  const fwdZ = -Math.cos(state.heading);
  state.shipPos.x += fwdX * moveSpeed * dt;
  state.shipPos.z += fwdZ * moveSpeed * dt;

  // Softly recenter islands only if player sails > 240m away so scenery always stays lush
  const distFromHome = Math.hypot(state.shipPos.x, state.shipPos.z);
  if (distFromHome > 240) {
    state.shipPos.x *= 0.995;
    state.shipPos.z *= 0.995;
  }

  // 3. Exact 4-Point Gerstner Ocean Buoyancy Physics (Bow, Stern, Port, Starboard!)
  const rightX = Math.cos(state.heading);
  const rightZ = -Math.sin(state.heading);
  const hBow = sampleOceanHeight(state.shipPos.x + fwdX * 10.5, state.shipPos.z + fwdZ * 10.5, t, activeMood.waveScale);
  const hStern = sampleOceanHeight(state.shipPos.x - fwdX * 10.5, state.shipPos.z - fwdZ * 10.5, t, activeMood.waveScale);
  const hStarboard = sampleOceanHeight(state.shipPos.x + rightX * 3.8, state.shipPos.z + rightZ * 3.8, t, activeMood.waveScale);
  const hPort = sampleOceanHeight(state.shipPos.x - rightX * 3.8, state.shipPos.z - rightZ * 3.8, t, activeMood.waveScale);

  const heave = (hBow + hStern + hStarboard + hPort) * 0.25 + 0.22;
  const wavePitch = Math.atan2(hBow - hStern, 21.0) * 0.85;
  const waveRoll = Math.atan2(hPort - hStarboard, 7.6) * 0.72;
  // Wind heel + turning bank!
  const windHeel = -0.055 * state.sailTrim - state.steerSmoothed * 0.085;

  ship.root.position.set(state.shipPos.x, 0, state.shipPos.z);
  ship.root.rotation.y = state.heading;
  ship.hullGroup.position.y = lerp(ship.hullGroup.position.y, heave, 1.0 - Math.exp(-dt * 5.0));
  ship.hullGroup.rotation.x = lerp(ship.hullGroup.rotation.x, wavePitch, 1.0 - Math.exp(-dt * 4.5));
  ship.hullGroup.rotation.z = lerp(ship.hullGroup.rotation.z, waveRoll + windHeel, 1.0 - Math.exp(-dt * 4.5));

  // Feed live ship world position & forward vector to Ocean Wake Shader!
  ou.uShipPos.value.copy(state.shipPos);
  ou.uShipForward.value.set(fwdX, fwdZ);
  ou.uShipSpeed.value = clamp(state.speed / 6.0, 0.3, 1.45);

  // Update Environment, Ship, Combat VFX & Procedural Audio
  env.updateEnvironment(t, dt, state.shipPos, activeMood.waveScale, activeMood.stormMode);
  ship.updateShip(t, state.sailTrim, state.steerSmoothed, activeMood, state.lightning);
  vfx.update(t, dt, state.shipPos, state.heading, state.speed / 6.0, activeMood.waveScale, activeMood.sunColor);
  audio.update(t, state.speed / 6.0, activeMood.stormMode);

  // 4. Camera Orbit / Auto-Cinematic Flyby Tour
  if (state.tourMode) {
    state.tourTime += dt;
    const tt = state.tourTime;
    camCtrl.targetYaw = -2.06 + tt * 0.21;
    camCtrl.targetPitch = 0.24 + Math.sin(tt * 0.32) * 0.16 + Math.max(0, Math.sin(tt * 0.16 - 1.2)) * 0.32;
    camCtrl.targetDist = 34.0 + Math.sin(tt * 0.27) * 9.5;
    camCtrl.targetOffset.set(0, 7.2, -0.5);
  }

  const damp = 1.0 - Math.exp(-dt * 6.5);
  camCtrl.yaw = lerp(camCtrl.yaw, camCtrl.targetYaw, damp);
  camCtrl.pitch = lerp(camCtrl.pitch, camCtrl.targetPitch, damp);
  camCtrl.dist = lerp(camCtrl.dist, camCtrl.targetDist, damp);
  camCtrl.curOffset.lerp(camCtrl.targetOffset, damp);

  // Compute camera target in ship-relative rotated coordinates so helm/bow presets track turns cleanly!
  const worldOffset = camCtrl.curOffset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), state.heading);
  const lookTarget = state.shipPos.clone().add(worldOffset);
  lookTarget.y += ship.hullGroup.position.y * 0.35;

  const worldYaw = camCtrl.yaw + state.heading;
  const cx = lookTarget.x + Math.sin(worldYaw) * Math.cos(camCtrl.pitch) * camCtrl.dist;
  const cy = lookTarget.y + Math.sin(camCtrl.pitch) * camCtrl.dist;
  const cz = lookTarget.z + Math.cos(worldYaw) * Math.cos(camCtrl.pitch) * camCtrl.dist;

  // Keep camera safely above the waves!
  const camSeaY = sampleOceanHeight(cx, cz, t, activeMood.waveScale);
  const shake = vfx.getShake();
  const sx = shake > 0.001 ? (Math.random() - 0.5) * shake * 0.75 : 0;
  const sy = shake > 0.001 ? (Math.random() - 0.5) * shake * 0.55 : 0;

  camera.position.set(cx + sx, Math.max(camSeaY + 1.35, cy) + sy, cz);
  camera.lookAt(lookTarget);

  // Update Post-Processing Time Uniform
  gradePass.uniforms.uTime.value = t;

  // Update HUD Telemetry
  if (elHeading) {
    const deg = (((-state.heading * 180) / Math.PI) % 360 + 360) % 360;
    const card = COMPASS_DIRS[Math.round(deg / 45) % 8];
    elHeading.textContent = `${String(Math.round(deg)).padStart(3, '0')}° ${card}`;
  }
  if (elKnots) elKnots.textContent = `${(state.speed * 1.85).toFixed(1)} kt`;
  if (elSails) elSails.textContent = `${Math.round(state.sailTrim * 100)}%`;
}

// Handle Viewport Resize
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
  gradePass.uniforms.uResolution.value.set(w, h);
});

// ============================================================================
// 7. DETERMINISTIC 20.0s SOCIAL SHOWOFF DIRECTOR (RAIN + ZOOM IN/OUT + CANNONS!)
// ============================================================================
const SHOWOFF_KEYS = [
  // Act 1 (0.0s - 4.6s): Golden Sunset Hero Reveal -> Dramatic Tight Zoom-In to Bow Dragon & Skull Sail!
  { t: 0.0,  yaw: -1.16, pitch: 0.13, dist: 42.5, offY: 8.8, offZ: -0.8 },
  { t: 2.2,  yaw: -1.55, pitch: 0.11, dist: 28.5, offY: 7.4, offZ: -2.8 },
  { t: 4.5,  yaw: -2.40, pitch: 0.11, dist: 22.0, offY: 6.2, offZ: -5.5 },
  // Act 2 (4.6s - 9.8s): Tempest Storm Rain + Lightning + Starboard Broadside Cannon Volley!
  { t: 5.8,  yaw:  0.62, pitch: 0.14, dist: 34.0, offY: 7.0, offZ:  0.6 },
  { t: 7.8,  yaw:  1.08, pitch: 0.16, dist: 37.5, offY: 7.2, offZ: -0.4 },
  { t: 9.8,  yaw:  1.52, pitch: 0.24, dist: 41.0, offY: 6.8, offZ: -0.5 },
  // Act 3 (9.8s - 14.8s): Dramatic High Aerial Zoom-Out Spiral over Rain-Lashed Galleon & Lacy Kelvin Wake!
  { t: 12.2, yaw:  0.28, pitch: 0.76, dist: 56.0, offY: 5.5, offZ:  0.2 },
  { t: 14.6, yaw: -0.72, pitch: 0.64, dist: 51.0, offY: 6.4, offZ:  0.0 },
  // Act 4 (14.8s - 20.0s): Dark Atmospheric Blood Moon Raid Zoom-In + 18-Cannon Double Broadside Finale!
  { t: 16.5, yaw: -0.96, pitch: 0.15, dist: 31.5, offY: 7.8, offZ: -0.6 },
  { t: 18.4, yaw: -1.10, pitch: 0.13, dist: 38.0, offY: 8.5, offZ: -0.8 },
  { t: 20.0, yaw: -1.16, pitch: 0.13, dist: 42.5, offY: 8.8, offZ: -0.8 },
];

function sampleShowoffCam(tSec) {
  const t = clamp(tSec, 0, 20.0);
  let i = 0;
  for (let k = 0; k < SHOWOFF_KEYS.length - 1; k++) {
    if (t >= SHOWOFF_KEYS[k].t) i = k;
  }
  const a = SHOWOFF_KEYS[i];
  const b = SHOWOFF_KEYS[Math.min(i + 1, SHOWOFF_KEYS.length - 1)];
  const raw = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
  // Smooth S-curve easing for silky cinematic crane moves
  const s = raw * raw * (3 - 2 * raw);
  return {
    yaw: lerp(a.yaw, b.yaw, s),
    pitch: lerp(a.pitch, b.pitch, s),
    dist: lerp(a.dist, b.dist, s),
    offY: lerp(a.offY, b.offY, s),
    offZ: lerp(a.offZ, b.offZ, s),
  };
}

let offlineMode = false;
let showoffClock = -1;
const firedShowoffCues = new Set();

function resetShowoffState() {
  vfx.clearAll();
  firedShowoffCues.clear();
  state.time = 0;
  state.shipPos.set(0, 0, 0);
  state.heading = -0.35;
  state.sailTrim = 0.94;
  state.speed = 6.6;
  state.steerSmoothed = 0;
  state.lightning = 0;
  state.tourMode = false;
  setMood('sunset', true);
  showoffClock = 0;
}

function advanceShowoffTo(targetSec, durationSec = 20.0) {
  const tTarget = clamp(targetSec, 0, durationSec);
  if (showoffClock < 0 || tTarget < showoffClock - 1e-4) {
    resetShowoffState();
  }
  const stepDt = 1.0 / 30.0;
  const aspect = camera.aspect || (16 / 9);
  const portraitZoomOut = aspect < 1.0 ? 1.38 : 1.0;

  // Step forward cleanly so waves, rain, cannonballs, smoke & splashes evolve identically!
  const stepOnce = (dt) => {
    const t = showoffClock + dt;
    showoffClock = t;

    // Choreographed Weather & Rain Acts
    if (t < 4.55) {
      if (state.moodKey !== 'sunset') setMood('sunset', false);
    } else if (t < 14.6) {
      if (state.moodKey !== 'storm') setMood('storm', false);
    } else {
      if (state.moodKey !== 'bloodmoon') setMood('bloodmoon', false);
    }

    // Choreographed Lightning Flashes in Storm Rain!
    if (t >= 5.35 && !firedShowoffCues.has('bolt1')) {
      firedShowoffCues.add('bolt1');
      state.lightning = 1.0;
    }
    if (t >= 8.35 && !firedShowoffCues.has('bolt2')) {
      firedShowoffCues.add('bolt2');
      state.lightning = 0.95;
    }

    // Choreographed Broadside Cannon Volleys!
    if (t >= 5.15 && !firedShowoffCues.has('volley1')) {
      firedShowoffCues.add('volley1');
      vfx.fireBroadside('starboard');
    }
    if (t >= 7.55 && !firedShowoffCues.has('volley2')) {
      firedShowoffCues.add('volley2');
      vfx.fireBroadside('starboard');
    }
    if (t >= 15.85 && !firedShowoffCues.has('volley3')) {
      firedShowoffCues.add('volley3');
      vfx.fireBroadside('both');
    }

    // Direct camera placement along the showoff choreography curve
    const cam = sampleShowoffCam(t);
    camCtrl.yaw = camCtrl.targetYaw = cam.yaw;
    camCtrl.pitch = camCtrl.targetPitch = cam.pitch;
    camCtrl.dist = camCtrl.targetDist = cam.dist * portraitZoomOut;
    camCtrl.curOffset.set(0, cam.offY, cam.offZ);
    camCtrl.targetOffset.set(0, cam.offY, cam.offZ);

    // Keep rain visually active from 4.6s through 15.8s (linger slightly into Blood Moon zoom-in!)
    stepSimulation(dt);
    if (t >= 4.6 && t <= 16.0) {
      const rainBoost = t < 5.3 ? (t - 4.6) / 0.7 : (t > 14.6 ? Math.max(0, 1.0 - (t - 14.6) / 1.4) : 1.0);
      env.updateEnvironment(state.time, dt, state.shipPos, activeMood.waveScale, Math.max(activeMood.stormMode, rainBoost));
    }
  };

  if (tTarget === 0 && showoffClock === 0) {
    stepOnce(0.001);
  } else {
    while (showoffClock + stepDt < tTarget - 1e-4) {
      stepOnce(stepDt);
    }
    const rem = tTarget - showoffClock;
    if (rem > 1e-5) stepOnce(rem);
  }
  composer.render();
}

// Deterministic Inspection & Offline 4K Export API
window.__PIRATE_DEBUG__ = {
  setPreset(preset, mood = null, hideHud = true) {
    vfx.clearAll();
    if (mood) setMood(mood, true);
    setCameraPreset(preset, true);
    toggleHud(hideHud);
    stepSimulation(0.016);
    composer.render();
  },
  setCustomView(yaw, pitch, dist, offY = 7.2, mood = null, hideHud = true) {
    vfx.clearAll();
    if (mood) setMood(mood, true);
    state.tourMode = false;
    camCtrl.yaw = camCtrl.targetYaw = yaw;
    camCtrl.pitch = camCtrl.targetPitch = pitch;
    camCtrl.dist = camCtrl.targetDist = dist;
    camCtrl.curOffset.set(0, offY, -0.5);
    camCtrl.targetOffset.set(0, offY, -0.5);
    toggleHud(hideHud);
    stepSimulation(0.016);
    composer.render();
  },
  fireBroadsideAndStep(steps = 12, side = 'starboard') {
    vfx.fireBroadside(side);
    for (let i = 0; i < steps; i++) stepSimulation(0.04);
    composer.render();
  },
  setOfflineMode(on) {
    offlineMode = Boolean(on);
    state.paused = offlineMode;
    if (offlineMode) {
      toggleHud(true);
      const restoreBtn = document.getElementById('hud-restore');
      if (restoreBtn) restoreBtn.style.display = 'none';
      if (loadVeil) loadVeil.style.display = 'none';
      resetShowoffState();
    }
  },
  setViewport(w, h) {
    renderer.setPixelRatio(1);
    camera.aspect = w / Math.max(1, h);
    camera.fov = w < h ? 58 : 48;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
    gradePass.uniforms.uResolution.value.set(w, h);
  },
  renderShowoffFrame(tSec, duration = 20.0) {
    advanceShowoffTo(tSec, duration);
  },
  getErrors: () => window.__PIRATE_ERRORS__,
};

// Initial frame & smooth fade-out of loading veil
stepSimulation(0.016);
composer.render();
setLoad(100);
requestAnimationFrame(() => {
  if (loadVeil) loadVeil.classList.add('hidden');
});

let prevNow = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = clamp((now - prevNow) / 1000, 0.001, 0.05);
  prevNow = now;
  if (!state.paused) {
    stepSimulation(dt);
  }
  composer.render();
}
requestAnimationFrame(animate);
