import * as THREE from 'three';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// ============================================================================
// PARAMETRIC 17TH-CENTURY GALLEON HULL MATH
// Bow = -Z (u = 1), Stern = +Z (u = 0), Starboard = +X, Port = -X, Up = +Y
// ============================================================================
export function hullDeckY(u) {
  // Dramatic galleon sheer curve: high stern castle -> low graceful waist -> rising forecastle
  const waist = 2.65;
  const sternRise = Math.pow(clamp((0.46 - u) / 0.46, 0, 1), 1.85) * 3.15;
  const bowRise = Math.pow(clamp((u - 0.62) / 0.38, 0, 1), 1.9) * 1.45;
  return waist + sternRise + bowRise;
}

export function hullKeelY(u) {
  // Submerged keel smoothly rising at stern skeg and curved bow cutwater
  const base = -2.35;
  const bowCurve = Math.pow(clamp((u - 0.72) / 0.28, 0, 1), 2.2) * 3.45;
  const sternCurve = Math.pow(clamp((0.14 - u) / 0.14, 0, 1), 1.8) * 1.35;
  return base + bowCurve + sternCurve;
}

export function hullZ(u, v) {
  // Stern rakes gracefully aft as v increases; bow rakes gracefully forward
  const zBase = lerp(10.8, -11.8, u);
  const sternRake = (1.0 - smoothstep(0.0, 0.22, u)) * (v * 1.35);
  const bowRake = smoothstep(0.76, 1.0, u) * (v * 1.25);
  return zBase + sternRake - bowRake;
}

export function hullHalfBeam(u, v) {
  // Longitudinal beam envelope: broad proud midship, full cheeks forward, tapered stern
  let lon;
  if (u < 0.45) {
    // Stern (0.64) swelling smoothly to max midship (1.0)
    const t = u / 0.45;
    lon = lerp(0.62, 1.0, Math.pow(Math.sin(t * Math.PI * 0.5), 0.78));
  } else {
    // Midship tapering smoothly to sharp cutwater bow
    const t = (u - 0.45) / 0.55;
    lon = Math.pow(Math.cos(t * Math.PI * 0.5), 0.74);
  }

  // Vertical cross-section: rounded bilge -> max breadth at v=0.52 -> classic galleon tumblehome!
  const bilge = Math.pow(Math.sin(clamp(v, 0, 1) * Math.PI * 0.68), 0.62);
  const tumblehome = 1.0 - Math.pow(clamp((v - 0.52) / 0.48, 0, 1), 1.55) * 0.24;
  // Extra stern tumblehome for iconic narrow poop castle
  const sternNarrow = (1.0 - smoothstep(0.0, 0.35, u)) * Math.pow(v, 1.3) * 0.22;

  return Math.max(0.0, 3.78 * lon * bilge * (tumblehome - sternNarrow));
}

export function hullPoint(u, v, side = 1) {
  const y = lerp(hullKeelY(u), hullDeckY(u), v);
  const z = hullZ(u, v);
  const x = hullHalfBeam(u, v) * side;
  return new THREE.Vector3(x, y, z);
}

/**
 * Builds the smooth compound-curved lofted hull (outer planks + inner bulwark lining + transom)
 */
function buildLoftedHullGeometry(sideSign, offsetX = 0, vStart = 0, vEnd = 1) {
  const segU = 46;
  const segV = 20;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU;
    for (let iv = 0; iv <= segV; iv++) {
      const v = lerp(vStart, vEnd, iv / segV);
      const p = hullPoint(u, v, sideSign);
      if (offsetX !== 0) {
        const inset = Math.min(Math.abs(p.x) * 0.85, Math.abs(offsetX));
        p.x -= Math.sign(p.x || sideSign) * inset * Math.sign(offsetX);
      }
      positions.push(p.x, p.y, p.z);
      uvs.push(u * 2.2, v * 1.15);
    }
  }

  const stride = segV + 1;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * stride + iv;
      const b = (iu + 1) * stride + iv;
      const c = (iu + 1) * stride + (iv + 1);
      const d = iu * stride + (iv + 1);
      if (sideSign > 0) {
        indices.push(a, b, c, a, c, d);
      } else {
        indices.push(a, c, b, a, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a raised curved external timber wale (rubbing strake) or gilded frieze hugging the hull contour
 */
function buildHullStripGeometry(vLow, vHigh, protrude, sideSign, uMin = 0.0, uMax = 0.98) {
  const segU = 40;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iu = 0; iu <= segU; iu++) {
    const t = iu / segU;
    const u = lerp(uMin, uMax, t);
    const pLo = hullPoint(u, vLow, sideSign);
    const pHi = hullPoint(u, vHigh, sideSign);
    const pLoOut = pLo.clone();
    const pHiOut = pHi.clone();
    pLoOut.x += sideSign * protrude;
    pHiOut.x += sideSign * protrude;

    // 4 vertices per ring: inner-low, outer-low, outer-high, inner-high
    positions.push(
      pLo.x, pLo.y, pLo.z,
      pLoOut.x, pLoOut.y, pLoOut.z,
      pHiOut.x, pHiOut.y, pHiOut.z,
      pHi.x, pHi.y, pHi.z
    );
    uvs.push(t * 4, 0, t * 4, 0.25, t * 4, 0.75, t * 4, 1);
  }

  for (let iu = 0; iu < segU; iu++) {
    const base = iu * 4;
    const next = (iu + 1) * 4;
    for (let k = 0; k < 3; k++) {
      const a = base + k;
      const b = next + k;
      const c = next + k + 1;
      const d = base + k + 1;
      if (sideSign > 0) {
        indices.push(a, b, c, a, c, d);
      } else {
        indices.push(a, c, b, a, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a flat deck surface following the exact hull beam profile across [uMin..uMax]
 */
function buildDeckSurface(uMin, uMax, yOffsetFromDeck, mat) {
  const segU = 22;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segU; i++) {
    const t = i / segU;
    const u = lerp(uMin, uMax, t);
    const y = hullDeckY(u) + yOffsetFromDeck;
    const z = hullZ(u, 0.86);
    const w = Math.max(0.2, hullHalfBeam(u, 0.88) - 0.14);
    positions.push(-w, y, z, w, y, z);
    uvs.push(0, t * 3.0, 1, t * 3.0);
  }
  for (let i = 0; i < segU; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 3;
    const d = a + 2;
    indices.push(a, d, c, a, c, b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

// ============================================================================
// CUSTOM GLSL NORMAL-MAPPED BILLOWING CLOTH SAIL SHADER (DEEP FOLDS + GOLDEN SSS!)
// ============================================================================
function createSailMaterial(sailPack, sharedUniforms, bellyStrength = 1.65, isTriangular = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: sailPack.map },
      uNormalMap: { value: sailPack.normalMap },
      uTime: sharedUniforms.uTime,
      uSailTrim: sharedUniforms.uSailTrim,
      uSunDir: sharedUniforms.uSunDir,
      uSunColor: sharedUniforms.uSunColor,
      uAmbientColor: sharedUniforms.uAmbientColor,
      uBelly: { value: bellyStrength },
      uTriangular: { value: isTriangular ? 1.0 : 0.0 },
      uLightning: sharedUniforms.uLightning,
    },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform float uTime;
      uniform float uSailTrim;
      uniform float uBelly;
      uniform float uTriangular;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldTangent;
      varying vec3 vWorldBitangent;
      varying vec3 vWorldPos;
      varying float vCrease;

      void main() {
        vUv = uv;
        vec3 p = position;

        if (uTriangular < 0.5) {
          float topY = 0.5;
          float furl = mix(0.26, 1.0, uSailTrim);
          p.y = topY - (topY - p.y) * furl;
        } else {
          float scaleTri = mix(0.32, 1.0, uSailTrim);
          p *= scaleTri;
        }

        float uSpan = sin(clamp(uv.x, 0.0, 1.0) * 3.14159265);
        float vSpan = sin(clamp(uv.y, 0.0, 1.0) * 3.14159265);
        float windPower = mix(0.18, 1.0, uSailTrim);

        // Deep dramatic tall-ship wind belly + sculpted dynamic cloth flutter waves!
        float billow = pow(uSpan, 0.82) * pow(vSpan, 0.65) * uBelly * windPower;
        float wave1 = sin(uTime * 2.2 + uv.y * 6.4 + uv.x * 3.4) * 0.12;
        float wave2 = cos(uTime * 3.9 - uv.x * 9.5 + uv.y * 4.2) * 0.055;
        float ripple = (wave1 + wave2) * uSpan * vSpan * (0.45 + 0.55 * windPower);

        p.z -= (billow + ripple);
        vCrease = wave1 + wave2;

        vec3 n = normal;
        float dBdX = cos(uv.x * 3.14159265) * 3.14159 * vSpan * uBelly * windPower * 0.56;
        float dBdY = cos(uv.y * 3.14159265) * 3.14159 * uSpan * uBelly * windPower * 0.48;
        n = normalize(vec3(dBdX, dBdY, 1.0));
        vec3 t = normalize(vec3(1.0, 0.0, -dBdX));
        vec3 b = normalize(cross(n, t));

        vec4 wp = modelMatrix * vec4(p, 1.0);
        mat3 nMat = mat3(modelMatrix);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(nMat * n);
        vWorldTangent = normalize(nMat * t);
        vWorldBitangent = normalize(nMat * b);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap;
      uniform sampler2D uNormalMap;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uAmbientColor;
      uniform float uLightning;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldTangent;
      varying vec3 vWorldBitangent;
      varying vec3 vWorldPos;
      varying float vCrease;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.1) discard;

        // Tangent-space cloth crease & seam normal mapping!
        vec3 mapN = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
        mapN.xy *= 1.45;
        vec3 N = normalize(vWorldTangent * mapN.x + vWorldBitangent * mapN.y + vWorldNormal * mapN.z);
        if (!gl_FrontFacing) N = -N;

        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Rich directional wrap diffuse catching every cloth crease & stitch seam!
        float NdotL = dot(N, L);
        float diff = clamp((NdotL + 0.18) / 1.18, 0.0, 1.0);
        // Sculpted contrast in cloth shadow folds (deep warm plum-umber shadows!)
        vec3 shadowCol = uAmbientColor * vec3(0.46, 0.40, 0.50);

        // Warm Golden Sunset Subsurface Backlighting through aged woven sailcloth!
        float backDot = clamp(-NdotL, 0.0, 1.0);
        float viewThrough = pow(max(dot(V, -L), 0.0), 2.6);
        float translucency = (backDot * 0.55 + viewThrough * 0.52) * 0.85;
        vec3 sssTint = vec3(1.0, 0.62, 0.26) * uSunColor;

        vec3 lit = tex.rgb * (shadowCol + uSunColor * diff * 1.28 + vec3(0.42, 0.56, 0.78) * uLightning * 0.85);
        lit += tex.rgb * sssTint * translucency;

        // Subtle warm yardarm & leech edge ambient occlusion (gives huge sculptural depth!)
        float topAO = smoothstep(0.0, 0.18, 1.0 - vUv.y);
        float edgeAO = 0.76 + 0.24 * sin(vUv.x * 3.14159) * sin(vUv.y * 3.14159);
        lit *= mix(0.68, 1.0, topAO) * edgeAO;
        // Dynamic flutter crease micro-shading
        lit *= (1.0 + vCrease * 0.35);

        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  });
}

/**
 * Custom GLSL Animated Waving Flag Shader (Jolly Roger & Crimson Pennant)
 */
function createFlagMaterial(map, sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uTime: sharedUniforms.uTime,
      uSunDir: sharedUniforms.uSunDir,
      uSunColor: sharedUniforms.uSunColor,
      uAmbientColor: sharedUniforms.uAmbientColor,
    },
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float dist = uv.x; // 0 = attached to mast, 1 = free flying tip
        float wave = sin(dist * 7.5 - uTime * 7.2) * 0.28 * dist
                   + sin(dist * 14.0 - uTime * 11.4 + uv.y * 3.0) * 0.09 * dist;
        p.x += wave;
        p.y += cos(dist * 6.0 - uTime * 5.8) * 0.07 * dist;
        vWave = cos(dist * 7.5 - uTime * 7.2) * 0.5 + 0.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap;
      uniform vec3 uSunColor;
      uniform vec3 uAmbientColor;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.25) discard;
        vec3 shade = mix(uAmbientColor * 0.65, uSunColor * 1.15, 0.35 + vWave * 0.65);
        gl_FragColor = vec4(tex.rgb * shade, tex.a);
      }
    `,
  });
}

/**
 * Animated Flickering Lantern Flame Shader (Bloom-Ready Emissive!)
 */
function createFlameMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uBoost: sharedUniforms.uLanternBoost,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(uTime * 14.0 + p.y * 8.0) * 0.05 * uv.y;
        p.x += sway;
        p.z += cos(uTime * 11.5 + p.y * 6.0) * 0.04 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        float flick = 0.85 + 0.15 * sin(uTime * 19.0) * cos(uTime * 13.0);
        vec3 col = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.94, 0.62), smoothstep(0.0, 0.8, 1.0 - vUv.y));
        float alpha = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
        gl_FragColor = vec4(col * 2.2 * flick * uBoost, alpha * 0.92);
      }
    `,
  });
}

