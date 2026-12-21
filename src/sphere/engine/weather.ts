import * as THREE from 'three';
import { CameraMode, WeatherConfig } from './types';

export interface WeatherUpdateContext {
  dt: number;
  elapsed: number;
  planetRadius: number;
  cameraMode: CameraMode;
  cameraPos: THREE.Vector3;
  fpPosDir: THREE.Vector3;
  fpForward: THREE.Vector3;
  fpRight: THREE.Vector3;
  fpGroundR: number;
  isSoftwareGl: boolean;
  /** Optional RTS camera surface focus frame for dense local rain/snow over the playable view. */
  rtsLocalFocusDir?: THREE.Vector3;
  rtsLocalRight?: THREE.Vector3;
  rtsLocalForward?: THREE.Vector3;
  rtsLocalGroundR?: number;
  rtsLocalSpan?: number;
  rtsLocalHeight?: number;
}

/**
 * Lightweight, GPU-driven spherical weather engine:
 * - Rain streaks (single LineSegments draw call, dual Orbit + First-Person shader)
 * - Snowflakes (single Points draw call, dual Orbit + First-Person shader)
 * - Thunder (3D forked lightning bolts, flash PointLight, and procedural Web Audio rumble)
 */
export class SphericalWeatherSystem {
  public readonly group = new THREE.Group();

  private config: WeatherConfig = { rain: false, thunder: false, snow: false };
  private planetRadius: number;

  // Rain
  private rainLines: THREE.LineSegments;
  private rainMat: THREE.ShaderMaterial;
  private rainOpacity = 0;

  // Snow
  private snowPoints: THREE.Points;
  private snowMat: THREE.ShaderMaterial;
  private snowOpacity = 0;

  // Thunder & Lightning
  private boltLines: THREE.LineSegments;
  private boltMat: THREE.LineBasicMaterial;
  private boltPositions: Float32Array;
  private boltLight: THREE.PointLight;
  private lightningFlash = 0;
  private strikeActiveTime = 0;
  private strikeDuration = 0.42;
  private nextStrikeTimer = 0.4;
  private audioCtx: AudioContext | null = null;
  private soundEnabled = true;

  // Storm cloud decks + ground haze (rain only)
  private stormCloudGroup = new THREE.Group();
  private stormCloudMat: THREE.MeshStandardMaterial;
  private stormPuffGeo: THREE.IcosahedronGeometry;
  private stormClusters: Array<{
    group: THREE.Group;
    offset: THREE.Vector3;
    spread: number;
    drift: number;
    phase: number;
  }> = [];
  private hazeMesh: THREE.Mesh;
  private hazeMat: THREE.ShaderMaterial;

  // Reusable scratch vectors & colors (zero per-frame GC)
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _v3 = new THREE.Vector3();
  private _v4 = new THREE.Vector3();
  private _q = new THREE.Quaternion();
  private _tanA = new THREE.Vector3();
  private _tanB = new THREE.Vector3();
  private _up = new THREE.Vector3(0, 1, 0);
  private _fallbackAxis = new THREE.Vector3(1, 0, 0);
  private readonly _rainBaseColor = new THREE.Color('#c8e6ff');
  private readonly _snowBaseColor = new THREE.Color('#ffffff');

