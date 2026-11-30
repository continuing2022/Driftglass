import {
  AmbientLight, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Group,
  IcosahedronGeometry, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3, WebGLRenderer,
} from 'three';

export function mountAboutSculpture(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 80);
  camera.position.set(0, 0.1, 8.4);
  scene.add(new AmbientLight('#fff4e1', 1.2));
  for (const [position, color, intensity] of [
    [[4, 5, 6], '#fff6e6', 3.2], [[-5, -1, 2], '#ff4628', 2.1],
  ] as const) {
    const light = new DirectionalLight(color, intensity);
    light.position.set(position[0], position[1], position[2]);
    scene.add(light);
  }
  const sculpture = new Group();
  scene.add(sculpture);
  const surface = new IcosahedronGeometry(1.58, 1);
  const positions = surface.getAttribute('position');
  const shells = [new MeshStandardMaterial({
    color: '#e8e2d4', roughness: 0.66, metalness: 0.08, side: DoubleSide,
  }), new MeshStandardMaterial({
    color: '#ff4428', roughness: 0.54, metalness: 0.17, side: DoubleSide,
  })];
  const shards = Array.from({ length: positions.count / 3 }, (_, index) => {
    const corners = [0, 1, 2].map((part) => new Vector3().fromBufferAttribute(positions, index * 3 + part));
    const center = corners[0].clone().add(corners[1]).add(corners[2]).multiplyScalar(1 / 3);
    const direction = center.clone().normalize();
    const vertices = [
      ...corners.map((corner) => corner.clone().lerp(center, 0.055)),
      ...corners.map((corner) => corner.clone().lerp(center, 0.055).multiplyScalar(0.89)),
    ];
    const geometry = new BufferGeometry();
    const faces = [0, 1, 2, 5, 4, 3, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 2, 3, 0];
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(faces.flatMap((vertex) =>
      vertices[vertex].clone().sub(center).toArray())), 3));
    geometry.computeVertexNormals();
    geometry.addGroup(0, 3, 0);
    geometry.addGroup(3, faces.length - 3, 1);
    const mesh = new Mesh(geometry, shells);
    mesh.position.copy(center);
    sculpture.add(mesh);
    return {
      mesh, center, direction, velocity: new Vector3(), offset: new Vector3(),
      spin: 0, phase: index * 1.31,
    };
  });
  surface.dispose();

  let frame = 0;
  let last = 0;
  let time = 0;
  let visible = false;
  let disposed = false;
  let amplitude = 0;
  const pointer = new Vector3(30, 30, 0);
  const target = new Vector3();
  const projected = new Vector3();
  const white = new Color('#e8e2d4');
  const hot = new Color('#d5a49e');
  const section = canvas.closest('section');
  const size = new ResizeObserver(() => {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  });
  size.observe(canvas);

  function step(now: number) {
    if (disposed || !visible) return;
    frame = requestAnimationFrame(step);
    const dt = last ? Math.min(0.036, (now - last) / 1000) : 1 / 60;
    last = now;
    time += dt;
    const top = section?.getBoundingClientRect().top ?? 0;
    const distance = Math.max(window.innerHeight, (section?.clientHeight ?? 0) - window.innerHeight);
    const progress = Math.max(0, Math.min(1, -top / distance));
    const spread = Math.sin(progress * Math.PI) ** 2 * 1.05;
    amplitude *= Math.exp(-4 * dt);
    sculpture.rotation.set(-0.25 + progress * 0.66, time * 0.28 + progress * 0.54, -0.14);
    sculpture.updateMatrixWorld(true);
    shells[0].color.copy(white).lerp(hot, spread * 0.38);
    for (const shard of shards) {
      const pulse = 0.031 + Math.sin(time * 1.7 + shard.phase) * 0.025;
      target.copy(shard.direction).multiplyScalar(pulse + spread * (0.75 + Math.sin(shard.phase) * 0.32));
      projected.copy(shard.center).applyMatrix4(sculpture.matrixWorld).project(camera);
      if (projected.z < 1) {
        const influence = Math.max(0, 0.32 - projected.distanceTo(pointer) * 0.65);
        target.addScaledVector(shard.direction, influence);
      }
      shard.velocity.addScaledVector(target.sub(shard.offset), dt * 23).multiplyScalar(Math.exp(-5.1 * dt));
      shard.offset.addScaledVector(shard.velocity, dt);
      shard.spin *= Math.exp(-2.5 * dt);
      shard.mesh.position.copy(shard.center).add(shard.offset);
      shard.mesh.rotation.set(shard.spin + spread * Math.sin(shard.phase) * 0.55,
        (spread + amplitude * 0.3) * Math.cos(shard.phase), shard.spin * 0.7);
    }
    renderer.render(scene, camera);
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(frame);
    last = 0;
    if (visible && !disposed) frame = requestAnimationFrame(step);
  });
  observer.observe(canvas);

  return {
    point(x: number, y: number) { pointer.set(x, y, 0.98); },
    clear() { pointer.set(30, 30, 0); },
    smash() {
      amplitude = 1;
      for (const shard of shards) {
        shard.velocity.addScaledVector(shard.direction, 4 + Math.abs(Math.sin(shard.phase)) * 5.5);
        shard.spin += Math.sin(shard.phase) * 0.9;
      }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      size.disconnect();
      for (const { mesh } of shards) mesh.geometry.dispose();
      for (const material of shells) material.dispose();
      renderer.dispose();
    },
  };
}
