import * as T from 'three';
import { V, up, frame, texture, bearing, type Vec } from './geometry';
import { type Rider, type Race, tau, clamp } from './race';

const kits = [
  '#f34d2c',
  '#253875',
  '#f4f3ef',
  '#00928a',
  '#3280eb',
  '#f0546b',
  '#ff6128',
  '#147fbf',
  '#faf6ef',
  '#dc3441',
  '#0aafae',
  '#ffdf14',
  '#5f4bca',
  '#fb4c31',
  '#3381bf',
  '#fff7f9',
];
const skin = ['#a45e40', '#e6a275', '#ca8054', '#edb184', '#914e32'];
const dark = '#151b29',
  rubber = '#11181f',
  white = '#fffefa';
const tube = new T.CylinderGeometry(1, 1, 1, 10);
const sphere = new T.SphereGeometry(1, 14, 9);
const block = new T.BoxGeometry();
const tire = new T.TorusGeometry(0.322, 0.017, 7, 40);
const rim = new T.TorusGeometry(0.293, 0.022, 6, 40);
const sprocket = new T.TorusGeometry(0.083, 0.012, 6, 28);
const face = new T.PlaneGeometry(1, 1);
const cap = new T.SphereGeometry(1, 18, 10, 0, tau, 0, Math.PI * 0.61);
const mat = new T.MeshStandardMaterial({ roughness: 0.72 });
const scratch = new T.Matrix4(),
  local = new T.Matrix4(),
  rot = new T.Quaternion(),
  vec = new V(),
  mid = new V(),
  scale = new V(),
  tint = new T.Color();