  constructor(planetRadius: number, isSoftwareGl: boolean) {
    this.planetRadius = planetRadius;
    this.group.name = 'SphericalWeatherSystem';

    // 1. Rain Streak Geometry & Shader
    const rainCount = isSoftwareGl ? 650 : 1700;
    const rainGeo = this.createRainGeometry(rainCount);
    this.rainMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRadius: { value: planetRadius },
        uOpacity: { value: 0 },
        uLocalMode: { value: 0 },
        uLocalSpan: { value: 46.0 },
        uLocalHeight: { value: 30.0 },
        uPlayerPos: { value: new THREE.Vector3(0, planetRadius, 0) },
        uPlayerUp: { value: new THREE.Vector3(0, 1, 0) },
        uPlayerRight: { value: new THREE.Vector3(1, 0, 0) },
        uPlayerFwd: { value: new THREE.Vector3(0, 0, -1) },
        uColor: { value: new THREE.Color('#c8e4ff') },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aDir;
        attribute vec3 aLocalOff;
        attribute float aPhase;
        attribute float aSpeed;
        attribute float aEnd;

        uniform float uTime;
        uniform float uRadius;
        uniform float uLocalMode;
        uniform float uLocalSpan;
        uniform float uLocalHeight;
        uniform vec3 uPlayerPos;
        uniform vec3 uPlayerUp;
        uniform vec3 uPlayerRight;
        uniform vec3 uPlayerFwd;

        varying float vAlpha;

        void main() {
          float fall = fract(aPhase + uTime * aSpeed);
          float edgeFade = smoothstep(0.0, 0.14, fall) * smoothstep(1.0, 0.84, fall);
          vAlpha = edgeFade * mix(0.88, 0.25, aEnd);

          vec3 wp;
          if (uLocalMode < 0.5) {
            // Global orbital shell falling radially onto the sphere
            float bandH = max(24.0, uRadius * 0.21);
            float streakLen = max(2.2, uRadius * 0.017);
            float alt = (1.0 - fall) * bandH + 1.2 + aEnd * streakLen;
            vec3 tanWind = normalize(cross(abs(aDir.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), aDir));
            wp = aDir * (uRadius + alt) + tanWind * (aEnd * streakLen * 0.22);
          } else {
            // Dense local rain curtain aligned with planet-normal gravity
            float streakLen = mix(1.65, 2.75, clamp((uLocalSpan - 46.0) / 70.0, 0.0, 1.0));
            float h = (1.0 - fall) * uLocalHeight - 3.0 + aEnd * streakLen;
            vec3 off = uPlayerRight * (aLocalOff.x * uLocalSpan)
                     + uPlayerFwd * (aLocalOff.z * uLocalSpan)
                     + uPlayerUp * h
                     + uPlayerRight * (aEnd * streakLen * 0.22);
            wp = uPlayerPos + off;
          }

          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying float vAlpha;

        void main() {
          float a = vAlpha * uOpacity;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.rainLines.renderOrder = 10;
    this.group.add(this.rainLines);

    // 2. Snowfall Points Geometry & Shader
    const snowCount = isSoftwareGl ? 750 : 2200;
    const snowGeo = this.createSnowGeometry(snowCount);
    this.snowMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRadius: { value: planetRadius },
        uOpacity: { value: 0 },
        uLocalMode: { value: 0 },
        uLocalSpan: { value: 42.0 },
        uLocalHeight: { value: 28.0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uPlayerPos: { value: new THREE.Vector3(0, planetRadius, 0) },
        uPlayerUp: { value: new THREE.Vector3(0, 1, 0) },
        uPlayerRight: { value: new THREE.Vector3(1, 0, 0) },
        uPlayerFwd: { value: new THREE.Vector3(0, 0, -1) },
        uColor: { value: new THREE.Color('#b8c8d8') },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 aDir;
        attribute vec3 aLocalOff;
        attribute float aPhase;
        attribute float aSpeed;
        attribute float aSize;

        uniform float uTime;
        uniform float uRadius;
        uniform float uLocalMode;
        uniform float uLocalSpan;
        uniform float uLocalHeight;
        uniform float uPixelRatio;
        uniform vec3 uPlayerPos;
        uniform vec3 uPlayerUp;
        uniform vec3 uPlayerRight;
        uniform vec3 uPlayerFwd;

        varying float vAlpha;

        void main() {
          float fall = fract(aPhase + uTime * aSpeed);
          vAlpha = smoothstep(0.0, 0.16, fall) * smoothstep(1.0, 0.80, fall);

          float flutterA = sin(uTime * 1.65 + aPhase * 38.0);
          float flutterB = cos(uTime * 1.25 + aPhase * 27.0);

          vec3 wp;
          float basePtSize;
          if (uLocalMode < 0.5) {
            float bandH = max(24.0, uRadius * 0.22);
            float alt = (1.0 - fall) * bandH + 1.5;
            vec3 t1 = normalize(cross(abs(aDir.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), aDir));
            vec3 t2 = cross(aDir, t1);
            wp = aDir * (uRadius + alt) + (t1 * flutterA + t2 * flutterB) * (uRadius * 0.015);
            basePtSize = aSize * 3.6;
          } else {
            float h = (1.0 - fall) * uLocalHeight - 2.5;
            float drift = mix(1.45, 2.55, clamp((uLocalSpan - 42.0) / 70.0, 0.0, 1.0));
            vec3 off = uPlayerRight * (aLocalOff.x * uLocalSpan + flutterA * drift)
                     + uPlayerFwd * (aLocalOff.z * uLocalSpan + flutterB * drift)
                     + uPlayerUp * h;
            wp = uPlayerPos + off;
            basePtSize = aSize * mix(4.4, 5.4, clamp((uLocalSpan - 42.0) / 70.0, 0.0, 1.0));
          }

          vec4 mv = viewMatrix * vec4(wp, 1.0);
          gl_Position = projectionMatrix * mv;
          float dist = max(6.0, -mv.z);
          gl_PointSize = clamp((basePtSize * uPixelRatio * 140.0) / dist, 1.8, 9.5);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying float vAlpha;

        void main() {
          vec2 c = gl_PointCoord - vec2(0.5);
          float r = length(c);
          if (r > 0.5) discard;
          float soft = smoothstep(0.5, 0.10, r);
          float a = soft * vAlpha * uOpacity;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    });
    this.snowPoints = new THREE.Points(snowGeo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.snowPoints.visible = false;
    this.snowPoints.renderOrder = 11;
    this.group.add(this.snowPoints);

    // 3. Forked 3D Lightning Bolt LineSegments (up to 48 segments = 96 vertices)
    const maxBoltSegs = 48;
    this.boltPositions = new Float32Array(maxBoltSegs * 2 * 3);
    const boltGeo = new THREE.BufferGeometry();
    boltGeo.setAttribute('position', new THREE.BufferAttribute(this.boltPositions, 3));
    boltGeo.setDrawRange(0, 0);
    this.boltMat = new THREE.LineBasicMaterial({
      color: '#e0f2ff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.boltLines = new THREE.LineSegments(boltGeo, this.boltMat);
    this.boltLines.frustumCulled = false;
    this.boltLines.visible = false;
    this.boltLines.renderOrder = 15;
    this.group.add(this.boltLines);

    // Localized lightning flash PointLight
    this.boltLight = new THREE.PointLight('#c7e2ff', 0, planetRadius * 2.2, 1.5);
    this.group.add(this.boltLight);

    // 4. Storm cloud decks — puffy clusters that hover just above the top of
    // the rain band over the active storm focus (RTS view / first-person
    // player / camera-facing hemisphere), drifting slowly around it.
    this.stormPuffGeo = new THREE.IcosahedronGeometry(1, 1);
    this.stormCloudMat = new THREE.MeshStandardMaterial({
      color: '#5d6b7d',
      emissive: new THREE.Color('#8fa8c4'),
      emissiveIntensity: 0.12,
      roughness: 1.0,
      metalness: 0.0,
      transparent: true,
      opacity: 0,
      flatShading: false,
      depthWrite: false,
    });
    this.stormCloudGroup.name = 'StormCloudDecks';
    this.stormCloudGroup.visible = false;

    let s2 = 424242;
    const srand = () => {
      s2 = (s2 * 1664525 + 1013904223) >>> 0;
      return s2 / 4294967296;
    };
    const clusterCount = isSoftwareGl ? 10 : 18;
    for (let i = 0; i < clusterCount; i++) {
      const cluster = new THREE.Group();
      const puffs = 4 + Math.floor(srand() * 3);
      const scaleBase = (6.5 + srand() * 6.5) * 1.4;
      for (let p = 0; p < puffs; p++) {
        const mesh = new THREE.Mesh(this.stormPuffGeo, this.stormCloudMat);
        const s = scaleBase * (0.5 + srand() * 0.6);
        mesh.scale.set(s * 1.55, s * 0.42, s * 1.0);
        mesh.position.set(
          (p - (puffs - 1) * 0.5) * scaleBase * 0.85,
          (srand() - 0.5) * scaleBase * 0.3,
          (srand() - 0.5) * scaleBase * 0.7,
        );
        cluster.add(mesh);
      }
      // Random unit offset from the storm focus axis
      const ox = srand() * 2 - 1;
      const oy = srand() * 2 - 1;
      const oz = srand() * 2 - 1;
      const olen = Math.max(0.001, Math.hypot(ox, oy, oz));
      this.stormClusters.push({
        group: cluster,
        offset: new THREE.Vector3(ox / olen, oy / olen, oz / olen),
        spread: 0.18 + srand() * 0.42,
        drift: (0.008 + srand() * 0.02) * (srand() > 0.4 ? 1 : -1),
        phase: srand() * Math.PI * 2,
      });
      this.stormCloudGroup.add(cluster);
    }
    this.group.add(this.stormCloudGroup);

    // 5. Low ground haze — a soft fresnel shell just above the terrain that
    // thickens while it rains, giving the storm a humid horizon veil.
    this.hazeMat = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 0 },
        uColor: { value: new THREE.Color('#b9c9d8') },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        varying vec3 vNormalW;
        varying vec3 vViewW;
        void main() {
          vDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewW = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform vec3 uColor;
        uniform float uTime;
        varying vec3 vDir;
        varying vec3 vNormalW;
        varying vec3 vViewW;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float vnoise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float n000 = hash(i);
          float n100 = hash(i + vec3(1.0, 0.0, 0.0));
          float n010 = hash(i + vec3(0.0, 1.0, 0.0));
          float n110 = hash(i + vec3(1.0, 1.0, 0.0));
          float n001 = hash(i + vec3(0.0, 0.0, 1.0));
          float n101 = hash(i + vec3(1.0, 0.0, 1.0));
          float n011 = hash(i + vec3(0.0, 1.0, 1.0));
          float n111 = hash(i + vec3(1.0, 1.0, 1.0));
          return mix(
            mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
            mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
            f.z
          );
        }

        void main() {
          // Fresnel rim: strongest looking across the horizon, faint overhead
          float fres = pow(1.0 - abs(dot(normalize(vViewW), normalize(vNormalW))), 1.7);
          // Two noise octaves -> large drifting billows with torn edges so the
          // haze reads as scattered mist, not a solid ring around the planet
          float n1 = vnoise(vDir * 2.6 + vec3(0.0, uTime * 0.02, 0.0));
          float n2 = vnoise(vDir * 6.5 + vec3(uTime * 0.012, 0.0, 0.0));
          float patch = smoothstep(0.30, 0.78, n1 * 0.72 + n2 * 0.28);
          float a = uOpacity * (0.05 + fres * 0.42) * patch;
          if (a < 0.004) discard;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    });
    const hazeGeo = new THREE.SphereGeometry(1, 48, 32);
    this.hazeMesh = new THREE.Mesh(hazeGeo, this.hazeMat);
    this.hazeMesh.name = 'StormHazeShell';
    this.hazeMesh.visible = false;
    this.hazeMesh.renderOrder = 4;
    this.hazeMesh.frustumCulled = false;
    this.group.add(this.hazeMesh);
  }

  private createRainGeometry(count: number): THREE.BufferGeometry {
    const verts = count * 2;
    const positions = new Float32Array(verts * 3);
    const dirs = new Float32Array(verts * 3);
    const localOffs = new Float32Array(verts * 3);
    const phases = new Float32Array(verts);
    const speeds = new Float32Array(verts);
    const ends = new Float32Array(verts);

    let s = 1337;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    for (let i = 0; i < count; i++) {
      // Uniform random direction on unit sphere
      const u = rand() * 2 - 1;
      const theta = rand() * Math.PI * 2;
      const rHoriz = Math.sqrt(Math.max(0, 1 - u * u));
      const dx = rHoriz * Math.cos(theta);
      const dy = u;
      const dz = rHoriz * Math.sin(theta);

      // Random disc point for local first-person rain curtain
      const lRad = Math.sqrt(rand());
      const lAng = rand() * Math.PI * 2;
      const lx = Math.cos(lAng) * lRad;
      const lz = Math.sin(lAng) * lRad;

      const phase = rand();
      const speed = 0.95 + rand() * 0.65;

      for (let e = 0; e < 2; e++) {
        const vi = i * 2 + e;
        dirs[vi * 3] = dx;
        dirs[vi * 3 + 1] = dy;
        dirs[vi * 3 + 2] = dz;

        localOffs[vi * 3] = lx;
        localOffs[vi * 3 + 1] = 0;
        localOffs[vi * 3 + 2] = lz;

        phases[vi] = phase;
        speeds[vi] = speed;
        ends[vi] = e;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aDir', new THREE.BufferAttribute(dirs, 3));
    geo.setAttribute('aLocalOff', new THREE.BufferAttribute(localOffs, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aEnd', new THREE.BufferAttribute(ends, 1));
    return geo;
  }

  private createSnowGeometry(count: number): THREE.BufferGeometry {
    const positions = new Float32Array(count * 3);
    const dirs = new Float32Array(count * 3);
    const localOffs = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const sizes = new Float32Array(count);

    let s = 90210;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    for (let i = 0; i < count; i++) {
      const u = rand() * 2 - 1;
      const theta = rand() * Math.PI * 2;
      const rHoriz = Math.sqrt(Math.max(0, 1 - u * u));
      dirs[i * 3] = rHoriz * Math.cos(theta);
      dirs[i * 3 + 1] = u;
      dirs[i * 3 + 2] = rHoriz * Math.sin(theta);

      const lRad = Math.sqrt(rand());
      const lAng = rand() * Math.PI * 2;
      localOffs[i * 3] = Math.cos(lAng) * lRad;
      localOffs[i * 3 + 1] = 0;
      localOffs[i * 3 + 2] = Math.sin(lAng) * lRad;

      phases[i] = rand();
      speeds[i] = 0.14 + rand() * 0.16;
      sizes[i] = 0.75 + rand() * 0.95;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aDir', new THREE.BufferAttribute(dirs, 3));
    geo.setAttribute('aLocalOff', new THREE.BufferAttribute(localOffs, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    return geo;
  }

  public setConfig(next: WeatherConfig): void {
    const thunderJustEnabled = next.thunder && !this.config.thunder;
    this.config = { ...next };
    if (thunderJustEnabled) {
      // Trigger a dramatic opening bolt shortly after enabling Thunder
      this.nextStrikeTimer = 0.25;
    }
    if (!next.thunder) {
      this.strikeActiveTime = 0;
      this.boltLines.visible = false;
      this.boltLight.intensity = 0;
    }
  }

  public getConfig(): WeatherConfig {
    return { ...this.config };
  }

  public setPlanetRadius(radius: number): void {
    this.planetRadius = radius;
    this.rainMat.uniforms.uRadius.value = radius;
    this.snowMat.uniforms.uRadius.value = radius;
    this.boltLight.distance = radius * 2.2;
  }

  public setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
  }

  public setTint(color: THREE.Color): void {
    (this.rainMat.uniforms.uColor.value as THREE.Color).copy(color).lerp(this._rainBaseColor, 0.55);
    (this.snowMat.uniforms.uColor.value as THREE.Color).copy(color).lerp(this._snowBaseColor, 0.65);
  }

  private playThunderSound(): void {
    if (!this.soundEnabled) return;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtor();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }

      const ctx = this.audioCtx;
      const now = ctx.currentTime;
      const duration = 2.6;
      const sampleRate = ctx.sampleRate;
      const len = Math.floor(sampleRate * duration);
      const buffer = ctx.createBuffer(1, len, sampleRate);
      const data = buffer.getChannelData(0);

      // Brown-noise thunder wave with an initial sharp crack followed by rolling rumble
      let last = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sampleRate;
        const white = Math.random() * 2 - 1;
        last = (last + 0.045 * white) / 1.045;
        const crack = t < 0.14 ? white * Math.exp(-t * 28) * 0.45 : 0;
        const rumbleEnv =
          Math.exp(-t * 1.15) * (0.68 + 0.32 * Math.sin(t * 11.5) * Math.sin(t * 4.2));
        data[i] = Math.max(-1, Math.min(1, last * 4.8 * rumbleEnv + crack));
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(85, now + duration);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.05);
    } catch {
      // Audio playback is optional if browser blocks autoplay
    }
  }

  private spawnLightningBolt(ctx: WeatherUpdateContext): void {
    const R = this.planetRadius;

    // Choose a camera-visible strike direction on the planet
    if (ctx.cameraMode === 'first-person') {
      // Strike ahead of the first-person walker so it flashes across the horizon
      const sideJitter = (Math.random() - 0.5) * 0.24;
      const fwdDist = (26 + Math.random() * 34) / R;
      this._v1
        .copy(ctx.fpPosDir)
        .addScaledVector(ctx.fpForward, fwdDist)
        .addScaledVector(ctx.fpRight, sideJitter)
        .normalize();
    } else if (ctx.rtsLocalFocusDir && ctx.rtsLocalRight && ctx.rtsLocalForward) {
      // Strike within the RTS camera's visible battlefield sky
      const spreadR = ((Math.random() - 0.5) * 2 * (ctx.rtsLocalSpan ?? 75) * 0.7) / R;
      const spreadF = ((Math.random() - 0.5) * 2 * (ctx.rtsLocalSpan ?? 75) * 0.7) / R;
      this._v1
        .copy(ctx.rtsLocalFocusDir)
        .addScaledVector(ctx.rtsLocalRight, spreadR)
        .addScaledVector(ctx.rtsLocalForward, spreadF)
        .normalize();
    } else {
      // Pick a point on the camera-facing hemisphere of the planet
      this._v1.copy(ctx.cameraPos).normalize();
      const refAxis = Math.abs(this._v1.y) < 0.9 ? this._up : this._fallbackAxis;
      this._tanA.crossVectors(refAxis, this._v1).normalize();
      this._tanB.crossVectors(this._v1, this._tanA).normalize();
      const spreadA = (Math.random() - 0.5) * 0.95;
      const spreadB = (Math.random() - 0.5) * 0.95;
      this._v1
        .addScaledVector(this._tanA, spreadA)
        .addScaledVector(this._tanB, spreadB)
        .normalize();
    }

    const refAxis = Math.abs(this._v1.y) < 0.9 ? this._up : this._fallbackAxis;
    this._tanA.crossVectors(refAxis, this._v1).normalize();
    this._tanB.crossVectors(this._v1, this._tanA).normalize();

    // Match the storm cloud deck altitude so bolts visibly strike out of cloud
    const cloudAlt =
      R + (Math.max(24, R * 0.21) + Math.max(2.2, R * 0.017) + 1.2) * 1.28;
    const groundAlt = R + 2.2;
    const mainSteps = 12;
    const jitterScale = Math.max(1.8, R * 0.017);

    let segIdx = 0;
    const pushSeg = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
      if (segIdx >= 48) return;
      const o = segIdx * 6;
      this.boltPositions[o] = ax;
      this.boltPositions[o + 1] = ay;
      this.boltPositions[o + 2] = az;
      this.boltPositions[o + 3] = bx;
      this.boltPositions[o + 4] = by;
      this.boltPositions[o + 5] = bz;
      segIdx++;
    };

    // Main jagged trunk from clouds to ground
    let prevX = this._v1.x * cloudAlt;
    let prevY = this._v1.y * cloudAlt;
    let prevZ = this._v1.z * cloudAlt;
    let offA = 0;
    let offB = 0;

    for (let i = 1; i <= mainSteps; i++) {
      const t = i / mainSteps;
      const alt = cloudAlt + (groundAlt - cloudAlt) * t;
      const taper = Math.sin(t * Math.PI);
      offA += (Math.random() - 0.5) * jitterScale * 1.45;
      offB += (Math.random() - 0.5) * jitterScale * 1.45;

      const nx =
        this._v1.x * alt + (this._tanA.x * offA + this._tanB.x * offB) * taper;
      const ny =
        this._v1.y * alt + (this._tanA.y * offA + this._tanB.y * offB) * taper;
      const nz =
        this._v1.z * alt + (this._tanA.z * offA + this._tanB.z * offB) * taper;

      pushSeg(prevX, prevY, prevZ, nx, ny, nz);

      // Fork 2–3 dramatic side branches mid-bolt
      if (i >= 3 && i <= 8 && Math.random() < 0.48) {
        let bx = nx;
        let by = ny;
        let bz = nz;
        const dirA = (Math.random() - 0.5) * 2.2;
        const dirB = (Math.random() - 0.5) * 2.2;
        for (let b = 1; b <= 3; b++) {
          const bAlt = alt - (cloudAlt - groundAlt) * (b * 0.085);
          const nextBx =
            bx +
            (this._tanA.x * dirA + this._tanB.x * dirB) * jitterScale * 0.65 -
            this._v1.x * ((alt - bAlt) * 0.55);
          const nextBy =
            by +
            (this._tanA.y * dirA + this._tanB.y * dirB) * jitterScale * 0.65 -
            this._v1.y * ((alt - bAlt) * 0.55);
          const nextBz =
            bz +
            (this._tanA.z * dirA + this._tanB.z * dirB) * jitterScale * 0.65 -
            this._v1.z * ((alt - bAlt) * 0.55);
          pushSeg(bx, by, bz, nextBx, nextBy, nextBz);
          bx = nextBx;
          by = nextBy;
          bz = nextBz;
        }
      }

      prevX = nx;
      prevY = ny;
      prevZ = nz;
    }

    const posAttr = this.boltLines.geometry.attributes.position as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
    this.boltLines.geometry.setDrawRange(0, segIdx * 2);
    this.boltLines.visible = true;

    // Place flash light mid-altitude above the strike impact point
    this.boltLight.position.copy(this._v1).multiplyScalar(R + Math.max(16, R * 0.13));

    this.strikeDuration = 0.34 + Math.random() * 0.24;
    this.strikeActiveTime = this.strikeDuration;
    this.playThunderSound();
  }

  /**
   * Advances rain, snow, and thunder animation.
   * Returns current lightning flash intensity (0..1) so sky/atmosphere/ocean can react in sync.
   */
  public update(ctx: WeatherUpdateContext): number {
    const { dt, elapsed, cameraMode } = ctx;
    const isFpLocal = cameraMode === 'first-person';
    const isRtsLocal =
      !isFpLocal &&
      Boolean(ctx.rtsLocalFocusDir && ctx.rtsLocalRight && ctx.rtsLocalForward);
    const isLocal = isFpLocal || isRtsLocal ? 1 : 0;

    let localUp = ctx.fpPosDir;
    let localRight = ctx.fpRight;
    let localFwd = ctx.fpForward;
    let localSpanRain = 46.0;
    let localHeightRain = 30.0;
    let localSpanSnow = 42.0;
    let localHeightSnow = 28.0;

    if (isFpLocal) {
      this._v2.copy(ctx.fpPosDir).multiplyScalar(ctx.fpGroundR + 2.5);
    } else if (isRtsLocal && ctx.rtsLocalFocusDir && ctx.rtsLocalRight && ctx.rtsLocalForward) {
      localUp = ctx.rtsLocalFocusDir;
      localRight = ctx.rtsLocalRight;
      localFwd = ctx.rtsLocalForward;
      const anchorR = ctx.rtsLocalGroundR ?? ctx.planetRadius;
      this._v2.copy(localUp).multiplyScalar(anchorR + 1.5);
      localSpanRain = ctx.rtsLocalSpan ?? 78.0;
      localHeightRain = ctx.rtsLocalHeight ?? 52.0;
      localSpanSnow = (ctx.rtsLocalSpan ?? 78.0) * 0.94;
      localHeightSnow = (ctx.rtsLocalHeight ?? 52.0) * 0.94;
    }

    // Rain fade & uniform updates
    const targetRain = this.config.rain
      ? isFpLocal
        ? 0.62
        : isRtsLocal
          ? 0.54
          : 0.44
      : 0;
    this.rainOpacity = THREE.MathUtils.damp(this.rainOpacity, targetRain, 2.2, dt);
    this.rainLines.visible = this.rainOpacity > 0.01;
    if (this.rainLines.visible) {
      this.rainMat.uniforms.uTime.value = elapsed;
      this.rainMat.uniforms.uOpacity.value = this.rainOpacity;
      this.rainMat.uniforms.uLocalMode.value = isLocal;
      this.rainMat.uniforms.uLocalSpan.value = localSpanRain;
      this.rainMat.uniforms.uLocalHeight.value = localHeightRain;
      if (isLocal > 0.5) {
        (this.rainMat.uniforms.uPlayerPos.value as THREE.Vector3).copy(this._v2);
        (this.rainMat.uniforms.uPlayerUp.value as THREE.Vector3).copy(localUp);
        (this.rainMat.uniforms.uPlayerRight.value as THREE.Vector3).copy(localRight);
        (this.rainMat.uniforms.uPlayerFwd.value as THREE.Vector3).copy(localFwd);
      }
    }

    // Snow fade & uniform updates
    const targetSnow = this.config.snow
      ? isFpLocal
        ? 0.88
        : isRtsLocal
          ? 0.84
          : 0.78
      : 0;
    this.snowOpacity = THREE.MathUtils.damp(this.snowOpacity, targetSnow, 1.8, dt);
    this.snowPoints.visible = this.snowOpacity > 0.01;
    if (this.snowPoints.visible) {
      this.snowMat.uniforms.uTime.value = elapsed;
      this.snowMat.uniforms.uOpacity.value = this.snowOpacity;
      this.snowMat.uniforms.uLocalMode.value = isLocal;
      this.snowMat.uniforms.uLocalSpan.value = localSpanSnow;
      this.snowMat.uniforms.uLocalHeight.value = localHeightSnow;
      if (isLocal > 0.5) {
        (this.snowMat.uniforms.uPlayerPos.value as THREE.Vector3).copy(this._v2);
        (this.snowMat.uniforms.uPlayerUp.value as THREE.Vector3).copy(localUp);
        (this.snowMat.uniforms.uPlayerRight.value as THREE.Vector3).copy(localRight);
        (this.snowMat.uniforms.uPlayerFwd.value as THREE.Vector3).copy(localFwd);
      }
    }

    // Thunder & multi-flicker lightning + distant rain-cloud sheet lightning
    if (this.config.thunder) {
      this.nextStrikeTimer -= dt;
      if (this.nextStrikeTimer <= 0) {
        this.spawnLightningBolt(ctx);
        this.nextStrikeTimer = 3.2 + Math.random() * 4.4;
      }
    } else if (this.config.rain) {
      this.nextStrikeTimer -= dt;
      if (this.nextStrikeTimer <= 0) {
        // Distant storm cloud illumination without close foreground bolt
        this.strikeDuration = 0.34 + Math.random() * 0.24;
        this.strikeActiveTime = this.strikeDuration;
        this.boltLines.visible = false;
        this.nextStrikeTimer = 5.4 + Math.random() * 7.2;
      }
    }

    if (this.strikeActiveTime > 0) {
      this.strikeActiveTime = Math.max(0, this.strikeActiveTime - dt);
      const progress = 1 - this.strikeActiveTime / Math.max(0.01, this.strikeDuration);
      // Classic double-pulse lightning flicker envelope
      const pulseA = Math.exp(-Math.pow((progress - 0.10) / 0.12, 2));
      const pulseB = Math.exp(-Math.pow((progress - 0.48) / 0.18, 2)) * 0.85;
      const flicker = Math.min(1, pulseA + pulseB);

      const isFullThunder = this.config.thunder;
      this.lightningFlash = isFullThunder ? flicker : flicker * 0.48;
      this.boltMat.opacity = isFullThunder ? flicker : 0;
      this.boltLight.intensity = isFullThunder
        ? flicker * (ctx.cameraMode === 'first-person' ? 95 : 190)
        : 0;
      this.boltLines.visible = isFullThunder && flicker > 0.05;
    } else {
      this.lightningFlash = THREE.MathUtils.damp(this.lightningFlash, 0, 14, dt);
      this.boltLight.intensity = this.config.thunder ? this.lightningFlash * 60 : 0;
      this.boltLines.visible = false;
    }

    // Storm cloud decks + ground haze: hover just above the top of the rain
    // band over the storm focus so precipitation visibly falls out of cloud.
    const stormAmount = this.rainOpacity;
    if (stormAmount > 0.015 && (this.config.rain || this.config.thunder)) {
      const R = ctx.planetRadius;
      const isLocalFocus = isLocal > 0.5;
      // Storm center: the local rain anchor (player/RTS focus), or the
      // camera-facing hemisphere for the global rain band.
      const focusDir = this._v1
        .copy(isLocalFocus ? localUp : ctx.cameraPos)
        .normalize();
      // Rain tops out ~uLocalHeight above the local anchor (plus streak
      // length), and ~bandH + streakLen in the global shell — park the cloud
      // deck just above that so streaks visibly fall out of the cloud base.
      const cloudAlt = isLocalFocus
        ? R + localHeightRain * 1.22 + 5
        : R + (Math.max(24, R * 0.21) + Math.max(2.2, R * 0.017) + 1.2) * 1.28;
      const hazeAlt = isLocalFocus ? R + localHeightRain * 0.32 : R + 6 + R * 0.05;

      this.stormCloudGroup.visible = true;
      this.stormCloudMat.opacity = Math.min(0.9, stormAmount * 1.9);
      this.stormCloudMat.emissiveIntensity = 0.12 + this.lightningFlash * 1.2;

      this.hazeMesh.visible = true;
      this.hazeMesh.scale.setScalar(hazeAlt);
      this.hazeMat.uniforms.uOpacity.value = stormAmount * 0.45;
      this.hazeMat.uniforms.uTime.value = elapsed;

      const cloudUp = this._v3.copy(focusDir);
      for (const cl of this.stormClusters) {
        this._q.setFromAxisAngle(cloudUp, elapsed * cl.drift + cl.phase);
        const off = this._v4.copy(cl.offset).applyQuaternion(this._q).multiplyScalar(cl.spread);
        const dir = this._v2.copy(focusDir).add(off).normalize();
        cl.group.position.copy(dir).multiplyScalar(cloudAlt);
        cl.group.quaternion.setFromUnitVectors(this._up, dir);
      }
    } else {
      this.stormCloudGroup.visible = false;
      this.hazeMesh.visible = false;
    }

    return this.lightningFlash;
  }

  public dispose(): void {
    this.rainLines.geometry.dispose();
    this.rainMat.dispose();
    this.snowPoints.geometry.dispose();
    this.snowMat.dispose();
    this.boltLines.geometry.dispose();
    this.boltMat.dispose();
    this.stormPuffGeo.dispose();
    this.stormCloudMat.dispose();
    this.hazeMesh.geometry.dispose();
    this.hazeMat.dispose();
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
