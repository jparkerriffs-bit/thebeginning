import * as THREE from 'three';

export interface SkyDome {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
}

/**
 * Creates a gradient sky dome with a soft sun glow. The mesh must be
 * re-positioned onto the camera each frame (see `followCamera`) so the
 * dome always sits inside the camera's far plane regardless of pan/zoom.
 */
export function createSkyDome(sunDirection: THREE.Vector3): SkyDome {
  const geometry = new THREE.SphereGeometry(1400, 32, 20);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color(0x2b62a8) },
      uHorizon: { value: new THREE.Color(0x9ec7ec) },
      uGround: { value: new THREE.Color(0x6394c9) },
      uSunDir: { value: sunDirection.clone().normalize() },
      uSunColor: { value: new THREE.Color(0xfff2cf) },
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_Position.z = gl_Position.w;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      void main() {
        vec3 dir = normalize(vDir);
        float h = dir.y;
        vec3 col;
        if (h >= 0.0) {
          float t = pow(clamp(h, 0.0, 1.0), 0.55);
          col = mix(uHorizon, uZenith, t);
        } else {
          col = mix(uHorizon, uGround, clamp(-h * 6.0, 0.0, 1.0));
        }
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(sunAmt, 380.0) * 1.5 + pow(sunAmt, 20.0) * 0.16);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return { mesh, material };
}

/**
 * Subtle cinematic vignette applied after bloom, before tone mapping output.
 */
export const vignetteShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uStrength: { value: 0.34 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float d = length(vUv - 0.5) * 1.35;
      float vig = smoothstep(0.85, 0.25, d);
      c.rgb *= mix(1.0 - uStrength, 1.0, vig);
      gl_FragColor = c;
    }
  `,
};
