/**
 * Spherical planet terrain, ocean, atmosphere, and space sky shaders.
 *
 * Portions of the procedural ground materials (rock plates & cracks, wind-rippled
 * sand, pebbles, tapered grass blades, snow drifts, distance-attenuated surface
 * relief, wet-shore darkening/gloss), ocean optics (Gerstner swells with Jacobian
 * crest folding, drifting wind gusts, dual-layer ridged caustics, Beer-Lambert
 * depth absorption, laced swash & surf foam, GGX sun glints, and backlit wave
 * crest subsurface scattering), and distance atmospheric haze are adapted from
 * flamacore/poptb-hd (MIT License, Copyright (c) 2026 flamacore).
 */
import * as THREE from 'three';

export interface TerrainShaderUniforms {
  uRockTex: { value: THREE.Texture };
  uGrassTex: { value: THREE.Texture };
  uNoiseTex: { value: THREE.Texture };
  uOctHeightTex: { value: THREE.DataTexture };
  uTexSize: { value: number };
  uPlanetRadius: { value: number };
  uHeightScale: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSnowCover: { value: number };
  uRainWetness: { value: number };
  uHazeColor: { value: THREE.Color };
  uHazeStrength: { value: number };
  uHdReliefScale: { value: number };
  uRayShadowStrength: { value: number };
  uContactAoStrength: { value: number };
  uBounceLightStrength: { value: number };
}

export interface OceanShaderUniforms {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uOctHeightTex: { value: THREE.DataTexture };
  uNoiseTex: { value: THREE.Texture };
  uTexSize: { value: number };
  uWaveStrength: { value: number };
  uSunColor: { value: THREE.Color };
  uSkyReflectColor: { value: THREE.Color };
  uDeepTint: { value: THREE.Color };
  uAmbientLight: { value: number };
  uLightningFlash: { value: number };
  uHazeColor: { value: THREE.Color };
  uHazeStrength: { value: number };
}

export interface AtmosphereShaderUniforms {
  uSunDir: { value: THREE.Vector3 };
  uDayGlow: { value: THREE.Color };
  uHorizonGlow: { value: THREE.Color };
  uNightGlow: { value: THREE.Color };
  uIntensity: { value: number };
  uLightningFlash: { value: number };
}

export interface SkyShaderUniforms {
  uSunDir: { value: THREE.Vector3 };
  uZenithColor: { value: THREE.Color };
  uHorizonColor: { value: THREE.Color };
  uSunColor: { value: THREE.Color };
  uSunGlow: { value: number };
  uStarBoost: { value: number };
  uLightningFlash: { value: number };
}

const FALLBACK_OCT_TEX = new THREE.DataTexture(
  new Uint8Array([74, 170, 0, 255]),
  1,
  1,
  THREE.RGBAFormat,
  THREE.UnsignedByteType,
);
FALLBACK_OCT_TEX.needsUpdate = true;

