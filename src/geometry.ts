import * as T from 'three';
import { elevation, grade } from './race.ts';
export const V = T.Vector3;
export type Vec = T.Vector3;
export const up = new V(0, 1, 0);
export const color = (s: string) => new T.Color(s);
export const random = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
// Keep an open view of the bay through alternating cliffside bends.
export const bearing = (s: number) =>
  0.5 * Math.sin(s * 0.022 - 0.24) + 0.23 * Math.sin(0.046 * s - 0.52) + 0.18 * Math.sin(0.009 * s);
const path = [new V()];
for (let i = 1; i < 4000; i++) {
  const a = bearing(i - 200.5);
  path.push(path[i - 1]!.clone().add(new V(Math.sin(a), 0, -Math.cos(a))));
}
export function point(s: number, x = 0, h = 0) {
  const i = Math.floor(s + 200),
    a = bearing(s);
  const p = path[i]!.clone().lerp(path[i + 1]!, s + 200 - i);
  return p.setY(elevation(s)).add(new V(Math.cos(a) * x, h, Math.sin(a) * x));
}
export function frame(s: number, x = 0) {
  const a = bearing(s);
  return new T.Matrix4()
    .makeRotationFromEuler(new T.Euler(Math.atan(grade(s)), -a, 0, 'YXZ'))
    .setPosition(point(s, x));
}
export function texture(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d')!);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const normalize = (g: T.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
const boxGeo = normalize(new T.BoxGeometry()),
  rockGeo = new T.DodecahedronGeometry(1),
  leafGeo = new T.IcosahedronGeometry(1),
  stickGeo = normalize(new T.CylinderGeometry(0.76, 1, 1, 6));
export class Batch {
  pos: number[] = [];
  colors: number[] = [];
  uv: number[] = [];
  tri(a: Vec, b: Vec, c: Vec, col: T.Color) {
    this.pos.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    for (let i = 0; i < 3; i++) this.colors.push(col.r, col.g, col.b);
  }
  quad(a: Vec, b: Vec, c: Vec, d: Vec, col: T.Color, t1?: number, t2?: number) {
    this.tri(a, b, d, col);
    this.tri(b, c, d, col);
    if (t1 !== undefined && t2 !== undefined) this.uv.push(0, t1, 1, t1, 0, t2, 1, t1, 1, t2, 0, t2);
  }
  add(g: T.BufferGeometry, m: T.Matrix4, tint: string | T.Color) {
    const col = typeof tint === 'string' ? color(tint) : tint,
      a = g.getAttribute('position'),
      v = new V();
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(m);
      this.pos.push(v.x, v.y, v.z);
      this.colors.push(col.r, col.g, col.b);
    }
  }
  box(s: number, x: number, h: number, w: number, y: number, d: number, tint: string | T.Color) {
    this.add(
      boxGeo,
      frame(s, x)
        .setPosition(point(s, x, h))
        .scale(new V(w, y, d)),
      tint,
    );
  }
  rock(p: Vec, w: number, h: number, d: number, tint: string | T.Color, angle: number, detail = true) {
    this.add(
      detail ? rockGeo : leafGeo,
      new T.Matrix4()
        .makeRotationFromEuler(new T.Euler(0.12 * Math.sin(angle * 5), angle, 0.18 * Math.cos(angle * 2)))
        .scale(new V(w, h, d))
        .setPosition(p),
      tint,
    );
  }
  stick(p: Vec, q: Vec, r: number, tint: string) {
    const v = q.clone().sub(p);
    this.add(
      stickGeo,
      new T.Matrix4().compose(
        p.clone().lerp(q, 0.5),
        new T.Quaternion().setFromUnitVectors(up, v.clone().normalize()),
        new V(r, v.length(), r),
      ),
      tint,
    );
  }
  mesh(mat?: T.Material) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    if (this.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, mat || terrainMat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    return mesh;
  }
}
const terrainMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
