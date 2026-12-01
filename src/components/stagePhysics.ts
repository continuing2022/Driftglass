import type { ColliderDesc, RigidBody, RigidBodyDesc, TempContactForceEvent } from '@dimforge/rapier3d-compat';
import { Quaternion, ShapeUtils, TorusGeometry, Vector2, Vector3, type BufferGeometry, type ExtrudeGeometry, type Object3D } from 'three';

type Rapier = typeof import('@dimforge/rapier3d-compat').default;

let rapierPromise: Promise<Rapier> | undefined;

export function loadRapier() {
  rapierPromise ??= import('@dimforge/rapier3d-compat').then(async ({ default: rapier }) => {
    await rapier.init();
    return rapier;
  }).catch((error: unknown) => {
    rapierPromise = undefined;
    throw error;
  });
  return rapierPromise;
}

export const FIXED_STEP = 1 / 60;
export const FLOOR_THICKNESS = 0.56;
export const FLOOR_DEPTH = 8.2;
export const DEPTH_LIMIT = 0.94;

export interface StageRigidBody {
  mesh: Object3D;
  body: RigidBody;
  colliders: number[];
  previousPosition: Vector3;
  previousRotation: Quaternion;
  position: Vector3;
  rotation: Quaternion;
  nextImpactAt: number;
}

export class StagePhysics {
  private readonly world;
  private readonly events;
  private readonly items = new Set<StageRigidBody>();
  private readonly byCollider = new Map<number, StageRigidBody>();
  private accumulator = 0;
  private nextImpactAt = 0;

  constructor(readonly rapier: Rapier) {
    this.world = new rapier.World({ x: 0, y: -17, z: 0 });
    this.world.timestep = FIXED_STEP;
    this.world.numSolverIterations = 8;
    this.world.integrationParameters.maxCcdSubsteps = 4;
    this.world.integrationParameters.normalizedAllowedLinearError = 0.0002;
    this.events = new rapier.EventQueue(true);
  }

  add(mesh: Object3D, desc: RigidBodyDesc, colliders: ColliderDesc[]) {
    const { position: p, quaternion: q } = mesh;
    const body = this.world.createRigidBody(desc.setTranslation(p.x, p.y, p.z).setRotation(q));
    const item: StageRigidBody = {
      mesh,
      body,
      colliders: [],
      previousPosition: p.clone(),
      previousRotation: q.clone(),
      position: p.clone(),
      rotation: q.clone(),
      nextImpactAt: 0,
    };
    for (const collider of colliders) {
      const { handle } = this.world.createCollider(collider, body);
      item.colliders.push(handle);
      this.byCollider.set(handle, item);
    }
    this.items.add(item);
    return item;
  }

  addDynamic(mesh: Object3D, colliders: ColliderDesc[], enabled = true) {
    return this.add(mesh, this.rapier.RigidBodyDesc.dynamic()
      .setCcdEnabled(true)
      .setSoftCcdPrediction(0.35)
      .setLinearDamping(0.18)
      .setAngularDamping(0.42)
      .setEnabled(enabled), colliders);
  }

  addBoundary(colliders: ColliderDesc[]) {
    const body = this.world.createRigidBody(this.rapier.RigidBodyDesc.fixed());
    for (const collider of colliders) this.world.createCollider(collider, body);
    return body;
  }

  removeBoundary(body: RigidBody) {
    this.world.removeRigidBody(body);
  }

  remove(item: StageRigidBody) {
    for (const handle of item.colliders) this.byCollider.delete(handle);
    this.items.delete(item);
    this.world.removeRigidBody(item.body);
  }

  teleport(item: StageRigidBody, position: Vector3, rotation: Quaternion) {
    item.body.setTranslation(position, true);
    item.body.setRotation(rotation, true);
    item.previousPosition.copy(position);
    item.previousRotation.copy(rotation);
    item.position.copy(position);
    item.rotation.copy(rotation);
    item.mesh.position.copy(position);
    item.mesh.quaternion.copy(rotation);
  }