export function createTerrainMaterial(
  rockTex: THREE.Texture,
  grassTex: THREE.Texture,
  noiseTex: THREE.Texture,
  planetRadius: number,
  heightScale: number,
  sunDir: THREE.Vector3,
  octHeightTex?: THREE.DataTexture,
  texSize = 256
): { material: THREE.MeshStandardMaterial; uniforms: TerrainShaderUniforms } {
  const uniforms: TerrainShaderUniforms = {
    uRockTex: { value: rockTex },
    uGrassTex: { value: grassTex },
    uNoiseTex: { value: noiseTex },
    uOctHeightTex: { value: octHeightTex ?? FALLBACK_OCT_TEX },
    uTexSize: { value: octHeightTex ? texSize : 1 },
    uPlanetRadius: { value: planetRadius },
    uHeightScale: { value: heightScale },
    uSunDir: { value: sunDir.clone().normalize() },
    uSunColor: { value: new THREE.Color('#fff2d6') },
    uSnowCover: { value: 0 },
    uRainWetness: { value: 0 },
    uHazeColor: { value: new THREE.Color('#6db8eb') },
    uHazeStrength: { value: 0.26 },
    uHdReliefScale: { value: 1.0 },
    uRayShadowStrength: { value: octHeightTex ? 1.0 : 0.0 },
    uContactAoStrength: { value: octHeightTex ? 1.0 : 0.0 },
    uBounceLightStrength: { value: 1.0 },
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.0,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRockTex = uniforms.uRockTex;
    shader.uniforms.uGrassTex = uniforms.uGrassTex;
    shader.uniforms.uNoiseTex = uniforms.uNoiseTex;
    shader.uniforms.uOctHeightTex = uniforms.uOctHeightTex;
    shader.uniforms.uTexSize = uniforms.uTexSize;
    shader.uniforms.uPlanetRadius = uniforms.uPlanetRadius;
    shader.uniforms.uHeightScale = uniforms.uHeightScale;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uSunColor = uniforms.uSunColor;
    shader.uniforms.uSnowCover = uniforms.uSnowCover;
    shader.uniforms.uRainWetness = uniforms.uRainWetness;
    shader.uniforms.uHazeColor = uniforms.uHazeColor;
    shader.uniforms.uHazeStrength = uniforms.uHazeStrength;
    shader.uniforms.uHdReliefScale = uniforms.uHdReliefScale;
    shader.uniforms.uRayShadowStrength = uniforms.uRayShadowStrength;
    shader.uniforms.uContactAoStrength = uniforms.uContactAoStrength;
    shader.uniforms.uBounceLightStrength = uniforms.uBounceLightStrength;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aPath;
        attribute float aConcavity;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vPath;
        varying float vConcavity;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        vPath = aPath;
        vConcavity = aConcavity;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uRockTex;
        uniform sampler2D uGrassTex;
        uniform sampler2D uNoiseTex;
        uniform sampler2D uOctHeightTex;
        uniform float uTexSize;
        uniform float uPlanetRadius;
        uniform float uHeightScale;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSnowCover;
        uniform float uRainWetness;
        uniform vec3 uHazeColor;
        uniform float uHazeStrength;
        uniform float uHdReliefScale;
        uniform float uRayShadowStrength;
        uniform float uContactAoStrength;
        uniform float uBounceLightStrength;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vPath;
        varying float vConcavity;

        vec2 dirToOctUVTerrain(vec3 d) {
          vec3 n = d / (abs(d.x) + abs(d.y) + abs(d.z));
          if (n.z < 0.0) {
            vec2 signNotZero = vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
            n.xy = (1.0 - abs(n.yx)) * signNotZero;
          }
          return n.xy * 0.5 + 0.5;
        }

        float decodeHeightTerrain(vec4 rg) {
          float norm = (rg.r * 255.0 * 256.0 + rg.g * 255.0) / 65535.0;
          return norm * 1200.0 - 350.0;
        }

        float sampleOctHeightTerrain(vec3 dir) {
          vec2 uv = clamp(dirToOctUVTerrain(dir), 0.001, 0.999);
          vec2 f = uv * (uTexSize - 1.0);
          vec2 i0 = floor(f);
          vec2 t = fract(f);
          vec2 inv = vec2(1.0 / uTexSize);
          float h00 = decodeHeightTerrain(texture2D(uOctHeightTex, (i0 + vec2(0.5, 0.5)) * inv));
          float h10 = decodeHeightTerrain(texture2D(uOctHeightTex, (i0 + vec2(1.5, 0.5)) * inv));
          float h01 = decodeHeightTerrain(texture2D(uOctHeightTex, (i0 + vec2(0.5, 1.5)) * inv));
          float h11 = decodeHeightTerrain(texture2D(uOctHeightTex, (i0 + vec2(1.5, 1.5)) * inv));
          return mix(mix(h00, h10, t.x), mix(h01, h11, t.x), t.y);
        }

        vec3 sampleTriplanar(sampler2D tex, vec3 pos, vec3 nrm, float scale) {
          vec3 w = pow(abs(nrm), vec3(4.5));
          w /= max(0.0001, w.x + w.y + w.z);
          vec3 cx = texture2D(tex, pos.zy * scale).rgb;
          vec3 cy = texture2D(tex, pos.xz * scale).rgb;
          vec3 cz = texture2D(tex, pos.xy * scale).rgb;
          return cx * w.x + cy * w.y + cz * w.z;
        }

        // Fast integer-free 2D hashes (adapted from flamacore/poptb-hd)
        float hdHash12(vec2 p) {
          vec3 q = fract(vec3(p.xyx) * 0.1031);
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }

        vec2 hdHash22(vec2 p) {
          vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
          q += dot(q, q.yzx + 33.33);
          return fract((q.xx + q.yz) * q.zy);
        }

        float hdVNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hdHash12(i);
          float b = hdHash12(i + vec2(1.0, 0.0));
          float c = hdHash12(i + vec2(0.0, 1.0));
          float d = hdHash12(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        // Voronoi cells: x = dist to nearest, y = dist to 2nd nearest, z = cell ID
        vec3 hdCells(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          float d1 = 8.0;
          float d2 = 8.0;
          float cid = 0.0;
          for (int y = -1; y <= 1; y++) {
            for (int x = -1; x <= 1; x++) {
              vec2 g = vec2(float(x), float(y));
              vec2 r = hdHash22(i + g);
              float d = length(g + r - f);
              if (d < d1) {
                d2 = d1;
                d1 = d;
                cid = hdHash12(i + g + vec2(0.5, 0.25));
              } else if (d < d2) {
                d2 = d;
              }
            }
          }
          return vec3(d1, d2, cid);
        }

        // Tapered grass blades from lattice sites (adapted from flamacore/poptb-hd)
        float hdBlades(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          float h = 0.0;
          for (int y = -1; y <= 1; y++) {
            for (int x = -1; x <= 1; x++) {
              vec2 g = vec2(float(x), float(y));
              vec2 r = hdHash22(i + g);
              float ang = r.x * 6.2831853;
              float len = 0.55 + 0.45 * r.y;
              vec2 q = f - g - r;
              vec2 bdir = vec2(cos(ang), sin(ang));
              float u = dot(q, bdir) / len;
              float v = abs(dot(q, vec2(-bdir.y, bdir.x)));
              float w = 0.145 * (1.0 - u);
              if (u > 0.0 && u < 1.0 && v < w) {
                h = max(h, (1.0 - v / w) * (0.4 + 0.6 * u));
              }
            }
          }
          return h;
        }

        // Distance anti-aliasing fade: detail disappears cleanly before it can shimmer
        float hdFadeAt(float pxWorld, float freq) {
          return 1.0 - smoothstep(0.20, 0.56, pxWorld * freq);
        }

        // Evaluate procedural HD ground height (x) and albedo modulation (y) on one planar UV
        vec2 hdGroundPlane(
          vec2 uv,
          float pxWorld,
          float wSand,
          float wGrass,
          float wRock,
          float wSnow,
          float wPath,
          float wWet,
          float wShore
        ) {
          float h = 0.0;
          float b = 1.0;

          // 1. Fine mineral grain: sand, worn paths, soil under grass
          float aGrain = hdFadeAt(pxWorld, 1.55) * (wSand + wPath + 0.38 * wGrass);
          if (aGrain > 0.015) {
            float gn = hdVNoise(uv * 1.55) + 0.5 * hdVNoise(uv * 0.86) - 0.75;
            h += 0.45 * aGrain * gn;
            b += 0.10 * aGrain * gn;
          }

          // 2. Wind-sculpted sand ripples along shores (fainter inland)
          float aRip = hdFadeAt(pxWorld, 0.34) * wSand * mix(0.30, 1.0, wShore);
          if (aRip > 0.015) {
            float wander = 1.65 * hdVNoise(uv * 0.055) + 0.55 * hdVNoise(uv * 0.14);
            float rip = 0.5 + 0.5 * sin(6.2831853 * (dot(uv, vec2(0.14, 0.085)) + wander));
            h += 1.25 * aRip * rip * rip;
            b += 0.065 * aRip * (rip - 0.5);
          }

          // 3. Scattered pebbles (smoothed out where waves wash wet sand)
          float aPeb = hdFadeAt(pxWorld, 0.46) * (0.55 * wSand + 0.85 * wPath + 0.42 * wGrass) * (1.0 - wWet);
          if (aPeb > 0.015) {
            vec3 pc = hdCells(uv * 0.46);
            float pb = step(pc.z, 0.27) * smoothstep(0.44, 0.11, pc.x);
            h += 1.65 * aPeb * pb * (0.5 + 1.6 * pc.z);
            b += aPeb * pb * (0.36 * pc.z - 0.06);
          }

          // 4. Tapered grass blades at two scales
          float aBlade = hdFadeAt(pxWorld, 0.78) * wGrass;
          if (aBlade > 0.015) {
            float bl = max(hdBlades(uv * 0.78), 0.72 * hdBlades(uv * 0.52 + vec2(3.1, 1.7)));
            h += 1.35 * aBlade * bl;
            b += 0.24 * aBlade * (bl - 0.36);
          }

          // 5. Layered rock plates split by crisp primary & secondary cracks
          float aRock = hdFadeAt(pxWorld, 0.14) * wRock;
          if (aRock > 0.015) {
            vec3 rc = hdCells(uv * 0.14);
            float cr1 = 1.0 - smoothstep(0.0, 0.055, rc.y - rc.x);
            float cr2 = 0.0;
            float aCrack2 = hdFadeAt(pxWorld, 0.38);
            if (aCrack2 > 0.02) {
              vec3 rc2 = hdCells(uv * 0.38 + vec2(3.7, 1.1));
              cr2 = (1.0 - smoothstep(0.0, 0.065, rc2.y - rc2.x)) * aCrack2;
            }
            h += aRock * (2.15 * rc.z + 1.05 * (1.0 - rc.x) - 2.65 * cr1 - 0.90 * cr2);
            b *= 1.0 + aRock * (0.24 * (rc.z - 0.5) - 0.32 * cr1 - 0.16 * cr2);
          }

          // 6. Wind-sculpted snow drifts
          float aSnow = hdFadeAt(pxWorld, 0.18) * wSnow;
          if (aSnow > 0.015) {
            float dr = hdVNoise(uv * vec2(0.065, 0.19)) * 0.72 + hdVNoise(uv * vec2(0.14, 0.38)) * 0.28;
            h += 1.85 * aSnow * dr;
            b += 0.08 * aSnow * (dr - 0.5);
          }

          return vec2(h, b);
        }

        // Seamless triplanar evaluation skipping negligible axes for 60fps performance
        vec2 evalHdGround(
          vec3 pos,
          vec3 upDir,
          float pxWorld,
          float wSand,
          float wGrass,
          float wRock,
          float wSnow,
          float wPath,
          float wWet,
          float wShore
        ) {
          vec3 w = pow(abs(upDir), vec3(6.0));
          w /= max(0.0001, w.x + w.y + w.z);
          vec2 acc = vec2(0.0);
          float wSum = 0.0;
          if (w.x > 0.04) {
            acc += hdGroundPlane(pos.zy, pxWorld, wSand, wGrass, wRock, wSnow, wPath, wWet, wShore) * w.x;
            wSum += w.x;
          }
          if (w.y > 0.04) {
            acc += hdGroundPlane(pos.xz, pxWorld, wSand, wGrass, wRock, wSnow, wPath, wWet, wShore) * w.y;
            wSum += w.y;
          }
          if (w.z > 0.04) {
            acc += hdGroundPlane(pos.xy, pxWorld, wSand, wGrass, wRock, wSnow, wPath, wWet, wShore) * w.z;
            wSum += w.z;
          }
          return acc / max(0.0001, wSum);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 radialUp = normalize(vWorldPos);
        vec3 wNorm = normalize(vWorldNormal);
        float alt = (length(vWorldPos) - uPlanetRadius) / max(0.0001, uHeightScale);
        float upDot = clamp(dot(wNorm, radialUp), 0.0, 1.0);
        float pxWorld = max(length(dFdx(vWorldPos)), length(dFdy(vWorldPos)));

        // Multi-scale procedural triplanar noise + dual-scale painterly grass turf texture
        vec3 broadN = sampleTriplanar(uNoiseTex, vWorldPos, radialUp, 0.0072);
        vec3 macroN = sampleTriplanar(uNoiseTex, vWorldPos, radialUp, 0.0175);
        vec3 microN = sampleTriplanar(uNoiseTex, vWorldPos, radialUp, 0.068);
        vec3 turfDetail = sampleTriplanar(uGrassTex, vWorldPos, radialUp, 0.095);
        vec3 turfBroad = sampleTriplanar(uGrassTex, vWorldPos, radialUp, 0.036);
        vec3 turfSample = mix(turfBroad, turfDetail, 0.65);
        float nBroad = broadN.r;
        float nMacro = macroN.r;
        float nMicro = microN.g;
        float nRidge = broadN.b * 0.55 + macroN.b * 0.45;

        // Rich 4-tone velvety meadow green palette: deep clover -> lush emerald -> sunlit meadow -> golden sunlit crest
        vec3 deepForest = vec3(0.036, 0.175, 0.036);
        vec3 richEmerald = vec3(0.085, 0.325, 0.058);
        vec3 vibrantMeadow = vec3(0.195, 0.495, 0.088);
        vec3 sunlitLime = vec3(0.385, 0.625, 0.105);
        vec3 grassHigh = vec3(0.42, 0.56, 0.13);

        float toneWave = clamp(nBroad * 0.52 + nMacro * 0.36 + nMicro * 0.12, 0.0, 1.0);
        float deepShadeZone = smoothstep(0.52, 0.18, toneWave);
        float brightSunZone = smoothstep(0.46, 0.84, toneWave * 0.72 + nRidge * 0.28);
        float rimBevel = smoothstep(0.96, 0.80, upDot);

        vec3 grassBiome = mix(richEmerald, vibrantMeadow, smoothstep(0.24, 0.74, toneWave));
        grassBiome = mix(grassBiome, deepForest, clamp(deepShadeZone * 0.72 + vConcavity * 0.95 + rimBevel * 0.48, 0.0, 0.88));
        grassBiome = mix(grassBiome, sunlitLime, brightSunZone * 0.62 * (1.0 - rimBevel * 0.65));

        float highFactor = smoothstep(260.0, 490.0, alt);
        grassBiome = mix(grassBiome, grassHigh, highFactor * 0.55);

        vec3 grassCol = mix(grassBiome, turfSample * (0.62 + 0.86 * toneWave), 0.54);
        grassCol *= 0.86 + 0.28 * nMicro;

        // Alpine snow dusting on high peaks
        float alpineSnowMask = smoothstep(540.0, 660.0, alt + (nMacro - 0.5) * 65.0) * smoothstep(0.62, 0.84, upDot);
        grassCol = mix(grassCol, vec3(0.84, 0.90, 0.94), alpineSnowMask * 0.86);

        // Cool weathered coastal grey granite cliffs
        vec3 cliffNorm = wNorm;
        float sunFace = clamp(dot(cliffNorm, uSunDir) * 0.5 + 0.5, 0.0, 1.0);
        float heightGrad = smoothstep(-20.0, 240.0, alt);
        float subtleGrain = (nMacro - 0.5) * 0.16 + (nMicro - 0.5) * 0.06;
        vec3 rockTexSoft = sampleTriplanar(uRockTex, vWorldPos, cliffNorm, 0.024);
        float softTexLuma = dot(rockTexSoft, vec3(0.3, 0.59, 0.11));

        vec3 rockBaseSlate = vec3(0.088, 0.098, 0.112);
        vec3 rockMidSlate = vec3(0.188, 0.200, 0.215);
        vec3 rockSunGranite = vec3(0.325, 0.342, 0.365);
        vec3 coastalMoss = vec3(0.065, 0.165, 0.052);

        vec3 rockCol = mix(rockBaseSlate, rockMidSlate, clamp(heightGrad * 0.65 + 0.25 + subtleGrain, 0.0, 1.0));
        rockCol = mix(rockCol, rockSunGranite, smoothstep(0.36, 0.88, sunFace) * 0.62);
        float rockMossMask = smoothstep(0.46, 0.76, upDot) * smoothstep(0.36, 0.78, nMacro) * smoothstep(6.0, 48.0, alt);
        rockCol = mix(rockCol, coastalMoss, rockMossMask * 0.45);
        float wetRockDarken = 1.0 - smoothstep(-6.0, 26.0, alt);
        rockCol *= mix(1.0, 0.64, wetRockDarken * 0.82);
        rockCol *= mix(1.0, 0.78 + softTexLuma * 0.44, 0.38);

        // Grass-to-rock cliff transition
        float raggedEdge = (nMicro - 0.5) * 0.10 + (nMacro - 0.5) * 0.06;
        float cliffBlend = smoothstep(0.76 + raggedEdge, 0.52 + raggedEdge, upDot);
        float lipShadowBand = smoothstep(0.79 + raggedEdge, 0.68 + raggedEdge, upDot)
                            * smoothstep(0.48 + raggedEdge, 0.64 + raggedEdge, upDot);

        vec3 surfCol = mix(grassCol, rockCol, cliffBlend);
        surfCol *= 1.0 - lipShadowBand * 0.28;

        // Shoreline beach sand & lush coastal transition -> warm rippled wet sand right at waterline, emerald meadow above
        float shoreTop = 26.0 + (nMacro - 0.5) * 12.0;
        float gentleSlope = smoothstep(0.56, 0.84, upDot);
        float sandBand = (1.0 - smoothstep(1.5, 16.0 + (nMacro - 0.5) * 7.0, alt)) * gentleSlope * smoothstep(-32.0, -4.0, alt);
        float shoreMask = (1.0 - smoothstep(2.0, shoreTop, alt)) * smoothstep(0.42, 0.72, upDot);
        vec3 dryBeachSand = vec3(0.56, 0.49, 0.34) * (0.88 + 0.24 * nMicro);
        vec3 lushShore = mix(deepForest, richEmerald, 0.45 + toneWave * 0.45);
        vec3 seabedSand = vec3(0.34, 0.34, 0.26);
        vec3 seabedDeep = vec3(0.06, 0.24, 0.30);
        vec3 coastalCol = mix(lushShore, dryBeachSand, sandBand * 0.82);
        coastalCol = mix(coastalCol, seabedSand, smoothstep(1.0, -14.0, alt) * 0.78);
        coastalCol = mix(coastalCol, seabedDeep, smoothstep(-16.0, -82.0, alt));
        surfCol = mix(surfCol, coastalCol, clamp(shoreMask * 0.86 + smoothstep(4.0, -18.0, alt), 0.0, 1.0));

        // Sculpted green shading across plateaus, bases & lanes
        float pathEdge = smoothstep(0.14, 0.56, vPath + (nMicro - 0.5) * 0.18);
        float pathMask = pathEdge * smoothstep(0.56, 0.76, upDot) * smoothstep(8.0, 24.0, alt);
        float laneCoreT = smoothstep(0.20, 0.80, vPath);
        vec3 plateauShade = mix(deepForest, richEmerald, smoothstep(0.15, 0.65, toneWave));
        vec3 plateauMid = mix(richEmerald, vibrantMeadow, smoothstep(0.22, 0.76, toneWave));
        vec3 plateauLit = mix(vibrantMeadow, sunlitLime, smoothstep(0.40, 0.86, toneWave * 0.70 + nRidge * 0.30));

        vec3 lushLaneCore = mix(plateauShade, plateauMid, smoothstep(0.18, 0.58, toneWave));
        lushLaneCore = mix(lushLaneCore, plateauLit, brightSunZone * 0.72);
        lushLaneCore = mix(lushLaneCore, turfSample * (0.62 + 0.84 * toneWave), 0.38);

        vec3 lushLaneBorder = mix(deepForest, richEmerald, 0.45 + 0.35 * nMacro);
        vec3 lushLaneCol = mix(lushLaneBorder, lushLaneCore, laneCoreT);
        float hillCrown = smoothstep(245.0, 360.0, alt);
        lushLaneCol = mix(lushLaneCol, sunlitLime * 0.96, hillCrown * 0.32);
        lushLaneCol *= 0.86 + 0.26 * (nMacro * 0.60 + nMicro * 0.40);
        surfCol = mix(surfCol, lushLaneCol, pathMask * 0.92);

        // Dynamic weather snow blanket on upward surfaces above sea level
        float weatherSnow = 0.0;
        if (uSnowCover > 0.005) {
          float drift = nBroad * 0.45 + nMacro * 0.35 + nMicro * 0.20;
          float aboveWater = smoothstep(4.0, 24.0, alt);
          float flatSnow = smoothstep(0.56 - uSnowCover * 0.16, 0.84, upDot + (drift - 0.5) * 0.22);
          weatherSnow = clamp(uSnowCover * flatSnow * aboveWater * (0.72 + 0.32 * drift), 0.0, 0.90);
          vec3 snowShadow = vec3(0.28, 0.39, 0.52);
          vec3 snowMid = vec3(0.44, 0.52, 0.60);
          vec3 snowCrest = vec3(0.56, 0.62, 0.68);
          vec3 freshSnow = mix(snowShadow, snowMid, smoothstep(0.20, 0.62, drift));
          freshSnow = mix(freshSnow, snowCrest, smoothstep(0.52, 0.88, drift));
          freshSnow *= mix(1.0, 0.78, vConcavity * 0.85);
          surfCol = mix(surfCol, freshSnow, weatherSnow);
        }

        // Classify surface weights for poptb-hd procedural ground relief & micro-shading
        float hdRockW = cliffBlend;
        float hdSnowW = clamp(max(alpineSnowMask * 0.85, weatherSnow) * (1.0 - hdRockW), 0.0, 1.0);
        float hdRestW = max(0.0, 1.0 - hdRockW - hdSnowW);
        float hdSandW = hdRestW * clamp(sandBand + smoothstep(4.0, -8.0, alt) * gentleSlope, 0.0, 1.0);
        float hdPathW = (hdRestW - hdSandW) * pathMask * 0.55;
        float hdGrassW = max(0.0, hdRestW - hdSandW - hdPathW);
        float hdShoreW = 1.0 - smoothstep(10.0, 42.0, alt);
        float hdWetShore = (1.0 - smoothstep(1.5, 11.5, alt)) * smoothstep(-28.0, -2.0, alt) * (1.0 - hdRockW * 0.5);

        vec2 hdGround = evalHdGround(
          vWorldPos,
          radialUp,
          pxWorld,
          hdSandW,
          hdGrassW,
          hdRockW,
          hdSnowW,
          hdPathW,
          hdWetShore,
          hdShoreW
        );
        float hdReliefH = hdGround.x;
        float hdBrightMod = hdGround.y;

        // Apply procedural micro-albedo contrast (higher relief slightly brighter, cracks darker)
        surfCol *= mix(1.0, clamp(hdBrightMod, 0.68, 1.32) * (1.0 + 0.034 * clamp(hdReliefH, -3.5, 3.5)), uHdReliefScale);

        // Wet shore darkening & richer saturation (exact poptb-hd wet-sand deepening)
        surfCol = mix(surfCol, surfCol * surfCol * 1.28, 0.44 * hdWetShore);

        // Rain-dampened surface darkening & glistening puddle zones above water
        float hdPuddleMask = smoothstep(0.38, 0.72, nBroad * 0.65 + nMacro * 0.35) * smoothstep(0.72, 0.94, upDot);
        if (uRainWetness > 0.005) {
          float dryLand = smoothstep(2.0, 18.0, alt);
          surfCol *= 1.0 - uRainWetness * dryLand * (0.16 + hdPuddleMask * 0.14);
        }

        // 4-tap spherical Contact Ambient Occlusion combined with mesh concavity
        float hdContactAo = 1.0;
        if (uContactAoStrength > 0.01 && uTexSize > 4.0 && alt > -20.0) {
          vec3 aoTan = normalize(cross(abs(radialUp.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), radialUp));
          vec3 aoBitan = cross(radialUp, aoTan);
          float rProbe = 0.0095;
          float avgNeighbor = 0.25 * (
            sampleOctHeightTerrain(normalize(radialUp + aoTan * rProbe)) +
            sampleOctHeightTerrain(normalize(radialUp - aoTan * rProbe)) +
            sampleOctHeightTerrain(normalize(radialUp + aoBitan * rProbe)) +
            sampleOctHeightTerrain(normalize(radialUp - aoBitan * rProbe))
          );
          float pitDepth = max(0.0, avgNeighbor - alt);
          hdContactAo = clamp(1.0 - smoothstep(2.0, 44.0, pitDepth) * 0.34 * uContactAoStrength, 0.64, 1.0);
        }

        // 6-step spherical heightfield-traced soft penumbra sun shadows (updates live with spell deformation)
        float hdRayShadow = 1.0;
        vec3 sunDirNorm = normalize(uSunDir);
        float sunElev = dot(radialUp, sunDirNorm);
        if (uRayShadowStrength > 0.01 && uTexSize > 4.0 && sunElev > 0.04 && alt > -18.0) {
          vec3 sunTan = sunDirNorm - radialUp * sunElev;
          float sunTanLen = length(sunTan);
          if (sunTanLen > 0.001) {
            vec3 marchDir = sunTan / sunTanLen;
            float altPerRad = (uPlanetRadius / max(0.0001, uHeightScale)) * (sunElev / sunTanLen);
            float minVis = 1.0;
            float stepA = 0.0065;
            for (int i = 0; i < 6; i++) {
              vec3 sampleDir = normalize(radialUp + marchDir * stepA);
              float sampleAlt = sampleOctHeightTerrain(sampleDir);
              float rayAlt = alt + altPerRad * stepA + 2.8;
              float occ = (sampleAlt - rayAlt) / max(10.0, stepA * 480.0);
              minVis = min(minVis, 1.0 - clamp(occ, 0.0, 1.0));
              stepA *= 1.62;
            }
            hdRayShadow = mix(1.0, smoothstep(0.0, 1.0, minVis), 0.42 * uRayShadowStrength);
          }
        }

        // Concavity + Contact AO + Ray-Traced Terrain Self-Shadowing
        float ao = clamp(1.0 - vConcavity * 0.48, 0.50, 1.04) * hdContactAo;
        surfCol *= ao * hdRayShadow;

        // Keep terrain completely matte (no wet/plastic specular gloss)
        diffuseColor.rgb = surfCol;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Completely matte ground surface (no glossy or wet sheen)
        roughnessFactor = 1.0;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // Subtle, low-scale micro-relief so terrain reads naturally matte without wet/plastic highlights
          float slopeFactorN = smoothstep(0.84, 0.56, upDot);
          float broadRelief = (slopeFactorN > 0.03)
            ? (dot(rockTexSoft, vec3(0.30, 0.59, 0.11)) * 0.65 + nMacro * 0.35)
            : (nBroad * 0.55 + dot(turfDetail, vec3(0.28, 0.62, 0.10)) * 0.45);
          float reliefHeight = broadRelief * 0.45 + hdReliefH * 0.09 * uHdReliefScale;
          float bumpStrength = mix(0.055, 0.11, slopeFactorN) * (1.0 - uSnowCover * 0.25) * mix(0.45, 1.0, uHdReliefScale);

          vec3 dPosX = dFdx(vViewPosition);
          vec3 dPosY = dFdy(vViewPosition);
          float dHx = dFdx(reliefHeight);
          float dHy = dFdy(reliefHeight);
          vec3 r1 = cross(dPosY, normal);
          vec3 r2 = cross(normal, dPosX);
          float det = dot(dPosX, r1);
          if (abs(det) > 1e-6) {
            vec3 surfGrad = sign(det) * (dHx * r1 + dHy * r2);
            normal = normalize(abs(det) * normal - surfGrad * bumpStrength);
          }
        }`
      )
      .replace(
        '#include <tonemapping_fragment>',
        `// Warm 1-bounce indirect sunlit GI + subtle poptb-hd atmospheric distance haze in linear light space
        {
          vec3 pUp = normalize(vWorldPos);
          vec3 sDir = normalize(uSunDir);
          float sunSide = smoothstep(-0.10, 0.38, dot(pUp, sDir));
          if (uBounceLightStrength > 0.01 && sunSide > 0.01) {
            float shadowFace = clamp(0.58 - dot(normalize(vWorldNormal), sDir) * 0.58, 0.0, 1.0);
            float shadowZone = max(shadowFace, 1.0 - hdRayShadow);
            vec3 bounceEnv = mix(vec3(0.22, 0.34, 0.15), vec3(0.46, 0.38, 0.24), clamp(hdSandW + hdRockW * 0.35, 0.0, 1.0));
            vec3 bounceRad = bounceEnv * uSunColor * diffuseColor.rgb * shadowZone * sunSide * (0.20 * uBounceLightStrength) * hdContactAo;
            gl_FragColor.rgb += bounceRad;
          }

          float viewDist = length(vViewPosition);
          float limbFactor = pow(1.0 - clamp(dot(pUp, normalize(cameraPosition - vWorldPos)), 0.0, 1.0), 1.8);
          float distHaze = 1.0 - exp(-max(viewDist - 210.0, 0.0) * 0.0022);
          float sunSideHaze = smoothstep(-0.32, 0.38, dot(pUp, sDir));
          vec3 airTint = mix(uHazeColor * 0.24, uHazeColor, sunSideHaze);
          float hazeAmt = clamp(distHaze * (0.45 + 0.55 * limbFactor) * uHazeStrength, 0.0, 0.52);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, airTint, hazeAmt);
        }
        #include <tonemapping_fragment>`
      );
  };

  material.customProgramCacheKey = () => 'terrasphere-poptb-hd-terrain-v7';
  return { material, uniforms };
}

