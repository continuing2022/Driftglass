import { Group, Mesh, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, Vector2, WebGLRenderer } from 'three';
import { clamp, frameSeconds } from '../lib/motion';
import type { CraftProject } from '../types/space';
import { createWorkScreen, createWorkTextureCache, WORK_SCREEN_ASPECT } from './workScreen';

const TURN = Math.PI * 2;
const PANEL_WIDTH = 6.75;
const PANEL_HEIGHT = PANEL_WIDTH / WORK_SCREEN_ASPECT;
const PANEL_CORNER = 0.16;
const FOV = 30;
const TAN_HALF_FOV = Math.tan(FOV * Math.PI / 360);
const BASE_TILT = 0.08;
const wrap = (index: number, count: number) => ((index % count) + count) % count;

export interface WorkRingController {
  step(direction: number): boolean;
  dispose(): void;
}

type Drag = {
  id: number;
  startX: number;
  startY: number;
  startedAt: number;
  lastX: number;
  lastMove: number;
  spinning: boolean;
};

export function createWorkRing(
  surface: HTMLElement,
  canvas: HTMLCanvasElement,
  projects: CraftProject[],
  events: {
    getSelected: () => number;
    onChange: (index: number) => void;
    onOpen: (project: CraftProject) => void;
    onReady: (ready: boolean) => void;
  },
): WorkRingController {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) throw new Error('WebGL2 unavailable');

  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 160);
  const ring = new Group();
  const screens = new Group();
  const reflections = new Group();
  reflections.scale.y = -1;
  reflections.position.y = -PANEL_HEIGHT - 0.35;
  ring.add(screens, reflections);
  scene.add(ring);

  const panelCount = projects.length * 2;
  const spacing = TURN / panelCount;
  const panelArc = spacing * 0.84;
  const radius = PANEL_WIDTH / panelArc;
  const geometry = new PlaneGeometry(1, PANEL_HEIGHT, 48, 16);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const angle = position.getX(i) * panelArc;
    position.setX(i, Math.sin(angle) * radius);
    position.setZ(i, (Math.cos(angle) - 1) * radius);
  }
  geometry.computeVertexNormals();

  const textures = createWorkTextureCache(renderer);
  const covers = projects.map((project) => textures.get(project.coverTexture));
  const panels = Array.from({ length: panelCount }, (_, index) => {
    const cover = covers[index % projects.length];
    const panel = new Mesh(geometry, createWorkScreen(cover.texture));
    const reflection = new Mesh(geometry, createWorkScreen(cover.texture, true));
    const angle = -index * spacing;
    for (const mesh of [panel, reflection]) {
      mesh.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
      mesh.rotation.y = angle;
      mesh.material.uniforms.uSize.value.set(PANEL_WIDTH, PANEL_HEIGHT);
      mesh.material.uniforms.uRadius.value = PANEL_CORNER;
    }
    reflection.renderOrder = 1;
    screens.add(panel);
    reflections.add(reflection);
    return { panel, reflection, index, hover: 0, mouse: new Vector2(0.5, 0.5) };
  });
  const meshes = panels.map(({ panel }) => panel);
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  const coarsePointer = window.matchMedia('(pointer: coarse)');
  let width = 0;
  let height = 0;
  let distance = 0;
  let visible = false;
  let loaded = false;
  let disposed = false;
  let contextAvailable = true;
  let rendered = false;
  let introduced = false;
  let frame = 0;
  let previousTime = 0;
  let lastScroll = window.scrollY;
  let mouse: { x: number; y: number } | undefined;
  let drag: Drag | undefined;
  let cursor = '';
  let angle = 0;
  let target: number | null = null;
  let velocity = 0;
  let lastAngle = 0;
  let turnSpeed = 0;
  let parallaxX = 0;
  let parallaxY = 0;

  function resize() {
    width = surface.clientWidth;
    height = surface.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    const share = width < 700 ? 0.82 : width < 1100 ? 0.62 : 0.5;
    distance = Math.max(11, PANEL_WIDTH / (2 * share * TAN_HALF_FOV * camera.aspect));
    camera.updateProjectionMatrix();
    // Offset the foreground drop from the tilt so the mirror remains in frame.
    ring.position.y = radius * Math.sin(BASE_TILT) + 0.03 * distance * TAN_HALF_FOV;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarsePointer.matches || width < 700 ? 1.5 : 1.75));
    renderer.setSize(width, height, false);
    start();
  }

  function frontIndex() {
    return wrap(Math.round(angle / spacing), panelCount);
  }

  function aimAt(index: number) {
    const offset = wrap(index * spacing - angle + Math.PI, TURN) - Math.PI;
    target = angle + offset;
    velocity = 0;
  }

  function step(direction: number) {
    if (!rendered || disposed) return false;
    const from = Math.round((target ?? angle) / spacing);
    aimAt(from + direction);
    return true;
  }

  function pick(x: number, y: number, rect: DOMRect) {
    const localX = (x - rect.left) / rect.width;
    const localY = (y - rect.top) / rect.height;
    if (localX < 0 || localX > 1 || localY < 0 || localY > 1) return;
    pointer.set(localX * 2 - 1, 1 - localY * 2);
    raycaster.setFromCamera(pointer, camera);
    for (const hit of raycaster.intersectObjects(meshes, false)) {
      if (!hit.uv) continue;
      const cornerX = Math.max(0, (Math.abs(hit.uv.x - 0.5) - 0.5) * PANEL_WIDTH + PANEL_CORNER);
      const cornerY = Math.max(0, (Math.abs(hit.uv.y - 0.5) - 0.5) * PANEL_HEIGHT + PANEL_CORNER);
      if (Math.hypot(cornerX, cornerY) <= PANEL_CORNER) {
        return { index: meshes.indexOf(hit.object as (typeof meshes)[number]), uv: hit.uv };
      }
    }
  }

  function setCursor(label = '') {
    if (cursor === label) return;
    const html = document.documentElement;
    if (label) {
      surface.dataset.cursor = label;
      html.dataset.stageCursor = label;
    } else {
      delete surface.dataset.cursor;
      if (html.dataset.stageCursor === cursor) delete html.dataset.stageCursor;
    }
    cursor = label;
  }

  function update(now: number) {
    frame = 0;
    const dt = frameSeconds(now, previousTime);
    previousTime = now;
    const scroll = window.scrollY;
    const scrollDelta = scroll - lastScroll;
    lastScroll = scroll;
    const locked = Boolean(surface.closest('[inert]'));

    if (!rendered) {
      const initial = events.getSelected();
      if (!introduced) {
        target = initial * spacing;
        angle = target - 1.6 * spacing;
        lastAngle = angle;
      } else if (frontIndex() % projects.length !== initial) {
        const closestCopy = initial + Math.round((angle / spacing - initial) / projects.length) * projects.length;
        aimAt(closestCopy);
      }
    }

    if (!locked && !drag) {
      if (target !== null) {
        angle += (target - angle) * (1 - Math.exp(-dt * 7));
        if (Math.abs(target - angle) < 0.0005) {
          angle = target;
          target = null;
        }
      } else {
        velocity += clamp(scrollDelta * 0.0009 / Math.max(dt * 60, 0.5), -0.25, 0.25);
        angle += velocity * dt;
        velocity *= Math.exp(-dt * 2.6);
        if (Math.abs(velocity) < 0.35) {
          const snapped = Math.round(angle / spacing) * spacing;
          angle += (snapped - angle) * (1 - Math.exp(-dt * 4));
          if (Math.abs(snapped - angle) < 0.0005 && Math.abs(velocity) < 0.002) {
            angle = snapped;
            velocity = 0;
          }
        }
      }
    }

    const front = frontIndex();
    if (!locked && front % projects.length !== events.getSelected()) events.onChange(front % projects.length);
    turnSpeed += ((angle - lastAngle) / dt - turnSpeed) * (1 - Math.exp(-dt * 12));
    lastAngle = angle;

    const rect = surface.getBoundingClientRect();
    const overRing = Boolean(mouse && !locked && surface.contains(document.elementFromPoint(mouse.x, mouse.y)));
    const follow = 1 - Math.exp(-dt * 6);
    const targetX = mouse && overRing ? clamp((mouse.x - rect.left) / rect.width * 2 - 1, -1, 1) : 0;
    const targetY = mouse && overRing ? clamp(1 - (mouse.y - rect.top) / rect.height * 2, -1, 1) : 0;
    parallaxX += (targetX - parallaxX) * follow;
    parallaxY += (targetY - parallaxY) * follow;
    ring.rotation.x = BASE_TILT + parallaxY * 0.05;
    screens.rotation.y = reflections.rotation.y = angle;
    camera.position.set(parallaxX * 0.9, 0.4 + parallaxY * 0.4, distance + radius);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();

    const hit = mouse && overRing && !drag ? pick(mouse.x, mouse.y, rect) : undefined;
    const label = hit ? (hit.index === front ? '打开' : '转动') : '拖动';
    setCursor(mouse && (overRing || drag?.spinning) ? label : '');
    const shift = Math.min(0.01, Math.abs(turnSpeed) * 0.004);
    const mouseFollow = 1 - Math.exp(-dt * 10);
    for (const panel of panels) {
      const hovered = hit?.index === panel.index;
      panel.hover += (Number(hovered) - panel.hover) * follow;
      if (hovered) panel.mouse.lerp(hit.uv, mouseFollow);
      const dim = clamp(0.55 * (1 - Math.cos(angle - panel.index * spacing)), 0, 0.6);
      for (const mesh of [panel.panel, panel.reflection]) {
        const uniforms = mesh.material.uniforms;
        uniforms.uHover.value = panel.hover;
        uniforms.uMouse.value.copy(panel.mouse);
        uniforms.uShift.value = shift;
        uniforms.uDim.value = dim;
      }
    }

    renderer.render(scene, camera);
    if (!rendered) {
      rendered = true;
      introduced = true;
      events.onReady(true);
    }
    start();
  }

  function start() {
    if (!frame && !disposed && loaded && contextAvailable && visible && !document.hidden && width && height) {
      frame = requestAnimationFrame(update);
    }
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = previousTime = 0;
    lastScroll = window.scrollY;
    abortDrag();
    setCursor();
  }

  function onPointerDown(event: PointerEvent) {
    if (!rendered || drag || event.button !== 0 || !event.isPrimary) return;
    const { pointerId, clientX, clientY, timeStamp } = event;
    drag = { id: pointerId, startX: clientX, startY: clientY, startedAt: timeStamp, lastX: clientX, lastMove: timeStamp, spinning: false };
    velocity = 0;
    surface.setPointerCapture(pointerId);
  }

  function onPointerMove(event: PointerEvent) {
    const { clientX, clientY, pointerId, pointerType, timeStamp } = event;
    mouse = pointerType === 'mouse' ? { x: clientX, y: clientY } : undefined;
    if (!drag || drag.id !== pointerId) return;
    // pan-y lets the browser claim vertical swipes. Only horizontal touch
    // intent starts a spin, even while the pointer is captured.
    if (!drag.spinning) {
      const dx = Math.abs(clientX - drag.startX);
      const dy = Math.abs(clientY - drag.startY);
      if (dx < 6 || (pointerType === 'touch' && dx <= dy)) return;
      drag.spinning = true;
      target = null;
    }
    const delta = (drag.lastX - clientX) * 3.2 / Math.max(1, width);
    const seconds = Math.max(0.008, (timeStamp - drag.lastMove) / 1000);
    angle += delta;
    velocity += (clamp(delta / seconds, -14, 14) - velocity) * 0.6;
    drag.lastX = clientX;
    drag.lastMove = timeStamp;
  }

  function onPointerUp(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return;
    const { spinning, startX, startY, startedAt, lastMove } = drag;
    drag = undefined;
    if (spinning) {
      velocity *= Math.exp(-Math.max(0, event.timeStamp - lastMove - 30) / 45);
      return;
    }
    if (Math.hypot(event.clientX - startX, event.clientY - startY) >= 6 || event.timeStamp - startedAt > 350) return;
    const hit = pick(event.clientX, event.clientY, surface.getBoundingClientRect());
    if (hit?.index === frontIndex()) events.onOpen(projects[hit.index % projects.length]);
    else if (hit) aimAt(hit.index);
  }

  function abortDrag(event?: PointerEvent) {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    const id = drag.id;
    drag = undefined;
    if (surface.hasPointerCapture(id)) surface.releasePointerCapture(id);
    velocity = 0;
  }

  function onPointerLeave() {
    mouse = undefined;
    setCursor();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (!visible || surface.closest('[inert]') || document.querySelector('dialog[open]') || document.documentElement.classList.contains('menu-open')) return;
    const hero = surface.parentElement;
    const focus = event.target;
    if (focus instanceof HTMLElement && !hero?.contains(focus) && !focus.matches('main, body')) return;
    if (surface.getBoundingClientRect().bottom < height * 0.6) return;
    if (step(event.key === 'ArrowRight' ? 1 : -1)) event.preventDefault();
  }

  function onContextLost(event: Event) {
    event.preventDefault();
    contextAvailable = rendered = false;
    stop();
    events.onReady(false);
  }

  function onContextRestored() {
    contextAvailable = true;
    resize();
  }

  function onVisibilityChange() {
    if (document.hidden) stop();
    else start();
  }

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
    else stop();
  });
  const sizeObserver = new ResizeObserver(resize);
  intersection.observe(surface);
  sizeObserver.observe(surface);
  window.addEventListener('resize', resize);
  window.addEventListener('keydown', onKeyDown);
  document.addEventListener('visibilitychange', onVisibilityChange);
  surface.addEventListener('pointerdown', onPointerDown);
  surface.addEventListener('pointermove', onPointerMove);
  surface.addEventListener('pointerup', onPointerUp);
  surface.addEventListener('pointercancel', abortDrag);
  surface.addEventListener('lostpointercapture', abortDrag);
  surface.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  void Promise.all(covers.map(({ loaded }) => loaded)).then((results) => {
    if (disposed) return;
    if (results.every(Boolean)) {
      loaded = true;
      start();
    } else {
      dispose();
    }
  });

  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    intersection.disconnect();
    sizeObserver.disconnect();
    window.removeEventListener('resize', resize);
    window.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    surface.removeEventListener('pointerdown', onPointerDown);
    surface.removeEventListener('pointermove', onPointerMove);
    surface.removeEventListener('pointerup', onPointerUp);
    surface.removeEventListener('pointercancel', abortDrag);
    surface.removeEventListener('lostpointercapture', abortDrag);
    surface.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    for (const { panel, reflection } of panels) {
      panel.material.dispose();
      reflection.material.dispose();
    }
    geometry.dispose();
    textures.dispose();
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
  }

  return { step, dispose };
}
