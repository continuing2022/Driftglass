import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Euler,
  ExtrudeGeometry,
  Group,
  HalfFloatType,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  ShadowMaterial,
  OrthographicCamera,
  Plane,
  PlaneGeometry,
  PointLight,
  PMREMGenerator,
  Quaternion,
  Raycaster,
  Scene,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { FontLoader, type FontData } from 'three/addons/loaders/FontLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import typeface from '../assets/make.typeface.json';
import {
  DEPTH_LIMIT,
  FIXED_STEP,
  FLOOR_DEPTH,
  FLOOR_THICKNESS,
  StagePhysics,
  letterColliders,
  loadRapier,
  pieceColliders,
  type StageRigidBody,
} from './stagePhysics';
import type { ColliderDesc, RigidBody } from '@dimforge/rapier3d-compat';
import { createReelScreens } from './reelScreens';

export interface OopsStageController {
  addAccidentPiece: () => void;
  tidyUp: () => void;
  playHeroIntro: (quick?: boolean) => void;
  celebrate: () => void;
  setGravity: (enabled: boolean) => void;
  setDualityProgress: (progress: number) => void;
  dispose: () => void;
}

interface PlaygroundItem {
  mesh: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  rigid?: StageRigidBody;
  pushAfter?: number;
}

interface Letter extends PlaygroundItem {
  mesh: Mesh<ExtrudeGeometry, MeshPhysicalMaterial>;
  center: Vector3;
  heroHome: Vector3;
  heroRot: Vector3;
  pileHome: Vector3;
  pileRot: Vector3;
  released: boolean;
}

interface DroppedPiece extends PlaygroundItem {
  fade?: number;
}

interface DebrisItem {
  mesh: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  normX: number;
  normY: number;
  depth: number;
  rotSpeed: Vector3;
  baseScale: number;
  push: Vector2;
}

interface SatelliteItem {
  mesh: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  orbitRadius: number;
  orbitSpeed: number;
  orbitPhase: number;
  orbitTilt: number;
  baseScale: number;
  rotSpeed: Vector3;
}

function createRoundedRectShape(w: number, h: number, r: number): Shape {
  const shape = new Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return shape;
}

function createBangGeometry() {
  // Build a sculptural exclamation mark matching oops! hero proportions (tapered stem + round dot)
  const stemShape = new Shape();
  stemShape.moveTo(-0.21, -0.18);
  stemShape.lineTo(0.21, -0.18);
  stemShape.lineTo(0.27, 1.18);
  stemShape.lineTo(-0.27, 1.18);
  stemShape.closePath();

  const dotShape = new Shape();
  dotShape.absarc(0, -0.66, 0.24, 0, Math.PI * 2, false);

  const extrudeSettings = {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.055,
    bevelSegments: 5,
    curveSegments: 24,
  };

  return new ExtrudeGeometry([stemShape, dotShape], extrudeSettings);
}

const LETTER_SPECS = [
  { char: 'm', color: '#141414', roughness: 0.2, metalness: 0.25, clearcoat: 0.85, tilt: -0.09 },
  { char: 'a', color: '#909499', roughness: 0.16, metalness: 0.88, clearcoat: 0.65, tilt: 0.06 },
  { char: 'k', color: '#ff4324', roughness: 0.24, metalness: 0.04, clearcoat: 0.76, tilt: -0.05 },
  { char: 'e', color: '#f7f4ee', roughness: 0.3, metalness: 0.02, clearcoat: 0.6, tilt: 0.08 },
  { char: '!', color: '#ff3d17', roughness: 0.22, metalness: 0.06, clearcoat: 0.82, tilt: -0.07 },
] as const;