export function createOceanMaterial(
  octHeightTex: THREE.DataTexture,
  noiseTex: THREE.Texture,
  sunDir: THREE.Vector3,
  texSize = 256
): { material: THREE.ShaderMaterial; uniforms: OceanShaderUniforms } {
  const uniforms: OceanShaderUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDir.clone().normalize() },
    uOctHeightTex: { value: octHeightTex },
    uNoiseTex: { value: noiseTex },
    uTexSize: { value: texSize },
    uWaveStrength: { value: 1.0 },
    uSunColor: { value: new THREE.Color('#fff2d6') },
    uSkyReflectColor: { value: new THREE.Color('#6cc4fa') },
    uDeepTint: { value: new THREE.Color('#0a244e') },
    uAmbientLight: { value: 1.0 },
    uLightningFlash: { value: 0.0 },
    uHazeColor: { value: new THREE.Color('#6db8eb') },
    uHazeStrength: { value: 0.28 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaveStrength;
      varying vec3 vWorldPos;
      varying vec3 vNormalDir;
      varying float vWaveHeight;
      varying vec2 vWaveSlope;
      varying float vJac;

      // 6-train spherical Gerstner swells with Jacobian crest folding (adapted from flamacore/poptb-hd)
      void evalGerstnerWave(
        vec3 n,
        vec3 tang,
        vec3 bitang,
        vec3 waveDir3,
        float kFreq,
        float omega,
        float amp,
        float steep,
        float ph0,
        inout vec3 disp,
        inout vec2 slope,
        inout float jxx,
        inout float jyy,
        inout float jxy
      ) {
        vec3 proj = waveDir3 - n * dot(waveDir3, n);
        float projLen = length(proj);
        if (projLen < 0.001) return;
        vec3 dir3 = proj / projLen;
        vec2 dir2 = vec2(dot(dir3, tang), dot(dir3, bitang));
        float a = amp * projLen * uWaveStrength;
        float th = dot(n, waveDir3) * kFreq - omega * uTime + ph0;
        float s = sin(th);
        float c = cos(th);

        disp += n * (a * s) + dir3 * (steep * a * c);

        // Analytical surface slope and Jacobian determinant contribution
        float ka = kFreq * a * 0.0046;
        slope += dir2 * (ka * c);
        float w = steep * ka * s * 2.2;
        jxx -= w * dir2.x * dir2.x;
        jyy -= w * dir2.y * dir2.y;
        jxy -= w * dir2.x * dir2.y;
      }

      void main() {
        vec3 n = normalize(position);
        vec3 worldN = normalize(mat3(modelMatrix) * n);
        vec3 tang = normalize(cross(abs(worldN.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), worldN));
        vec3 bitang = cross(worldN, tang);

        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 disp = vec3(0.0);
        vec2 slope = vec2(0.0);
        float jxx = 1.0;
        float jyy = 1.0;
        float jxy = 0.0;

        evalGerstnerWave(worldN, tang, bitang, normalize(vec3(0.76, 0.36, 0.54)), 24.0, 1.65, 0.24, 0.62, 0.4, disp, slope, jxx, jyy, jxy);
        evalGerstnerWave(worldN, tang, bitang, normalize(vec3(-0.54, 0.62, 0.57)), 31.0, 2.05, 0.17, 0.58, 1.9, disp, slope, jxx, jyy, jxy);
        evalGerstnerWave(worldN, tang, bitang, normalize(vec3(0.32, -0.74, 0.59)), 42.0, 2.55, 0.12, 0.54, 3.1, disp, slope, jxx, jyy, jxy);
        evalGerstnerWave(worldN, tang, bitang, normalize(vec3(-0.78, -0.34, 0.52)), 56.0, 3.15, 0.08, 0.50, 4.7, disp, slope, jxx, jyy, jxy);
        evalGerstnerWave(worldN, tang, bitang, normalize(vec3(0.18, 0.52, -0.84)), 72.0, 3.70, 0.055, 0.46, 0.9, disp, slope, jxx, jyy, jxy);
        evalGerstnerWave(worldN, tang, bitang, normalize(vec3(-0.42, 0.16, -0.89)), 92.0, 4.35, 0.038, 0.42, 2.5, disp, slope, jxx, jyy, jxy);

        wp.xyz += disp;

        vWorldPos = wp.xyz;
        vNormalDir = worldN;
        vWaveHeight = dot(disp, worldN) / max(0.001, 0.45 * uWaveStrength);
        vWaveSlope = slope;
        vJac = jxx * jyy - jxy * jxy;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform sampler2D uOctHeightTex;
      uniform sampler2D uNoiseTex;
      uniform float uTexSize;
      uniform float uWaveStrength;
      uniform vec3 uSunColor;
      uniform vec3 uSkyReflectColor;
      uniform vec3 uDeepTint;
      uniform float uAmbientLight;
      uniform float uLightningFlash;
      uniform vec3 uHazeColor;
      uniform float uHazeStrength;

      varying vec3 vWorldPos;
      varying vec3 vNormalDir;
      varying float vWaveHeight;
      varying vec2 vWaveSlope;
      varying float vJac;

      vec2 dirToOctUV(vec3 d) {
        vec3 n = d / (abs(d.x) + abs(d.y) + abs(d.z));
        if (n.z < 0.0) {
          vec2 signNotZero = vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
          n.xy = (1.0 - abs(n.yx)) * signNotZero;
        }
        return n.xy * 0.5 + 0.5;
      }

      float decodeHeight(vec4 rg) {
        float norm = (rg.r * 255.0 * 256.0 + rg.g * 255.0) / 65535.0;
        return norm * 1200.0 - 350.0;
      }

      float sampleOctHeightBilinear(vec3 dir) {
        vec2 uv = clamp(dirToOctUV(dir), 0.001, 0.999);
        vec2 f = uv * (uTexSize - 1.0);
        vec2 i0 = floor(f);
        vec2 t = fract(f);
        vec2 inv = vec2(1.0 / uTexSize);

        float h00 = decodeHeight(texture2D(uOctHeightTex, (i0 + vec2(0.5, 0.5)) * inv));
        float h10 = decodeHeight(texture2D(uOctHeightTex, (i0 + vec2(1.5, 0.5)) * inv));
        float h01 = decodeHeight(texture2D(uOctHeightTex, (i0 + vec2(0.5, 1.5)) * inv));
        float h11 = decodeHeight(texture2D(uOctHeightTex, (i0 + vec2(1.5, 1.5)) * inv));

        return mix(mix(h00, h10, t.x), mix(h01, h11, t.x), t.y);
      }

      vec3 sampleTriplanarNoise(vec3 pos, vec3 n, float scale) {
        vec3 w = pow(abs(n), vec3(4.0));
        w /= max(0.0001, w.x + w.y + w.z);
        return texture2D(uNoiseTex, pos.zy * scale).rgb * w.x
             + texture2D(uNoiseTex, pos.xz * scale).rgb * w.y
             + texture2D(uNoiseTex, pos.xy * scale).rgb * w.z;
      }

      // Dual-layer drifting ridged caustics focused onto shallow seabed (adapted from flamacore/poptb-hd)
      float sampleCaustics(vec3 pos, vec3 n, float t) {
        vec3 driftA = pos + vec3(t * 1.15, -t * 0.72, t * 0.85);
        vec3 driftB = pos * 1.62 + vec3(-t * 1.48, t * 0.96, -t * 1.18);
        vec3 warpA = sampleTriplanarNoise(driftA * 0.72 + vec3(t * 0.45), n, 0.036);
        vec3 warpB = sampleTriplanarNoise(driftB * 0.68 - vec3(t * 0.38), n, 0.048);
        float cA = sampleTriplanarNoise(driftA + (warpA - 0.5) * 14.0, n, 0.052).r;
        float cB = sampleTriplanarNoise(driftB + (warpB - 0.5) * 10.5, n, 0.072).g;
        float rA = pow(1.0 - abs(cA * 2.0 - 1.0), 5.0);
        float rB = pow(1.0 - abs(cB * 2.0 - 1.0), 5.0);
        return (rA + rB) * 0.55;
      }

      void main() {
        vec3 N = normalize(vNormalDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float viewDist = length(cameraPosition - vWorldPos);

        float terrainAlt = sampleOctHeightBilinear(N);
        float waterDepth = max(0.0, -terrainAlt);

        // Tangent basis for wave normals, coastal foam probing & reflections
        vec3 tangent = normalize(cross(abs(N.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), N));
        vec3 bitangent = cross(N, tangent);
        float shoreProbe = 0.0125;
        float hNear = max(
          max(sampleOctHeightBilinear(normalize(N + tangent * shoreProbe)),
              sampleOctHeightBilinear(normalize(N - tangent * shoreProbe))),
          max(sampleOctHeightBilinear(normalize(N + bitangent * shoreProbe)),
              sampleOctHeightBilinear(normalize(N - bitangent * shoreProbe)))
        );
        float shoreProbeWide = 0.028;
        float hWide = max(
          max(sampleOctHeightBilinear(normalize(N + tangent * shoreProbeWide)),
              sampleOctHeightBilinear(normalize(N - tangent * shoreProbeWide))),
          max(sampleOctHeightBilinear(normalize(N + bitangent * shoreProbeWide)),
              sampleOctHeightBilinear(normalize(N - bitangent * shoreProbeWide)))
        );
        float nearLandContact = smoothstep(-24.0, 10.0, hNear);
        float shallowProximity = smoothstep(-56.0, 6.0, hWide);

        // Drifting wind gusts creating calmer glassy & rougher rippled water zones (poptb-hd)
        vec3 gustPosA = vWorldPos + vec3(uTime * 0.55, uTime * 0.28, -uTime * 0.42);
        vec3 gustPosB = vWorldPos - vec3(uTime * 0.95, -uTime * 0.48, uTime * 0.65);
        float gust = 0.60 * sampleTriplanarNoise(gustPosA, N, 0.0085).r
                   + 0.40 * sampleTriplanarNoise(gustPosB, N, 0.019).g;
        float depthWaveDamp = smoothstep(0.0, 8.0, waterDepth);
        float rippleMod = depthWaveDamp * mix(0.42, 1.38, smoothstep(0.20, 0.80, gust));

        // 4-layer animated capillary & crossing wind-sea ripples
        vec3 flowA = vWorldPos + vec3(uTime * 1.55, -uTime * 0.90, uTime * 1.18);
        vec3 flowB = vWorldPos - vec3(uTime * 1.15, uTime * 1.32, -uTime * 0.88);
        vec3 flowC = vWorldPos + vec3(-uTime * 2.05, uTime * 1.48, uTime * 1.68);
        vec3 flowD = vWorldPos + vec3(uTime * 2.65, uTime * 1.88, -uTime * 2.25);
        vec3 nA = sampleTriplanarNoise(flowA, N, 0.042);
        vec3 nB = sampleTriplanarNoise(flowB, N, 0.076);
        vec3 nC = sampleTriplanarNoise(flowC, N, 0.132);
        vec3 nD = sampleTriplanarNoise(flowD, N, 0.240);
        float rippleH = nA.g * 0.40 + nB.g * 0.30 + nC.g * 0.18 + nD.r * 0.12;

        // Distance anti-aliasing for fine ripples (unresolved slope variance broadens GGX glints)
        float fineFade = 1.0 - smoothstep(140.0, 480.0, viewDist);
        float microX = cos(dot(vWorldPos, vec3(0.42, 0.17, 0.35)) + uTime * 2.35 + nA.r * 2.6) * 0.068 * fineFade;
        float microY = sin(dot(vWorldPos, vec3(-0.36, 0.24, 0.44)) - uTime * 2.05 + nB.g * 2.6) * 0.068 * fineFade;

        float chopScale = uWaveStrength * rippleMod;
        float swellScale = smoothstep(0.0, 14.0, waterDepth);
        float chopX = ((nA.r - 0.5) * 0.22 + (nC.r - 0.5) * 0.14 * fineFade + (nD.r - 0.5) * 0.08 * fineFade + microX) * chopScale
                    - vWaveSlope.x * 0.85 * swellScale;
        float chopY = ((nB.r - 0.5) * 0.22 + (nC.b - 0.5) * 0.14 * fineFade + (nD.g - 0.5) * 0.08 * fineFade + microY) * chopScale
                    - vWaveSlope.y * 0.85 * swellScale;
        vec3 wN = normalize(N + tangent * chopX + bitangent * chopY);

        // Keep grazing normal facing the viewer (exact poptb-hd guard)
        float ndv = dot(wN, V);
        if (ndv < 0.03) {
          wN = normalize(wN + V * (0.03 - ndv));
          ndv = 0.03;
        }
        float ndl = dot(wN, L);
        float dayFactor = smoothstep(-0.24, 0.30, ndl);
        float sunHigh = max(dot(N, L), 0.0);
        float lightIntensity = mix(0.22, 1.02, dayFactor) * uAmbientLight;

        // Physically-motivated Beer-Lambert absorption & scattering over sandy seabed (poptb-hd)
        float cosv = max(abs(dot(V, N)), 0.16);
        float effDepth = mix(waterDepth, waterDepth * 0.72, shallowProximity * 0.45);
        float pathLen = effDepth / cosv;

        // Refracted sandy seabed illuminated by chromatic dual-layer ridged caustics
        float refractDist = clamp(effDepth * 0.18, 0.0, 9.5);
        vec3 refrPos = vWorldPos + (tangent * chopX + bitangent * chopY) * refractDist;
        float bedNoise = sampleTriplanarNoise(refrPos, N, 0.024).r;
        vec3 bedSand = vec3(0.56, 0.49, 0.34) * (0.76 + 0.48 * bedNoise);
        float caustR = sampleCaustics(refrPos + tangent * 0.42, N, uTime);
        float caustG = sampleCaustics(refrPos, N, uTime);
        float caustB = sampleCaustics(refrPos - tangent * 0.42, N, uTime);
        vec3 caustRGB = vec3(caustR, caustG, caustB);
        float caustFade = exp(-effDepth / 72.0) * (0.35 + 0.65 * dayFactor) * uAmbientLight;
        bedSand *= 1.0 + caustFade * (caustRGB * 1.40 - vec3(0.16));

        // Hue-driven absorption: warm red fades first -> luminous turquoise shallows -> deep cerulean/indigo
        vec3 seaTint = mix(vec3(0.08, 0.56, 0.76), uDeepTint * 2.2 + vec3(0.02, 0.16, 0.24), 0.38);
        vec3 seaHue = seaTint / max(max(seaTint.r, max(seaTint.g, seaTint.b)), 0.001);
        vec3 sigma = 0.0145 * (-log(clamp(seaHue, 0.04, 1.0))) + vec3(0.0042);
        vec3 transmittance = exp(-sigma * pathLen);
        vec3 deepBody = mix(vec3(0.02, 0.14, 0.30), uDeepTint, 0.58) * (0.85 + 0.25 * sunHigh);
        vec3 waterBody = bedSand * transmittance + deepBody * (1.0 - transmittance);

        // Subtle shallow turquoise scatter boost near coastlines for iconic readability
        float shallowGlow = clamp((1.0 - smoothstep(0.0, 62.0, effDepth)) + shallowProximity * 0.28, 0.0, 1.0);
        waterBody = mix(waterBody, mix(waterBody, vec3(0.14, 0.76, 0.78), 0.32), shallowGlow * 0.55);

        // Wave-crest folding & backlit subsurface sunlight shining through crests (poptb-hd)
        float crestFold = smoothstep(0.68, 0.18, vJac) * smoothstep(8.0, 32.0, waterDepth);
        float lift = clamp(dot(vWaveSlope, vWaveSlope) * 3.6 + crestFold + max(0.0, vWaveHeight) * 0.45, 0.0, 1.0);
        float forwardSun = pow(max(dot(-V, L), 0.0), 4.0);
        float sss = lift * (0.28 + 1.85 * forwardSun) * dayFactor * uAmbientLight;
        vec3 sssTint = mix(vec3(0.10, 0.78, 0.72), seaHue, 0.45);
        waterBody = waterBody * lightIntensity + sssTint * sss * 0.34;

        // Schlick Fresnel sky, cloud, and 4-step ray-marched coastal island reflections
        float fresnel = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
        vec3 R = reflect(-V, wN);
        float reflElev = clamp(dot(R, N), 0.0, 1.0);

        vec3 nightRefl = mix(vec3(0.04, 0.09, 0.22), uDeepTint * 1.35, 0.5);
        vec3 horizonSky = mix(nightRefl, uSkyReflectColor * 1.16, dayFactor);
        vec3 zenithSky = mix(nightRefl * 0.85, uSkyReflectColor * 0.72, dayFactor);
        vec3 envRefl = mix(horizonSky, zenithSky, sqrt(reflElev));

        // Reflected cloud wisps distorted by wave normals
        vec2 reflCloudUV = vec2(dot(R, tangent), dot(R, bitangent)) / (reflElev + 0.32);
        float cloudReflN = texture2D(uNoiseTex, fract(reflCloudUV * 0.18 + vec2(uTime * 0.009, -uTime * 0.005))).r * 0.62
                         + texture2D(uNoiseTex, fract(reflCloudUV * 0.42 - vec2(uTime * 0.011, uTime * 0.006))).g * 0.38;
        float cloudReflMask = smoothstep(0.54, 0.80, cloudReflN) * smoothstep(0.05, 0.40, reflElev);
        vec3 cloudReflCol = mix(vec3(0.32, 0.40, 0.54), vec3(0.95, 0.97, 1.0), dayFactor)
                          + vec3(0.75, 0.88, 1.0) * uLightningFlash * 0.85;
        envRefl = mix(envRefl, cloudReflCol, cloudReflMask * 0.46);

        // 4-step spherical reflection ray-march across coastal terrain (beaches, hills & granite cliffs)
        vec3 reflTan = R - N * dot(R, N);
        float reflTanLen = length(reflTan);
        if (reflTanLen > 0.001) {
          vec3 marchDir = reflTan / reflTanLen;
          float h1 = sampleOctHeightBilinear(normalize(N + marchDir * (0.015 + chopX * 0.010)));
          float h2 = sampleOctHeightBilinear(normalize(N + marchDir * (0.030 + chopY * 0.014)));
          float h3 = sampleOctHeightBilinear(normalize(N + marchDir * (0.052 + chopX * 0.018)));
          float h4 = sampleOctHeightBilinear(normalize(N + marchDir * (0.082 + chopY * 0.022)));
          float hitAlt = max(max(h1, h2 * 0.96), max(h3 * 0.86, h4 * 0.72));
          float coastalHit = smoothstep(2.0, 48.0, hitAlt);
          float grazingBoost = 1.0 - smoothstep(0.06, 0.68, reflElev);
          vec3 beachTint = vec3(0.50, 0.44, 0.30);
          vec3 meadowTint = vec3(0.14, 0.34, 0.14);
          vec3 cliffTint = vec3(0.32, 0.34, 0.36);
          vec3 islandReflCol = mix(beachTint, meadowTint, smoothstep(6.0, 32.0, hitAlt));
          islandReflCol = mix(islandReflCol, cliffTint, smoothstep(68.0, 175.0, hitAlt));
          islandReflCol *= mix(0.24, 0.96, dayFactor) * max(0.50, uAmbientLight) * (0.85 + 0.15 * uSunColor);
          envRefl = mix(envRefl, islandReflCol, coastalHit * grazingBoost * 0.74);
        }

        vec3 waterCol = mix(waterBody, envRefl, clamp(fresnel * 0.84, 0.02, 0.90));

        // Glassy GGX sun glints with slope-variance broadening (adapted from flamacore/poptb-hd)
        vec3 H = normalize(V + L);
        float ndh = max(dot(wN, H), 0.0);
        float unresolvedVar = clamp((1.0 - fineFade) * 0.12 * rippleMod * uWaveStrength, 0.0, 0.16);
        float a2 = 0.0049 + unresolvedVar + 0.010 * clamp(gust, 0.0, 1.0);
        float dd = ndh * ndh * (a2 - 1.0) + 1.0;
        float Fh = 0.02 + 0.98 * pow(1.0 - max(dot(H, V), 0.0), 5.0);
        float specGGX = min((a2 / (3.14159265 * dd * dd)) * Fh / (4.0 * max(ndv, 0.10)), 2.25) * step(0.0, ndl);
        waterCol += uSunColor * specGGX * mix(0.20, 1.05, dayFactor) * (0.55 + 0.45 * uAmbientLight);

        // Lightning flash reflection on wet wave facets
        if (uLightningFlash > 0.005) {
          waterCol += vec3(0.68, 0.84, 1.0) * uLightningFlash * (0.28 + fresnel * 0.68 + lift * 0.25);
        }

        // Laced surf foam: folding crests + animated shore swash + rolling shallow bands (poptb-hd)
        vec3 foamPosA = vWorldPos + vec3(uTime * 0.85, -uTime * 0.42, uTime * 0.62);
        vec3 foamPosB = vWorldPos - vec3(uTime * 1.35, uTime * 0.95, -uTime * 0.78);
        float foamPattern = sampleTriplanarNoise(foamPosA, N, 0.055).r * 0.62 + nA.r * 0.38;
        float foamLace = sampleTriplanarNoise(foamPosB, N, 0.155).g * 0.58 + nC.g * 0.42;

        // Animated shoreline swash running up and back along the water's edge
        float swashReach = 7.5 + 6.5 * sin(uTime * 1.15 + foamPattern * 6.8);
        float shoreSwash = clamp((1.0 - smoothstep(0.0, swashReach, waterDepth)) + nearLandContact * 0.76, 0.0, 1.0);

        // Rolling surf bands over the shallows
        float surfWave = sin(waterDepth * 0.30 - uTime * 1.95 + foamPattern * 2.6 + vWaveHeight * 0.9) * 0.5 + 0.5;
        float surfBands = clamp((1.0 - smoothstep(5.0, 42.0, waterDepth)) + nearLandContact * 0.35, 0.0, 1.0)
                        * smoothstep(0.55, 0.94, surfWave);

        // Open-ocean whitecaps on folding wave crests (stronger in stormy seas)
        float chopCap = smoothstep(mix(0.84, 0.66, clamp(uWaveStrength - 0.85, 0.0, 1.0)), 0.98, vWaveHeight * 0.48 + rippleH * 0.72)
                      * smoothstep(14.0, 48.0, waterDepth) * (0.22 + 0.28 * uWaveStrength);
        float crestFoam = clamp(crestFold * 1.15 + chopCap, 0.0, 1.0);

        float foamCover = clamp(crestFoam * 1.10 + shoreSwash * 0.95 + surfBands * 0.68, 0.0, 1.55);
        float foamMask = smoothstep(0.42, 0.94, foamCover * (0.30 + 1.42 * mix(foamPattern, foamLace, 0.58)));
        // Crisp immediate waterline edge
        float contactFoam = clamp((1.0 - smoothstep(0.0, 4.5, waterDepth)) + nearLandContact * 0.85, 0.0, 1.0)
                          * smoothstep(0.18, 0.58, foamLace + 0.34);
        foamMask = clamp(max(foamMask, contactFoam * 0.88), 0.0, 1.0);

        // Foam lit like a rough surface (kept below bloom threshold so foam stays crisp)
        vec3 foamBase = mix(vec3(0.64, 0.76, 0.86), vec3(0.88, 0.92, 0.95) * (0.82 + 0.18 * uSunColor), dayFactor);
        vec3 foamCol = foamBase * (0.48 + 0.52 * clamp(ndl * 0.6 + 0.4, 0.0, 1.0)) * mix(0.32, 0.96, dayFactor) * max(0.45, uAmbientLight)
                     + vec3(0.65, 0.80, 1.0) * uLightningFlash * 0.48;
        vec3 finalCol = mix(waterCol, foamCol, foamMask);

        // Subtle atmospheric distance haze matching terrain along the distant curved horizon
        float limbFactor = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 1.8);
        float distHaze = 1.0 - exp(-max(viewDist - 210.0, 0.0) * 0.0022);
        vec3 airTint = mix(uHazeColor * 0.24, uHazeColor, dayFactor);
        float hazeAmt = clamp(distHaze * (0.45 + 0.55 * limbFactor) * uHazeStrength, 0.0, 0.52);
        finalCol = mix(finalCol, airTint, hazeAmt);

        float alpha = clamp(mix(0.62, 0.97, smoothstep(0.0, 42.0, waterDepth)) + foamMask * 0.32, 0.58, 0.98);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });

  return { material, uniforms };
}

