import {
  DoubleSide,
  LinearMipmapLinearFilter,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  type Texture,
  type WebGLRenderer,
} from 'three';

export const WORK_SCREEN_ASPECT = 1.6;

type ScreenTexture = {
  texture: Texture;
  ready: boolean;
  loaded: Promise<boolean>;
};

// Each stage owns a cache so repeated projects share an upload and one stage
// can release its textures without invalidating the other.
export function createWorkTextureCache(renderer: WebGLRenderer) {
  const loader = new TextureLoader();
  const entries = new Map<string, ScreenTexture>();
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  return {
    get(url: string): ScreenTexture {
      const cached = entries.get(url);
      if (cached) return cached;

      let resolve!: (ready: boolean) => void;
      const loaded = new Promise<boolean>((done) => { resolve = done; });
      const texture = loader.load(url, () => {
        const ready = entries.get(url) === entry;
        entry.ready = ready;
        resolve(ready);
      }, undefined, () => resolve(false));
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = anisotropy;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.generateMipmaps = true;
      const entry = { texture, ready: false, loaded };
      entries.set(url, entry);
      return entry;
    },
    dispose() {
      for (const { texture } of entries.values()) texture.dispose();
      entries.clear();
    },
  };
}

const vertexShader = `
  uniform vec2 uSize;
  uniform vec2 uMouse;
  uniform float uBend;
  uniform float uHover;
  uniform float uPerspective;
  varying vec2 coverUv;
  varying float bulge;

  void main() {
    coverUv = uv;
    vec2 fromMouse = uv - uMouse;
    bulge = uHover * exp(-14.0 * dot(fromMouse, fromMouse));
    float x = uv.x - 0.5;
    vec3 vertex = position;
    vertex.z += 0.18 * uSize.y * bulge - 0.9 * uSize.x * uBend * x * x;

    vec4 view = modelViewMatrix * vec4(vertex, 1.0);
    // The home stage uses an orthographic camera. Apply perspective at the
    // reel's reference depth while preserving its exact DOM scale there.
    if (uPerspective > 0.0) view.xy *= uPerspective / max(0.01, -view.z);
    gl_Position = projectionMatrix * view;
  }
`;

const fragmentShader = `
  uniform sampler2D uMap;
  uniform vec2 uSize;
  uniform float uRadius;
  uniform float uHover;
  uniform float uShift;
  uniform float uDim;
  uniform float uReflect;
  varying vec2 coverUv;
  varying float bulge;

  void main() {
    vec2 edge = abs((coverUv - 0.5) * uSize) - (0.5 * uSize - uRadius);
    float distanceToEdge = length(max(edge, 0.0)) + min(max(edge.x, edge.y), 0.0) - uRadius;
    float feather = fwidth(distanceToEdge);
    float alpha = 1.0 - smoothstep(-feather, feather, distanceToEdge);
    alpha *= mix(1.0, 0.2 * (1.0 - smoothstep(0.0, 0.7, coverUv.y)), uReflect);
    if (alpha <= 0.0) discard;

    vec2 sampleUv = mix(coverUv, vec2(0.5), 0.05 * uHover);
    vec3 color = texture2D(uMap, sampleUv).rgb;
    if (uShift > 0.0) {
      color.r = texture2D(uMap, sampleUv + vec2(uShift, 0.0)).r;
      color.b = texture2D(uMap, sampleUv - vec2(uShift, 0.0)).b;
    }
    color *= (gl_FrontFacing ? 1.0 : 0.28) * (1.12 * (1.0 - uDim) + 0.12 * bulge);
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
    #include <premultiplied_alpha_fragment>
  }
`;

export function createWorkScreen(texture: Texture, reflection = false) {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uMap: { value: texture },
      uSize: { value: new Vector2(WORK_SCREEN_ASPECT, 1) },
      uRadius: { value: 0.05 },
      uBend: { value: 0 },
      uHover: { value: 0 },
      uMouse: { value: new Vector2(0.5, 0.5) },
      uShift: { value: 0 },
      uDim: { value: 0 },
      uReflect: { value: reflection ? 1 : 0 },
      uPerspective: { value: 0 },
    },
    transparent: true,
    premultipliedAlpha: true,
    side: DoubleSide,
    forceSinglePass: true,
    depthWrite: !reflection,
    toneMapped: false,
  });
}