const PIECE_COLORS = ['#ff3d17', '#141414', '#f7f4ee', '#9ca0a6'];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function createOopsStage(
  canvas: HTMLCanvasElement,
  callbacks: {
    onAccident: () => void;
    onReady: () => void;
    onLost: () => void;
  },
): OopsStageController {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) throw new Error('WebGL2 unavailable');

  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const sceneTarget = new WebGLRenderTarget(1, 1, {
    type: gl.getExtension('EXT_color_buffer_float') ? HalfFloatType : undefined,
    samples: Math.min(2, renderer.capabilities.maxSamples),
  });
  const postLayer = new Scene();
  const postCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMaterial = new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      image: { value: sceneTarget.texture },
      energy: { value: 0 },
      diveSpeed: { value: 0 },
      flash: { value: 0 },
      elapsed: { value: 0 },
    },
    vertexShader: `
      varying vec2 screenUv;
      void main() {
        screenUv = uv;
        gl_Position = vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 screenUv;
      uniform sampler2D image;
      uniform float energy;
      uniform float diveSpeed;
      uniform float flash;
      uniform float elapsed;
      void main() {
        vec2 centered = screenUv - 0.5;
        vec2 uv = 0.5 + centered * (1.0 + diveSpeed * 0.07 * dot(centered, centered));
        float bar = floor(uv.y * 38.0);
        float noise = fract(sin(dot(vec2(bar, floor(elapsed * 29.0)), vec2(23.1, 51.8))) * 47329.17);
        uv.x += step(0.977, noise) * max(0.0, energy - 0.56) * 0.014;
        vec2 shift = vec2((uv.x - 0.5) * (energy * 0.008 + flash * 0.006), 0.0)
          + centered * diveSpeed * 0.025;
        vec4 center = vec4(0.0);
        vec4 left = vec4(0.0);
        vec4 right = vec4(0.0);
        if (diveSpeed > 0.02) {
          for (int i = 0; i < 9; i++) {
            vec2 sampleUv = uv + vec2(0.0, (float(i) / 8.0 - 0.5) * diveSpeed * 0.1);
            center += texture2D(image, sampleUv);
            left += texture2D(image, sampleUv + shift);
            right += texture2D(image, sampleUv - shift);
          }
          center /= 9.0;
          left /= 9.0;
          right /= 9.0;
        } else {
          center = texture2D(image, uv);
          left = texture2D(image, uv + shift);
          right = texture2D(image, uv - shift);
        }
        vec3 color = vec3(left.r, center.g, right.b) * (1.0 + flash * 0.2);
        float alpha = max(center.a, max(left.a, right.a) * 0.64);
        float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        color *= 1.0 + grain * energy * 0.08;
        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const postPlane = new PlaneGeometry(2, 2);
  const postMesh = new Mesh(postPlane, postMaterial);
  postMesh.frustumCulled = false;
  postLayer.add(postMesh);
  const renderSize = new Vector2();
  function resizePostLayer() {
    renderer.getDrawingBufferSize(renderSize);
    sceneTarget.setSize(renderSize.x, renderSize.y);
  }

  const scene = new Scene();
  const room = new RoomEnvironment();
  const pmrem = new PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(room, 0.042);
  scene.environment = envRT.texture;
  room.dispose();
  pmrem.dispose();

  const cameraDistance = 14;
  const cameraPitch = 11 * Math.PI / 180;
  const camera = new OrthographicCamera(-6, 6, 3.5, -3.5, 0.1, 80);
  camera.position.set(0, Math.tan(cameraPitch) * cameraDistance, cameraDistance);
  camera.lookAt(0, 0, 0);

  scene.add(new AmbientLight('#fff6ec', 0.78));

  const keyLight = new DirectionalLight('#fff4ea', 2.65);
  keyLight.position.set(-3.2, 7.8, 6.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.radius = 5;
  Object.assign(keyLight.shadow.camera, { left: -16, right: 16, top: 12, bottom: -10, near: 0.4, far: 42 });
  keyLight.shadow.bias = -0.00035;
  keyLight.shadow.normalBias = 0.012;
  keyLight.shadow.intensity = 0.72;
  scene.add(keyLight);

  const rimLight = new PointLight('#9abaff', 28);
  rimLight.position.set(5.2, 2.4, 5);
  scene.add(rimLight);

  const warmFill = new PointLight('#ff8a6b', 16);
  warmFill.position.set(-5, -2.5, 4);
  scene.add(warmFill);

  // Shared reusable piece geometries
  const roundedCubeShape = createRoundedRectShape(0.46, 0.46, 0.09);
  const sharedGeometries: BufferGeometry[] = [
    new SphereGeometry(0.28, 28, 20),
    new TorusGeometry(0.23, 0.095, 18, 32),
    new CapsuleGeometry(0.145, 0.36, 8, 18),
    new ExtrudeGeometry(roundedCubeShape, {
      depth: 0.3,
      bevelEnabled: true,
      bevelSize: 0.04,
      bevelThickness: 0.04,
      bevelSegments: 3,
    }),
    new ConeGeometry(0.25, 0.48, 24),
    new CylinderGeometry(0.24, 0.24, 0.14, 24),
  ];
  sharedGeometries[3].center();

  // 1. Physics playground group (serves Hero at top and CTA Pile at bottom)
  const playgroundGroup = new Group();
  scene.add(playgroundGroup);

  const floorGeometry = new BoxGeometry(1, FLOOR_THICKNESS, FLOOR_DEPTH);
  const lipGeometry = new BoxGeometry(1, 0.016, 0.02);
  const seamGeometry = new BoxGeometry(0.012, 0.012, FLOOR_DEPTH);
  const floorMaterial = new MeshStandardMaterial({ color: '#d9d5cd', roughness: 0.9 });
  const pileFloorMaterial = new MeshBasicMaterial({ color: '#f04a28', toneMapped: false });
  const floorShadowMaterial = new ShadowMaterial({ opacity: 0.22, color: '#1a1612' });
  const lipMaterial = new MeshBasicMaterial({ color: '#f6f3ee', toneMapped: false });
  const seamMaterial = new MeshBasicMaterial({ color: '#c9c3b8', toneMapped: false });
  const floorBackZ = -0.42;
  const heroFrontInset = 0.9;

  function createFloorSlab(material: MeshBasicMaterial | MeshStandardMaterial, dressed: boolean) {
    const slab = new Mesh(floorGeometry, material);
    slab.castShadow = false;
    if (dressed) {
      slab.receiveShadow = true;
      const lip = new Mesh(lipGeometry, lipMaterial);
      lip.position.set(0, FLOOR_THICKNESS / 2 + 0.008, -FLOOR_DEPTH / 2 + 0.012);
      slab.add(lip);
    } else {
      const shadow = new Mesh(floorGeometry, floorShadowMaterial);
      shadow.position.y = 0.01;
      shadow.receiveShadow = true;
      slab.add(shadow);
    }
    playgroundGroup.add(slab);
    return slab;
  }

  const trapdoors = [-1, 1].map((side) => ({
    side,
    slab: createFloorSlab(floorMaterial, true),
    rigid: undefined as StageRigidBody | undefined,
  }));
  const pileFloor = createFloorSlab(pileFloorMaterial, false);
  pileFloor.visible = false;
  const floorSeam = new Mesh(seamGeometry, seamMaterial);
  playgroundGroup.add(floorSeam);

  const font = new FontLoader().parse(typeface as FontData);
  const letters: Letter[] = [];
  const droppedPieces: DroppedPiece[] = [];

  let cursorX = 0;
  const letterGeos: { geo: ExtrudeGeometry; center: Vector3 }[] = [];

  for (const spec of LETTER_SPECS) {
    const geo =
      spec.char === '!'
        ? createBangGeometry()
        : new TextGeometry(spec.char, {
            font,
            size: 1.78,
            depth: 0.34,
            curveSegments: 18,
            bevelEnabled: true,
            bevelThickness: 0.058,
            bevelSize: 0.054,
            bevelSegments: 5,
          });
    geo.computeBoundingBox();
    const center = geo.boundingBox!.getCenter(new Vector3());
    geo.translate(-center.x, -center.y, -center.z);
    letterGeos.push({ geo, center });
  }

  for (let i = 0; i < LETTER_SPECS.length; i++) {
    const spec = LETTER_SPECS[i];
    const { geo, center } = letterGeos[i];
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const w = bb.max.x - bb.min.x;
    const h = bb.max.y - bb.min.y;

    const mat = new MeshPhysicalMaterial({
      color: spec.color,
      roughness: spec.roughness,
      metalness: spec.metalness,
      clearcoat: spec.clearcoat,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.95,
    });
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    playgroundGroup.add(mesh);

    const heroHome = new Vector3(
      cursorX + w / 2,
      h / 2 - 0.56 + Math.sin(i * 1.9) * 0.06,
    );
    const heroRot = new Vector3(
      0.06 + Math.sin(i * 1.4) * 0.08,
      (i - 2) * 0.11,
      spec.tilt,
    );

    const pileSpread = [-3.2, -1.5, 0.35, 1.85, 3.35][i] ?? (i - 2) * 1.5;
    const pileHome = new Vector3(pileSpread, 0, (i % 2 === 0 ? 1 : -1) * 0.18);
    const pileRot = new Vector3(0.12, (i - 2) * 0.22, (i % 2 === 0 ? 1 : -1) * 0.48);

    letters.push({
      mesh,
      heroHome,
      heroRot,
      pileHome,
      pileRot,
      center,
      released: false,
    });
    cursorX += w + 0.16;
  }

  const totalWordWidth = cursorX - 0.16;
  for (const body of letters) {
    body.heroHome.x -= totalWordWidth / 2;
    body.mesh.position.copy(body.heroHome);
    body.mesh.rotation.set(body.heroRot.x, body.heroRot.y, body.heroRot.z);
  }

  // 2. Ambient Scroll Debris Group (tumbling 3D shapes during Manifesto / Services)
  const debrisGroup = new Group();
  scene.add(debrisGroup);
  const debrisItems: DebrisItem[] = [];
  const debrisCount = window.innerWidth < 760 ? 16 : 34;
  for (let i = 0; i < debrisCount; i++) {
    const geo = sharedGeometries[i % sharedGeometries.length];
    const color = PIECE_COLORS[i % PIECE_COLORS.length];
    const isChrome = i % 4 === 3;
    const mat = new MeshPhysicalMaterial({
      color,
      roughness: isChrome ? 0.16 : 0.24,
      metalness: isChrome ? 0.86 : 0.08,
      clearcoat: 0.78,
      clearcoatRoughness: 0.16,
    });
    const mesh = new Mesh(geo, mat);
    const normX = Math.random() * 2 - 1;
    const normY = Math.random();
    const baseScale = 0.65 + (i % 4) * 0.16;
    mesh.scale.setScalar(baseScale);
    mesh.rotation.set(i * 0.7, i * 1.1, i * 0.5);
    debrisGroup.add(mesh);
    debrisItems.push({
      mesh,
      normX,
      normY,
      depth: -1.5 - (i % 3) * 0.8,
      rotSpeed: new Vector3((i % 2 ? 1 : -1) * 0.7, 0.55, (i % 3 ? -1 : 1) * 0.6),
      baseScale,
      push: new Vector2(),
    });
  }

  // 3. Duality Morphing Iridescent 3D Blob + Orbiting Satellites
  const dualityGroup = new Group();
  dualityGroup.visible = false;
  scene.add(dualityGroup);

  const blobGeo = new IcosahedronGeometry(1, 28);
  const posAttr = blobGeo.getAttribute('position') as BufferAttribute;
  const vertCount = posAttr.count;
  const basePositions = new Float32Array(posAttr.array);
  const colorArray = new Float32Array(vertCount * 3);
  blobGeo.setAttribute('color', new BufferAttribute(colorArray, 3));

  const blobMat = new MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.58,
    metalness: 0.04,
    clearcoat: 0.2,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.05,
  });
  const blobMesh = new Mesh(blobGeo, blobMat);
  dualityGroup.add(blobMesh);

  const satellites: SatelliteItem[] = [];
  for (let i = 0; i < 14; i++) {
    const geo = sharedGeometries[i % sharedGeometries.length];
    const color = PIECE_COLORS[i % PIECE_COLORS.length];
    const isChrome = i % 4 === 3;
    const mat = new MeshPhysicalMaterial({
      color,
      roughness: isChrome ? 0.15 : 0.22,
      metalness: isChrome ? 0.88 : 0.08,
      clearcoat: 0.82,
    });
    const mesh = new Mesh(geo, mat);
    dualityGroup.add(mesh);
    satellites.push({
      mesh,
      orbitRadius: 1.38 + (i % 3) * 0.28,
      orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.45 + (i % 4) * 0.14),
      orbitPhase: (i / 14) * Math.PI * 2,
      orbitTilt: ((i % 5) - 2) * 0.34,
      baseScale: 0.32 + (i % 3) * 0.09,
      rotSpeed: new Vector3(0.9, -0.7, 0.6),
    });
  }

  // Colors for Duality blob interpolation
  const calmColor = new Color('#f5f3ee');
  const pinkColor = new Color('#ff5d8f');
  const blueColor = new Color('#58a0ff');
  const coralColor = new Color('#ff4726');
  const lavenderColor = new Color('#e39cff');
  const tempColor = new Color();

  const shell = canvas.closest<HTMLElement>('.studio-shell');
  const reel = shell?.querySelector<HTMLElement>('.reel');
  const reelScreens = reel ? createReelScreens(reel, scene, renderer) : undefined;
  let viewportW = window.innerWidth;
  let viewportH = window.innerHeight;
  let halfW = 6;
  let halfH = 3.5;
  let worldPerPx = 0.01;
  let dualityProgress = 0;
  let effectEnergy = 0;
  let gravityEnabled = true;
  let zone: 'hero' | 'falling' | 'parked' | 'pile' = 'hero';
  let heroIntroStart = Number.NEGATIVE_INFINITY;
  let quickIntro = false;
  let heroHoldUntil = Number.POSITIVE_INFINITY;
  let hingeAngle = 0;
  const pileTop = -1.25;
  const doorGap = 0.018;
  let heroFloorTop = -0.32 * halfH;
  let floorDepth = FLOOR_DEPTH;
  let floorCenterZ = 2.4;
  let heroFrontLimit = DEPTH_LIMIT;
  let slabWidth = 0;
  let physics: StagePhysics | undefined;
  let boundaries: RigidBody | undefined;
  let fixedPile: StageRigidBody | undefined;
  let nextPhysicsRetry = 0;
  let loadingPhysics = false;
  const pendingPieces: Vector3[] = [];
  const pieceShapes = new WeakMap<BufferGeometry, ColliderDesc[]>();
  let particleBurst = 0;
  let nextBurst = 0;
  let flash = 0;
  const reducedDpr = Math.min(window.devicePixelRatio, 1.1);
  const fullDpr = Math.min(window.devicePixelRatio, 1.75);
  let frameCost = 1 / 60;
  let dpr = fullDpr;
  let lastScrollY = window.scrollY;
  let scrollVelocity = 0;

  // Pointer & Drag state
  const raycaster = new Raycaster();
  const ndcPointer = new Vector2(-10, -10);
  const smoothPointer = new Vector2(0, 0);
  const dragPlane = new Plane(new Vector3(0, 0, 1), 0);
  const intersectPt = new Vector3();
  const grabLocal = new Vector3();
  const dragTarget = new Vector3();
  const pointerDownPos = new Vector2();
  let grabbedBody: Letter | DroppedPiece | undefined;
  let activePointerId: number | undefined;
  let pointerMoved = false;
  let pointerDownTime = 0;
  let pointerDownScroll = 0;
  let pointerMoveTime = 0;
  let pointerMoveX = 0;
  let pointerMoveY = 0;
  let pointerInWindow = false;
  const drivePosition = new Vector3();
  const driveVelocity = new Vector3();
  const bodyRotation = new Quaternion();
  const targetRotation = new Quaternion();
  const hoverEuler = new Euler();
  const hingeAxis = new Vector3(0, 0, 1);
  const slabPosition = new Vector3();
  const slabRotation = new Quaternion();
  const floorNormal = new Vector3();
  const resizeBox = new Box3();
  const resizeMatrix = new Matrix4();
  const unitScale = new Vector3(1, 1, 1);

  function pickBody() {
    const items = [...letters, ...droppedPieces].filter(({ mesh, rigid }) => mesh.visible && rigid?.body.isEnabled());
    const hit = raycaster.intersectObjects(items.map(({ mesh }) => mesh), false)[0];
    const item = hit && items.find(({ mesh }) => mesh === hit.object);
    if (item) return { item, point: hit.point };
  }

  function positionTrapdoors(advance: boolean) {
    for (const { side, slab, rigid } of trapdoors) {
      slabRotation.setFromAxisAngle(hingeAxis, side * hingeAngle);
      slabPosition.set(-side * slabWidth / 2, -FLOOR_THICKNESS / 2, 0).applyQuaternion(slabRotation);
      slabPosition.x += side * (slabWidth + doorGap / 2);
      slabPosition.y += heroFloorTop;
      slabPosition.z += floorCenterZ;
      if (advance && rigid) {
        rigid.body.setNextKinematicTranslation(slabPosition);
        rigid.body.setNextKinematicRotation(slabRotation);
      } else {
        slab.position.copy(slabPosition);
        slab.quaternion.copy(slabRotation);
      }
    }
  }

  function rebuildSurfaces() {
    positionTrapdoors(false);
    pileFloor.position.set(0, pileTop - FLOOR_THICKNESS / 2, floorCenterZ);
    floorSeam.position.set(0, heroFloorTop + 0.014, floorCenterZ);
    if (!physics) return;
    const { rapier } = physics;
    if (fixedPile) physics.remove(fixedPile);

    const slabCollider = (width: number) => rapier.ColliderDesc.cuboid(width / 2, FLOOR_THICKNESS / 2, floorDepth / 2)
      .setFriction(1.1).setRestitution(0.08).setContactSkin(0.003);
    for (const door of trapdoors) {
      if (door.rigid) physics.remove(door.rigid);
      door.rigid = physics.add(door.slab, rapier.RigidBodyDesc.kinematicPositionBased().setEnabled(zone !== 'pile'),
        [slabCollider(slabWidth)]);
    }

    fixedPile = physics.add(pileFloor, rapier.RigidBodyDesc.fixed().setEnabled(zone === 'pile'), [slabCollider(slabWidth * 2)]);
    rebuildBoundaries();
  }

  function activeFrontLimit() {
    return zone === 'pile' ? DEPTH_LIMIT : heroFrontLimit;
  }

  function rebuildBoundaries() {
    if (!physics) return;
    if (boundaries) physics.removeBoundary(boundaries);
    const { rapier } = physics;
    const top = halfH * 2 + 8;
    const bottom = -Math.max(halfH * 4, 15);
    const wallHeight = (top - bottom) / 2;
    const wallY = (top + bottom) / 2;
    const backLimit = -DEPTH_LIMIT;
    const frontLimit = activeFrontLimit();
    const wallHalfDepth = (frontLimit - backLimit) / 2 + 0.8;
    const wallCenterZ = (frontLimit + backLimit) / 2;
    const wall = (w: number, h: number, d: number, x: number, y: number, z: number) =>
      rapier.ColliderDesc.cuboid(w, h, d).setTranslation(x, y, z).setFriction(0.42).setRestitution(0.1);
    boundaries = physics.addBoundary([
      wall(0.4, wallHeight, wallHalfDepth, -halfW - 0.4, wallY, wallCenterZ),
      wall(0.4, wallHeight, wallHalfDepth, halfW + 0.4, wallY, wallCenterZ),
      wall(halfW + 0.8, wallHeight, 0.4, 0, wallY, backLimit - 0.4),
      wall(halfW + 0.8, wallHeight, 0.4, 0, wallY, frontLimit + 0.4),
      wall(halfW + 0.8, 0.4, wallHalfDepth, 0, top + 0.4, wallCenterZ),
    ]);
  }

  function resize() {
    viewportW = window.innerWidth;
    viewportH = window.innerHeight;
    if (!viewportW || !viewportH) return;
    const aspect = viewportW / viewportH;
    halfW = Math.max(totalWordWidth / (viewportW < 640 ? 1.78 : 1.52), 2.9 * aspect);
    halfH = halfW / aspect;
    worldPerPx = (2 * halfH) / viewportH;
    const oldFloorTop = heroFloorTop;
    heroFloorTop = -0.32 * halfH;
    const pitch = cameraPitch;
    const band = 0.32 * halfH;
    const forward = Math.max(1.15, (band - FLOOR_THICKNESS * Math.cos(pitch)) / Math.sin(pitch));
    floorDepth = forward - floorBackZ;
    floorCenterZ = (forward + floorBackZ) / 2;
    heroFrontLimit = forward + 0.025;
    const zScale = floorDepth / FLOOR_DEPTH;
    slabWidth = halfW * 1.5 + 0.4;
    for (const { slab } of trapdoors) slab.scale.set(slabWidth, 1, zScale);
    pileFloor.scale.set(slabWidth * 2, 1, zScale);
    floorSeam.scale.z = zScale;

    for (const [index, item] of [...letters, ...droppedPieces].entries()) {
      const { mesh, rigid } = item;
      let correctionZ = 0;
      if ('heroHome' in item) {
        // Leave room for the glyphs to tip while keeping their contact near the front edge.
        const homeZ = forward - heroFrontInset + Math.sin(index * 1.2) * 0.12;
        if (!item.released && item !== grabbedBody && needsHover(item, index)) {
          correctionZ = homeZ - item.heroHome.z;
        }
        item.heroHome.z = homeZ;
      }
      if (!physics || !rigid) {
        mesh.position.z += correctionZ;
        continue;
      }
      mesh.geometry.computeBoundingBox();
      resizeMatrix.compose(rigid.position, rigid.rotation, unitScale);
      resizeBox.copy(mesh.geometry.boundingBox!).applyMatrix4(resizeMatrix);
      const correctionX = Math.max(0, -halfW + 0.02 - resizeBox.min.x)
        - Math.max(0, resizeBox.max.x - halfW + 0.02);
      const correctionY = zone === 'hero' && hingeAngle < 0.1 && heroFloorTop !== oldFloorTop
        ? Math.max(0, heroFloorTop + 0.008 - resizeBox.min.y)
        : 0;
      if (correctionX || correctionY || correctionZ) {
        drivePosition.copy(rigid.position);
        drivePosition.x += correctionX;
        drivePosition.y += correctionY;
        drivePosition.z += correctionZ;
        physics.teleport(rigid, drivePosition, rigid.rotation);
      }
    }
    rebuildSurfaces();

    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();

    renderer.setSize(viewportW, viewportH, false);
    resizePostLayer();
  }

  function spawnPiece(worldX: number, worldY: number, count = true) {
    const drop = gravityEnabled || zone !== 'hero';
    const floor = zone === 'pile' ? pileTop : heroFloorTop;
    const position = new Vector3(
      worldX,
      drop
        ? Math.max(floor + 0.7, halfH - playgroundGroup.position.y) + 0.75 + Math.random() * 0.55
        : Math.max(floor + 0.42, worldY - playgroundGroup.position.y),
      drop ? (Math.random() - 0.5) * 0.92 : 0.47,
    );
    if (count) callbacks.onAccident();
    if (physics) {
      addPiece(position);
    } else {
      if (pendingPieces.length >= 34) pendingPieces.shift();
      pendingPieces.push(position);
    }
  }

  function addPiece(position: Vector3) {
    if (!physics) return;
    const drop = gravityEnabled || zone !== 'hero';
    const geo = sharedGeometries[Math.floor(Math.random() * sharedGeometries.length)];
    let colliders = pieceShapes.get(geo);
    if (!colliders) {
      colliders = pieceColliders(physics.rapier, geo);
      pieceShapes.set(geo, colliders);
    }
    const rotation = new Quaternion().setFromEuler(hoverEuler.set(Math.random() * 3, Math.random() * 3, Math.random() * 3));
    // Query the launch pose with the same colliders the piece will use.
    const ceiling = halfH * 2 + 7.5;
    const floor = zone === 'pile' ? pileTop : heroFloorTop;
    position.x = Math.max(-halfW + 0.43, Math.min(halfW - 0.43, position.x));
    position.y = Math.max(floor + 0.42, Math.min(position.y, ceiling));
    if (!physics.findClearDropHeight(position, rotation, colliders, ceiling)) return;

    if (!geo.boundingBox) geo.computeBoundingBox();
    const colorIdx = droppedPieces.length % PIECE_COLORS.length;
    const isChrome = colorIdx === 3;
    const mat = new MeshPhysicalMaterial({
      color: PIECE_COLORS[colorIdx],
      roughness: isChrome ? 0.16 : 0.24,
      metalness: isChrome ? 0.85 : 0.08,
      clearcoat: 0.78,
    });
    const mesh = new Mesh(geo, mat);
    mesh.position.copy(position);
    mesh.quaternion.copy(rotation);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    playgroundGroup.add(mesh);

    const rigid = physics.addDynamic(mesh, colliders);
    rigid.body.setLinvel({ x: (Math.random() - 0.5) * 2.4, y: drop ? -2.6 : (Math.random() - 0.5) * 1.6, z: 0 }, true);
    rigid.body.setAngvel({
      x: (Math.random() - 0.5) * 4, y: (Math.random() - 0.5) * 4, z: (Math.random() - 0.5) * 4,
    }, true);
    rigid.body.setGravityScale(Number(drop), true);
    const live = droppedPieces.filter(({ fade }) => fade === undefined);
    if (live.length >= 34) fadePiece(live[0]);
    droppedPieces.push({ mesh, rigid });
  }

  function isInteractiveDomTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    if (document.documentElement.matches('.entry-locked, .menu-open') || document.querySelector('dialog[open]')) return true;
    return Boolean(
      target.closest('a, button, input, textarea, select, summary, label, [role="button"], .nav, .choose'),
    );
  }

  function isInsidePlaygroundZone(clientX: number, clientY: number): boolean {
    if (!playgroundGroup.visible || (zone !== 'hero' && zone !== 'pile')) return false;
    const heroEl = document.querySelector('[data-hero]');
    if (heroEl && zone === 'hero') {
      const r = heroEl.getBoundingClientRect();
      if (clientY >= r.top + 72 && clientY <= r.bottom - 90 && clientX >= r.left && clientX <= r.right) {
        return true;
      }
    }
    const ctaEl = document.querySelector('[data-cta-stage]');
    if (ctaEl && zone === 'pile') {
      const r = ctaEl.getBoundingClientRect();
      if (clientY >= r.top && clientY <= r.bottom && clientX >= r.left && clientX <= r.right) {
        return true;
      }
    }
    return false;
  }

  function updateRaycaster(clientX: number, clientY: number) {
    ndcPointer.set((clientX / viewportW) * 2 - 1, -(clientY / viewportH) * 2 + 1);
    raycaster.setFromCamera(ndcPointer, camera);
  }

  function onPointerDown(event: PointerEvent) {
    if (!contextAvailable || activePointerId !== undefined || event.button !== 0) return;
    if (isInteractiveDomTarget(event.target)) return;
    if (!isInsidePlaygroundZone(event.clientX, event.clientY)) return;

    updateRaycaster(event.clientX, event.clientY);
    const hit = pickBody();

    activePointerId = event.pointerId;
    pointerDownPos.set(event.clientX, event.clientY);
    pointerMoved = false;
    pointerDownTime = event.timeStamp;
    pointerDownScroll = window.scrollY;

    if (hit) {
      grabbedBody = hit.item;
      document.documentElement.dataset.stageGrabbing = '1';
      document.documentElement.dataset.stageCursor = '拖拽';
      grabLocal.copy(hit.item.mesh.worldToLocal(hit.point.clone()));
      dragPlane.setComponents(0, 0, 1, -Math.max(-DEPTH_LIMIT + 0.08, Math.min(activeFrontLimit() - 0.08, hit.point.z)));
      dragTarget.copy(hit.point);
      hit.item.rigid?.body.wakeUp();
    }
  }

  function onPointerMove(event: PointerEvent) {
    pointerInWindow = event.pointerType !== 'touch';
    const pointerDt = Math.max(8, event.timeStamp - pointerMoveTime);
    const dx = (event.clientX - pointerMoveX) / pointerDt;
    const dy = (event.clientY - pointerMoveY) / pointerDt;
    const speed = pointerMoveTime ? Math.hypot(dx, dy) : 0;
    pointerMoveTime = event.timeStamp;
    pointerMoveX = event.clientX;
    pointerMoveY = event.clientY;
    smoothPointer.set(
      (event.clientX / Math.max(1, viewportW)) * 2 - 1,
      -(event.clientY / Math.max(1, viewportH)) * 2 + 1,
    );

    if (!contextAvailable) return;

    if (activePointerId !== undefined && event.pointerId === activePointerId) {
      if (Math.hypot(event.clientX - pointerDownPos.x, event.clientY - pointerDownPos.y) > 8) {
        pointerMoved = true;
      }
      if (grabbedBody) {
        document.documentElement.dataset.stageCursor = '甩出';
        if (event.cancelable && event.pointerType === 'touch') event.preventDefault();
        updateRaycaster(event.clientX, event.clientY);
        if (raycaster.ray.intersectPlane(dragPlane, intersectPt)) {
          dragTarget.copy(intersectPt);
          dragTarget.x = Math.max(-halfW, Math.min(halfW, dragTarget.x));
        }
        return;
      }
    }

    if (event.pointerType === 'touch') return;

    if (isInteractiveDomTarget(event.target) || !isInsidePlaygroundZone(event.clientX, event.clientY)) {
      delete document.documentElement.dataset.stageCursor;
      return;
    }

    updateRaycaster(event.clientX, event.clientY);
    const hit = pickBody();
    document.documentElement.dataset.stageCursor = hit ? '拖拽' : '投放';
    if (!hit || speed < 0.85 || activePointerId !== undefined || (hit.item.pushAfter ?? 0) > elapsed) return;
    const rigid = hit.item.rigid?.body;
    if (!rigid) return;
    hit.item.pushAfter = elapsed + 0.15;
    const force = Math.min(speed, 3.2) * 0.92 * rigid.mass() / speed;
    hit.point.y -= playgroundGroup.position.y;
    rigid.applyImpulseAtPoint({ x: dx * force, y: -dy * force + 0.32 * rigid.mass(), z: -force * 0.14 }, hit.point, true);
    if (gravityEnabled && zone === 'hero' && 'heroHome' in hit.item && elapsed > heroIntroStart + 1.1) {
      hit.item.released = true;
    }
  }

  function onPointerUp(event: PointerEvent) {
    if (event.pointerId !== activePointerId) return;
    const isRelease = event.type === 'pointerup' && contextAvailable;
    const tap = !pointerMoved && event.timeStamp - pointerDownTime < 400
      && Math.abs(window.scrollY - pointerDownScroll) < 8
      && isInsidePlaygroundZone(event.clientX, event.clientY);

    const rigid = grabbedBody?.rigid?.body;
    if (rigid) {
      const velocity = rigid.linvel();
      if (!isRelease) rigid.setLinvel({ x: 0, y: 0, z: 0 }, true);
      if (isRelease && Math.hypot(velocity.x, velocity.y, velocity.z) > 8) callbacks.onAccident();
      if (isRelease && gravityEnabled && grabbedBody && 'heroHome' in grabbedBody) {
        grabbedBody.released = true;
      }
    } else if (isRelease && tap) {
      updateRaycaster(event.clientX, event.clientY);
      if (raycaster.ray.intersectPlane(dragPlane.setComponents(0, 0, 1, -0.47), intersectPt)) {
        spawnPiece(intersectPt.x, intersectPt.y);
      }
    }

    releasePointer();
  }

  function updateDualityBlob(elapsed: number, chaos: number) {
    const dispAmp = 0.04 + chaos * 0.31;
    const freq1 = 2.1 + chaos * 1.5;
    const freq2 = 3.4 + chaos * 2.2;

    blobMat.roughness = 0.58 - chaos * 0.44;
    blobMat.metalness = 0.02 + chaos * 0.14;
    blobMat.clearcoat = 0.14 + chaos * 0.86;

    for (let i = 0; i < vertCount; i++) {
      const ix = i * 3;
      const bx = basePositions[ix];
      const by = basePositions[ix + 1];
      const bz = basePositions[ix + 2];

      const n1 = Math.sin(bx * freq1 + elapsed * 1.5) * Math.cos(by * freq1 - elapsed * 1.2) * Math.sin(bz * freq1 + elapsed * 0.9);
      const n2 = Math.sin((bx + by) * freq2 - elapsed * 2.1) * Math.cos((bz - by) * freq2 + elapsed * 1.7);
      const wave = n1 * 0.68 + n2 * 0.32 * chaos;
      const scale = 1 + wave * dispAmp;

      posAttr.array[ix] = bx * scale;
      posAttr.array[ix + 1] = by * scale;
      posAttr.array[ix + 2] = bz * scale;

      if (chaos < 0.03) {
        tempColor.copy(calmColor);
      } else {
        const crest = Math.max(0, Math.min(1, wave * 1.35 + 0.5));
        const band = Math.max(0, Math.min(1, by * 0.5 + 0.5));
        tempColor.copy(blueColor).lerp(pinkColor, crest);
        if (crest > 0.65) {
          tempColor.lerp(coralColor, (crest - 0.65) * 1.8);
        } else if (band > 0.6) {
          tempColor.lerp(lavenderColor, (band - 0.6) * 0.9);
        }
        tempColor.lerp(calmColor, 1 - smoothstep(0.02, 0.68, chaos));
      }

      colorArray[ix] = tempColor.r;
      colorArray[ix + 1] = tempColor.g;
      colorArray[ix + 2] = tempColor.b;
    }

    posAttr.needsUpdate = true;
    (blobGeo.getAttribute('color') as BufferAttribute).needsUpdate = true;
    blobGeo.computeVertexNormals();

    blobMesh.rotation.y = elapsed * (0.22 + chaos * 0.45) + smoothPointer.x * 0.35;
    blobMesh.rotation.x = Math.sin(elapsed * 0.5) * 0.16 - smoothPointer.y * 0.25;

    const satReveal = smoothstep(0.16, 0.84, chaos);
    for (const sat of satellites) {
      sat.mesh.visible = satReveal > 0.01;
      if (!sat.mesh.visible) continue;
      const angle = sat.orbitPhase + elapsed * sat.orbitSpeed;
      const r = sat.orbitRadius * (0.55 + satReveal * 0.52);
      sat.mesh.position.set(
        Math.cos(angle) * r,
        Math.sin(angle * 1.3 + sat.orbitPhase) * 0.72 + Math.sin(angle) * sat.orbitTilt,
        Math.sin(angle) * r * 0.65,
      );
      sat.mesh.scale.setScalar(sat.baseScale * satReveal);
      sat.mesh.rotation.x += sat.rotSpeed.x * 0.016;
      sat.mesh.rotation.y += sat.rotSpeed.y * 0.016;
    }
  }

  let rafId = 0;
  let lastTime = 0;
  let elapsed = 0;
  let disposed = false;
  let contextAvailable = true;
  let awaitingFrame = true;

  function letterIsRevealed(index: number) {
    return zone !== 'hero' || quickIntro || elapsed >= heroIntroStart + index * 0.094;
  }

  function needsHover(letter: Letter, index: number) {
    return zone === 'hero' && (!gravityEnabled ||
      (!letter.released && elapsed < heroHoldUntil + (letters.length - 1 - index) * 0.16));
  }

  function hoverPose(letter: Letter, index: number) {
    drivePosition.copy(letter.heroHome);
    drivePosition.y += Math.sin(elapsed * 1.6 + index * 0.75) * 0.06;
    targetRotation.setFromEuler(hoverEuler.set(
      letter.heroRot.x + smoothPointer.y * 0.06,
      letter.heroRot.y + smoothPointer.x * 0.1,
      letter.heroRot.z,
    ));
  }

  function advanceHinge(dt: number, physical: boolean) {
    const opening = zone !== 'hero';
    const target = opening ? 1.42 : 0;
    hingeAngle += (target - hingeAngle) * (1 - Math.exp(-dt * (opening ? 10.5 : 7)));
    if (Math.abs(target - hingeAngle) < 0.0001) hingeAngle = target;
    positionTrapdoors(physical);
  }

  function driveBodies() {
    advanceHinge(FIXED_STEP, true);
    for (const [index, letter] of letters.entries()) {
      const rigid = letter.rigid?.body;
      if (!rigid?.isEnabled()) continue;
      const hover = needsHover(letter, index);
      const scale = Number(!hover && grabbedBody !== letter);
      if (rigid.gravityScale() !== scale) rigid.setGravityScale(scale, true);
      if (!hover || grabbedBody === letter) continue;

      hoverPose(letter, index);
      const linear = rigid.linvel();
      drivePosition.sub(rigid.translation()).multiplyScalar(5.2).clampLength(0, 13);
      driveVelocity.set(linear.x, linear.y, linear.z).lerp(drivePosition, 0.24);
      rigid.setLinvel(driveVelocity, true);

      const rotation = rigid.rotation();
      bodyRotation.set(rotation.x, rotation.y, rotation.z, rotation.w).invert();
      targetRotation.multiply(bodyRotation);
      const { x, y, z, w } = targetRotation;
      const sinHalfAngle = Math.hypot(x, y, z);
      const angle = 2 * Math.atan2(sinHalfAngle, Math.abs(w));
      drivePosition.set(x, y, z).multiplyScalar(sinHalfAngle > 1e-5 ? Math.sign(w) * angle * 4.4 / sinHalfAngle : 0);
      const spin = rigid.angvel();
      rigid.setAngvel(driveVelocity.set(spin.x, spin.y, spin.z).lerp(drivePosition, 0.24), true);
    }

    for (const piece of droppedPieces) {
      const rigid = piece.rigid?.body;
      if (!rigid) continue;
      const scale = Number(piece !== grabbedBody && (gravityEnabled || zone !== 'hero'));
      if (rigid.gravityScale() !== scale) rigid.setGravityScale(scale, true);
    }

    const grabbed = grabbedBody?.rigid?.body;
    if (grabbed) {
      const q = grabbed.rotation();
      drivePosition.copy(grabLocal).applyQuaternion(bodyRotation.set(q.x, q.y, q.z, q.w)).add(grabbed.translation());
      driveVelocity.copy(dragTarget);
      driveVelocity.y -= playgroundGroup.position.y;
      grabbed.setLinvel(driveVelocity.sub(drivePosition).multiplyScalar(16).clampLength(0, 29), true);
      const spin = grabbed.angvel();
      grabbed.setAngvel(driveVelocity.set(spin.x, spin.y, spin.z).multiplyScalar(0.86), true);
    }
  }

  function keepRenderedContact({ mesh, rigid }: PlaygroundItem, floor: number) {
    if (!rigid || !mesh.visible || mesh.position.y <= floor) return;
    const bounds = mesh.geometry.boundingBox!;
    floorNormal.set(0, 1, 0).applyQuaternion(bodyRotation.copy(mesh.quaternion).invert());
    const { x, y, z } = floorNormal;
    const bound = x * (x < 0 ? bounds.max.x : bounds.min.x)
      + y * (y < 0 ? bounds.max.y : bounds.min.y)
      + z * (z < 0 ? bounds.max.z : bounds.min.z);
    if (mesh.position.y + bound >= floor) return;

    // The interpolated pose can overshoot a contact even when both simulated
    // poses clear it. Use the drawn bevel vertices for this presentation fix.
    const vertices = mesh.geometry.getAttribute('position');
    let bottom = Infinity;
    for (let i = 0; i < vertices.count; i++) {
      bottom = Math.min(bottom, x * vertices.getX(i) + y * vertices.getY(i) + z * vertices.getZ(i));
    }
    mesh.position.y = Math.max(mesh.position.y, floor - bottom);
  }

  function updatePlayground(dt: number, physicsDt: number, inPile: boolean, overDuality: boolean) {
    const active = playgroundGroup.visible && zone !== 'parked';
    for (const door of trapdoors) {
      door.slab.visible = !inPile && !overDuality;
      if (door.rigid && door.rigid.body.isEnabled() !== !inPile) door.rigid.body.setEnabled(!inPile);
    }
    pileFloor.visible = inPile;
    floorSeam.visible = !inPile && !overDuality && hingeAngle < 0.05;
    if (fixedPile && fixedPile.body.isEnabled() !== inPile) fixedPile.body.setEnabled(inPile);

    for (const [index, letter] of letters.entries()) {
      const enabled = active && letterIsRevealed(index);
      letter.mesh.visible = enabled && !overDuality;
      if (letter.rigid && letter.rigid.body.isEnabled() !== enabled) letter.rigid.body.setEnabled(enabled);
      if (!physics && enabled && zone === 'hero') {
        hoverPose(letter, index);
        letter.mesh.position.lerp(drivePosition, 1 - Math.exp(-dt * 5));
        letter.mesh.quaternion.slerp(targetRotation, 1 - Math.exp(-dt * 5));
      }
    }

    if (physics && active) {
      physics.step(physicsDt, zone === 'falling' ? 0.6 : 1, driveBodies, callbacks.onAccident, elapsed);
      if (inPile || (zone === 'hero' && hingeAngle === 0)) {
        const floor = inPile ? pileTop : heroFloorTop;
        for (const letter of letters) keepRenderedContact(letter, floor);
        for (const piece of droppedPieces) keepRenderedContact(piece, floor);
      }
    } else if (!physics && active) {
      advanceHinge(dt, false);
    }

    for (let index = droppedPieces.length - 1; index >= 0; index--) {
      const piece = droppedPieces[index];
      if (piece.fade !== undefined) {
        piece.fade -= dt * 2.4;
        piece.mesh.scale.setScalar(Math.max(0, piece.fade));
      }
      if ((piece.fade ?? 1) > 0 && piece.mesh.position.y + playgroundGroup.position.y > -halfH * 3) continue;
      droppedPieces.splice(index, 1);
      removePiece(piece);
    }
  }

  function initializePhysics() {
    if (loadingPhysics || physics || disposed || elapsed < nextPhysicsRetry) return;
    loadingPhysics = true;
    void loadRapier().then((rapier) => {
      if (disposed) return;
      const colliders = letters.map((letter, index) =>
        letterColliders(rapier, letter.mesh.geometry, letter.center, LETTER_SPECS[index].char));
      physics = new StagePhysics(rapier);
      rebuildSurfaces();
      for (const [index, letter] of letters.entries()) {
        letter.rigid = physics.addDynamic(letter.mesh, colliders[index], zone !== 'parked' && letterIsRevealed(index));
      }
      for (const position of pendingPieces.splice(0)) addPiece(position);
    }).catch(() => {
      if (disposed) return;
      physics?.dispose();
      physics = undefined;
      boundaries = undefined;
      fixedPile = undefined;
      for (const door of trapdoors) door.rigid = undefined;
      for (const item of [...letters, ...droppedPieces]) item.rigid = undefined;
      removePieces();
      nextPhysicsRetry = elapsed + 3;
    }).finally(() => {
      loadingPhysics = false;
    });
  }

  function tick(now: number) {
    if (disposed || !contextAvailable) return;
    rafId = requestAnimationFrame(tick);

    const lastFrameSeconds = lastTime ? (now - lastTime) / 1000 : 1 / 60;
    const dt = Math.min(lastFrameSeconds, 0.033);
    lastTime = now;
    elapsed += dt;

    const scrollY = window.scrollY;
    const rawVel = (scrollY - lastScrollY) / Math.max(dt, 0.008);
    scrollVelocity += (rawVel - scrollVelocity) * 0.16;
    lastScrollY = scrollY;

    const hero = document.querySelector<HTMLElement>('[data-hero]');
    const heroHeight = hero?.offsetHeight || viewportH;
    const pileRect = document.querySelector('[data-anchor="pile"]')?.getBoundingClientRect();
    // Scrolling down lowers the viewpoint, so document-anchored meshes move up.
    const heroOffsetY = scrollY * worldPerPx;
    const nearPile = Boolean(pileRect && pileRect.top < viewportH * 0.95 && scrollY > heroHeight * 1.4);
    if (zone !== 'hero' && scrollY < heroHeight * 0.06) {
      startHeroIntro(0.95);
    } else if (zone === 'hero' && scrollY > heroHeight * 0.14 && !grabbedBody) {
      zone = 'falling';
      releasePointer();
      // The trapdoors can swing away without waking the bodies resting on them.
      for (const { rigid } of [...letters, ...droppedPieces]) rigid?.body.wakeUp();
      callbacks.onAccident();
    } else if (zone !== 'pile' && nearPile) {
      zone = 'pile';
      rebuildBoundaries();
      callbacks.onAccident();
      releasePointer();
      removePieces();
      for (const [index, letter] of letters.entries()) {
        letter.mesh.position.set(
          letter.pileHome.x * Math.min(1, halfW / 5.4),
          halfH + index * 1.1,
          letter.pileHome.z,
        );
        letter.mesh.rotation.set(letter.pileRot.x, letter.pileRot.y, letter.pileRot.z);
        resetLetter(letter);
        letter.rigid?.body.setLinvel({ x: (index - 2) * -0.45, y: -2.2, z: 0 }, true);
        letter.rigid?.body.setAngvel({ x: 0.35, y: (index % 2 ? 1 : -1) * 0.6, z: 0.24 }, true);
      }
    } else if ((zone === 'pile' && !nearPile) || (zone === 'falling' && (
      physics && letters.every(({ mesh }) => mesh.position.y + heroOffsetY < -halfH - 1.5)
    ))) {
      zone = 'parked';
      releasePointer();
      removePieces();
    }

    const inPile = zone === 'pile';
    if (inPile && pileRect) {
      const pileBottomWorldY = -((pileRect.bottom / viewportH) - 0.5) * (2 * halfH);
      playgroundGroup.position.y = pileBottomWorldY - pileTop;
    } else {
      playgroundGroup.position.y = heroOffsetY;
    }
    playgroundGroup.visible = zone !== 'parked';

    initializePhysics();
    if (particleBurst && elapsed >= nextBurst) {
      if (zone === 'hero' || inPile) {
        spawnPiece((Math.random() - 0.5) * halfW * 1.55, halfH * 0.42, false);
      }
      particleBurst--;
      nextBurst = elapsed + 0.06;
    }

    // The same debris is reused in two document sections, independently of dropped toys.
    const manifesto = document.querySelector('.manifesto')?.getBoundingClientRect();
    const services = document.querySelector('.services')?.getBoundingClientRect();
    const statement = document.querySelector('.statement')?.getBoundingClientRect();
    const blobRect = document.querySelector('[data-anchor="blob"]')?.getBoundingClientRect();
    const overDuality = Boolean(blobRect && blobRect.height > 0 && blobRect.bottom > 0 && blobRect.top < viewportH);
    // The Duality blob is the only 3D object meant to occupy this section; hero
    // letters would read as stray glyphs around it while it is in view.
    updatePlayground(dt, lastFrameSeconds, inPile, overDuality);
    const bands = [
      manifesto && { start: manifesto.top + heroHeight * 0.45, end: manifesto.bottom },
      services && statement && { start: services.top, end: statement.bottom },
    ];
    const band = bands.find((span) => span && span.start < viewportH * 1.1 && span.end > -viewportH * 0.1);
    debrisGroup.visible = Boolean(band && !inPile && !overDuality);
    if (debrisGroup.visible && band) {
      const fade = smoothstep(heroHeight * 0.25, heroHeight * 0.85, scrollY);
      for (const item of debrisItems) {
        const screenY = band.start + item.normY * (band.end - band.start);
        const x = item.normX * halfW + Math.sin(elapsed * 0.7 + item.normX * 5) * 0.24;
        const y = (viewportH / 2 - screenY) * worldPerPx + Math.sin(elapsed * 0.4 + item.normX * 5) * 0.2;
        const dx = x - smoothPointer.x * halfW;
        const dy = y - smoothPointer.y * halfH;
        const nearby = pointerInWindow ? Math.max(0, 1.3 - Math.hypot(dx, dy)) * 0.78 : 0;
        const weight = 1 - Math.exp(-dt * 5);
        item.push.x += (dx * nearby - item.push.x) * weight;
        item.push.y += (dy * nearby - item.push.y) * weight;
        item.mesh.position.set(x + item.push.x, y + item.push.y, item.depth);
        item.mesh.scale.setScalar(item.baseScale * fade);
        item.mesh.rotation.x += (item.rotSpeed.x + scrollVelocity * 0.0006) * dt;
        item.mesh.rotation.y += item.rotSpeed.y * dt;
        item.mesh.rotation.z += item.rotSpeed.z * dt;
      }
    }

    // Update Duality 3D Morphing Blob
    dualityGroup.visible = overDuality;
    if (overDuality && blobRect) {
      const cx = blobRect.left + blobRect.width / 2;
      const cy = blobRect.top + blobRect.height / 2;
      const wx = (cx / viewportW - 0.5) * (2 * halfW);
      const wy = -(cy / viewportH - 0.5) * (2 * halfH);
      const blobRadiusWorld = (Math.min(blobRect.width, blobRect.height) * worldPerPx) * 0.36;
      dualityGroup.position.set(wx, wy, 0.2);
      dualityGroup.scale.setScalar(Math.max(0.4, blobRadiusWorld));
      updateDualityBlob(elapsed, dualityProgress);
    }

    const dive = shell?.dataset.divePhase ? getComputedStyle(canvas) : null;
    const diveOffset = Number(dive?.getPropertyValue('--dive-offset')) || 0;
    const diveSpeed = Number(dive?.getPropertyValue('--dive-speed')) || 0;
    flash *= Math.exp(-dt * 5);
    camera.position.x = Math.sin(elapsed * 80) * flash * 0.13;
    const heroTilt = 1 - smoothstep(0, heroHeight * 0.9, scrollY);
    const pileTilt = pileRect ? 1 - smoothstep(0, viewportH, pileRect.bottom - viewportH) : 0;
    const pitch = cameraPitch * heroTilt + (9 * Math.PI / 180) * pileTilt;
    camera.rotation.x = -pitch;
    camera.position.y = Math.tan(pitch) * cameraDistance + diveOffset + Math.cos(elapsed * 97) * flash * 0.095;
    if (dive) reelScreens?.hide();
    else reelScreens?.update(camera, dt, scrollVelocity, pointerInWindow ? pointerMoveX : -1, pointerMoveY);
    const targetEnergy = Math.min(1, Math.abs(scrollVelocity) / 3200 + (overDuality ? dualityProgress * 0.17 : 0));
    effectEnergy += (targetEnergy - effectEnergy) * (1 - Math.exp(-dt * 7));

    frameCost += ((lastFrameSeconds || 1 / 60) - frameCost) * 0.018;
    if (dpr === fullDpr && frameCost > 0.035 && elapsed > 2 && reducedDpr < dpr) {
      dpr = reducedDpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(viewportW, viewportH, false);
      resizePostLayer();
    }
    // Keep the same tone mapping and shadow composition as scroll effects settle.
    postMaterial.uniforms.diveSpeed.value = diveSpeed;
    postMaterial.uniforms.energy.value = effectEnergy;
    postMaterial.uniforms.flash.value = flash;
    postMaterial.uniforms.elapsed.value = elapsed;
    renderer.setRenderTarget(sceneTarget);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postLayer, postCamera);
    if (awaitingFrame && !renderer.getContext().isContextLost()) {
      awaitingFrame = false;
      callbacks.onReady();
    }
  }

  function releasePointer() {
    activePointerId = undefined;
    grabbedBody = undefined;
    delete document.documentElement.dataset.stageGrabbing;
    delete document.documentElement.dataset.stageCursor;
  }

  function fadePiece(piece: DroppedPiece) {
    if (piece.fade !== undefined) return;
    if (grabbedBody === piece) releasePointer();
    if (piece.rigid) physics?.remove(piece.rigid);
    piece.rigid = undefined;
    piece.fade = 1;
  }

  function removePiece(piece: DroppedPiece) {
    if (grabbedBody === piece) releasePointer();
    if (piece.rigid) physics?.remove(piece.rigid);
    piece.mesh.removeFromParent();
    piece.mesh.material.dispose();
  }

  function removePieces() {
    pendingPieces.length = 0;
    for (const piece of droppedPieces.splice(0)) removePiece(piece);
  }

  function resetLetter(letter: Letter) {
    letter.released = false;
    if (!letter.rigid || !physics) return;
    physics.teleport(letter.rigid, letter.mesh.position, letter.mesh.quaternion);
    letter.rigid.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    letter.rigid.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  function startHeroIntro(hold: number, quick = false) {
    const returningToHero = zone !== 'hero';
    zone = 'hero';
    if (returningToHero) rebuildBoundaries();
    releasePointer();
    removePieces();
    heroIntroStart = elapsed;
    quickIntro = quick;
    for (const [index, letter] of letters.entries()) {
      letter.mesh.visible = quick;
      const height = letter.mesh.geometry.boundingBox!.max.y;
      letter.mesh.position.set(
        letter.heroHome.x,
        quick ? letter.heroHome.y + 0.42 + index * 0.13 : halfH + height + 0.52 + index * 0.66,
        letter.heroHome.z,
      );
      letter.mesh.rotation.set(letter.heroRot.x - 0.2, letter.heroRot.y + (index % 2 ? 0.22 : -0.22), letter.heroRot.z);
      resetLetter(letter);
    }
    heroHoldUntil = elapsed + hold;
  }

  const onContextLost = (event: Event) => {
    event.preventDefault();
    contextAvailable = false;
    reelScreens?.hide();
    releasePointer();
    cancelAnimationFrame(rafId);
    callbacks.onLost();
  };

  const clearPointer = () => { pointerInWindow = false; };
  const preventGrabScroll = (event: TouchEvent) => {
    if (grabbedBody && event.cancelable) event.preventDefault();
  };
  const onContextRestored = () => {
    if (disposed || contextAvailable) return;
    contextAvailable = true;
    awaitingFrame = true;
    lastTime = 0;
    resize();
    rafId = requestAnimationFrame(tick);
  };

  window.addEventListener('resize', resize);
  document.addEventListener('mouseleave', clearPointer);
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerUp, { passive: true });
  window.addEventListener('touchstart', preventGrabScroll, { passive: false });
  window.addEventListener('touchmove', preventGrabScroll, { passive: false });
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  resize();
  rafId = requestAnimationFrame(tick);

  return {
    addAccidentPiece() {
      spawnPiece((Math.random() - 0.5) * halfW * 1.3, halfH * 0.55);
    },
    playHeroIntro(quick = false) {
      startHeroIntro(3.08, quick);
    },
    celebrate() {
      flash = 1;
      particleBurst = 14;
      nextBurst = elapsed;
      callbacks.onAccident();
    },
    tidyUp() {
      pendingPieces.length = 0;
      for (const piece of droppedPieces) fadePiece(piece);
      if (zone !== 'hero') return;
      releasePointer();
      heroHoldUntil = elapsed + 1.8;
      for (const letter of letters) {
        letter.released = false;
        letter.rigid?.body.wakeUp();
      }
    },
    setGravity(enabled: boolean) {
      if (gravityEnabled === enabled) return;
      gravityEnabled = enabled;
      if (zone !== 'hero') return;
      if (enabled) {
        heroHoldUntil = Math.min(heroHoldUntil, elapsed + 0.25);
      } else {
        for (const letter of letters) letter.released = false;
        for (const piece of droppedPieces) {
          const rigid = piece.rigid?.body;
          if (!rigid) continue;
          rigid.applyImpulse({ x: (Math.random() - 0.5) * 0.6 * rigid.mass(), y: rigid.mass(), z: 0 }, true);
        }
      }
    },
    setDualityProgress(progress: number) {
      dualityProgress = Math.max(0, Math.min(1, progress));
    },
    dispose() {
      disposed = true;
      reelScreens?.dispose();
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('touchstart', preventGrabScroll);
      window.removeEventListener('touchmove', preventGrabScroll);
      document.removeEventListener('mouseleave', clearPointer);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      delete document.documentElement.dataset.stageCursor;
      delete document.documentElement.dataset.stageGrabbing;

      removePieces();
      physics?.dispose();
      physics = undefined;
      scene.traverse((obj) => {
        if (obj instanceof Mesh) {
          if (
            obj.geometry !== floorGeometry
            && obj.geometry !== lipGeometry
            && obj.geometry !== seamGeometry
            && !sharedGeometries.includes(obj.geometry)
          ) obj.geometry.dispose();
          if (
            obj.material !== floorMaterial
            && obj.material !== pileFloorMaterial
            && obj.material !== floorShadowMaterial
            && obj.material !== lipMaterial
            && obj.material !== seamMaterial
          ) obj.material.dispose();
        }
      });
      floorGeometry.dispose();
      lipGeometry.dispose();
      seamGeometry.dispose();
      floorMaterial.dispose();
      pileFloorMaterial.dispose();
      floorShadowMaterial.dispose();
      lipMaterial.dispose();
      seamMaterial.dispose();
      for (const geo of sharedGeometries) geo.dispose();
      keyLight.shadow.dispose();
      postMaterial.dispose();
      postPlane.dispose();
      sceneTarget.dispose();
      envRT.dispose();
      renderer.dispose();
    },
  };
}