export function createAtmosphereMaterial(
  sunDir: THREE.Vector3
): { material: THREE.ShaderMaterial; uniforms: AtmosphereShaderUniforms } {
  const uniforms: AtmosphereShaderUniforms = {
    uSunDir: { value: sunDir.clone().normalize() },
    uDayGlow: { value: new THREE.Color('#4ab2ff') },
    uHorizonGlow: { value: new THREE.Color('#f48b47') },
    uNightGlow: { value: new THREE.Color('#132a5c') },
    uIntensity: { value: 1.0 },
    uLightningFlash: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uDayGlow;
      uniform vec3 uHorizonGlow;
      uniform vec3 uNightGlow;
      uniform float uIntensity;
      uniform float uLightningFlash;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);

        // Tightened Fresnel halo hugging the planet horizon (tangent at viewDot ~ 0.672 for 1.35R):
        // Forms a thin, crisp blue/cyan rim right against the limb instead of a wide blurry haze,
        // while still keeping a clean, soft sky tint overhead in first-person.
        float viewDot = clamp(dot(-N, V), 0.0, 1.0);
        float crispHalo = pow(smoothstep(0.46, 0.676, viewDot), 5.2);
        float thinOuter = pow(smoothstep(0.34, 0.676, viewDot), 7.4) * 0.26;
        float zenithFade = mix(1.0, 0.22, smoothstep(0.680, 0.90, viewDot));
        float rim = (crispHalo + thinOuter) * zenithFade;

        float sunDot = dot(N, normalize(uSunDir));
        float sunSide = smoothstep(-0.34, 0.48, sunDot);
        float terminator = smoothstep(-0.20, 0.12, sunDot) * (1.0 - smoothstep(0.12, 0.48, sunDot));
        float forwardScatter = pow(max(0.0, dot(-V, normalize(uSunDir))), 7.0) * 0.36;

        vec3 cyanCore = mix(uDayGlow, vec3(0.36, 0.86, 1.0), crispHalo * 0.52);
        vec3 col = mix(uNightGlow, cyanCore, sunSide)
                 + uHorizonGlow * (terminator * 0.48 + forwardScatter * 0.45);
        col += vec3(0.65, 0.80, 1.0) * uLightningFlash * 0.42;

        gl_FragColor = vec4(col * rim * 0.92 * uIntensity, clamp(rim * 0.85 * uIntensity, 0.0, 1.0));
      }
    `,
  });

  return { material, uniforms };
}

export function createSpaceSkyMaterial(
  sunDir: THREE.Vector3
): { material: THREE.ShaderMaterial; uniforms: SkyShaderUniforms } {
  const uniforms: SkyShaderUniforms = {
    uSunDir: { value: sunDir.clone().normalize() },
    uZenithColor: { value: new THREE.Color('#040814') },
    uHorizonColor: { value: new THREE.Color('#0c1733') },
    uSunColor: { value: new THREE.Color('#ffda99') },
    uSunGlow: { value: 1.0 },
    uStarBoost: { value: 1.0 },
    uLightningFlash: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform float uSunGlow;
      uniform float uStarBoost;
      uniform float uLightningFlash;
      varying vec3 vDir;

      float hash31(vec3 p) {
        p = fract(p * vec3(443.8975, 397.2973, 491.1871));
        p += dot(p, p.yxz + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 d = normalize(vDir);
        vec3 sun = normalize(uSunDir);

        // Deep cosmos / twilight sky gradient
        vec3 col = mix(uZenithColor, uHorizonColor, smoothstep(-0.45, 0.58, d.y));
        float band = exp(-pow(d.y * 2.4 + d.x * 0.6, 2.0));
        col += uHorizonColor * band * 0.55;

        // Crisp circular pinpoint starfield (2 layers, brightened at dusk/night)
        vec3 pA = d * 185.0;
        vec3 cellA = floor(pA);
        float sA = hash31(cellA);
        if (sA > 0.9915) {
          vec3 jitterA = vec3(
            hash31(cellA + 1.7) - 0.5,
            hash31(cellA + 4.3) - 0.5,
            hash31(cellA + 8.9) - 0.5
          ) * 0.5;
          float distA = length((fract(pA) - 0.5) - jitterA);
          float dotA = smoothstep(0.16, 0.03, distA);
          float bright = (sA - 0.9915) / 0.0085;
          col += vec3(0.84, 0.91, 1.0) * dotA * (0.35 + bright * 0.85) * uStarBoost;
        }
        vec3 pB = d * 105.0 + 17.3;
        vec3 cellB = floor(pB);
        float sB = hash31(cellB);
        if (sB > 0.9942) {
          vec3 jitterB = vec3(
            hash31(cellB + 2.1) - 0.5,
            hash31(cellB + 6.4) - 0.5,
            hash31(cellB + 11.2) - 0.5
          ) * 0.5;
          float distB = length((fract(pB) - 0.5) - jitterB);
          float dotB = smoothstep(0.14, 0.025, distB);
          float bright = (sB - 0.9942) / 0.0058;
          col += vec3(1.0, 0.93, 0.80) * dotB * (0.45 + bright * 0.95) * uStarBoost;
        }

        // Sun or moon disc & atmospheric corona
        float sunDot = max(0.0, dot(d, sun));
        col += uSunColor * pow(sunDot, 14.0) * 0.36 * uSunGlow;
        col += mix(uSunColor, vec3(1.0), 0.45) * pow(sunDot, 160.0) * 1.25 * uSunGlow;
        col += mix(uSunColor, vec3(1.0), 0.75) * smoothstep(0.9990, 0.9997, sunDot) * 2.1;

        // Subtle lightning sky glow
        col += vec3(0.32, 0.44, 0.68) * uLightningFlash * 0.45;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  return { material, uniforms };
}
