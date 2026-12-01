import { Euler, Group, MathUtils, Mesh, PlaneGeometry, Vector2, type OrthographicCamera, type Scene, type WebGLRenderer } from 'three';
import { createWorkScreen, createWorkTextureCache } from './workScreen';

const SCREEN_DEPTH = 14;
const VIEWPORT_MARGIN = 100;

export function createReelScreens(section: HTMLElement, scene: Scene, renderer: WebGLRenderer) {
  const layer = new Group();
  const geometry = new PlaneGeometry(1, 1, 40, 24);
  const textures = createWorkTextureCache(renderer);
  const finePointer = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const tilt = new Euler();
  let bend = 0;
  let nearby = false;
  let frames: ReturnType<typeof collectFrames> | undefined;

  function collectFrames() {
    return Array.from(section.querySelectorAll<HTMLElement>('.reel__frame[data-screen]'), (element) => {
      const cover = textures.get(element.dataset.screen!);
      const mesh = new Mesh(geometry, createWorkScreen(cover.texture));
      mesh.frustumCulled = false;
      mesh.material.uniforms.uPerspective.value = SCREEN_DEPTH;
      layer.add(mesh);
      return { element, cover, mesh, mouse: new Vector2(0.5, 0.5), hover: 0 };
    });
  }

  const observer = new IntersectionObserver(([entry]) => {
    nearby = entry.isIntersecting;
  }, { rootMargin: `${VIEWPORT_MARGIN}px 0px` });
  observer.observe(section.querySelector('.reel__sticky') ?? section);
  scene.add(layer);

  function hide() {
    if (!layer.visible) return;
    layer.visible = false;
    bend = 0;
    for (const frame of frames ?? []) {
      delete frame.element.dataset.screenReady;
      frame.hover = 0;
    }
  }

  return {
    hide,
    update(camera: OrthographicCamera, dt: number, scrollVelocity: number, pointerX: number, pointerY: number) {
      if (!nearby || !section.classList.contains('reel--sticky')) {
        hide();
        return;
      }

      const width = renderer.domElement.clientWidth;
      const height = renderer.domElement.clientHeight;
      if (!width || !height) return;
      const unitsX = (camera.right - camera.left) / width;
      const unitsY = (camera.top - camera.bottom) / height;
      frames ??= collectFrames();
      layer.visible = true;
      const follow = 1 - Math.exp(-dt * 6);
      const pointerFollow = 1 - Math.exp(-dt * 10);
      // The stage reports px/s. The reel deformation uses px per 60 Hz frame.
      bend += (MathUtils.clamp(scrollVelocity * 0.006 / 60, -0.3, 0.3) - bend) * follow;
      const hit = pointerX >= 0 && finePointer.matches ? document.elementFromPoint(pointerX, pointerY) : null;

      for (const frame of frames) {
        const { element, cover, mesh, mouse } = frame;
        const rect = element.getBoundingClientRect();
        mesh.visible = cover.ready && rect.width > 0 && rect.height > 0
          && rect.right > -VIEWPORT_MARGIN && rect.left < width + VIEWPORT_MARGIN
          && rect.bottom > -VIEWPORT_MARGIN && rect.top < height + VIEWPORT_MARGIN;
        if (mesh.visible !== element.hasAttribute('data-screen-ready')) {
          element.toggleAttribute('data-screen-ready', mesh.visible);
        }
        if (!mesh.visible) {
          frame.hover = 0;
          continue;
        }

        const hovered = Boolean(hit && element.contains(hit));
        frame.hover += (Number(hovered) - frame.hover) * follow;
        if (hovered) {
          mouse.x += ((pointerX - rect.left) / rect.width - mouse.x) * pointerFollow;
          mouse.y += (1 - (pointerY - rect.top) / rect.height - mouse.y) * pointerFollow;
        }
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const offset = centerX / width - 0.5;
        const w = rect.width * unitsX;
        const h = rect.height * unitsY;
        mesh.position.set(
          (centerX - width / 2) * unitsX,
          (height / 2 - centerY) * unitsY,
          -SCREEN_DEPTH - Math.abs(offset) * w * 0.35 + frame.hover * 0.25,
        ).applyQuaternion(camera.quaternion).add(camera.position);
        tilt.set((mouse.y - 0.5) * 0.18 * frame.hover, -offset * 0.55 + (mouse.x - 0.5) * 0.22 * frame.hover, 0);
        mesh.quaternion.setFromEuler(tilt).premultiply(camera.quaternion);
        mesh.scale.set(w, h, 1);

        const uniforms = mesh.material.uniforms;
        uniforms.uSize.value.set(w, h);
        uniforms.uRadius.value = 14 * unitsX;
        uniforms.uBend.value = bend;
        uniforms.uShift.value = Math.min(0.012, Math.abs(bend) * 0.03);
        uniforms.uDim.value = MathUtils.smoothstep(Math.abs(offset), 0.25, 0.7) * 0.35;
        uniforms.uHover.value = frame.hover;
        uniforms.uMouse.value.copy(mouse);
      }
    },
    dispose() {
      observer.disconnect();
      hide();
      layer.removeFromParent();
      for (const { mesh } of frames ?? []) mesh.material.dispose();
      geometry.dispose();
      textures.dispose();
    },
  };
}