/**
 * Builds an ornate hexagonal wrought-iron & gilded pirate lantern
 */
function createOrnateLantern(goldMat, ironMat, flameMat, scale = 1.0) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.22, 6), goldMat);
  g.add(base);

  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.21, 0.56, 6),
    new THREE.MeshBasicMaterial({ color: 0xffc668, transparent: true, opacity: 0.72 })
  );
  glass.position.y = 0.38;
  g.add(glass);

  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 8), flameMat);
  flame.position.y = 0.36;
  g.add(flame);

  // 6 corner iron mullions
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 5), ironMat);
    bar.position.set(Math.cos(a) * 0.24, 0.38, Math.sin(a) * 0.24);
    g.add(bar);
  }

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.34, 6), goldMat);
  cap.position.y = 0.82;
  g.add(cap);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), goldMat);
  finial.position.y = 1.02;
  g.add(finial);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Builds a single naval cannon on a wheeled oak gun carriage
 */
function createNavalCannon(ironMat, brassMat, woodMat) {
  const g = new THREE.Group();

  // Tapered cannon barrel with reinforcing astragal rings
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 1.55, 12), ironMat);
  barrel.rotation.z = Math.PI * 0.5;
  barrel.position.set(0.28, 0.34, 0);
  g.add(barrel);

  const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.025, 8, 12), brassMat);
  muzzleRing.rotation.y = Math.PI * 0.5;
  muzzleRing.position.set(1.02, 0.34, 0);
  g.add(muzzleRing);

  const cascabel = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), brassMat);
  cascabel.position.set(-0.56, 0.34, 0);
  g.add(cascabel);

  // Wooden naval carriage cheeks & 4 truck wheels
  const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.52), woodMat);
  carriage.position.set(-0.08, 0.2, 0);
  g.add(carriage);

  for (const wx of [-0.36, 0.22]) {
    for (const wz of [-0.28, 0.28]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 10), woodMat);
      wheel.rotation.x = Math.PI * 0.5;
      wheel.position.set(wx, 0.12, wz);
      g.add(wheel);
    }
  }
  return g;
}

/**
 * Builds the Sculpted Gilded Rearing Sea-Dragon / Winged Figurehead at the Bow!
 */
function buildFigurehead(goldMat) {
  const g = new THREE.Group();

  // Sweeping dragon torso emerging from cutwater
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.4),
    new THREE.Vector3(0, 0.55, -0.55),
    new THREE.Vector3(0, 1.35, -1.25),
    new THREE.Vector3(0, 1.95, -1.78),
  ]);
  const torso = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 16, 0.28, 10, false), goldMat);
  g.add(torso);

  // Fierce crested dragon head
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.92, 8), goldMat);
  snout.rotation.x = -Math.PI * 0.44;
  snout.position.set(0, 2.02, -2.18);
  g.add(snout);

  // Swept horns
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.65, 6), goldMat);
    horn.position.set(s * 0.16, 2.38, -1.62);
    horn.rotation.set(0.65, 0, -s * 0.32);
    g.add(horn);

    // Swept sculpted gilded wings hugging the prow cheeks!
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(0.45, 0.95, 1.45, 1.25);
    wingShape.quadraticCurveTo(1.15, 0.55, 1.32, 0.28);
    wingShape.quadraticCurveTo(0.85, 0.15, 0.95, -0.18);
    wingShape.quadraticCurveTo(0.42, -0.12, 0, 0);
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
    const wing = new THREE.Mesh(wingGeo, goldMat);
    wing.position.set(s * 0.18, 0.92, -0.95);
    wing.rotation.set(0.2, s > 0 ? -Math.PI * 0.38 : Math.PI * 1.38, s * 0.12);
    g.add(wing);
  }
  return g;
}

