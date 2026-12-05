import * as THREE from 'three';
import { sampleOceanHeight } from './ocean_sky.js';

/**
 * Creates a wispy organic multi-lobe mist/smoke cloud texture procedurally (no uniform circles!)
 */
function createSoftPuffTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const lobes = [
    [64, 64, 42, 0.42],
    [48, 56, 32, 0.34],
    [82, 58, 30, 0.32],
    [58, 78, 34, 0.30],
    [74, 46, 26, 0.28],
    [42, 72, 24, 0.24],
    [86, 74, 24, 0.22],
  ];
  for (const [lx, ly, lr, la] of lobes) {
    const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, lr);
    g.addColorStop(0.0, `rgba(255, 250, 242, ${la})`);
    g.addColorStop(0.45, `rgba(242, 232, 220, ${la * 0.55})`);
    g.addColorStop(1.0, 'rgba(220, 210, 200, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Fine feathered sea-spray mist droplet cluster texture (avoids chunky white snowballs!)
 */
function createMistSprayTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const g0 = ctx.createRadialGradient(64, 64, 4, 64, 64, 56);
  g0.addColorStop(0.0, 'rgba(255, 252, 246, 0.36)');
  g0.addColorStop(0.55, 'rgba(240, 245, 250, 0.14)');
  g0.addColorStop(1.0, 'rgba(240, 245, 250, 0.0)');
  ctx.fillStyle = g0;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 28; i++) {
    const a = (i * 2.39996);
    const r = Math.sqrt(i / 28) * 44;
    const x = 64 + Math.cos(a) * r;
    const y = 64 + Math.sin(a) * r;
    ctx.fillStyle = 'rgba(255, 252, 248, 0.34)';
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + (i % 3) * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Fiery starburst cannon muzzle-flash sprite texture (soft glowing fire core, zero hard sphere edge!)
 */
function createMuzzleFlashTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 58);
  g.addColorStop(0.0, 'rgba(255, 255, 235, 1.0)');
  g.addColorStop(0.22, 'rgba(255, 215, 110, 0.95)');
  g.addColorStop(0.52, 'rgba(255, 112, 24, 0.55)');
  g.addColorStop(1.0, 'rgba(220, 48, 10, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle fiery radial spikes
  ctx.save();
  ctx.translate(64, 64);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    const sg = ctx.createLinearGradient(0, 0, 56, 0);
    sg.addColorStop(0, 'rgba(255, 240, 175, 0.72)');
    sg.addColorStop(1, 'rgba(255, 110, 20, 0.0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(54 + (i % 2) * 8, 0);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCombatAndVFX(scene, ship, audio) {
  const puffTex = createSoftPuffTexture();
  const mistTex = createMistSprayTexture();
  const flashTex = createMuzzleFlashTexture();

  // Dynamic Broadside Muzzle Flash Point Light (illuminates hull, sails & ocean during volleys!)
  const flashLight = new THREE.PointLight(0xff8c2b, 0, 48, 1.4);
  scene.add(flashLight);

  // Active arrays for projectiles, smoke puffs, flashes, splashes & continuous bow spray
  const cannonballs = [];
  const puffs = [];
  const flashes = [];
  const scheduledShots = [];

  const ballGeo = new THREE.SphereGeometry(0.18, 10, 8);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.35, metalness: 0.85 });

  // Pooled Bow Wave Spray Particles (GPU-friendly Points system)
  const SPRAY_MAX = 260;
  const sprayPos = new Float32Array(SPRAY_MAX * 3);
  const sprayVel = [];
  const sprayLife = new Float32Array(SPRAY_MAX);
  const sprayMaxLife = new Float32Array(SPRAY_MAX);
  for (let i = 0; i < SPRAY_MAX; i++) {
    sprayPos[i * 3 + 1] = -999;
    sprayVel.push(new THREE.Vector3());
    sprayLife[i] = 99;
    sprayMaxLife[i] = 1;
  }
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const sprayMat = new THREE.PointsMaterial({
    map: mistTex,
    color: 0xfff3e2,
    size: 2.1,
    transparent: true,
    opacity: 0.21,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const sprayPoints = new THREE.Points(sprayGeo, sprayMat);
  sprayPoints.frustumCulled = false;
  scene.add(sprayPoints);
  let sprayCursor = 0;

  function spawnSpray(pos, vel, maxLife = 1.4) {
    const i = sprayCursor;
    sprayCursor = (sprayCursor + 1) % SPRAY_MAX;
    sprayPos[i * 3 + 0] = pos.x;
    sprayPos[i * 3 + 1] = pos.y;
    sprayPos[i * 3 + 2] = pos.z;
    sprayVel[i].copy(vel);
    sprayLife[i] = 0;
    sprayMaxLife[i] = maxLife;
  }

  function spawnPuff(pos, vel, startScale, endScale, colorHex, maxLife, opacity = 0.62) {
    const mat = new THREE.SpriteMaterial({
      map: puffTex,
      color: colorHex,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(pos);
    sprite.scale.setScalar(startScale);
    scene.add(sprite);
    puffs.push({ sprite, mat, vel: vel.clone(), startScale, endScale, life: 0, maxLife, baseOpacity: opacity });
  }

  function spawnSplashGeyser(pos) {
    // Crisp tall vertical ocean water-geyser plume (tight column, never a giant blob near camera!)
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 1.2 + Math.random() * 2.4;
      spawnPuff(
        new THREE.Vector3(pos.x + Math.cos(ang) * 0.4, pos.y + 0.3, pos.z + Math.sin(ang) * 0.4),
        new THREE.Vector3(Math.cos(ang) * spd, 10.5 + Math.random() * 12.0, Math.sin(ang) * spd),
        0.65,
        2.6 + Math.random() * 1.4,
        0xf5eee4,
        1.05 + Math.random() * 0.35,
        0.54
      );
    }
    if (audio) audio.playSplash();
  }

  function fireSingleCannon(muzzleInfo) {
    const worldPos = new THREE.Vector3();
    muzzleInfo.anchor.getWorldPosition(worldPos);

    // Outward broadside firing vector perpendicular to ship hull
    const shipQuat = new THREE.Quaternion();
    ship.hullGroup.getWorldQuaternion(shipQuat);
    const localOut = new THREE.Vector3(muzzleInfo.side === 'starboard' ? 1 : -1, 0.14 + Math.random() * 0.06, (Math.random() - 0.5) * 0.08).normalize();
    const worldDir = localOut.applyQuaternion(shipQuat).normalize();

    // 1. Fiery Starburst Muzzle Flash Sprite (blooms cleanly with zero hard geometry edges!)
    const fMat = new THREE.SpriteMaterial({
      map: flashTex,
      color: 0xffd284,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fSprite = new THREE.Sprite(fMat);
    fSprite.position.copy(worldPos).addScaledVector(worldDir, 0.75);
    fSprite.scale.setScalar(2.6);
    scene.add(fSprite);
    flashes.push({ mesh: fSprite, life: 0, maxLife: 0.19 });

    flashLight.position.copy(worldPos).addScaledVector(worldDir, 1.8);
    flashLight.intensity = 95;

    // 2. Layered Wispy Gunpowder Plume (fiery orange core + translucent smoky curls so hull & cannons stay crisp!)
    const smokeColors = [0xffa042, 0x6c6564, 0x9e948c];
    for (let k = 0; k < 2; k++) {
      const puffVel = worldDir.clone().multiplyScalar(7.2 + Math.random() * 4.5);
      puffVel.y += 1.0 + Math.random() * 1.4;
      puffVel.x += (Math.random() - 0.5) * 1.5;
      puffVel.z += (Math.random() - 0.5) * 1.5;
      spawnPuff(
        worldPos.clone().addScaledVector(worldDir, 0.65 + k * 0.55),
        puffVel,
        0.48,
        1.75 + Math.random() * 0.85,
        smokeColors[k],
        1.05 + Math.random() * 0.45,
        k === 0 ? 0.52 : 0.28
      );
    }

    // 2b. Burst of Incandescent Glowing Cannon Sparks / Embers!
    for (let e = 0; e < 6; e++) {
      const eVel = worldDir.clone().multiplyScalar(14 + Math.random() * 12);
      eVel.y += 1.5 + Math.random() * 4.0;
      eVel.x += (Math.random() - 0.5) * 6.0;
      eVel.z += (Math.random() - 0.5) * 6.0;
      spawnPuff(
        worldPos.clone().addScaledVector(worldDir, 0.6),
        eVel,
        0.22,
        0.04,
        0xffd268,
        0.55 + Math.random() * 0.35,
        0.95
      );
    }

    // 3. Flying Iron Cannonball with realistic arc out to sea + subtle smoke wisps!
    const ball = new THREE.Mesh(ballGeo, ballMat);
    ball.position.copy(worldPos);
    scene.add(ball);
    cannonballs.push({
      mesh: ball,
      vel: worldDir.clone().multiplyScalar(54 + Math.random() * 10),
      life: 0,
      trailTimer: 0,
    });

    if (audio) audio.playCannonBoom();
  }

  let cameraShake = 0;

  /**
   * Triggers a rolling staggered Pirate Broadside Volley!
   * side: 'both' | 'starboard' | 'port'
   */
  function fireBroadside(side = 'both') {
    const list = ship.cannonMuzzles.filter(m => side === 'both' || m.side === side);
    // Rolling staggered ripple from bow to stern like a real man-o'-war!
    list.sort((a, b) => b.u - a.u);
    list.forEach((m, idx) => {
      scheduledShots.push({
        delay: idx * 0.055 + Math.random() * 0.03,
        muzzle: m,
      });
    });
    cameraShake = Math.min(1.0, cameraShake + 0.55);
  }

  let bowSprayAccum = 0;

  function update(time, dt, shipPos, shipHeading, shipSpeed, waveScale, sunColor) {
    // 1. Fire scheduled rolling broadside cannons
    for (let i = scheduledShots.length - 1; i >= 0; i--) {
      scheduledShots[i].delay -= dt;
      if (scheduledShots[i].delay <= 0) {
        fireSingleCannon(scheduledShots[i].muzzle);
        scheduledShots.splice(i, 1);
      }
    }

    // Decay flash point light & camera shake
    flashLight.intensity = Math.max(0, flashLight.intensity - dt * 420);
    cameraShake = Math.max(0, cameraShake - dt * 1.45);

    // 2. Update muzzle flashes
    for (let i = flashes.length - 1; i >= 0; i--) {
      const fl = flashes[i];
      fl.life += dt;
      const t = fl.life / fl.maxLife;
      if (t >= 1) {
        scene.remove(fl.mesh);
        fl.mesh.material.dispose();
        flashes.splice(i, 1);
      } else {
        fl.mesh.scale.setScalar(2.4 + t * 2.8);
        fl.mesh.material.opacity = (1 - t) * (1 - t) * 0.98;
      }
    }

    // 3. Update flying cannonballs & check exact ocean surface splash!
    for (let i = cannonballs.length - 1; i >= 0; i--) {
      const cb = cannonballs[i];
      cb.life += dt;
      cb.vel.y -= 16.5 * dt;
      cb.mesh.position.addScaledVector(cb.vel, dt);

      // Subtle wispy powder smoke trail behind flying cannonball
      cb.trailTimer += dt;
      if (cb.trailTimer > 0.085) {
        cb.trailTimer = 0;
        spawnPuff(cb.mesh.position, new THREE.Vector3(0, 0.6, 0), 0.35, 1.45, 0xd8cec2, 0.42, 0.20);
      }

      const seaY = sampleOceanHeight(cb.mesh.position.x, cb.mesh.position.z, time, waveScale);
      if (cb.mesh.position.y <= seaY || cb.life > 5.0) {
        if (cb.mesh.position.y <= seaY) {
          spawnSplashGeyser(new THREE.Vector3(cb.mesh.position.x, seaY, cb.mesh.position.z));
        }
        scene.remove(cb.mesh);
        cannonballs.splice(i, 1);
      }
    }

    // 4. Update gunpowder smoke & splash puffs
    for (let i = puffs.length - 1; i >= 0; i--) {
      const pf = puffs[i];
      pf.life += dt;
      const t = pf.life / pf.maxLife;
      if (t >= 1) {
        scene.remove(pf.sprite);
        pf.mat.dispose();
        puffs.splice(i, 1);
      } else {
        pf.vel.multiplyScalar(Math.pow(0.28, dt)); // Air drag
        pf.vel.y -= 3.2 * dt * (pf.startScale > 1.2 ? 1.8 : -0.45); // Splash drops fall, smoke rises!
        pf.sprite.position.addScaledVector(pf.vel, dt);
        const s = pf.startScale + (pf.endScale - pf.startScale) * Math.pow(t, 0.65);
        pf.sprite.scale.setScalar(s);
        pf.mat.opacity = pf.baseOpacity * (1.0 - t * t);
      }
    }

    // 5. Continuous Dynamic Bow Wave Cutting Spray Mist (tightly focused at cutwater prow!)
    sprayMat.color.copy(sunColor).lerp(new THREE.Color(0xffffff), 0.62);
    bowSprayAccum += dt * (20 + shipSpeed * 28) * waveScale;
    const fwdX = -Math.sin(shipHeading);
    const fwdZ = -Math.cos(shipHeading);
    const rightX = Math.cos(shipHeading);
    const rightZ = -Math.sin(shipHeading);

    while (bowSprayAccum >= 1.0) {
      bowSprayAccum -= 1.0;
      const side = Math.random() > 0.5 ? 1 : -1;
      const bowX = shipPos.x + fwdX * (11.2 + Math.random() * 1.4) + rightX * side * (0.4 + Math.random() * 0.7);
      const bowZ = shipPos.z + fwdZ * (11.2 + Math.random() * 1.4) + rightZ * side * (0.4 + Math.random() * 0.7);
      const seaY = sampleOceanHeight(bowX, bowZ, time, waveScale);

      spawnSpray(
        new THREE.Vector3(bowX, seaY + 0.25, bowZ),
        new THREE.Vector3(
          rightX * side * (2.2 + Math.random() * 2.4) - fwdX * (0.8 + Math.random() * 1.5),
          1.8 + Math.random() * 2.4 * waveScale,
          rightZ * side * (2.2 + Math.random() * 2.4) - fwdZ * (0.8 + Math.random() * 1.5)
        ),
        0.75 + Math.random() * 0.55
      );
    }

    for (let i = 0; i < SPRAY_MAX; i++) {
      if (sprayLife[i] < sprayMaxLife[i]) {
        sprayLife[i] += dt;
        sprayVel[i].y -= 7.2 * dt;
        sprayPos[i * 3 + 0] += sprayVel[i].x * dt;
        sprayPos[i * 3 + 1] += sprayVel[i].y * dt;
        sprayPos[i * 3 + 2] += sprayVel[i].z * dt;
        if (sprayLife[i] >= sprayMaxLife[i]) {
          sprayPos[i * 3 + 1] = -999;
        }
      }
    }
    sprayGeo.attributes.position.needsUpdate = true;
  }

  function clearAll() {
    scheduledShots.length = 0;
    flashLight.intensity = 0;
    cameraShake = 0;
    for (const fl of flashes) { scene.remove(fl.mesh); fl.mesh.material.dispose(); }
    flashes.length = 0;
    for (const cb of cannonballs) scene.remove(cb.mesh);
    cannonballs.length = 0;
    for (const pf of puffs) { scene.remove(pf.sprite); pf.mat.dispose(); }
    puffs.length = 0;
  }

  return {
    fireBroadside,
    update,
    clearAll,
    getShake: () => cameraShake,
  };
}