  findClearDropHeight(position: Vector3, rotation: Quaternion, colliders: ColliderDesc[], ceiling: number) {
    this.world.propagateModifiedBodyPositionsToColliders();
    this.world.updateSceneQueries();
    for (; position.y <= ceiling; position.y += 0.4) {
      if (colliders.every(({ shape }) => this.world.intersectionWithShape(position, rotation, shape) === null)) {
        return true;
      }
    }
    return false;
  }

  step(dt: number, timeScale: number, beforeStep: () => void, onImpact: () => void, elapsed: number) {
    this.accumulator = Math.min(this.accumulator + dt * timeScale, 4 * FIXED_STEP);
    while (this.accumulator >= FIXED_STEP) {
      for (const item of this.items) {
        item.previousPosition.copy(item.position);
        item.previousRotation.copy(item.rotation);
      }
      beforeStep();
      this.world.step(this.events);
      this.events.drainContactForceEvents((event) => this.reportImpact(event, elapsed, onImpact));
      for (const item of this.items) {
        const p = item.body.translation();
        const q = item.body.rotation();
        item.position.set(p.x, p.y, p.z);
        item.rotation.set(q.x, q.y, q.z, q.w);
      }
      this.accumulator -= FIXED_STEP;
    }
    const alpha = this.accumulator / FIXED_STEP;
    for (const item of this.items) {
      item.mesh.position.lerpVectors(item.previousPosition, item.position, alpha);
      item.mesh.quaternion.slerpQuaternions(item.previousRotation, item.rotation, alpha);
    }
  }

  private reportImpact(event: TempContactForceEvent, elapsed: number, onImpact: () => void) {
    if (elapsed < this.nextImpactAt) return;
    const a = this.byCollider.get(event.collider1());
    const b = this.byCollider.get(event.collider2());
    const force = event.totalForceMagnitude();
    const hit = [a, b].some((item) => (
      item?.body.isDynamic() && elapsed >= item.nextImpactAt && force > Math.max(13, item.body.mass() * 100)
    ));
    if (!hit) return;
    this.nextImpactAt = elapsed + 0.18;
    if (a) a.nextImpactAt = elapsed + 0.65;
    if (b) b.nextImpactAt = elapsed + 0.65;
    onImpact();
  }

  dispose() {
    this.events.free();
    this.world.free();
  }
}

function planarHull(points: Vector2[]) {
  const sorted = [...new Set(points)].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (vertices: Vector2[]) => {
    const hull: Vector2[] = [];
    for (const point of vertices) {
      while (hull.length >= 2) {
        const a = hull[hull.length - 2];
        const b = hull[hull.length - 1];
        if ((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) > 1e-9) break;
        hull.pop();
      }
      hull.push(point);
    }
    return hull.slice(0, -1);
  };
  return half(sorted).concat(half(sorted.reverse()));
}

function clipOutline(points: Vector2[], axis: 'x' | 'y', limit: number, sign: number) {
  const clipped: Vector2[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const aInside = sign * (a[axis] - limit) >= 0;
    const bInside = sign * (b[axis] - limit) >= 0;
    if (aInside) clipped.push(a);
    if (aInside !== bInside) {
      clipped.push(a.clone().lerp(b, (limit - a[axis]) / (b[axis] - a[axis])));
    }
  }
  return clipped;
}

function splitArches(points: Vector2[]) {
  // The cap joins the three stems above both cutouts. Split between the stems
  // underneath it so a hull never bridges either arch at foot level.
  const bounds = points.reduce((max, p) => max.max(p), new Vector2());
  const crownY = bounds.y * 0.72;
  const firstGap = bounds.x * 0.295;
  const secondGap = bounds.x * 0.70;
  const stems = clipOutline(points, 'y', crownY, -1);
  return [
    clipOutline(stems, 'x', firstGap, -1),
    clipOutline(clipOutline(stems, 'x', firstGap, 1), 'x', secondGap, -1),
    clipOutline(stems, 'x', secondGap, 1),
    clipOutline(points, 'y', crownY, 1),
  ];
}

