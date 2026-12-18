import * as THREE from 'three';

export interface TerrainShaderUniforms {
  uRockTex: { value: THREE.Texture };
  uGrassTex: { value: THREE.Texture };
  uNoiseTex: { value: THREE.Texture };
  uPlanetRadius: { value: number };
  uHeightScale: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSnowCover: { value: number };
  uRainWetness: { value: number };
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

export function createTerrainMaterial(
  rockTex: THREE.Texture,
  grassTex: THREE.Texture,
  noiseTex: THREE.Texture,
  planetRadius: number,
  heightScale: number,
  sunDir: THREE.Vector3
): { material: THREE.MeshStandardMaterial; uniforms: TerrainShaderUniforms } {
  const uniforms: TerrainShaderUniforms = {
    uRockTex: { value: rockTex },
    uGrassTex: { value: grassTex },
    uNoiseTex: { value: noiseTex },
    uPlanetRadius: { value: planetRadius },
    uHeightScale: { value: heightScale },
    uSunDir: { value: sunDir.clone().normalize() },
    uSnowCover: { value: 0 },
    uRainWetness: { value: 0 },
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRockTex = uniforms.uRockTex;
    shader.uniforms.uGrassTex = uniforms.uGrassTex;
    shader.uniforms.uNoiseTex = uniforms.uNoiseTex;
    shader.uniforms.uPlanetRadius = uniforms.uPlanetRadius;
    shader.uniforms.uHeightScale = uniforms.uHeightScale;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uSnowCover = uniforms.uSnowCover;
    shader.uniforms.uRainWetness = uniforms.uRainWetness;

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
        uniform float uPlanetRadius;
        uniform float uHeightScale;
        uniform vec3 uSunDir;
        uniform float uSnowCover;
        uniform float uRainWetness;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vPath;
        varying float vConcavity;

        vec3 sampleTriplanar(sampler2D tex, vec3 pos, vec3 nrm, float scale) {
          vec3 w = pow(abs(nrm), vec3(4.5));
          w /= max(0.0001, w.x + w.y + w.z);
          vec3 cx = texture2D(tex, pos.zy * scale).rgb;
          vec3 cy = texture2D(tex, pos.xz * scale).rgb;
          vec3 cz = texture2D(tex, pos.xy * scale).rgb;
          return cx * w.x + cy * w.y + cz * w.z;
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 radialUp = normalize(vWorldPos);
        vec3 wNorm = normalize(vWorldNormal);
        float alt = (length(vWorldPos) - uPlanetRadius) / max(0.0001, uHeightScale);
        float upDot = clamp(dot(wNorm, radialUp), 0.0, 1.0);

        // Multi-scale procedural triplanar noise + dual-scale painterly grass turf texture
        // Layered broad + mid + fine scales create rich dark-to-bright green shading & shape across flat land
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

        // Rich 4-tone sculptural green palette: deep forest -> rich emerald -> vibrant meadow -> sunlit lime
        vec3 deepForest = vec3(0.032, 0.165, 0.042);
        vec3 richEmerald = vec3(0.072, 0.305, 0.068);
        vec3 vibrantMeadow = vec3(0.165, 0.485, 0.105);
        vec3 sunlitLime = vec3(0.365, 0.645, 0.115);
        vec3 grassHigh = vec3(0.42, 0.58, 0.14);

        // Sweeping organic tonal waves that give flat land clear 3D depth & painterly shape
        float toneWave = clamp(nBroad * 0.52 + nMacro * 0.36 + nMicro * 0.12, 0.0, 1.0);
        float deepShadePatch = smoothstep(0.52, 0.18, toneWave);
        float brightSunPatch = smoothstep(0.46, 0.84, toneWave * 0.72 + nRidge * 0.28);
        float rimBevel = smoothstep(0.96, 0.80, upDot); // darker green rim right along cliff shoulders

        vec3 grassBiome = mix(richEmerald, vibrantMeadow, smoothstep(0.24, 0.74, toneWave));
        grassBiome = mix(grassBiome, deepForest, clamp(deepShadePatch * 0.72 + vConcavity * 0.95 + rimBevel * 0.48, 0.0, 0.88));
        grassBiome = mix(grassBiome, sunlitLime, brightSunPatch * 0.62 * (1.0 - rimBevel * 0.65));

        float highFactor = smoothstep(260.0, 490.0, alt);
        grassBiome = mix(grassBiome, grassHigh, highFactor * 0.55);

        // Blend painterly turf texture detail while preserving deep tonal shading contrast
        vec3 grassCol = mix(grassBiome, turfSample * (0.58 + 0.88 * toneWave), 0.46);
        grassCol *= 0.86 + 0.28 * nMicro;

        // Alpine snow dusting only on very high peaks
        float snowMask = smoothstep(540.0, 660.0, alt + (nMacro - 0.5) * 65.0) * smoothstep(0.62, 0.84, upDot);
        grassCol = mix(grassCol, vec3(0.84, 0.90, 0.94), snowMask * 0.86);

        // Smooth natural coastal cliff stone shading (avoids jagged per-triangle flat-shaded spikes)
        vec3 cliffNorm = wNorm;
        float sunFace = clamp(dot(cliffNorm, uSunDir) * 0.5 + 0.5, 0.0, 1.0);
        float heightGrad = smoothstep(-20.0, 240.0, alt);
        float subtleGrain = (nMacro - 0.5) * 0.14 + (nMicro - 0.5) * 0.05;
        vec3 rockTexSoft = sampleTriplanar(uRockTex, vWorldPos, cliffNorm, 0.022);
        float softTexLuma = dot(rockTexSoft, vec3(0.3, 0.59, 0.11));

        // Cool weathered dark coastal granite/slate palette (eliminates pale beige/sand look on sunlit banks)
        vec3 rockBaseSlate = vec3(0.055, 0.068, 0.078);
        vec3 rockMidSlate = vec3(0.125, 0.132, 0.128);
        vec3 rockSunGranite = vec3(0.195, 0.198, 0.185);
        vec3 coastalMoss = vec3(0.055, 0.155, 0.058);

        vec3 rockCol = mix(rockBaseSlate, rockMidSlate, clamp(heightGrad * 0.68 + 0.22 + subtleGrain, 0.0, 1.0));
        rockCol = mix(rockCol, rockSunGranite, smoothstep(0.38, 0.90, sunFace) * 0.55);
        // Subtle moss patches clinging to rocky cliff shoulders and damp darkening near sea level
        float rockMossMask = smoothstep(0.42, 0.74, upDot) * smoothstep(0.32, 0.75, nMacro) * smoothstep(4.0, 48.0, alt);
        rockCol = mix(rockCol, coastalMoss, rockMossMask * 0.58);
        float wetRockDarken = 1.0 - smoothstep(-6.0, 28.0, alt);
        rockCol *= mix(1.0, 0.62, wetRockDarken * 0.85);
        rockCol *= mix(1.0, 0.86 + softTexLuma * 0.28, 0.26);

        // Tighter grass-to-rock cliff transition so gentle coastal banks remain lush green
        // while true steep drop-offs read cleanly as weathered dark granite cliffs
        float raggedEdge = (nMicro - 0.5) * 0.10 + (nMacro - 0.5) * 0.06;
        float cliffBlend = smoothstep(0.76 + raggedEdge, 0.52 + raggedEdge, upDot);
        float lipShadowBand = smoothstep(0.79 + raggedEdge, 0.68 + raggedEdge, upDot)
                            * smoothstep(0.48 + raggedEdge, 0.64 + raggedEdge, upDot);

        vec3 surfCol = mix(grassCol, rockCol, cliffBlend);
        surfCol *= 1.0 - lipShadowBand * 0.28;

        // Lush coastal emerald meadow down to the waterline & deep teal seabed below water
        float shoreTop = 28.0 + (nMacro - 0.5) * 14.0;
        float shoreMask = (1.0 - smoothstep(2.0, shoreTop, alt)) * smoothstep(0.42, 0.72, upDot);
        vec3 lushShore = mix(deepForest, richEmerald, 0.45 + toneWave * 0.45);
        vec3 dampShore = deepForest * 0.86;
        vec3 seabedCol = vec3(0.06, 0.24, 0.30);
        float wetMask = 1.0 - smoothstep(-8.0, 14.0, alt);
        vec3 coastalCol = mix(lushShore, dampShore, wetMask * 0.68);
        coastalCol = mix(coastalCol, seabedCol, smoothstep(-4.0, -80.0, alt));
        surfCol = mix(surfCol, coastalCol, clamp(shoreMask * 0.84 + smoothstep(4.0, -18.0, alt), 0.0, 1.0));

        // Sculpted green shading across plateaus, bases & lanes:
        // Deep dark forest-emerald borders transitioning into rich rolling emerald & sunlit lime-green interiors
        float pathEdge = smoothstep(0.14, 0.56, vPath + (nMicro - 0.5) * 0.18);
        float pathMask = pathEdge * smoothstep(0.56, 0.76, upDot) * smoothstep(8.0, 24.0, alt);
        float laneCoreT = smoothstep(0.20, 0.80, vPath);
        vec3 plateauShade = mix(deepForest, richEmerald, smoothstep(0.15, 0.65, toneWave));
        vec3 plateauMid = mix(richEmerald, vibrantMeadow, smoothstep(0.22, 0.76, toneWave));
        vec3 plateauLit = mix(vibrantMeadow, sunlitLime, smoothstep(0.40, 0.86, toneWave * 0.70 + nRidge * 0.30));

        vec3 lushLaneCore = mix(plateauShade, plateauMid, smoothstep(0.18, 0.58, toneWave));
        lushLaneCore = mix(lushLaneCore, plateauLit, brightSunPatch * 0.72);
        lushLaneCore = mix(lushLaneCore, turfSample * (0.62 + 0.84 * toneWave), 0.38);

        // Sculptural edge-to-center bevel: darker shaded emerald border framing brighter sculpted interiors
        vec3 lushLaneBorder = mix(deepForest, richEmerald, 0.45 + 0.35 * nMacro);
        vec3 lushLaneCol = mix(lushLaneBorder, lushLaneCore, laneCoreT);
        // Subtle contour bands from elevation so central mounds & gentle slopes visibly pop in green tone
        float hillCrown = smoothstep(245.0, 360.0, alt);
        lushLaneCol = mix(lushLaneCol, sunlitLime * 0.96, hillCrown * 0.32);
        lushLaneCol *= 0.86 + 0.26 * (nMacro * 0.60 + nMicro * 0.40);
        surfCol = mix(surfCol, lushLaneCol, pathMask * 0.92);

        // Dynamic weather snow blanket on upward surfaces above sea level (balanced albedo so sunlit snow never blows out or blooms)
        if (uSnowCover > 0.005) {
          float drift = nBroad * 0.45 + nMacro * 0.35 + nMicro * 0.20;
          float aboveWater = smoothstep(4.0, 24.0, alt);
          float flatSnow = smoothstep(0.56 - uSnowCover * 0.16, 0.84, upDot + (drift - 0.5) * 0.22);
          float weatherSnow = clamp(uSnowCover * flatSnow * aboveWater * (0.72 + 0.32 * drift), 0.0, 0.90);
          vec3 snowShadow = vec3(0.28, 0.39, 0.52);
          vec3 snowMid = vec3(0.44, 0.52, 0.60);
          vec3 snowCrest = vec3(0.56, 0.62, 0.68);
          vec3 freshSnow = mix(snowShadow, snowMid, smoothstep(0.20, 0.62, drift));
          freshSnow = mix(freshSnow, snowCrest, smoothstep(0.52, 0.88, drift));
          freshSnow *= mix(1.0, 0.78, vConcavity * 0.85);
          surfCol = mix(surfCol, freshSnow, weatherSnow);
        }

        // Rain-dampened surface darkening & glistening puddle patches above water
        if (uRainWetness > 0.005) {
          float dryLand = smoothstep(2.0, 18.0, alt);
          float puddlePatch = smoothstep(0.38, 0.72, nBroad * 0.65 + nMacro * 0.35) * smoothstep(0.72, 0.94, upDot);
          surfCol *= 1.0 - uRainWetness * dryLand * (0.16 + puddlePatch * 0.14);
        }

        // Deeper concavity ambient occlusion & hillside shadow sculpting
        float ao = clamp(1.0 - vConcavity * 0.48, 0.50, 1.04);
        surfCol *= ao;

        diffuseColor.rgb = surfCol;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float altRough = (length(vWorldPos) - uPlanetRadius) / max(0.0001, uHeightScale);
        vec3 radUpR = normalize(vWorldPos);
        float upDotR = clamp(dot(normalize(vWorldNormal), radUpR), 0.0, 1.0);
        float wetShore = smoothstep(16.0, -2.0, altRough) * smoothstep(-35.0, -4.0, altRough);
        float puddleNoise = sampleTriplanar(uNoiseTex, vWorldPos, radUpR, 0.016).r;
        float puddleMask = smoothstep(0.42, 0.74, puddleNoise) * smoothstep(0.74, 0.95, upDotR);
        float rainGloss = uRainWetness * smoothstep(2.0, 16.0, altRough) * (0.58 + puddleMask * 0.36);
        roughnessFactor = mix(0.90, 0.14, clamp(wetShore * 0.78 + rainGloss, 0.0, 0.94));`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 radUp = normalize(vWorldPos);
          float altN = (length(vWorldPos) - uPlanetRadius) / max(0.0001, uHeightScale);
          float upD = clamp(dot(normalize(vWorldNormal), radUp), 0.0, 1.0);
          float slopeFactor = smoothstep(0.84, 0.56, upD);
          float grassMaskN = (1.0 - slopeFactor) * smoothstep(6.0, 22.0, altN);

          if (slopeFactor > 0.03) {
            // Smooth weathered rock strata relief on cliffs without hard polygon triangle facets
            vec3 rockS = sampleTriplanar(uRockTex, vWorldPos, normalize(vWorldNormal), 0.032);
            vec3 rockN = sampleTriplanar(uNoiseTex, vWorldPos, normalize(vWorldNormal), 0.025);
            float hRock = dot(rockS, vec3(0.30, 0.59, 0.11)) * 0.65 + rockN.r * 0.35;
            float rockBump = 0.28 * slopeFactor;
            vec3 dPosX = dFdx(vViewPosition);
            vec3 dPosY = dFdy(vViewPosition);
            float dHx = dFdx(hRock);
            float dHy = dFdy(hRock);
            vec3 r1 = cross(dPosY, normal);
            vec3 r2 = cross(normal, dPosX);
            float det = dot(dPosX, r1);
            if (abs(det) > 1e-6) {
              vec3 surfGrad = sign(det) * (dHx * r1 + dHy * r2);
              normal = normalize(abs(det) * normal - surfGrad * rockBump);
            }
          } else if (grassMaskN > 0.05) {
            // Combine broad rolling hillock relief + crisp turf blade detail so flat green land has tactile 3D shape
            vec3 hillWave = sampleTriplanar(uNoiseTex, vWorldPos, radUp, 0.019);
            vec3 grassS = sampleTriplanar(uGrassTex, vWorldPos, radUp, 0.095);
            float hVal = hillWave.r * 0.58 + dot(grassS, vec3(0.28, 0.62, 0.10)) * 0.42;
            float wetFlatten = 1.0 - uRainWetness * smoothstep(0.45, 0.78, hillWave.r) * 0.62;
            float bumpStrength = 0.24 * grassMaskN * (1.0 - uSnowCover * 0.25) * wetFlatten;
            vec3 dPosX = dFdx(vViewPosition);
            vec3 dPosY = dFdy(vViewPosition);
            float dHx = dFdx(hVal);
            float dHy = dFdy(hVal);
            vec3 r1 = cross(dPosY, normal);
            vec3 r2 = cross(normal, dPosX);
            float det = dot(dPosX, r1);
            if (abs(det) > 1e-6) {
              vec3 surfGrad = sign(det) * (dHx * r1 + dHy * r2);
              normal = normalize(abs(det) * normal - surfGrad * bumpStrength);
            }
          }
        }`
      );
  };

  material.customProgramCacheKey = () => 'terrasphere-painterly-terrain-v4';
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

      void main() {
        vec3 n = normalize(position);
        vec3 worldN = normalize(mat3(modelMatrix) * n);
        vec4 wp = modelMatrix * vec4(position, 1.0);

        // Multi-directional spherical wave trains for lively, rolling ocean swells
        float p1 = dot(n, vec3(28.0, 14.0, 22.0)) + uTime * 2.15;
        float p2 = dot(n, vec3(-19.0, 26.0, 24.0)) - uTime * 1.75;
        float p3 = dot(n, vec3(15.0, -32.0, 31.0)) + uTime * 2.85;
        float p4 = dot(n, vec3(-38.0, -18.0, 29.0)) - uTime * 3.40;

        float w1 = sin(p1) * 0.46;
        float w2 = cos(p2) * 0.34;
        float w3 = sin(p3) * 0.24;
        float w4 = cos(p4) * 0.16;
        float swell = w1 + w2 + w3 + w4;

        // Sharpen wave crests slightly for crisp oceanic motion
        float crest = swell + 0.18 * (w1 * w1 + w2 * w2);
        float amp = 0.42 * uWaveStrength;
        wp.xyz += worldN * (crest * amp);

        vWorldPos = wp.xyz;
        vNormalDir = worldN;
        vWaveHeight = crest;
        vWaveSlope = vec2(
          cos(p1) * 0.48 - sin(p2) * 0.36 + cos(p3) * 0.26,
          -sin(p2) * 0.42 + cos(p3) * 0.32 - sin(p4) * 0.24
        ) * uWaveStrength;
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

      varying vec3 vWorldPos;
      varying vec3 vNormalDir;
      varying float vWaveHeight;
      varying vec2 vWaveSlope;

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

      void main() {
        vec3 N = normalize(vNormalDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float terrainAlt = sampleOctHeightBilinear(N);
        float waterDepth = max(0.0, -terrainAlt);

        // Tangent basis for capillary wave normals, coastal foam probing & screen-space-like reflections
        vec3 tangent = normalize(cross(abs(N.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), N));
        vec3 bitangent = cross(N, tangent);
        float shoreProbe = 0.0135;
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
        float nearLandContact = smoothstep(-28.0, 12.0, hNear);
        float shallowProximity = smoothstep(-58.0, 6.0, hWide);

        // 4-layer animated wave normals (swell + crossing mid-waves + fine sparkling capillary ripples)
        vec3 flowA = vWorldPos + vec3(uTime * 1.65, -uTime * 0.95, uTime * 1.25);
        vec3 flowB = vWorldPos - vec3(uTime * 1.20, uTime * 1.38, -uTime * 0.92);
        vec3 flowC = vWorldPos + vec3(-uTime * 2.15, uTime * 1.55, uTime * 1.75);
        vec3 flowD = vWorldPos + vec3(uTime * 2.80, uTime * 1.95, -uTime * 2.35);
        vec3 nA = sampleTriplanarNoise(flowA, N, 0.044);
        vec3 nB = sampleTriplanarNoise(flowB, N, 0.078);
        vec3 nC = sampleTriplanarNoise(flowC, N, 0.135);
        vec3 nD = sampleTriplanarNoise(flowD, N, 0.245);
        float ripple = (nA.g * 0.40 + nB.g * 0.30 + nC.g * 0.18 + nD.r * 0.12);

        // Analytical multi-wave capillary micro-slopes blended with triplanar ripple gradients
        float microX = cos(dot(vWorldPos, vec3(0.42, 0.17, 0.35)) + uTime * 2.4 + nA.r * 2.8) * 0.075;
        float microY = sin(dot(vWorldPos, vec3(-0.36, 0.24, 0.44)) - uTime * 2.1 + nB.g * 2.8) * 0.075;
        float chopX = ((nA.r - 0.5) * 0.24 + (nC.r - 0.5) * 0.16 + (nD.r - 0.5) * 0.10 + microX + vWaveSlope.x * 0.16) * uWaveStrength;
        float chopY = ((nB.r - 0.5) * 0.24 + (nC.b - 0.5) * 0.16 + (nD.g - 0.5) * 0.10 + microY + vWaveSlope.y * 0.16) * uWaveStrength;
        vec3 wN = normalize(N + tangent * chopX + bitangent * chopY);

        // Depth-based water absorption: clear turquoise shallows -> cerulean -> deep abyss
        vec3 shallowTurquoise = vec3(0.20, 0.88, 0.84);
        vec3 midCerulean = vec3(0.06, 0.44, 0.69);
        vec3 deepAbyss = mix(vec3(0.02, 0.13, 0.30), uDeepTint, 0.55);

        float shallowDepthT = smoothstep(0.0, 88.0, waterDepth);
        float shallowMask = clamp((1.0 - shallowDepthT) + shallowProximity * 0.54, 0.0, 1.0);
        float deepT = smoothstep(46.0, 195.0, waterDepth) * (1.0 - shallowProximity * 0.45);
        vec3 waterCol = mix(midCerulean, deepAbyss, deepT);
        waterCol = mix(waterCol, shallowTurquoise, shallowMask * 0.88);

        // Wave-crest brightening & trough deepening
        float crestFactor = smoothstep(-0.35, 0.85, vWaveHeight + (ripple - 0.5) * 0.65);
        waterCol *= mix(0.85, 1.16, crestFactor);
        waterCol += vec3(0.05, 0.17, 0.19) * smoothstep(0.55, 1.05, vWaveHeight + (nA.g - 0.5) * 0.45) * 0.48;

        // Shallow turquoise caustics shimmer
        float causticZone = clamp((1.0 - smoothstep(4.0, 96.0, waterDepth)) + shallowProximity * 0.35, 0.0, 1.0);
        float causticNet = smoothstep(0.55, 0.89, nA.b * 0.52 + nB.b * 0.52);
        waterCol += vec3(0.24, 0.80, 0.78) * causticNet * causticZone * 0.36;

        // Depth-based shoreline foam: crisp frothy contact edge + animated rolling surf bands + foam lace
        float foamZone = clamp((1.0 - smoothstep(0.0, 38.0, waterDepth)) + nearLandContact * 0.66, 0.0, 1.0);
        float surfA = sin(waterDepth * 0.46 - uTime * 3.10 + ripple * 5.4 + vWaveHeight * 1.1) * 0.5 + 0.5;
        float surfB = sin(waterDepth * 0.24 - uTime * 1.95 + nB.g * 4.2) * 0.5 + 0.5;
        float foamLace = smoothstep(0.24, 0.78, nA.r * 0.45 + nC.g * 0.35 + nD.b * 0.20);
        float foamRing = smoothstep(0.38, 0.74, (surfA * 0.68 + surfB * 0.32) * foamZone * (0.76 + 0.44 * foamLace) + foamZone * 0.34);
        float shoreEdge = clamp((1.0 - smoothstep(0.0, 9.5, waterDepth)) + nearLandContact * 0.86, 0.0, 1.0)
                        * smoothstep(0.12, 0.56, foamLace + 0.38);

        float chopNoise = nA.r * 0.42 + nB.g * 0.34 + nC.r * 0.24;
        float whitecapThresh = mix(0.86, 0.68, clamp(uWaveStrength - 0.85, 0.0, 1.0));
        float whitecaps = smoothstep(whitecapThresh, whitecapThresh + 0.14, vWaveHeight * 0.48 + chopNoise * 0.72)
                        * smoothstep(14.0, 52.0, waterDepth) * (0.24 + 0.22 * uWaveStrength);
        float foamMask = clamp(foamRing * 0.82 + shoreEdge * 0.95 + whitecaps, 0.0, 1.0);

        // Day/dawn/dusk/night lighting & terminator
        float ndotl = dot(wN, L);
        float dayFactor = smoothstep(-0.24, 0.30, ndotl);
        float lightIntensity = mix(0.20, 1.02, dayFactor) * uAmbientLight;

        // Screen-space / world-space Fresnel reflections (sky gradient + drifting clouds + coastal island silhouettes)
        float ndv = clamp(dot(wN, V), 0.0, 1.0);
        float fresnel = clamp(0.05 + 0.88 * pow(1.0 - ndv, 3.2), 0.05, 0.94);
        vec3 R = reflect(-V, wN);
        float reflElev = clamp(dot(R, N), 0.0, 1.0);

        vec3 nightRefl = mix(vec3(0.04, 0.09, 0.22), uDeepTint * 1.35, 0.5);
        vec3 horizonSky = mix(nightRefl, uSkyReflectColor * 1.15, dayFactor);
        vec3 zenithSky = mix(nightRefl * 0.85, uSkyReflectColor * 0.76, dayFactor);
        vec3 envRefl = mix(horizonSky, zenithSky, smoothstep(0.04, 0.62, reflElev));

        // Reflected cloud wisps distorted by wave normals (and lit up during lightning flashes)
        vec2 reflCloudUV = vec2(dot(R, tangent), dot(R, bitangent)) / (reflElev + 0.32);
        float cloudReflN = texture2D(uNoiseTex, fract(reflCloudUV * 0.18 + vec2(uTime * 0.009, -uTime * 0.005))).r * 0.62
                         + texture2D(uNoiseTex, fract(reflCloudUV * 0.42 - vec2(uTime * 0.011, uTime * 0.006))).g * 0.38;
        float cloudReflMask = smoothstep(0.54, 0.80, cloudReflN) * smoothstep(0.05, 0.40, reflElev);
        vec3 cloudReflCol = mix(vec3(0.32, 0.40, 0.54), vec3(0.95, 0.97, 1.0), dayFactor)
                          + vec3(0.75, 0.88, 1.0) * uLightningFlash * 0.85;
        envRefl = mix(envRefl, cloudReflCol, cloudReflMask * 0.46);

        // Planar / screen-space coastal reflection probe along the reflected view ray
        vec3 reflTan = R - N * dot(R, N);
        float reflTanLen = length(reflTan);
        if (reflTanLen > 0.001) {
          vec3 marchDir = reflTan / reflTanLen;
          // Perturb ray subtly with wave chop for natural rippled island reflections
          float hRefl1 = sampleOctHeightBilinear(normalize(N + marchDir * (0.022 + chopX * 0.014)));
          float hRefl2 = sampleOctHeightBilinear(normalize(N + marchDir * (0.052 + chopY * 0.018)));
          float hReflMax = max(hRefl1, hRefl2 * 0.92);
          float coastalHit = smoothstep(4.0, 58.0, hReflMax);
          float grazingBoost = 1.0 - smoothstep(0.08, 0.62, reflElev);
          vec3 islandReflCol = mix(vec3(0.14, 0.30, 0.16), vec3(0.34, 0.36, 0.32), smoothstep(42.0, 145.0, hReflMax));
          islandReflCol *= mix(0.22, 0.92, dayFactor) * max(0.5, uAmbientLight);
          envRefl = mix(envRefl, islandReflCol, coastalHit * grazingBoost * 0.64);
        }

        waterCol = waterCol * lightIntensity;
        waterCol = mix(waterCol, envRefl, fresnel * 0.66);

        // Sun / moon wave-crest specular glitter (tight crests + warm shimmer path)
        vec3 H = normalize(L + V);
        float specTight = pow(max(0.0, dot(wN, H)), 195.0) * 1.56;
        float specBroad = pow(max(0.0, dot(wN, H)), 28.0) * 0.22;
        waterCol += uSunColor * (specTight + specBroad) * mix(0.22, 1.0, dayFactor) * (0.55 + 0.45 * uAmbientLight);

        // Lightning flash reflection on wet wave facets
        if (uLightningFlash > 0.005) {
          waterCol += vec3(0.68, 0.84, 1.0) * uLightningFlash * (0.28 + fresnel * 0.68 + crestFactor * 0.25);
        }

        // Blend crisp white-aqua shoreline foam on top (kept below bloom threshold so foam stays sharp)
        vec3 foamTint = mix(vec3(0.62, 0.74, 0.84), uSunColor * 0.24 + vec3(0.66, 0.74, 0.76), dayFactor);
        vec3 foamCol = foamTint * mix(0.28, 0.90, dayFactor) * max(0.45, uAmbientLight)
                     + vec3(0.65, 0.80, 1.0) * uLightningFlash * 0.50;
        vec3 finalCol = mix(waterCol, foamCol, foamMask);

        float alpha = clamp(mix(0.68, 0.97, smoothstep(0.0, 48.0, waterDepth)) + foamMask * 0.28, 0.64, 0.98);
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
