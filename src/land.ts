import * as T from 'three';
import { Batch, point, texture, random, V, color, type Vec, frame } from './geometry';
import { finish, tau } from './race';

const asphalt = texture(1024, 1024, (c) => {
  const R = random(321);
  c.fillStyle = '#777b80';
  c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 340000; i++) {
    c.fillStyle = R() > 0.5 ? '#e7e1d72b' : '#1f26332a';
    c.fillRect(R() * 1024, R() * 1024, 1 + R() * 2, 1 + R() * 2);
  }
  for (let i = 0; i < 460; i++) {
    const x = R() * 1024;
    c.fillStyle = R() > 0.5 ? '#e5e2db08' : '#15253c09';
    c.fillRect(x, 0, R() * 16, 1024);
  }
  for (const x of [154, 376, 648, 870]) {
    const g = c.createLinearGradient(x - 76, 0, x + 76, 0);
    g.addColorStop(0, '#1c202900');
    g.addColorStop(0.5, '#1c20291f');
    g.addColorStop(1, '#1c202900');
    c.fillStyle = g;
    c.fillRect(x - 76, 0, 152, 1024);
  }
  for (const x of [0, 1024]) {
    for (let i = 0; i < 18000; i++) {
      c.fillStyle = R() > 0.5 ? '#edd5af9c' : '#977c627c';
      c.fillRect(x + (x ? -1 : 1) * R() ** 3 * 65, R() * 1024, R() * 4, R() * 3);
    }
  }
  c.fillStyle = '#faf7e7';
  c.fillRect(44, 0, 16, 1024);
  c.fillRect(964, 0, 16, 1024);
  c.fillRect(505, 0, 14, 450);
  for (let i = 0; i < 38000; i++) {
    c.fillStyle = '#49413b27';
    c.fillRect(R() * 1024, R() * 1024, 1.8, 1.8);
  }
});
asphalt.wrapT = T.RepeatWrapping;
const pavement = new T.MeshLambertMaterial({ map: asphalt, side: T.DoubleSide, vertexColors: true });
const white = color('#ffffff');
const limestone = ['#ddc396', '#cfb690', '#d9be98', '#ac967f', '#efdab3', '#ecd0a9'];
const shrub = ['#4b622d', '#788132', '#84933c', '#586b31', '#92923c', '#4f682a'];
const pine = ['#2c512f', '#345f30', '#547c32', '#64873b', '#366238'];
function segment(start: number) {
  const group = new T.Group(),
    land = new Batch(),
    road = new Batch(),
    plants = new Batch();
  const R = random(12400 + start * 71);
  const pick = (a: string[]) => a[Math.floor(R() * a.length)]!;
  const cliff = (s: number) =>
    5 + 3 * Math.sin(s * 0.074 + 1) + 2 * Math.cos(0.18 * s) + 4 * Math.sin(s * 0.015) ** 2;
  function tree(p: Vec, size: number) {
    const trunk = p.clone().add(new V((R() - 0.5) * size * 0.36, size * 0.64, (R() - 0.5) * size * 0.3));
    plants.stick(p, trunk, size * 0.031, '#70513b');
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        r = (0.17 + R() * 0.23) * size;
      const tip = trunk.clone().add(new V(Math.sin(a) * r, (0.08 + R() * 0.26) * size, Math.cos(a) * r));
      plants.stick(trunk.clone().lerp(p, R() * 0.49), tip, size * 0.014, '#65432e');
      plants.rock(tip, size * (0.21 + R() * 0.2), size * (0.115 + R() * 0.11), size * 0.25, pick(pine), R() * tau);
      plants.rock(
        tip.clone().add(new V(0.09 * size, 0.08 * size, 0)),
        size * 0.2,
        size * 0.116,
        size * 0.22,
        pick(pine),
        R() * tau,
        false,
      );
    }
  }
  function row(s: number) {
    const r = random((s + 407) * 83),
      h = cliff(s);
    return [
      point(s, -14 - r() * 3, -24 - r() * 4),
      point(s, -7 - r(), -2.8 - r()),
      point(s, -4.36, -0.03),
      point(s, 4.32, -0.035),
      point(s, 5.1 + r(), 0.08),
      point(s, 6.4 + r() * 2, h * 0.45),
      point(s, 8.4 + r() * 2, h),
      point(s, 16, h + 1 + r() * 3),
      point(s, 27, h + 5),
    ];
  }
  let last = row(start);
  for (let s = start; s < start + 64; s++) {
    road.quad(point(s, -4.01), point(s, 4.01), point(s + 1, 4.01), point(s + 1, -4.01), white, s / 8, (s + 1) / 8);
    if (s % 2 === 0) {
      const next = row(s + 2);
      const bottom = (p: Vec) => p.clone().setY(-85);
      land.quad(last[0]!, next[0]!, bottom(next[0]!), bottom(last[0]!), color('#9a8974'));
      for (let i = 0; i < last.length - 1; i++) {
        const tint = () =>
          color(
            i === 0 ? pick(limestone) : i === 1 || i >= 6 ? pick(shrub) : i < 4 ? '#d1b993' : pick(limestone),
          ).multiplyScalar(0.82 + 0.21 * R());
        land.tri(last[i]!, last[i + 1]!, next[i]!, tint());
        land.tri(next[i]!, last[i + 1]!, next[i + 1]!, tint());
      }
      last = next;
    }
    // Dry stone parapet and the limestone cut on the inland side.
    for (let j = 0; j < 3; j++) {
      const u = s + 0.5 + (j % 2) * 0.5;
      land.box(u, -4.12, 0.09 + j * 0.18, 0.48, 0.175, 1.04, pick(limestone));
    }
    land.box(s + 0.5, -4.12, 0.59, 0.56, 0.11, 1.04, '#f3dfb9');
    if (s % 12 === 0) {
      land.box(s, -4.12, 0.805, 0.14, 0.35, 0.105, '#faf6e9');
      land.box(s, -4.12, 0.875, 0.145, 0.125, 0.11, '#232a33');
      land.box(s - 0.059, -4.12, 0.876, 0.082, 0.062, 0.015, '#ffc549');
    }
    if (s % 3 === 0) {
      const size = 0.6 + R() * 2.2;
      land.rock(
        point(s, 5.38 + size, 0.2 + size * 0.3),
        size * 1.14,
        size * (1 + R()),
        size * 1.6,
        pick(limestone),
        R() * tau,
      );
      land.rock(point(s, 7.8, cliff(s) * 0.58), 1.2 + R(), 1 + R() * 2, 1 + R() * 2, pick(limestone), R() * tau);
    }
    for (let j = 0; j < 3; j++) {
      const w = R() * 0.69 + 0.13;
      plants.rock(
        point(s + R(), 4.56 + R() * 1.25, w * 0.19),
        w,
        w * (0.5 + R()),
        w * 1.45,
        pick(shrub),
        R() * tau,
        false,
      );
      plants.rock(
        point(s + R(), -5.22 - R() * 2, -1.03),
        1,
        1.05 + R() * 0.81,
        1.24,
        pick(shrub),
        R() * tau,
        false,
      );
      land.rock(
        point(s + R(), 4.07 + R() * 0.68, 0.035),
        0.08 + R() * 0.16,
        0.08 + R() * 0.1,
        0.18,
        pick(limestone),
        R(),
        false,
      );
    }
    if (s % 4 === 0) {
      const t = random(s + 880);
      land.rock(
        point(s, -8 - t(), -4.9),
        2.3 + t(),
        3.6 + t() * 2,
        3.8,
        limestone[Math.floor(t() * limestone.length)]!,
        t() * tau,
      );
    }
    if (s % 6 === 0) tree(point(s, 8 + R() * 4, cliff(s) * 0.69), 3.7 + R() * 5.4);
    if (s % 19 === 5) tree(point(s, 5.35, 0.2), 4 + R() * 3.5);
    if (s % 47 === 24 || s === -4) tree(point(s, -6.8, -2.3), 5 + R() * 3);
    if (s > 0 && s < finish && (finish - s) % 500 === 0) {
      const label = texture(256, 210, (c) => {
        c.fillStyle = '#192533';
        c.fillRect(0, 0, 256, 210);
        c.textAlign = 'center';
        c.fillStyle = '#e1ff52';
        c.font = 'italic 900 78px sans-serif';
        c.fillText(String(finish - s), 128, 104);
        c.fillStyle = 'white';
        c.font = 'bold 34px sans-serif';
        c.fillText('M TO GO', 128, 163);
      });
      const sign = new T.Mesh(new T.PlaneGeometry(1.05, 0.86), new T.MeshBasicMaterial({ map: label }));
      sign.applyMatrix4(frame(s, -4.08).setPosition(point(s, -4.08, 1.92)));
      land.box(s + 0.07, -4.08, 1.14, 0.065, 1.12, 0.065, '#cad0d1');
      group.add(sign);
    }
    if (s > 0 && s % 220 === 50) {
      for (let j = 0; j < 3; j++) {
        const d = s + 6 * j;
        land.box(d, -4.25, 1.1, 0.07, 1.3, 0.07, '#b4b1a3');
        land.box(d, -4.25, 1.81, 1, 0.65, 0.06, '#152438');
        for (let k = 0; k < 2; k++)
          for (let m = 0; m < 2; m++) {
            const mat = frame(d, -4.25).setPosition(
              point(d - 0.038, -4.25 + (k - 0.5) * 0.4, 1.81 + (m - 0.5) * 0.24),
            );
            mat.multiply(new T.Matrix4().makeRotationZ(m ? -0.84 : 0.84));
            land.add(new T.BoxGeometry(0.37, 0.105, 0.02).toNonIndexed(), mat, '#fff8e6');
          }
      }
    }
  }
  group.add(land.mesh(), plants.mesh(), road.mesh(pavement));
  if (start <= finish && start + 64 > finish) {
    const gate = new Batch();
    for (const x of [-3.6, 3.6]) {
      gate.box(finish, x, 2.4, 0.51, 4.8, 0.52, '#172337');
      gate.box(finish, x, 1.2, 0.54, 1.3, 0.54, '#ffdb2e');
    }
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 3; j++)
        gate.box(
          finish + j * 0.22,
          (i - 15.5) * 0.22,
          0.013,
          0.222,
          0.015,
          0.223,
          (i + j) % 2 ? '#ffffff' : '#202738',
        );
    gate.box(finish, 0, 4.53, 7.8, 1, 0.55, '#161e31');
    const label = texture(1024, 128, (c) => {
      c.fillStyle = '#ffde21';
      c.fillRect(0, 0, 1024, 128);
      c.fillStyle = '#121927';
      c.font = 'italic 900 78px sans-serif';
      c.textAlign = 'center';
      c.fillText('COLL DE LA CREUETA', 512, 92);
    });
    const banner = new T.Mesh(new T.PlaneGeometry(7.7, 0.94), new T.MeshBasicMaterial({ map: label }));
    banner.applyMatrix4(frame(finish - 0.29).setPosition(point(finish - 0.29, 0, 4.53)));
    group.add(gate.mesh(), banner);
  }
  return group;
}
export function landscape(scene: T.Scene) {
  const chunks = new Map<number, T.Group>();
  let prev = -999;
  return (s: number) => {
    const idx = Math.floor(s / 64);
    if (prev === idx) return;
    prev = idx;
    // Retain the road behind the rider so a shoulder check needs no geometry rebuild.
    const first = idx - 3;
    for (const [k, g] of chunks)
      if (k < first || k > idx + 5) {
        scene.remove(g);
        g.children.forEach((o) => {
          if (o instanceof T.Mesh) {
            o.geometry.dispose();
            if (o.material instanceof T.MeshBasicMaterial) {
              o.material.map?.dispose();
              o.material.dispose();
            }
          }
        });
        chunks.delete(k);
      }
    for (let k = first; k <= idx + 5; k++)
      if (!chunks.has(k)) {
        const tile = segment(k * 64);
        scene.add(tile);
        chunks.set(k, tile);
      }
  };
}
