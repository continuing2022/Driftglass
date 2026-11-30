import {
  ACESFilmicToneMapping,
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshPhysicalMaterial,
  OrthographicCamera,
  Plane,
  PlaneGeometry,
  PointLight,
  PMREMGenerator,
  Raycaster,
  Scene,
  ShadowMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { FontLoader, type FontData } from 'three/addons/loaders/FontLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import typeface from '../assets/make.typeface.json';

export interface OopsStageController {
  addAccidentPiece: () => void;
  tidyUp: () => void;
  setGravity: (enabled: boolean) => void;
  setDualityProgress: (progress: number) => void;
  dispose: () => void;
}

interface PhysicsBody {
  mesh: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  heroHome: Vector3;
  heroRot: Vector3;
  pileHome: Vector3;
  pileRot: Vector3;
  velocity: Vector3;
  spin: Vector3;
  radius: number;
  halfHeight: number;
  loose: boolean;
  isLetter: boolean;
}

interface DebrisItem {
  mesh: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  normX: number;
  normY: number;
  depth: number;
  speedY: number;
  rotSpeed: Vector3;
  baseScale: number;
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

function createBangGeometry(): BufferGeometry {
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

  const geo = new ExtrudeGeometry([stemShape, dotShape], extrudeSettings);
  geo.center();
  return geo;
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

  const scene = new Scene();
  const room = new RoomEnvironment();
  const pmrem = new PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(room, 0.042);
  scene.environment = envRT.texture;
  room.dispose();
  pmrem.dispose();

  const camera = new OrthographicCamera(-6, 6, 3.5, -3.5, 0.1, 60);
  camera.position.set(0, 0.55, 14);
  camera.lookAt(0, 0, 0);

  scene.add(new AmbientLight('#fff6ec', 0.78));

  const keyLight = new DirectionalLight('#fff4ea', 2.65);
  keyLight.position.set(-3.2, 7.8, 6.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  Object.assign(keyLight.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 0.5, far: 28 });
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.intensity = 0.34;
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

  const shadowFloor = new Mesh(
    new PlaneGeometry(40, 20),
    new ShadowMaterial({ opacity: 0.24 }),
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.position.y = -1.25;
  shadowFloor.receiveShadow = true;
  playgroundGroup.add(shadowFloor);

  const font = new FontLoader().parse(typeface as FontData);
  const letters: PhysicsBody[] = [];
  const droppedPieces: PhysicsBody[] = [];

  let cursorX = 0;
  const letterWidths: number[] = [];
  const letterGeos: BufferGeometry[] = [];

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
    const bb = geo.boundingBox!;
    const w = bb.max.x - bb.min.x;
    geo.center();
    letterWidths.push(w);
    letterGeos.push(geo);
  }

  for (let i = 0; i < LETTER_SPECS.length; i++) {
    const spec = LETTER_SPECS[i];
    const geo = letterGeos[i];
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
      Math.sin(i * 1.2) * 0.12,
    );
    const heroRot = new Vector3(
      0.06 + Math.sin(i * 1.4) * 0.08,
      (i - 2) * 0.11,
      spec.tilt,
    );

    const pileSpread = [-3.2, -1.5, 0.35, 1.85, 3.35][i] ?? (i - 2) * 1.5;
    const pileHome = new Vector3(pileSpread, -1.25 + h * 0.44, (i % 2 === 0 ? 1 : -1) * 0.18);
    const pileRot = new Vector3(0.12, (i - 2) * 0.22, (i % 2 === 0 ? 1 : -1) * 0.48);

    letters.push({
      mesh,
      heroHome,
      heroRot,
      pileHome,
      pileRot,
      velocity: new Vector3(),
      spin: new Vector3(),
      radius: Math.min(w, h) * 0.46,
      halfHeight: h * 0.47,
      loose: false,
      isLetter: true,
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
  for (let i = 0; i < 14; i++) {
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
    const side = i % 2 === 0 ? -1 : 1;
    const normX = side * (0.22 + ((i * 37) % 28) / 100);
    const normY = ((i * 0.19) % 1.4) - 0.7;
    const baseScale = 0.65 + (i % 4) * 0.16;
    mesh.scale.setScalar(baseScale);
    mesh.rotation.set(i * 0.7, i * 1.1, i * 0.5);
    debrisGroup.add(mesh);
    debrisItems.push({
      mesh,
      normX,
      normY,
      depth: -1.5 - (i % 3) * 0.8,
      speedY: 0.55 + (i % 5) * 0.18,
      rotSpeed: new Vector3((i % 2 ? 1 : -1) * 0.7, 0.55, (i % 3 ? -1 : 1) * 0.6),
      baseScale,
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
  for (let i = 0; i < 10; i++) {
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
      orbitPhase: (i / 10) * Math.PI * 2,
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

  let viewportW = window.innerWidth;
  let viewportH = window.innerHeight;
  let halfW = 6;
  let halfH = 3.5;
  let worldPerPx = 0.01;
  let dualityProgress = 0;
  let smoothedChaos = 0;
  let gravityEnabled = true;
  let inPileZone = false;
  let lastScrollY = window.scrollY;
  let scrollVelocity = 0;

  // Pointer & Drag state
  const raycaster = new Raycaster();
  const ndcPointer = new Vector2(-10, -10);
  const smoothPointer = new Vector2(0, 0);
  const dragPlane = new Plane(new Vector3(0, 0, 1), 0);
  const intersectPt = new Vector3();
  const dragOffset = new Vector3();
  const dragTarget = new Vector3();
  const pointerDownPos = new Vector2();
  let grabbedBody: PhysicsBody | undefined;
  let activePointerId: number | undefined;
  let pointerMoved = false;

  function resize() {
    viewportW = window.innerWidth;
    viewportH = window.innerHeight;
    if (!viewportW || !viewportH) return;
    const aspect = viewportW / viewportH;
    halfW = Math.max(totalWordWidth / (viewportW < 640 ? 1.78 : 1.52), 2.9 * aspect);
    halfH = halfW / aspect;
    worldPerPx = (2 * halfH) / viewportH;

    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();

    renderer.setSize(viewportW, viewportH, false);
  }

  function spawnPiece(worldX: number, worldY: number, groupOffsetY: number) {
    const geo = sharedGeometries[Math.floor(Math.random() * sharedGeometries.length)];
    const colorIdx = droppedPieces.length % PIECE_COLORS.length;
    const isChrome = colorIdx === 3;
    const mat = new MeshPhysicalMaterial({
      color: PIECE_COLORS[colorIdx],
      roughness: isChrome ? 0.16 : 0.24,
      metalness: isChrome ? 0.85 : 0.08,
      clearcoat: 0.78,
    });
    const mesh = new Mesh(geo, mat);
    mesh.position.set(worldX, worldY - groupOffsetY, 0.72);
    mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    playgroundGroup.add(mesh);

    droppedPieces.push({
      mesh,
      heroHome: mesh.position.clone(),
      heroRot: new Vector3(),
      pileHome: mesh.position.clone(),
      pileRot: new Vector3(),
      velocity: new Vector3(
        (Math.random() - 0.5) * 3.2,
        gravityEnabled ? 1.8 : (Math.random() - 0.5) * 2.4,
        0,
      ),
      spin: new Vector3((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5),
      radius: 0.29,
      halfHeight: 0.29,
      loose: true,
      isLetter: false,
    });

    if (droppedPieces.length > 24) {
      const oldest = droppedPieces.shift()!;
      oldest.mesh.removeFromParent();
      oldest.mesh.material.dispose();
    }
    callbacks.onAccident();
  }

  function isInteractiveDomTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    if (document.querySelector('dialog[open]')) return true;
    return Boolean(
      target.closest('a, button, input, textarea, select, summary, label, [role="button"], .nav, .choose'),
    );
  }

  function isInsidePlaygroundZone(clientX: number, clientY: number): boolean {
    const heroEl = document.querySelector('[data-hero]');
    if (heroEl) {
      const r = heroEl.getBoundingClientRect();
      if (clientY >= r.top + 72 && clientY <= r.bottom - 90 && clientX >= r.left && clientX <= r.right) {
        return true;
      }
    }
    const ctaEl = document.querySelector('[data-cta-stage]');
    if (ctaEl) {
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
    const hits = raycaster.intersectObjects(playgroundGroup.children, false);
    const hitMesh = hits.find((h) => h.object !== shadowFloor)?.object;
    const allBodies = [...letters, ...droppedPieces];
    const body = hitMesh ? allBodies.find((b) => b.mesh === hitMesh) : undefined;

    activePointerId = event.pointerId;
    pointerDownPos.set(event.clientX, event.clientY);
    pointerMoved = false;

    if (body) {
      grabbedBody = body;
      document.documentElement.dataset.stageGrabbing = '1';
      document.documentElement.dataset.stageCursor = '拖拽';
      const worldPos = body.mesh.getWorldPosition(new Vector3());
      dragPlane.setComponents(0, 0, 1, -worldPos.z);
      if (raycaster.ray.intersectPlane(dragPlane, intersectPt)) {
        dragOffset.copy(worldPos).sub(intersectPt);
      } else {
        dragOffset.set(0, 0, 0);
      }
      dragTarget.copy(body.mesh.position);
      body.velocity.set(0, 0, 0);
    }
  }

  function onPointerMove(event: PointerEvent) {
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
        if (event.cancelable && event.pointerType === 'touch') event.preventDefault();
        updateRaycaster(event.clientX, event.clientY);
        if (raycaster.ray.intersectPlane(dragPlane, intersectPt)) {
          const localTarget = intersectPt.clone().add(dragOffset);
          localTarget.y -= playgroundGroup.position.y;
          dragTarget.copy(localTarget);
          dragTarget.x = Math.max(-halfW + grabbedBody.radius, Math.min(halfW - grabbedBody.radius, dragTarget.x));
          const minGround = shadowFloor.position.y + grabbedBody.halfHeight;
          dragTarget.y = Math.max(minGround, dragTarget.y);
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
    const hits = raycaster.intersectObjects(playgroundGroup.children, false);
    const hitObject = hits.find((h) => h.object !== shadowFloor);
    document.documentElement.dataset.stageCursor = hitObject ? '拖拽' : '投放';
  }

  function onPointerUp(event: PointerEvent) {
    if (event.pointerId !== activePointerId) return;
    const isRelease = event.type === 'pointerup' && contextAvailable;

    if (grabbedBody) {
      if (isRelease) {
        grabbedBody.loose = true;
        grabbedBody.spin.set(
          (Math.random() - 0.5) * 2,
          (Math.random() - 0.5) * 2,
          Math.max(-5, Math.min(5, -grabbedBody.velocity.x * 0.5)),
        );
        callbacks.onAccident();
      } else {
        grabbedBody.velocity.set(0, 0, 0);
      }
    } else if (isRelease && !pointerMoved) {
      updateRaycaster(event.clientX, event.clientY);
      if (raycaster.ray.intersectPlane(dragPlane.setComponents(0, 0, 1, -0.72), intersectPt)) {
        spawnPiece(intersectPt.x, intersectPt.y, playgroundGroup.position.y);
      }
    }

    grabbedBody = undefined;
    activePointerId = undefined;
    delete document.documentElement.dataset.stageGrabbing;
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
  const deltaVec = new Vector3();

  function tick(now: number) {
    if (disposed || !contextAvailable) return;
    rafId = requestAnimationFrame(tick);

    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.03) : 1 / 60;
    lastTime = now;
    elapsed += dt;

    const scrollY = window.scrollY;
    const rawVel = (scrollY - lastScrollY) / Math.max(dt, 0.008);
    scrollVelocity += (rawVel - scrollVelocity) * 0.16;
    lastScrollY = scrollY;

    // Determine whether we are in Hero zone or CTA Bottom Pile zone
    const pileAnchor = document.querySelector('[data-anchor="pile"]');
    const pileRect = pileAnchor?.getBoundingClientRect();
    const shouldUsePile = Boolean(pileRect && pileRect.top < viewportH * 1.15 && scrollY > viewportH * 1.4);

    if (shouldUsePile !== inPileZone) {
      inPileZone = shouldUsePile;
      if (inPileZone) {
        // Drop the letters playfully into the bottom CTA pile!
        for (const [idx, body] of letters.entries()) {
          body.loose = true;
          body.mesh.position.set(
            body.pileHome.x * Math.min(1, halfW / 5.4),
            1.6 + idx * 0.55,
            body.pileHome.z,
          );
          body.mesh.rotation.set(body.pileRot.x, body.pileRot.y, body.pileRot.z);
          body.velocity.set((Math.random() - 0.5) * 1.6, -2.2 - idx * 0.4, 0);
          body.spin.set((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3.2);
        }
        for (const piece of droppedPieces) {
          piece.mesh.position.y = 2.2 + Math.random() * 1.8;
          piece.velocity.set((Math.random() - 0.5) * 2, -2, 0);
        }
      } else if (scrollY < viewportH * 0.9) {
        // Return cleanly to Hero formation when scrolling back to top
        for (const body of letters) {
          body.loose = false;
          body.velocity.set(0, 0, 0);
        }
      }
    }

    if (inPileZone && pileRect) {
      const pileBottomWorldY = -((pileRect.bottom / viewportH) - 0.5) * (2 * halfH);
      playgroundGroup.position.y = pileBottomWorldY + 1.25;
      shadowFloor.position.y = -1.25;
      playgroundGroup.visible = true;
    } else {
      // Hero stage scrolls up with page; when scrolling past 18% vh, letters "Scroll to fall"!
      playgroundGroup.position.y = scrollY * worldPerPx;
      const heroFloorWorldY = -0.32 * halfH;
      shadowFloor.position.y = heroFloorWorldY;
      playgroundGroup.visible = scrollY < viewportH * 1.55;

      if (scrollY > viewportH * 0.22 && scrollY < viewportH * 1.2) {
        for (const [idx, body] of letters.entries()) {
          if (!body.loose && body !== grabbedBody) {
            body.loose = true;
            body.velocity.set((idx - 2) * 0.65, -2.5 - idx * 0.35, 0);
            body.spin.set(0.5, -0.4, (idx % 2 === 0 ? 1 : -1) * 1.6);
          }
        }
      } else if (scrollY <= 18 && !grabbedBody) {
        // Gently tidy if user scrolled away and came all the way back to top
      }
    }

    // Step physics for playgroundGroup bodies when visible
    if (playgroundGroup.visible) {
      const floorY =
        !inPileZone && scrollY > viewportH * 0.22
          ? shadowFloor.position.y - 6.5 // Open the trapdoor so "Scroll to fall" drops letters!
          : shadowFloor.position.y;

      const allBodies = [...letters, ...droppedPieces];
      for (const [idx, body] of allBodies.entries()) {
        const { mesh, heroHome, heroRot, velocity, radius, halfHeight } = body;
        if (body === grabbedBody) {
          deltaVec.copy(dragTarget).sub(mesh.position).multiplyScalar(0.46);
          mesh.position.add(deltaVec);
          velocity.multiplyScalar(0.62).addScaledVector(deltaVec, 0.38 / dt);
          mesh.rotation.z += (-velocity.x * 0.04 - mesh.rotation.z) * 0.16;
        } else if (!body.loose && !inPileZone) {
          mesh.position.x += (heroHome.x - mesh.position.x) * 0.09;
          mesh.position.y +=
            (heroHome.y + Math.sin(elapsed * 1.5 + idx * 0.8) * 0.065 - mesh.position.y) * 0.09;
          mesh.position.z += (heroHome.z - mesh.position.z) * 0.09;
          mesh.rotation.x += (heroRot.x + smoothPointer.y * 0.06 - mesh.rotation.x) * 0.08;
          mesh.rotation.y +=
            (heroRot.y + Math.sin(elapsed * 0.9 + idx) * 0.04 + smoothPointer.x * 0.08 - mesh.rotation.y) * 0.08;
          mesh.rotation.z += (heroRot.z - mesh.rotation.z) * 0.08;
        } else {
          if (gravityEnabled) velocity.y -= dt * 9.8;
          mesh.position.addScaledVector(velocity, dt);
          mesh.rotation.x += body.spin.x * dt * 0.45;
          mesh.rotation.y += body.spin.y * dt * 0.45;
          mesh.rotation.z += body.spin.z * dt;
          body.spin.multiplyScalar(gravityEnabled ? 0.991 : 0.997);
          velocity.multiplyScalar(gravityEnabled ? 0.996 : 0.994);

          const wallX = halfW - radius;
          if (Math.abs(mesh.position.x) > wallX) {
            mesh.position.x = Math.sign(mesh.position.x) * wallX;
            velocity.x *= -0.66;
          }
          const ceilY = halfH - playgroundGroup.position.y - radius;
          if (inPileZone && mesh.position.y > ceilY) {
            mesh.position.y = ceilY;
            velocity.y = -Math.abs(velocity.y) * 0.5;
          }
          const groundY = floorY + Math.max(radius * 0.88, halfHeight * Math.abs(Math.cos(mesh.rotation.z)));
          if (mesh.position.y < groundY) {
            mesh.position.y = groundY;
            velocity.y = Math.abs(velocity.y) > 0.38 ? Math.abs(velocity.y) * 0.36 : 0;
            velocity.x *= 0.9;
            body.spin.multiplyScalar(0.88);
          }
        }
      }

      // Pairwise collisions
      for (let i = 0; i < allBodies.length; i++) {
        for (let j = i + 1; j < allBodies.length; j++) {
          const a = allBodies[i];
          const b = allBodies[j];
          const aActive = a.loose || a === grabbedBody;
          const bActive = b.loose || b === grabbedBody;
          if (!aActive && !bActive) continue;
          deltaVec.copy(b.mesh.position).sub(a.mesh.position);
          deltaVec.z = 0;
          const dist = deltaVec.length();
          const overlap = a.radius + b.radius - dist;
          if (overlap <= 0 || dist < 0.005) continue;
          deltaVec.multiplyScalar(1 / dist);
          const relSpeed = a.velocity.dot(deltaVec) - b.velocity.dot(deltaVec);
          if (relSpeed > 2.1) {
            if (!aActive) {
              a.loose = true;
              a.spin.z = relSpeed * 0.3;
            }
            if (!bActive) {
              b.loose = true;
              b.spin.z = -relSpeed * 0.3;
            }
          }
          if (a.loose && a !== grabbedBody) a.mesh.position.addScaledVector(deltaVec, -overlap * 0.5);
          if (b.loose && b !== grabbedBody) b.mesh.position.addScaledVector(deltaVec, overlap * 0.5);
          if (relSpeed <= 0) continue;
          if (a.loose && a !== grabbedBody) a.velocity.addScaledVector(deltaVec, -relSpeed * 0.72);
          if (b.loose && b !== grabbedBody) b.velocity.addScaledVector(deltaVec, relSpeed * 0.72);
        }
      }
    }

    // Update Ambient Scroll Debris (visible between Hero exit and CTA entrance, faded over Notes & Duality)
    const notesEl = document.getElementById('notes');
    const notesRect = notesEl?.getBoundingClientRect();
    const overNotes = Boolean(notesRect && notesRect.top < viewportH * 0.75 && notesRect.bottom > viewportH * 0.25);

    const blobAnchor = document.querySelector('[data-anchor="blob"]');
    const blobRect = blobAnchor?.getBoundingClientRect();
    const overDuality = Boolean(blobRect && blobRect.bottom > -80 && blobRect.top < viewportH + 80);

    const inMidScroll = scrollY > viewportH * 0.38 && !inPileZone;
    debrisGroup.visible = inMidScroll && !overNotes && !overDuality;
    if (debrisGroup.visible) {
      const scrollPages = scrollY / Math.max(1, viewportH);
      for (const item of debrisItems) {
        const wrappedY = ((((item.normY + scrollPages * item.speedY) % 2.4) + 2.4) % 2.4) - 1.2;
        item.mesh.position.set(
          item.normX * halfW * 1.75 + Math.sin(elapsed * 0.7 + item.normX * 5) * 0.24,
          wrappedY * halfH * 1.15,
          item.depth,
        );
        item.mesh.rotation.x += (item.rotSpeed.x + scrollVelocity * 0.0006) * dt;
        item.mesh.rotation.y += item.rotSpeed.y * dt;
        item.mesh.rotation.z += item.rotSpeed.z * dt;
      }
    }

    // Update Duality 3D Morphing Blob
    dualityGroup.visible = overDuality;
    if (overDuality && blobRect) {
      smoothedChaos += (dualityProgress - smoothedChaos) * 0.14;
      const cx = blobRect.left + blobRect.width / 2;
      const cy = blobRect.top + blobRect.height / 2;
      const wx = (cx / viewportW - 0.5) * (2 * halfW);
      const wy = -(cy / viewportH - 0.5) * (2 * halfH);
      const blobRadiusWorld = (Math.min(blobRect.width, blobRect.height) * worldPerPx) * 0.36;
      dualityGroup.position.set(wx, wy, 0.2);
      dualityGroup.scale.setScalar(Math.max(0.4, blobRadiusWorld));
      updateDualityBlob(elapsed, smoothedChaos);
    }

    renderer.render(scene, camera);
  }

  const onContextLost = (event: Event) => {
    event.preventDefault();
    contextAvailable = false;
    cancelAnimationFrame(rafId);
    callbacks.onLost();
  };

  window.addEventListener('resize', resize);
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerUp, { passive: true });
  canvas.addEventListener('webglcontextlost', onContextLost);

  resize();
  rafId = requestAnimationFrame(tick);
  callbacks.onReady();

  return {
    addAccidentPiece() {
      const offsetY = playgroundGroup.position.y;
      spawnPiece((Math.random() - 0.5) * halfW * 1.3, offsetY + halfH * 0.55, offsetY);
    },
    tidyUp() {
      for (const piece of droppedPieces.splice(0)) {
        piece.mesh.removeFromParent();
        piece.mesh.material.dispose();
      }
      for (const body of letters) {
        body.loose = inPileZone;
        body.velocity.set(0, 0, 0);
        body.spin.set(0, 0, 0);
        if (inPileZone) {
          body.mesh.position.set(body.pileHome.x * Math.min(1, halfW / 5.4), -0.5, body.pileHome.z);
        }
      }
    },
    setGravity(enabled: boolean) {
      gravityEnabled = enabled;
      if (!enabled) {
        for (const body of [...letters, ...droppedPieces]) {
          if (body.loose) {
            body.velocity.y += 1.2 + Math.random() * 1.6;
            body.velocity.x += (Math.random() - 0.5) * 1.4;
          }
        }
      }
    },
    setDualityProgress(progress: number) {
      dualityProgress = Math.max(0, Math.min(1, progress));
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      delete document.documentElement.dataset.stageCursor;
      delete document.documentElement.dataset.stageGrabbing;

      scene.traverse((obj) => {
        if (obj instanceof Mesh) {
          if (!sharedGeometries.includes(obj.geometry)) obj.geometry.dispose();
          obj.material.dispose();
        }
      });
      for (const geo of sharedGeometries) geo.dispose();
      keyLight.shadow.dispose();
      envRT.dispose();
      renderer.dispose();
    },
  };
}