function mergeGlyphTriangles(outline: Vector2[], holes: Vector2[][], limit: number) {
  const triangles = ShapeUtils.triangulateShape(outline, holes);
  const vertices = [outline, ...holes].flat();
  const parts = triangles.map((triangle) => {
    const points = triangle.map((i) => vertices[i]);
    return { points, area: Math.abs(ShapeUtils.area(points)) };
  });

  // Merge neighboring triangles where taking their convex hull fills the least
  // empty area. Including the counter contours keeps them in the partition.
  while (parts.length > limit) {
    let best: { i: number; j: number; points: Vector2[]; area: number } | undefined;
    let leastAddedArea = Infinity;
    for (let i = 0; i < parts.length; i++) {
      for (let j = i + 1; j < parts.length; j++) {
        const a = parts[i];
        const b = parts[j];
        if (a.points.filter((point) => b.points.includes(point)).length < 2) continue;
        const points = [...new Set([...a.points, ...b.points])];
        const area = a.area + b.area;
        const addedArea = Math.abs(ShapeUtils.area(planarHull(points))) - area;
        if (addedArea >= leastAddedArea) continue;
        leastAddedArea = addedArea;
        best = { i, j, points, area };
      }
    }
    if (!best) break;
    parts.splice(best.j, 1);
    parts[best.i] = { points: best.points, area: best.area };
  }
  return parts.map(({ points }) => points);
}

function dynamicMaterial(rapier: Rapier, collider: ColliderDesc) {
  return collider.setDensity(1).setFriction(1.1).setRestitution(0.12)
    .setActiveEvents(rapier.ActiveEvents.CONTACT_FORCE_EVENTS)
    .setContactForceEventThreshold(13);
}

export function letterColliders(
  rapier: Rapier, geometry: ExtrudeGeometry, center: Vector3, char: string,
) {
  const { shapes, options } = geometry.parameters;
  const radius = options.bevelSize ?? 0;
  const halfDepth = (options.depth ?? 1) / 2 + (options.bevelThickness ?? 0);
  const outlines = (Array.isArray(shapes) ? shapes : [shapes]).flatMap((shape) => {
    const outline = shape.getPoints(char === '!' ? 12 : 3);
    if (char === 'm') return splitArches(outline);
    if (char === '!') return [outline];
    return mergeGlyphTriangles(outline, shape.holes.map((hole) => hole.getPoints(3)), char === 'k' ? 3 : 4);
  });

  return outlines.map((outline) => {
    const points = planarHull(outline);
    const prism = (depth: number) => new Float32Array(points.flatMap(({ x, y }) => [
      x - center.x, y - center.y, -depth, x - center.x, y - center.y, depth,
    ]));
    const rounded = rapier.ColliderDesc.roundConvexHull(prism(halfDepth - radius), radius);
    const collider = rounded ?? rapier.ColliderDesc.convexHull(prism(halfDepth));
    if (!collider) throw new Error(`Could not generate the ${char} collider`);
    return dynamicMaterial(rapier, collider);
  });
}

export function pieceColliders(rapier: Rapier, geometry: BufferGeometry) {
  const vertices = geometry.getAttribute('position');
  const segments: number[][] = Array.from({ length: geometry instanceof TorusGeometry ? 8 : 1 }, () => []);
  if (geometry instanceof TorusGeometry) {
    // Use adjacent wedges of the rendered mesh to keep the torus hole open.
    const { tubularSegments } = geometry.parameters;
    const stride = tubularSegments + 1;
    for (let ring = 0; ring < vertices.count; ring += stride) {
      for (let segment = 0; segment < segments.length; segment++) {
        const start = Math.round(segment * tubularSegments / segments.length);
        const end = Math.round((segment + 1) * tubularSegments / segments.length);
        for (let i = ring + start; i <= ring + end; i++) {
          segments[segment].push(vertices.getX(i), vertices.getY(i), vertices.getZ(i));
        }
      }
    }
  } else {
    for (let i = 0; i < vertices.count; i++) segments[0].push(vertices.getX(i), vertices.getY(i), vertices.getZ(i));
  }
  return segments.map((points) => {
    const collider = rapier.ColliderDesc.convexHull(new Float32Array(points));
    if (!collider) throw new Error(`Could not generate the ${geometry.type} collider`);
    return dynamicMaterial(rapier, collider);
  });
}