/**
 * Builds a stylized pirate crew member (Captain or Deckhand) so the ship feels ALIVE!
 */
function createPirateFigure({ isCaptain = false, coatMat, darkMat, skinMat, accentMat, goldMat }) {
  const g = new THREE.Group();

  // Boots & legs
  for (const lx of [-0.11, 0.11]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.72, 7), darkMat);
    leg.position.set(lx, 0.36, 0);
    g.add(leg);
  }
  // Long pirate coat torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.78, 8), isCaptain ? coatMat : darkMat);
  torso.position.y = 1.05;
  g.add(torso);

  // Crimson waist sash
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.215, 0.14, 8), accentMat);
  sash.position.y = 0.88;
  g.add(sash);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), skinMat);
  head.position.y = 1.58;
  g.add(head);

  if (isCaptain) {
    // Iconic tricorn pirate hat with gold trim & crimson plume!
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.06, 3), darkMat);
    brim.position.set(0, 1.69, 0);
    brim.rotation.y = Math.PI;
    g.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.16, 8), darkMat);
    crown.position.y = 1.76;
    g.add(crown);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.38, 6), accentMat);
    plume.position.set(0.14, 1.88, 0.08);
    plume.rotation.set(0.4, 0, -0.5);
    g.add(plume);
    // Gold epaulets
    for (const sx of [-0.21, 0.21]) {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.14), goldMat);
      ep.position.set(sx, 1.4, 0);
      g.add(ep);
    }
  } else {
    // Bandana wrap
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.155, 0.1, 8), accentMat);
    band.position.y = 1.66;
    g.add(band);
  }

  // Arms reaching forward (e.g., holding helm or railing)
  for (const sx of [-0.24, 0.24]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.58, 6), isCaptain ? coatMat : darkMat);
    arm.position.set(sx, 1.24, -0.18);
    arm.rotation.x = Math.PI * 0.32;
    g.add(arm);
  }

  return g;
}