const ids = [3, 8, 21, 34, 14, 55, 7, 82, 46, 19, 23, 17, 95, 11, 62, 28];
const bibs = ids.map(
  (num) =>
    new T.MeshLambertMaterial({
      map: texture(128, 96, (c) => {
        c.fillStyle = '#fffcf1';
        c.fillRect(0, 0, 128, 96);
        c.fillStyle = '#191f2a';
        c.fillRect(0, 0, 128, 16);
        c.font = '900 72px sans-serif';
        c.textAlign = 'center';
        c.fillText(String(num).padStart(2, '0'), 64, 81);
      }),
    }),
);
const shade = new T.MeshBasicMaterial({
  transparent: true,
  opacity: 0.63,
  depthWrite: false,
  map: texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, '#1b1721');
    g.addColorStop(1, '#1b172100');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }),
});
export function cyclists(scene: T.Scene) {
  const batch = new Map<T.BufferGeometry, T.InstancedMesh>();
  for (const [g, n] of [
    [sphere, 1000],
    [tube, 1800],
    [block, 340],
    [tire, 40],
    [rim, 40],
    [sprocket, 25],
    [cap, 25],
  ] as const) {
    const m = new T.InstancedMesh(g, mat, n);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.castShadow = true;
    m.receiveShadow = true;
    m.count = 0;
    batch.set(g, m);
    scene.add(m);
  }
  const badges = bibs.map((m) => new T.Mesh(face, m));
  const shadows = bibs.map(() => new T.Mesh(face, shade));
  for (const m of [...badges, ...shadows]) {
    m.matrixAutoUpdate = false;
    scene.add(m);
  }
  const helmetTop = new V();
  let base = new T.Matrix4();
  const put = (g: T.BufferGeometry, col: string) => {
    const m = batch.get(g)!;
    m.setColorAt(m.count, tint.set(col));
    m.setMatrixAt(m.count++, scratch.multiplyMatrices(base, local));
  };
  function shape(
    g: T.BufferGeometry,
    col: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    local
      .makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
      .scale(scale.set(w, h, d))
      .setPosition(x, y, z);
    put(g, col);
  }
  function rod(a: Vec, b: Vec, r: number, col: string, oval = false, depth = 1) {
    const l = vec.subVectors(b, a).length();
    rot.setFromUnitVectors(up, vec.normalize());
    local.compose(mid.lerpVectors(a, b, 0.5), rot, scale.set(r, oval ? l * 0.61 : l, r * depth));
    put(oval ? sphere : tube, col);
  }
  const link = (a: Vec, b: Vec, r: number, col: string) => rod(a, b, r, col);
  const ball = (p: Vec, r: number, col: string) => shape(sphere, col, p.x, p.y, p.z, r, r, r);
  function rider(r: Rider, close: boolean, player: boolean) {
    const { id, crank, wheel } = r;
    const kit = kits[id]!,
      flesh = skin[id % skin.length]!,
      accent = id === 11 ? '#131a24' : id % 3 === 0 ? white : '#192639';
    // Rise off the saddle and shift forward over the cranks on a hard effort.
    const lift = r.effort * (0.065 + 0.01 * Math.cos(2 * crank));
    const forward = r.effort * 0.115;
    const swaying = Math.sin(crank) * (0.019 * clamp(r.watts / 240, 0, 1) + 0.038 * r.effort);
    const pedal = new V(0, 0.29, 0.095),
      rear = new V(0, 0.34, 0.51),
      front = new V(0, 0.34, -0.51),
      seat = new V(0, 0.84, 0.225);
    const shoulder = new V(swaying, 1.285 + lift, -0.253 - forward);
    base = frame(r.s, r.x);
    const shadow = shadows[id]!;
    shadow.matrix
      .copy(base)
      .multiply(local.makeTranslation(0, 0.019, 0))
      .multiply(local.makeRotationX(-Math.PI / 2))
      .scale(scale.set(0.92, 2.4, 1));
    shadow.matrixWorldNeedsUpdate = true;
    // Balance the turn about the tyre contact patch (tan lean = v² / rg).
    const curvature = (bearing(r.s + 1) - bearing(r.s - 1)) / 2;
    base.multiply(local.makeRotationZ(swaying * 0.67 - Math.atan((r.v * r.v * curvature) / 9.80665)));
    // Point the front wheel into the change of line.
    base.multiply(local.makeRotationY(-Math.atan2(r.lateralSpeed, Math.max(r.v, 2))));
    const paint = id === 11 ? '#ffc907' : id % 2 ? kit : '#29303b';
    for (const p of [rear, front]) {
      shape(tire, rubber, 0, p.y, p.z, 1, 1, 1, 0, Math.PI / 2);
      shape(rim, '#29313a', 0, p.y, p.z, 1, 1, 1, 0, Math.PI / 2);
      link(new V(-0.058, p.y, p.z), new V(0.058, p.y, p.z), 0.018, dark);
      if (close)
        for (let k = 0; k < 10; k++) {
          const a = wheel + (k * Math.PI) / 10,
            dy = 0.285 * Math.sin(a),
            dz = 0.285 * Math.cos(a);
          link(new V(0, p.y + dy, p.z + dz), new V(0, p.y - dy, p.z - dz), 0.0019, '#929da5');
        }
      if (close)
        shape(
          block,
          white,
          0.019,
          p.y + 0.296 * Math.cos(wheel),
          p.z - 0.296 * Math.sin(wheel),
          0.006,
          0.014,
          0.078,
          -wheel,
        );
    }
    const head = new V(0, 0.77, -0.394),
      bottom = new V(0, 0.616, -0.43);
    rod(head, seat, 0.024, paint);
    rod(bottom, pedal, 0.032, paint);
    rod(pedal, seat, 0.024, paint);
    rod(bottom, head, 0.026, paint);
    rod(seat, new V(0, 0.981, 0.262), 0.018, dark);
    shape(sphere, dark, 0, 0.968, 0.22, 0.102, 0.027, 0.158);
    shape(sprocket, '#464953', 0.079, pedal.y, pedal.z, 1, 1, 1, 0, Math.PI / 2);
    if (close) {
      rod(new V(0.065, 0.371, 0.095), new V(0.065, 0.38, 0.51), 0.005, '#a8a9a9');
      rod(new V(0.065, 0.21, 0.095), new V(0.065, 0.288, 0.51), 0.005, '#88898f');
      rod(new V(0, 0.39, 0.039), new V(0, 0.58, 0.087), 0.038, white);
      rod(new V(0, 0.55, 0.08), new V(0, 0.608, 0.096), 0.028, kit);
    }
    link(head, new V(0, 0.842, -0.49), 0.022, dark);
    link(new V(-0.194, 0.842, -0.49), new V(0.194, 0.842, -0.49), 0.015, dark);
    for (const sign of [-1, 1]) {
      const x = sign * 0.05;
      const axle = new V(x, 0.34, 0.51);
      link(axle, seat, 0.012, paint);
      link(axle, pedal, 0.015, paint);
      link(new V(x, 0.34, -0.51), bottom, 0.018, paint);
      const grip = new V(sign * 0.194, 0.86, -0.59);
      const bend = new V(sign * 0.2, 0.75, -0.581);
      link(new V(sign * 0.194, 0.842, -0.49), grip, 0.018, dark);
      link(grip, bend, 0.017, dark);
      link(bend, new V(sign * 0.197, 0.7, -0.475), 0.017, dark);
      // Two-link inverse kinematics: knee lies on the intersection of the
      // femur and tibia circles, with the ankle following the crank.
      const a = crank + (sign > 0 ? 0 : Math.PI);
      const foot = new V(sign * 0.117, 0.29 + 0.17 * Math.cos(a), 0.095 - 0.17 * Math.sin(a));
      const ankle = foot.clone().add(new V(0, 0.092, 0.063));
      const hip = new V(0.096 * sign + swaying * 0.35, 1.014 + lift, 0.209 - forward);
      const dy = ankle.y - hip.y,
        dz = ankle.z - hip.z,
        l = Math.hypot(dy, dz);
      const reach = (0.45 ** 2 - 0.445 ** 2 + l * l) / (2 * l),
        off = Math.sqrt(Math.max(0, 0.45 ** 2 - reach ** 2));
      const knee = new V(0.128 * sign, hip.y + (reach * dy - off * dz) / l, hip.z + (reach * dz + off * dy) / l);
      const cuff = hip.clone().lerp(knee, 0.76),
        sock = ankle.clone().lerp(knee, 0.39);
      link(new V(foot.x, 0.29, 0.095), foot, 0.013, dark);
      shape(sphere, white, foot.x, foot.y + 0.044, foot.z + 0.002, 0.049, 0.045, 0.134, -0.09);
      shape(sphere, dark, foot.x, foot.y + 0.016, foot.z, 0.049, 0.016, 0.133, -0.09);
      rod(hip, cuff, 0.08, dark, false, 1.13);
      ball(hip, 0.092, dark);
      rod(cuff, knee, 0.061, flesh);
      ball(knee, 0.059, flesh);
      rod(cuff, cuff.clone().lerp(hip, 0.064), 0.085, kit, false, 1.13);
      rod(knee, ankle, 0.037, flesh);
      rod(knee, ankle.clone().lerp(knee, 0.27), 0.056, flesh, true);
      rod(ankle, sock, 0.047, white);
      ball(ankle, 0.042, white);
      rod(sock, sock.clone().lerp(ankle, 0.16), 0.049, accent);
      const upper = new V(sign * 0.186 + swaying, shoulder.y - 0.008, shoulder.z);
      const elbow = new V(sign * 0.257 + swaying * 0.6, 1.001 + lift * 0.5, -0.335 - forward * 0.6);
      const sleeve = upper.clone().lerp(elbow, 0.62);
      rod(upper, sleeve, 0.068, kit);
      ball(upper, 0.07, kit);
      rod(sleeve, elbow, 0.046, flesh);
      rod(sleeve, sleeve.clone().lerp(upper, 0.18), 0.071, accent);
      ball(elbow, 0.046, flesh);
      rod(elbow, grip, 0.037, flesh);
      rod(elbow, grip.clone().lerp(elbow, 0.23), 0.045, flesh, true);
      ball(grip, 0.049, dark);
    }
    base.multiply(local.makeTranslation(0, lift, -forward));
    shoulder.set(swaying, 1.285, -0.253);
    shape(sphere, dark, swaying * 0.4, 1.017, 0.19, 0.177, 0.118, 0.165, -0.3);
    shape(sphere, kit, swaying, 1.178, -0.059, 0.203, 0.146, 0.338, 0.49);
    shape(sphere, kit, swaying, 1.27, -0.223, 0.232, 0.135, 0.17, 0.43);
    shape(sphere, kit, swaying, 1.147, 0.092, 0.169, 0.084, 0.126, 0.36);
    shape(sphere, accent, swaying, 1.108, 0.14, 0.167, 0.028, 0.095, 0.36);
    const bib = badges[id]!;
    bib.matrix
      .copy(base)
      .multiply(local.makeRotationX(-0.98).setPosition(swaying, 1.324, 0.0))
      .scale(scale.set(0.19, 0.132, 1));
    bib.matrixWorldNeedsUpdate = true;
    rod(shoulder, new V(swaying, 1.422, -0.386), 0.08, flesh);
    shape(sphere, flesh, swaying, 1.443, -0.428, 0.103, 0.134, 0.119, 0.1);
    shape(sphere, '#432d28', swaying, 1.478, -0.401, 0.109, 0.097, 0.119, 0.1);
    shape(sphere, dark, swaying, 1.458, -0.47, 0.112, 0.036, 0.101, 0.18);
    const helmet = id === 11 ? kit : id % 3 === 1 ? white : kit;
    if (player) helmetTop.set(swaying, 1.64, -0.416).applyMatrix4(base);
    shape(cap, helmet, swaying, 1.513, -0.416, 0.139, 0.113, 0.189, 0.25);
    for (let k = -2; k <= 2; k++) {
      const h = Math.sqrt(1 - (k * 0.326) ** 2);
      shape(sphere, '#1a2431', swaying + k * 0.045, 1.523, -0.403, 0.012, 0.104 * h, 0.188 * h, 0.25);
    }
  }
  return (race: Race, view: number | 'rear') => {
    for (const m of batch.values()) m.count = 0;
    for (const r of race.riders) {
      const z = r.s - race.me.s;
      const obscures = view === 0 && z < -1.65 && Math.abs(r.x - race.me.x) < 0.72;
      const show =
        view === 'rear'
          ? r !== race.me && z < 3 && z > -160
          : !obscures && z < (view === 2 ? 130 : 100) && z > (view === 2 ? -24 : view === 1 ? 0.4 : -2.45);
      badges[r.id]!.visible = shadows[r.id]!.visible = show;
      if (show) rider(r, Math.abs(z) < 18, r === race.me);
    }
    for (const m of batch.values()) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    return view === 1 || view === 'rear' ? null : helmetTop;
  };
}