// ============================================================================
// BUILD COMPLETE 3D PIRATE GALLEON ("THE SOVEREIGN OF CINDERS")
// ============================================================================
export function createPirateGalleon(textures) {
  const root = new THREE.Group();
  const hullGroup = new THREE.Group(); // Pivots for buoyancy heave/pitch/roll/heel
  root.add(hullGroup);

  const sharedUniforms = {
    uTime: { value: 0 },
    uSailTrim: { value: 0.92 },
    uSunDir: { value: new THREE.Vector3(0.66, 0.165, -0.73).normalize() },
    uSunColor: { value: new THREE.Color(0xffb866) },
    uAmbientColor: { value: new THREE.Color(0x9a6d74) },
    uLanternBoost: { value: 1.0 },
    uLightning: { value: 0.0 },
  };

  // --- Shared PBR Materials (True Tangent-Space Normal Maps + Realistic Roughness!) ---
  const hullMat = new THREE.MeshStandardMaterial({
    map: textures.hull.map,
    normalMap: textures.hull.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: textures.hull.roughnessMap,
    roughness: 0.78,
    metalness: 0.08,
  });
  const darkTimberMat = new THREE.MeshStandardMaterial({
    color: 0x2a190f,
    roughness: 0.80,
    metalness: 0.06,
  });
  const warmTimberMat = new THREE.MeshStandardMaterial({
    color: 0x54331d,
    roughness: 0.76,
    metalness: 0.06,
  });
  const redBulwarkMat = new THREE.MeshStandardMaterial({
    color: 0x611714,
    roughness: 0.76,
    metalness: 0.08,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.deck.map,
    normalMap: textures.deck.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.deck.roughnessMap,
    roughness: 0.72,
    metalness: 0.05,
  });
  const gildedFriezeMat = new THREE.MeshStandardMaterial({
    map: textures.gilded.map,
    normalMap: textures.gilded.normalMap,
    normalScale: new THREE.Vector2(1.75, 1.75),
    roughness: 0.34,
    metalness: 0.82,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xdca944,
    roughness: 0.30,
    metalness: 0.86,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x22252a,
    roughness: 0.42,
    metalness: 0.84,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc6933b,
    roughness: 0.30,
    metalness: 0.86,
  });
  const cabinWinMat = new THREE.MeshStandardMaterial({
    map: textures.cabinWindow.map,
    emissive: new THREE.Color(0xff9c38),
    emissiveMap: textures.cabinWindow.emissiveMap,
    emissiveIntensity: 1.05,
    roughness: 0.18,
    metalness: 0.20,
  });
  const ropeMat = new THREE.LineBasicMaterial({ color: 0x483828 });
  const shroudMat = new THREE.LineBasicMaterial({ color: 0x2c2218 });
  const flameMat = createFlameMaterial(sharedUniforms);

  // ==========================================================================
  // 1. LOFTED COMPOUND-CURVED HULL, KEEL, WALES & GILDED FRIEZES
  // ==========================================================================
  for (const side of [-1, 1]) {
    // Outer planked hull
    const outer = new THREE.Mesh(buildLoftedHullGeometry(side, 0, 0, 1), hullMat);
    outer.castShadow = true;
    outer.receiveShadow = true;
    hullGroup.add(outer);

    // Inner crimson-painted gunwale & oak bulwark lining
    const inner = new THREE.Mesh(buildLoftedHullGeometry(-side, 0.22, 0.62, 1.0), redBulwarkMat);
    inner.receiveShadow = true;
    hullGroup.add(inner);

    // 3 heavy dark timber rubbing strakes (wales) along hull curvature
    for (const [v0, v1, pr] of [[0.42, 0.47, 0.14], [0.58, 0.63, 0.15], [0.76, 0.80, 0.14]]) {
      const wale = new THREE.Mesh(buildHullStripGeometry(v0, v1, pr, side), darkTimberMat);
      wale.castShadow = true;
      hullGroup.add(wale);
    }

    // Ornate Gilded Baroque Scrollwork Friezes along upper bulwark & gunwale cap!
    const frieze = new THREE.Mesh(buildHullStripGeometry(0.84, 0.94, 0.13, side, 0.0, 0.92), gildedFriezeMat);
    hullGroup.add(frieze);

    const railCap = new THREE.Mesh(buildHullStripGeometry(0.96, 1.01, 0.17, side, 0.0, 0.96), goldMat);
    hullGroup.add(railCap);
  }

  // Heavy Timber Keel & Curved Cutwater Stempost
  const keelPts = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    keelPts.push(new THREE.Vector3(0, hullKeelY(u) - 0.15, hullZ(u, 0)));
  }
  // Sweep up the bow stempost
  for (let i = 1; i <= 8; i++) {
    const v = i / 8;
    keelPts.push(new THREE.Vector3(0, lerp(hullKeelY(1), hullDeckY(1), v), hullZ(1, v) - 0.25));
  }
  const keelCurve = new THREE.CatmullRomCurve3(keelPts);
  const keelMesh = new THREE.Mesh(new THREE.TubeGeometry(keelCurve, 44, 0.34, 8, false), darkTimberMat);
  hullGroup.add(keelMesh);

  // Articulated Wooden Rudder at Sternpost (pivots with steering!)
  const rudderPivot = new THREE.Group();
  rudderPivot.position.set(0, -0.35, 11.2);
  const rudderBlade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.6, 1.35), darkTimberMat);
  rudderBlade.position.set(0, 0, 0.62);
  rudderPivot.add(rudderBlade);
  // Iron pintle straps on rudder
  for (const ry of [-1.1, 0.0, 1.1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 1.38), ironMat);
    strap.position.set(0, ry, 0.62);
    rudderPivot.add(strap);
  }
  hullGroup.add(rudderPivot);

  // ==========================================================================
  // 2. ORNATE MULTI-TIERED STERN CASTLE, QUARTER GALLERIES & 3 STERN LANTERNS
  // ==========================================================================
  const sternGroup = new THREE.Group();
  hullGroup.add(sternGroup);

  // Solid transom bulkhead closing u = 0 cleanly
  const transomShape = new THREE.Shape();
  const tPtsRight = [];
  const tPtsLeft = [];
  for (let i = 0; i <= 14; i++) {
    const v = i / 14;
    const p = hullPoint(0.0, v, 1);
    tPtsRight.push([p.x, p.y]);
    tPtsLeft.unshift([-p.x, p.y]);
  }
  transomShape.moveTo(tPtsRight[0][0], tPtsRight[0][1]);
  for (const [x, y] of tPtsRight.slice(1)) transomShape.lineTo(x, y);
  for (const [x, y] of tPtsLeft) transomShape.lineTo(x, y);
  transomShape.closePath();

  const transomGeo = new THREE.ExtrudeGeometry(transomShape, { depth: 0.42, bevelEnabled: false });
  const transomMesh = new THREE.Mesh(transomGeo, hullMat);
  transomMesh.position.set(0, 0, 10.95);
  transomMesh.rotation.x = 0.14; // Matches graceful aft stern rake without occluding facade!
  sternGroup.add(transomMesh);

  // Ornate Stern Gallery Frame (raked panel proudly visible OUTSIDE transom with 9 glowing windows & gilded pilasters!)
  const sternFacade = new THREE.Group();
  sternFacade.position.set(0, 3.85, 11.96);
  sternFacade.rotation.x = 0.14;
  sternGroup.add(sternFacade);

  // Lower Stern Balcony Walkway & Gilded Balustrade
  const lowerBalcony = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.22, 0.72), darkTimberMat);
  lowerBalcony.position.set(0, -1.08, 0.26);
  sternFacade.add(lowerBalcony);
  const lowerTrim = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.14, 0.78), goldMat);
  lowerTrim.position.set(0, -0.96, 0.26);
  sternFacade.add(lowerTrim);

  // Lower Tier: 5 Glowing Arched Stern Cabin Windows
  for (let i = -2; i <= 2; i++) {
    const wx = i * 0.78;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.05), cabinWinMat);
    win.position.set(wx, -0.35, 0.14);
    sternFacade.add(win);

    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.22), goldMat);
    pilaster.position.set(wx + 0.39, -0.35, 0.14);
    sternFacade.add(pilaster);
  }
  const leftPil = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.22), goldMat);
  leftPil.position.set(-2 * 0.78 - 0.39, -0.35, 0.14);
  sternFacade.add(leftPil);

  // Mid Gilded Cornice Divider
  const midCornice = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.24, 0.42), goldMat);
  midCornice.position.set(0, 0.36, 0.18);
  sternFacade.add(midCornice);

  // Upper Tier: 4 Great-Cabin Glowing Windows + Carved Pediment Arch!
  for (let i = 0; i < 4; i++) {
    const wx = (i - 1.5) * 0.86;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.15), cabinWinMat);
    win.position.set(wx, 1.08, 0.14);
    sternFacade.add(win);

    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.32, 0.24), goldMat);
    pil.position.set(wx + 0.43, 1.08, 0.14);
    sternFacade.add(pil);
  }
  const uLeftPil = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.32, 0.24), goldMat);
  uLeftPil.position.set(-1.5 * 0.86 - 0.43, 1.08, 0.14);
  sternFacade.add(uLeftPil);

  // Baroque Curved Golden Crown Pediment atop Stern Taffrail
  const crownArch = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.18, 8, 20, Math.PI), goldMat);
  crownArch.position.set(0, 1.65, 0.12);
  crownArch.scale.set(1.0, 0.42, 1.0);
  sternFacade.add(crownArch);

  const crestMedallion = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 12), goldMat);
  crestMedallion.rotation.x = Math.PI * 0.5;
  crestMedallion.position.set(0, 2.08, 0.22);
  sternFacade.add(crestMedallion);

  // Sculpted Baroque Port & Starboard Quarter Galleries (Multi-Bay Arched Windows + Carved Cornices, NO boxy orange blocks!)
  for (const side of [-1, 1]) {
    const qg = new THREE.Group();
    const pHull = hullPoint(0.085, 0.80, side);
    qg.position.set(pHull.x + side * 0.22, pHull.y - 0.12, pHull.z + 0.35);

    // Carved timber gallery shell
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.52, 2.55), darkTimberMat);
    qg.add(body);

    // 3 individual recessed arched cabin windows with gilded dividing pilasters!
    for (let b = -1; b <= 1; b++) {
      const bz = b * 0.74;
      const qWin = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.82), cabinWinMat);
      qWin.rotation.y = side * Math.PI * 0.5;
      qWin.position.set(side * 0.29, 0.04, bz);
      qg.add(qWin);

      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.12), goldMat);
      pil.position.set(side * 0.28, 0.04, bz + 0.37);
      qg.add(pil);
    }
    const endPil = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.12), goldMat);
    endPil.position.set(side * 0.28, 0.04, -1.11);
    qg.add(endPil);

    // Top & bottom molded baroque gilded cornice ledges
    for (const cy of [-0.66, 0.66]) {
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 2.75), goldMat);
      ledge.position.y = cy;
      qg.add(ledge);
    }
    // Sweeping dark-timber & gold domed roof & carved corbel base
    const qRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.48, 0.72, 8), darkTimberMat);
    qRoof.scale.set(0.75, 1.0, 2.35);
    qRoof.position.y = 1.08;
    qg.add(qRoof);
    const qBase = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.10, 0.78, 8), darkTimberMat);
    qBase.scale.set(0.75, 1.0, 2.25);
    qBase.position.y = -1.10;
    qg.add(qBase);
    sternGroup.add(qg);
  }

  // Vertical Carved Oak Hull Ribs / Fenders (Skids) + External Shroud Chainwale Ledges along Hull!
  for (const side of [-1, 1]) {
    for (const uSkid of [0.22, 0.34, 0.46, 0.58, 0.70, 0.82]) {
      const skidPts = [];
      for (let k = 0; k <= 6; k++) {
        const p = hullPoint(uSkid, lerp(0.42, 0.96, k / 6), side);
        p.x += side * 0.09;
        skidPts.push(p);
      }
      const skid = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(skidPts), 10, 0.075, 6, false), darkTimberMat);
      hullGroup.add(skid);
    }
    // Projecting wooden chainwale ledges at each mast for authentic shroud anchoring!
    for (const uCh of [0.74, 0.50, 0.22]) {
      const pC = hullPoint(uCh, 0.91, side);
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 2.85), darkTimberMat);
      ledge.position.set(pC.x + side * 0.24, pC.y, pC.z);
      hullGroup.add(ledge);
    }
  }

  // 3 Iconic Ornate Stern Poop Lanterns + Warm Point Lights!
  const lanternLights = [];
  const sternLanternSpecs = [
    { x: 0, y: 6.45, z: 12.68, s: 1.25 },
    { x: -1.45, y: 6.18, z: 12.52, s: 1.0 },
    { x: 1.45, y: 6.18, z: 12.52, s: 1.0 },
  ];
  for (const ls of sternLanternSpecs) {
    const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.72, 6), ironMat);
    bracket.position.set(ls.x, ls.y - 0.32, ls.z - 0.18);
    bracket.rotation.x = 0.38;
    sternGroup.add(bracket);

    const lan = createOrnateLantern(goldMat, ironMat, flameMat, ls.s);
    lan.position.set(ls.x, ls.y, ls.z);
    sternGroup.add(lan);
  }
  // Stern warm golden hero glow light (lights stern carvings + ocean wake!)
  const sternLight = new THREE.PointLight(0xffa442, 24, 24, 1.6);
  sternLight.position.set(0, 6.2, 13.4);
  hullGroup.add(sternLight);
  lanternLights.push({ light: sternLight, base: 24, phase: 0.0 });

  // ==========================================================================
  // 3. FIGUREHEAD, HEADRAILS, CATHEADS & IRON FLUKE ANCHORS AT PROW
  // ==========================================================================
  const figurehead = buildFigurehead(goldMat);
  figurehead.position.set(0, 1.95, -12.15);
  hullGroup.add(figurehead);

  // Sweeping gilded headrails framing the bowsprit base
  for (const side of [-1, 1]) {
    const hrCurve = new THREE.CatmullRomCurve3([
      hullPoint(0.86, 0.92, side),
      new THREE.Vector3(side * 1.15, 3.65, -11.6),
      new THREE.Vector3(side * 0.45, 3.45, -13.1),
      new THREE.Vector3(side * 0.18, 3.15, -13.8),
    ]);
    const hr = new THREE.Mesh(new THREE.TubeGeometry(hrCurve, 14, 0.09, 6, false), goldMat);
    hullGroup.add(hr);

    // Timber Cathead + Hung Heavy Iron Anchor!
    const catBase = hullPoint(0.86, 0.95, side);
    const cathead = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.24, 0.28), darkTimberMat);
    cathead.position.set(catBase.x + side * 0.55, catBase.y + 0.05, catBase.z - 0.18);
    cathead.rotation.y = side * -0.35;
    hullGroup.add(cathead);

    // Fluke Anchor suspended off bow cheek
    const anchor = new THREE.Group();
    anchor.position.set(catBase.x + side * 1.05, catBase.y - 1.1, catBase.z - 0.35);
    anchor.rotation.z = side * 0.14;
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.65, 8), ironMat);
    anchor.add(shank);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.15), darkTimberMat);
    stock.position.y = 0.65;
    anchor.add(stock);
    const arms = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.065, 6, 12, Math.PI), ironMat);
    arms.rotation.x = Math.PI;
    arms.position.y = -0.32;
    anchor.add(arms);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 10), ironMat);
    ring.position.y = 0.92;
    anchor.add(ring);
    hullGroup.add(anchor);
  }

  // ==========================================================================
  // 4. GUNPORTS & 18 BROADSIDE NAVAL CANNONS (WITH EXPORTED MUZZLE POSITIONS!)
  // ==========================================================================
  const cannonMuzzles = [];
  const lowerUs = [0.24, 0.36, 0.48, 0.60, 0.72];
  const upperUs = [0.30, 0.43, 0.56, 0.69];

  const placeGunDeck = (uList, vPort, deckName) => {
    for (const side of [-1, 1]) {
      for (const u of uList) {
        const p = hullPoint(u, vPort, side);
        // Estimate hull tangent yaw so gunport & cannon sit flush perpendicular to the curved hull!
        const pFwd = hullPoint(Math.min(0.99, u + 0.03), vPort, side);
        const tangentAngle = Math.atan2(pFwd.x - p.x, pFwd.z - p.z);

        const gunNode = new THREE.Group();
        gunNode.position.copy(p);
        gunNode.rotation.y = tangentAngle + (side > 0 ? 0 : Math.PI);

        // Dark crimson recessed gunport box + raised hinged lid!
        const portFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.68), redBulwarkMat);
        portFrame.position.set(0.05, 0, 0);
        gunNode.add(portFrame);

        const portHole = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.50, 0.50), new THREE.MeshBasicMaterial({ color: 0x090503 }));
        portHole.position.set(0.06, 0, 0);
        gunNode.add(portHole);

        const portLid = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.62), darkTimberMat);
        portLid.position.set(0.32, 0.42, 0);
        portLid.rotation.z = 0.25;
        gunNode.add(portLid);

        // Carved gilded gunport wreath ring on upper deck for authentic baroque man-o'-war luxury!
        if (deckName === 'upper') {
          const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 6, 14), goldMat);
          wreath.rotation.y = Math.PI * 0.5;
          wreath.position.set(0.14, 0, 0);
          gunNode.add(wreath);
        }

        // Protruding iron & brass naval cannon
        const cannon = createNavalCannon(ironMat, brassMat, warmTimberMat);
        cannon.position.set(-0.22, -0.34, 0);
        gunNode.add(cannon);

        hullGroup.add(gunNode);

        // Record exact muzzle local point & outward direction for real broadside firing!
        const muzzleAnchor = new THREE.Object3D();
        muzzleAnchor.position.set(0.95, 0.02, 0);
        gunNode.add(muzzleAnchor);

        cannonMuzzles.push({
          anchor: muzzleAnchor,
          side: side > 0 ? 'starboard' : 'port',
          deck: deckName,
          u,
        });
      }
    }
  };
  placeGunDeck(lowerUs, 0.54, 'lower');
  placeGunDeck(upperUs, 0.76, 'upper');

  // ==========================================================================
  // 5. MULTI-LEVEL TEAK DECKS, BULKHEADS, HELM, CAPSTAN, LONGBOAT & CREW!
  // ==========================================================================
  // Main Deck (waist)
  hullGroup.add(buildDeckSurface(0.24, 0.80, -0.82, deckMat));
  // Forecastle Deck (bow)
  hullGroup.add(buildDeckSurface(0.76, 0.98, -0.36, deckMat));
  // Quarterdeck (aft)
  hullGroup.add(buildDeckSurface(0.12, 0.34, -0.45, deckMat));
  // Poop Deck (high stern castle)
  hullGroup.add(buildDeckSurface(0.01, 0.15, -0.26, deckMat));

  // Decorative bulkhead walls separating Main Deck -> Quarterdeck & Forecastle
  const qBulkhead = new THREE.Mesh(new THREE.BoxGeometry(6.3, 1.55, 0.32), darkTimberMat);
  qBulkhead.position.set(0, 2.7, 3.65);
  hullGroup.add(qBulkhead);

  const qDoor = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.35, 0.38), warmTimberMat);
  qDoor.position.set(0, 2.58, 3.62);
  hullGroup.add(qDoor);

  // Glowing cabin windows flanking the quarterdeck bulkhead door!
  for (const sx of [-1.45, 1.45]) {
    const bWin = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.72), cabinWinMat);
    bWin.position.set(sx, 2.85, 3.47);
    bWin.rotation.y = Math.PI;
    hullGroup.add(bWin);
  }

  // Forecastle Aft Bulkhead
  const fBulkhead = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.3, 0.28), darkTimberMat);
  fBulkhead.position.set(0, 2.85, -6.75);
  hullGroup.add(fBulkhead);

  // Turned Balustrade Railings at Quarterdeck & Poop Deck Front Edges
  const addBalustrade = (zPos, yPos, halfW) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.12, 0.14), goldMat);
    rail.position.set(0, yPos + 0.78, zPos);
    hullGroup.add(rail);
    const count = Math.max(4, Math.floor(halfW * 4));
    for (let i = 0; i <= count; i++) {
      const bx = lerp(-halfW + 0.1, halfW - 0.1, i / count);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.78, 6), warmTimberMat);
      post.position.set(bx, yPos + 0.39, zPos);
      hullGroup.add(post);
    }
  };
  addBalustrade(3.7, 3.45, 2.75);
  addBalustrade(8.15, 4.65, 2.25);
  addBalustrade(-6.75, 3.35, 2.45);

  // Companionway Wooden Stairs (Port & Starboard up to Quarterdeck)
  for (const side of [-1, 1]) {
    for (let s = 0; s < 6; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.28), warmTimberMat);
      step.position.set(side * 2.15, 2.08 + s * 0.24, 2.3 + s * 0.23);
      hullGroup.add(step);
    }
  }

  // Interactive Spoked Wooden Ship's Helm (Wheel) on Quarterdeck!
  const helmStand = new THREE.Group();
  helmStand.position.set(0, 3.72, 6.9);
  const wheelPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.15, 0.48), darkTimberMat);
  wheelPost.position.y = 0.56;
  helmStand.add(wheelPost);

  const helmWheel = new THREE.Group();
  helmWheel.position.set(0, 1.12, -0.32);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.055, 8, 20), warmTimberMat);
  helmWheel.add(wheelRim);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 10), brassMat);
  wheelHub.rotation.x = Math.PI * 0.5;
  helmWheel.add(wheelHub);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.56, 6), warmTimberMat);
    spoke.rotation.z = a;
    helmWheel.add(spoke);
  }
  helmStand.add(helmWheel);

  // Glowing Brass Binnacle Compass right forward of the Helm
  const binnacle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.92, 10), darkTimberMat);
  binnacle.position.set(0, 0.46, -1.05);
  helmStand.add(binnacle);
  const binnacleDome = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), brassMat);
  binnacleDome.position.set(0, 0.96, -1.05);
  helmStand.add(binnacleDome);
  const compassGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd275 })
  );
  compassGlow.position.set(0, 0.92, -0.92);
  helmStand.add(compassGlow);
  hullGroup.add(helmStand);

  // Main Deck Cargo Grate Hatch + Slung Wooden Ship's Longboat!
  const hatchFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.24, 2.8), darkTimberMat);
  hatchFrame.position.set(0, 1.98, -2.85);
  hullGroup.add(hatchFrame);
  for (let gx = -0.9; gx <= 0.91; gx += 0.3) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 2.55), warmTimberMat);
    slat.position.set(gx, 1.98, -2.85);
    hullGroup.add(slat);
  }

  // Clinker-built Ship's Boat (Jolly Boat) cradled midships
  const boatGroup = new THREE.Group();
  boatGroup.position.set(0, 2.48, -2.85);
  const boatHull = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.42, 3.6, 10, 1, false, 0, Math.PI), warmTimberMat);
  boatHull.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.5);
  boatHull.scale.set(1.0, 1.0, 0.85);
  boatGroup.add(boatHull);
  for (const bz of [-0.9, 0.0, 0.9]) {
    const thwart = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.07, 0.24), darkTimberMat);
    thwart.position.set(0, 0.12, bz);
    boatGroup.add(thwart);
  }
  hullGroup.add(boatGroup);

  // Timber Capstan (Main Deck Aft)
  const capstan = new THREE.Group();
  capstan.position.set(0, 2.02, 1.65);
  capstan.add(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.98, 10), darkTimberMat));
  const capHead = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.28, 10), brassMat);
  capHead.position.y = 0.55;
  capstan.add(capHead);
  hullGroup.add(capstan);

  // Carved Ship's Belfry & Brass Bell at Forecastle Edge
  const belfry = new THREE.Group();
  belfry.position.set(0, 3.42, -6.78);
  for (const bx of [-0.36, 0.36]) {
    const bp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.05, 6), darkTimberMat);
    bp.position.set(bx, 0.52, 0);
    belfry.add(bp);
  }
  const bRoof = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, 0.52), goldMat);
  bRoof.position.y = 1.08;
  belfry.add(bRoof);
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.32, 10), brassMat);
  bell.position.y = 0.78;
  belfry.add(bell);
  hullGroup.add(belfry);

  // Rum Barrels, Cargo Crates, Cannonball Pyramids, Rope Coils & Gold Treasure Chest!
  const addBarrel = (x, y, z, rotZ = 0) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.72, 10), warmTimberMat);
    b.position.set(x, y + 0.36, z);
    b.rotation.z = rotZ;
    hullGroup.add(b);
    for (const hy of [-0.18, 0.18]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.022, 6, 12), ironMat);
      hoop.rotation.x = Math.PI * 0.5;
      hoop.position.set(x, y + 0.36 + hy, z);
      hullGroup.add(hoop);
    }
  };
  addBarrel(-2.15, 1.92, -0.8);
  addBarrel(-2.35, 1.92, -1.45);
  addBarrel(2.22, 1.92, 0.9);
  addBarrel(2.08, 1.92, 1.52);
  addBarrel(-1.75, 3.65, 5.2);

  // Open Treasure Chest glinting with gold coins near Quarterdeck bulkhead!
  const chest = new THREE.Group();
  chest.position.set(1.85, 3.66, 5.45);
  chest.rotation.y = -0.45;
  chest.add(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.48, 0.58), darkTimberMat));
  const goldPile = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), goldMat);
  goldPile.scale.set(1.25, 0.55, 0.75);
  goldPile.position.y = 0.22;
  chest.add(goldPile);
  const chestLid = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.92, 8, 1, false, 0, Math.PI), darkTimberMat);
  chestLid.rotation.set(-0.9, 0, Math.PI * 0.5);
  chestLid.position.set(0, 0.42, 0.28);
  chest.add(chestLid);
  hullGroup.add(chest);

  // Stacked Cannonball Pyramids + Rope Coils
  for (const [cx, cy, cz] of [[-2.0, 1.96, 0.55], [2.05, 1.96, -1.4]]) {
    for (let ix = -1; ix <= 1; ix++) {
      for (let iz = -1; iz <= 1; iz++) {
        if (Math.abs(ix) + Math.abs(iz) <= 1) {
          const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), ironMat);
          ball.position.set(cx + ix * 0.2, cy + 0.11, cz + iz * 0.2);
          hullGroup.add(ball);
        }
      }
    }
    const topBall = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), ironMat);
    topBall.position.set(cx, cy + 0.29, cz);
    hullGroup.add(topBall);
  }
  for (const [rx, ry, rz] of [[1.7, 1.95, -4.6], [-1.85, 1.95, 2.2], [1.4, 3.45, -8.2]]) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 8, 14), new THREE.MeshStandardMaterial({ color: 0x8e724d, roughness: 0.92 }));
    coil.rotation.x = Math.PI * 0.5;
    coil.position.set(rx, ry, rz);
    hullGroup.add(coil);
  }

  // Warm Deck & Mast Hanging Lanterns (illuminating the deck planks, barrels & crew!)
  const deckLanternPositions = [
    { x: -1.85, y: 4.15, z: 3.7, intensity: 11 },
    { x: 1.85, y: 4.15, z: 3.7, intensity: 11 },
    { x: 0.0, y: 4.35, z: -6.85, intensity: 10 },
  ];
  for (let i = 0; i < deckLanternPositions.length; i++) {
    const dl = deckLanternPositions[i];
    const lan = createOrnateLantern(goldMat, ironMat, flameMat, 0.72);
    lan.position.set(dl.x, dl.y, dl.z);
    hullGroup.add(lan);
    const pt = new THREE.PointLight(0xffa848, dl.intensity, 15, 1.8);
    pt.position.set(dl.x, dl.y + 0.25, dl.z);
    hullGroup.add(pt);
    lanternLights.push({ light: pt, base: dl.intensity, phase: (i + 1) * 1.9 });
  }

  // Clean authentic unmanned helm / rigging silhouette (avoids any low-poly toy-figure look up close!)
  const crewMembers = [];

  // ==========================================================================
  // 6. THREE TOWERING MASTS, BOWSPRIT, CROW'S NESTS, 12 NORMAL-MAPPED SAILS & DENSE RIGGING
  // ==========================================================================
  const sailMatStriped = createSailMaterial(textures.sailStriped, sharedUniforms, 1.72, false);
  const sailMatSkull = createSailMaterial(textures.sailSkull, sharedUniforms, 1.88, false);
  const sailMatJib = createSailMaterial(textures.sailJib, sharedUniforms, 0.92, true);

  const ropeVerts = [];
  const shroudVerts = [];
  const addLine = (arr, a, b) => {
    arr.push(a.x, a.y, a.z, b.x, b.y, b.z);
  };

  /**
   * Builds a curved yardarm + billowing square sail hanging from it
   */
  const addYardAndSail = (mastX, yYard, zMast, yardLen, sailH, mat, skewYaw = 0.16) => {
    const yardGroup = new THREE.Group();
    yardGroup.position.set(mastX, yYard, zMast - 0.36);
    yardGroup.rotation.y = skewYaw; // Slight wind-angled bracing for ultra-dynamic 3D silhouette!

    // Tapered wooden yardarm spar
    const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, yardLen, 8), warmTimberMat);
    spar.rotation.z = Math.PI * 0.5;
    yardGroup.add(spar);

    // Subtle sail trapezoid geometry (wider at foot than head, like real tall-ship sails!)
    const sGeo = new THREE.PlaneGeometry(yardLen * 0.90, sailH, 16, 12);
    const sp = sGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const x = sp.getX(i);
      const y = sp.getY(i);
      const vNorm = (y / sailH) + 0.5; // 0 bottom -> 1 top
      const taper = lerp(1.10, 0.92, vNorm);
      // Slight arched roach cutout at the bottom edge of square sails!
      const uNorm = Math.abs(x) / (yardLen * 0.45);
      const roach = (1.0 - vNorm) * (1.0 - uNorm * uNorm) * 0.48;
      sp.setX(i, x * taper);
      sp.setY(i, y + roach);
    }
    sGeo.computeVertexNormals();
    const sailMesh = new THREE.Mesh(sGeo, mat);
    sailMesh.position.set(0, -sailH * 0.5 - 0.08, -0.08);
    sailMesh.castShadow = true;
    yardGroup.add(sailMesh);

    hullGroup.add(yardGroup);

    // Return world-in-hull yardarm tip endpoints for lifts & braces rigging
    const leftTip = new THREE.Vector3(-yardLen * 0.48, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), skewYaw).add(yardGroup.position);
    const rightTip = new THREE.Vector3(yardLen * 0.48, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), skewYaw).add(yardGroup.position);
    return { yardGroup, leftTip, rightTip };
  };

  /**
   * Builds a tapered mast with iron bands, fighting top / crow's nest & shroud/ratline ladders
   */
  const buildMast = ({ z, baseY, height, baseR, topY, uHull, yards }) => {
    // Tapered mast timber
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 0.36, baseR, height, 12), warmTimberMat);
    mast.position.set(0, baseY + height * 0.5, z);
    mast.castShadow = true;
    hullGroup.add(mast);

    // Dark iron mast hoops
    for (let h = 1.6; h < height - 2.0; h += 2.6) {
      const frac = h / height;
      const r = lerp(baseR, baseR * 0.38, frac) + 0.025;
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(r, 0.032, 6, 12), ironMat);
      hoop.rotation.x = Math.PI * 0.5;
      hoop.position.set(0, baseY + h, z);
      hullGroup.add(hoop);
    }

    // Wooden Fighting Top / Crow's Nest Platform with Railing Stanchions!
    const nestW = baseR * 6.8;
    const nestD = baseR * 5.2;
    const nestPlat = new THREE.Mesh(new THREE.CylinderGeometry(nestW * 0.58, nestW * 0.45, 0.24, 10), darkTimberMat);
    nestPlat.scale.set(1.0, 1.0, nestD / nestW);
    nestPlat.position.set(0, topY, z);
    hullGroup.add(nestPlat);

    const nestRail = new THREE.Mesh(new THREE.TorusGeometry(nestW * 0.54, 0.045, 6, 14), goldMat);
    nestRail.rotation.x = Math.PI * 0.5;
    nestRail.scale.set(1.0, nestD / nestW, 1.0);
    nestRail.position.set(0, topY + 0.68, z);
    hullGroup.add(nestRail);

    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.66, 5), darkTimberMat);
      st.position.set(Math.cos(a) * nestW * 0.52, topY + 0.34, z + Math.sin(a) * nestD * 0.52);
      hullGroup.add(st);
    }

    // Upper Crosstrees
    const crossY = topY + (baseY + height - topY) * 0.55;
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(nestW * 0.72, 0.14, 0.22), darkTimberMat);
    crossBar.position.set(0, crossY, z);
    hullGroup.add(crossBar);

    // Port & Starboard Standing Shrouds + Horizontal Ratline Rope Ladders!
    for (const side of [-1, 1]) {
      const chainPoints = [];
      const topPoints = [];
      const shroudCount = 5;
      for (let s = 0; s < shroudCount; s++) {
        const uChain = clamp(uHull + (s - 2) * 0.028, 0.04, 0.94);
        const pChain = hullPoint(uChain, 0.94, side);
        pChain.x += side * 0.18;
        const pTop = new THREE.Vector3(side * 0.42, topY - 0.15, z + (s - 2) * 0.18);
        addLine(shroudVerts, pChain, pTop);
        chainPoints.push(pChain);
        topPoints.push(pTop);

        // Wooden Deadeye pulley block at hull chainplate
        const deadeye = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8), darkTimberMat);
        deadeye.rotation.z = Math.PI * 0.5;
        deadeye.position.copy(pChain);
        hullGroup.add(deadeye);

        // Upper topmast shrouds from crow's nest rim up to crosstrees
        if (s >= 1 && s <= 3) {
          const pNest = new THREE.Vector3(side * nestW * 0.48, topY + 0.1, z + (s - 2) * 0.32);
          const pCross = new THREE.Vector3(side * 0.22, crossY, z + (s - 2) * 0.1);
          addLine(shroudVerts, pNest, pCross);
        }
      }

      // Horizontal ratline ladder rungs across the lower shrouds!
      const rungs = 13;
      for (let r = 1; r < rungs; r++) {
        const frac = r / rungs;
        const pStart = new THREE.Vector3().lerpVectors(chainPoints[0], topPoints[0], frac);
        const pEnd = new THREE.Vector3().lerpVectors(chainPoints[shroudCount - 1], topPoints[shroudCount - 1], frac);
        addLine(ropeVerts, pStart, pEnd);
      }
    }

    // Build all Yards & Billowing Sails on this mast + Yardarm Lifts
    const mastPeak = new THREE.Vector3(0, baseY + height - 0.5, z);
    for (const yc of yards) {
      const { leftTip, rightTip } = addYardAndSail(0, yc.y, z, yc.w, yc.h, yc.mat, yc.yaw ?? 0.15);
      const liftAnchor = new THREE.Vector3(0, Math.min(baseY + height - 0.6, yc.y + yc.h * 0.55), z);
      addLine(ropeVerts, leftTip, liftAnchor);
      addLine(ropeVerts, rightTip, liftAnchor);
    }

    return { mastPeak, topPoint: new THREE.Vector3(0, topY, z), crossPoint: new THREE.Vector3(0, crossY, z) };
  };

  // --- FOREMAST (3 Lush Full-Bellied Square Sails braced to catch the golden wind!) ---
  const foreMast = buildMast({
    z: -5.85,
    baseY: 2.0,
    height: 19.2,
    baseR: 0.42,
    topY: 11.4,
    uHull: 0.74,
    yards: [
      { y: 10.0, w: 9.6, h: 5.4, mat: sailMatStriped, yaw: -0.26 },
      { y: 15.4, w: 7.6, h: 4.4, mat: sailMatStriped, yaw: -0.24 },
      { y: 19.2, w: 5.3, h: 3.1, mat: sailMatStriped, yaw: -0.22 },
    ],
  });

  // --- MAINMAST (3 Towering Square Sails — Main Course bears the Skull & Cutlasses!) ---
  const mainMast = buildMast({
    z: -0.25,
    baseY: 1.9,
    height: 23.2,
    baseR: 0.50,
    topY: 13.0,
    uHull: 0.50,
    yards: [
      { y: 11.5, w: 11.6, h: 6.3, mat: sailMatSkull,   yaw: -0.26 },
      { y: 17.8, w: 9.2,  h: 5.2, mat: sailMatStriped, yaw: -0.24 },
      { y: 22.4, w: 6.4,  h: 3.6, mat: sailMatStriped, yaw: -0.22 },
    ],
  });

  // --- MIZZENMAST (Topsail + Classic Gaff-Rigged Spanker Sail!) ---
  const mizzenMast = buildMast({
    z: 6.1,
    baseY: 3.6,
    height: 15.8,
    baseR: 0.36,
    topY: 11.8,
    uHull: 0.22,
    yards: [
      { y: 15.0, w: 6.2, h: 3.6, mat: sailMatStriped, yaw: -0.24 },
      { y: 18.0, w: 4.4, h: 2.4, mat: sailMatStriped, yaw: -0.22 },
    ],
  });

  // Gaff-Rigged Mizzen Spanker Boom, Gaff Spar & Sweeping Fore-and-Aft Sail!
  const spankerGroup = new THREE.Group();
  spankerGroup.position.set(0, 6.1, 6.35);
  spankerGroup.rotation.y = -0.24; // Angled slightly off centerline to catch the golden wind!
  const spankerBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.6, 8), warmTimberMat);
  spankerBoom.rotation.x = Math.PI * 0.5;
  spankerBoom.position.set(0, 0.1, 3.3);
  spankerGroup.add(spankerBoom);

  const spankerGaff = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 5.2, 8), warmTimberMat);
  spankerGaff.rotation.x = Math.PI * 0.38;
  spankerGaff.position.set(0, 4.9, 2.45);
  spankerGroup.add(spankerGaff);

  const spankerGeo = new THREE.PlaneGeometry(5.5, 4.6, 12, 10);
  const spPos = spankerGeo.attributes.position;
  for (let i = 0; i < spPos.count; i++) {
    const x = spPos.getX(i); // -2.75..+2.75 -> maps along aft Z
    const y = spPos.getY(i);
    const tAft = (x + 2.75) / 5.5;
    if (y > 0) {
      spPos.setY(i, y + tAft * 1.45); // Gaff upward angle!
    }
  }
  spankerGeo.computeVertexNormals();
  const spankerSail = new THREE.Mesh(spankerGeo, sailMatStriped);
  spankerSail.rotation.y = Math.PI * 0.5;
  spankerSail.position.set(0, 2.55, 2.85);
  spankerGroup.add(spankerSail);
  hullGroup.add(spankerGroup);

  // --- RAKED BOWSPRIT, JIBBOOM & 2 GOLDEN BACKLIT TRIANGULAR JIB SAILS! ---
  const bowspritBase = new THREE.Vector3(0, 3.85, -10.8);
  const bowspritTip = new THREE.Vector3(0, 8.2, -21.2);
  const bowspritVec = new THREE.Vector3().subVectors(bowspritTip, bowspritBase);
  const bowspritLen = bowspritVec.length();
  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.34, bowspritLen, 10), warmTimberMat);
  bowsprit.position.copy(bowspritBase).addScaledVector(bowspritVec, 0.5);
  bowsprit.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bowspritVec.clone().normalize());
  bowsprit.castShadow = true;
  hullGroup.add(bowsprit);

  // Spritsail cross-yard underneath bowsprit
  const spritYard = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.6, 8), warmTimberMat);
  spritYard.rotation.z = Math.PI * 0.5;
  spritYard.position.set(0, 5.4, -15.2);
  hullGroup.add(spritYard);

  // Helper to build a dramatic curved triangular Jib or Staysail between 3 3D anchor points!
  const addTriangularSail = (pTop, pFwd, pAft, billowSign = 1.0) => {
    const segs = 10;
    const pos = [];
    const uv = [];
    const idx = [];
    for (let i = 0; i <= segs; i++) {
      const v = i / segs;
      for (let j = 0; j <= segs - i; j++) {
        const u = segs - i === 0 ? 0 : j / (segs - i);
        // Barycentric interpolation across triangle
        const wTop = v;
        const wFwd = (1 - v) * (1 - u);
        const wAft = (1 - v) * u;
        const p = new THREE.Vector3()
          .addScaledVector(pTop, wTop)
          .addScaledVector(pFwd, wFwd)
          .addScaledVector(pAft, wAft);
        // Gentle natural wind-belly puff
        const puff = Math.sin(wTop * Math.PI) * Math.sin(wFwd * Math.PI) * Math.sin(wAft * Math.PI);
        p.x += billowSign * puff * 1.45;
        pos.push(p.x, p.y, p.z);
        uv.push(u, v);
      }
    }
    let rowStart = 0;
    for (let i = 0; i < segs; i++) {
      const rowLen = segs - i + 1;
      const nextStart = rowStart + rowLen;
      for (let j = 0; j < rowLen - 1; j++) {
        const a = rowStart + j;
        const b = rowStart + j + 1;
        const c = nextStart + j;
        idx.push(a, b, c);
        if (j < rowLen - 2) {
          const d = nextStart + j + 1;
          idx.push(b, d, c);
        }
      }
      rowStart = nextStart;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, sailMatJib);
    m.castShadow = true;
    hullGroup.add(m);

    // Stay rope along leading edge!
    addLine(ropeVerts, pTop, pFwd);
    return m;
  };

  // Outer Flying Jib & Inner Jib (iconic blazing golden triangles at the prow!)
  addTriangularSail(
    new THREE.Vector3(0, 18.6, -5.85),
    new THREE.Vector3(0, 8.0, -20.8),
    new THREE.Vector3(0.45, 7.2, -13.2),
    1.1
  );
  addTriangularSail(
    new THREE.Vector3(0, 14.8, -5.85),
    new THREE.Vector3(0, 6.2, -16.8),
    new THREE.Vector3(0.35, 5.2, -9.8),
    0.95
  );
  // 2 Inter-Mast Staysails (between Fore-Main and Main-Mizzen!)
  addTriangularSail(
    new THREE.Vector3(0, 20.6, -0.25),
    new THREE.Vector3(0, 12.2, -5.75),
    new THREE.Vector3(0.35, 11.4, -1.2),
    0.75
  );
  addTriangularSail(
    new THREE.Vector3(0, 16.5, 6.1),
    new THREE.Vector3(0, 10.6, 0.0),
    new THREE.Vector3(0.32, 9.6, 5.2),
    0.65
  );

  // Standing Forestays, Backstays, Bobstay & Mast-to-Mast Stays!
  addLine(shroudVerts, foreMast.mastPeak, bowspritTip);
  addLine(shroudVerts, foreMast.topPoint, new THREE.Vector3(0, 5.4, -14.8));
  addLine(shroudVerts, mainMast.mastPeak, foreMast.topPoint);
  addLine(shroudVerts, mainMast.topPoint, new THREE.Vector3(0, 4.2, -6.2));
  addLine(shroudVerts, mizzenMast.mastPeak, mainMast.topPoint);
  addLine(shroudVerts, mizzenMast.topPoint, new THREE.Vector3(0, 3.4, 0.1));
  // Heavy Bobstay under bowsprit to cutwater prow
  addLine(shroudVerts, new THREE.Vector3(0, 1.5, -12.1), new THREE.Vector3(0, 5.8, -16.0));
  addLine(shroudVerts, new THREE.Vector3(0, 1.8, -12.0), bowspritTip);
  // Sweeping Backstays to aft bulwarks
  for (const side of [-1, 1]) {
    addLine(ropeVerts, mainMast.mastPeak, hullPoint(0.26, 0.96, side));
    addLine(ropeVerts, foreMast.mastPeak, hullPoint(0.56, 0.96, side));
    addLine(ropeVerts, mizzenMast.mastPeak, hullPoint(0.05, 0.96, side));
  }

  // Commit all batched rigging ropes (2 ultra-fast draw calls!)
  const ropeGeo = new THREE.BufferGeometry();
  ropeGeo.setAttribute('position', new THREE.Float32BufferAttribute(ropeVerts, 3));
  hullGroup.add(new THREE.LineSegments(ropeGeo, ropeMat));

  const shroudGeo = new THREE.BufferGeometry();
  shroudGeo.setAttribute('position', new THREE.Float32BufferAttribute(shroudVerts, 3));
  hullGroup.add(new THREE.LineSegments(shroudGeo, shroudMat));

  // ==========================================================================
  // 7. ANIMATED CLOTH FLAGS (JOLLY ROGER + CRIMSON PENNANT + STERN ENSIGN)
  // ==========================================================================
  const jollyMat = createFlagMaterial(textures.jollyRoger, sharedUniforms);
  const pennantMat = createFlagMaterial(textures.pennant, sharedUniforms);

  const makeFlagMesh = (w, h, mat, pos, rotY = -Math.PI * 0.5) => {
    const fg = new THREE.PlaneGeometry(w, h, 18, 6);
    fg.translate(w * 0.5, 0, 0); // Pin left edge (u=0) to mast truck!
    const mesh = new THREE.Mesh(fg, mat);
    mesh.position.copy(pos);
    mesh.rotation.y = rotY;
    hullGroup.add(mesh);
    return mesh;
  };

  // Large iconic Jolly Roger flying proudly atop the Mainmast!
  makeFlagMesh(3.4, 2.25, jollyMat, new THREE.Vector3(0, 23.9, -0.25), -Math.PI * 0.45);
  // Long dramatic Crimson Swallowtail Pennant atop Foremast!
  makeFlagMesh(4.6, 1.05, pennantMat, new THREE.Vector3(0, 20.4, -5.85), -Math.PI * 0.44);
  // Mizzen Red Pennant
  makeFlagMesh(2.8, 0.72, pennantMat, new THREE.Vector3(0, 18.7, 6.1), -Math.PI * 0.44);

  // Angled Stern Flagstaff + Crimson Ensign
  const ensignStaff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 4.4, 6), warmTimberMat);
  ensignStaff.position.set(0, 7.2, 12.6);
  ensignStaff.rotation.x = 0.42;
  hullGroup.add(ensignStaff);
  makeFlagMesh(2.5, 1.55, jollyMat, new THREE.Vector3(0, 8.4, 13.32), -Math.PI * 0.48);

  // ==========================================================================
  // UPDATE FUNCTION (FLICKERING LANTERNS, CREW SWAY, HELM & RUDDER)
  // ==========================================================================
  function updateShip(time, sailTrim, steerAngle, moodPreset, lightning) {
    sharedUniforms.uTime.value = time;
    sharedUniforms.uSailTrim.value = sailTrim;
    sharedUniforms.uSunDir.value.copy(moodPreset.sunDir);
    sharedUniforms.uSunColor.value.copy(moodPreset.sunColor);
    sharedUniforms.uAmbientColor.value.copy(moodPreset.hemiSky);
    sharedUniforms.uLanternBoost.value = moodPreset.lanternBoost;
    sharedUniforms.uLightning.value = lightning;

    cabinWinMat.emissiveIntensity = (1.02 + Math.sin(time * 5.7) * 0.12) * moodPreset.lanternBoost;

    // Flicker warm stern & deck lantern point lights
    for (const ll of lanternLights) {
      const flick = 0.88 + Math.sin(time * 8.3 + ll.phase) * 0.08 + Math.sin(time * 17.1 + ll.phase * 2.1) * 0.06;
      ll.light.intensity = ll.base * flick * moodPreset.lanternBoost;
    }

    // Visually spin Ship's Wheel & pivot Stern Rudder as user steers!
    helmWheel.rotation.z = -steerAngle * 3.8;
    rudderPivot.rotation.y = steerAngle * 0.65;

    // Subtle organic crew balance sway
    for (const cm of crewMembers) {
      cm.mesh.rotation.z = Math.sin(time * 1.8 + cm.phase) * 0.045;
    }
  }

  return {
    root,
    hullGroup,
    cannonMuzzles,
    helmWheel,
    rudderPivot,
    updateShip,
  };
}
