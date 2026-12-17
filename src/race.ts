import { heights } from './profile.ts';

export const finish = (heights.length - 1) * 20;
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const tau = 2 * Math.PI;
const slope = (i: number) =>
  (heights[clamp(i + 1, 0, heights.length - 1)]! - heights[clamp(i - 1, 0, heights.length - 1)]!) /
  (i <= 0 || i >= heights.length - 1 ? 20 : 40);
// Cubic Hermite interpolation gives continuous grade through each survey point.
export function elevation(s: number) {
  if (s <= 0) return heights[0]! + s * slope(0);
  if (s >= finish) return heights.at(-1)! + (s - finish) * slope(heights.length - 1);
  const i = Math.floor(s / 20),
    t = s / 20 - i;
  return (
    mix(heights[i]!, heights[i + 1]!, t * t * (3 - 2 * t)) +
    20 * t * (1 - t) * ((1 - t) * slope(i) - t * slope(i + 1))
  );
}
export const grade = (s: number) => (elevation(s + 2) - elevation(s - 2)) / 4;
export const capacity = 18000;
export const cp = 285;
export const laneWidth = 1.09;
const grid = [
  [15.3, 0],
  [12.6, 1],
  [11.3, -1],
  [9.1, 0],
  [8.6, 2],
  [7.2, -2],
  [6.1, 1],
  [5.3, -1],
  [3.6, 0],
  [2.5, 2],
  [1.5, -2],
  [0, 0],
  [-1.0, 1],
  [-1.46, -1],
  [-4.8, 0],
  [-6.3, 2],
] as const;
export type Rider = {
  id: number;
  s: number;
  v: number;
  x: number;
  lane: number;
  mass: number;
  threshold: number;
  watts: number;
  draft: number;
  crank: number;
  wheel: number;
  reserve: number;
  nextMove: number;
  time: number;
};
const create = ([s, lane]: readonly [number, number], id: number): Rider => ({
  id,
  s,
  lane,
  x: lane * laneWidth,
  v: 8.6,
  mass: id === 11 ? 78 : 72 + ((id * 7) % 13),
  threshold: id === 11 ? cp : 251 + ((id * 13) % 43),
  watts: 250,
  draft: 0,
  crank: id * 2.39,
  wheel: 0,
  reserve: capacity,
  nextMove: 1 + id * 0.4,
  time: 0,
});

// Approximate the combined wake of riders ahead. Shoulder-to-shoulder riding
// gives little shelter, and a gap of several bike lengths loses most of it.
export function shelter(group: Rider[], s: number, x: number) {
  let exposure = 1;
  for (const r of group) {
    const gap = r.s - s;
    if (gap <= 0 || gap > 18) continue;
    const lateral = (x - r.x) / (0.49 + 0.034 * gap);
    exposure *= 1 - 0.44 * Math.min(1, gap / 1.8) * Math.exp(-Math.max(0, gap - 2) / 5.5 - lateral * lateral);
  }
  return Math.min(0.72, 1 - exposure);
}

export function forces(mass: number, v: number, watts: number, g: number, wind: number, draft: number) {
  const cos = 1 / Math.hypot(1, g);
  const gravity = mass * 9.80665 * g * cos,
    rolling = 0.004 * mass * 9.80665 * cos;
  const air = v + wind;
  const drag = 0.5 * 1.2 * 0.31 * air * Math.abs(air) * (air > 0 ? 1 - draft : 1);
  // A force limit at walking speed avoids the P/v singularity at rest.
  const drive = Math.min(300, (0.975 * watts) / Math.max(0.5, v));
  return { gravity, rolling, drag, drive, accel: (drive - gravity - rolling - drag) / (mass + 1.1) };
}

export class Race {
  riders = grid.map(create);
  me = this.riders[11]!;
  elapsed = 0;
  target = 250;
  wind = 1.5;
  auto = true;
  sprint = false;
  work = 0;
  saved = 0;
  constructor() {
    for (const r of this.riders) r.draft = shelter(this.riders, r.s, r.x);
  }
  get rank() {
    return (
      1 +
      this.riders.filter((r) => r !== this.me && (r.time ? r.time <= (this.me.time || Infinity) : r.s > this.me.s))
        .length
    );
  }
  free(r: Rider, lane: number) {
    return (
      Math.abs(lane) <= 2 &&
      !this.riders.some(
        (o) =>
          o !== r &&
          (o.lane === lane || Math.abs(o.x - lane * laneWidth) < 0.82) &&
          Math.abs(o.s - r.s) < 2.5 + Math.max(0, (o.v - r.v) * Math.sign(r.s - o.s)) * 0.9,
      )
    );
  }
  steer(dir: number) {
    const r = this.me;
    if (!this.free(r, r.lane + dir) || Math.abs(r.x - r.lane * laneWidth) > 0.12) return false;
    this.auto = false;
    r.lane += dir;
    return true;
  }
  step(dt: number) {
    if (this.me.time) return;
    this.elapsed += dt;
    const order = [...this.riders].sort((a, b) => b.s - a.s);
    for (const r of order) {
      const player = r === this.me;
      const g = grade(r.s),
        left = finish - r.s;
      r.draft = r.v + this.wind > 0 ? shelter(this.riders, r.s, r.x) : 0;
      const leader = order.findLast((o) => o.s > r.s && Math.abs(o.x - r.x) < 0.8);
      const gap = leader ? leader.s - r.s : Infinity;
      // Rivals conserve energy on another wheel and spend their reserve
      // on surges and a finishing kick. All riders use the same force model.
      const pace =
        r.threshold *
        (0.96 + 0.037 * Math.sin(this.elapsed * 0.07 + r.id) + 0.025 * Math.cos(this.elapsed * 0.15 + r.id * 4));
      const attack = (this.elapsed + 23 * r.id) % 131 < 11 ? 74 : 0;
      let ask = player ? (this.sprint ? 680 : this.target) : pace + attack + (left < 170 + r.id * 5 ? 180 : 0);
      if (!player && leader && gap < 4.2 && leader.v <= r.v + 0.2 && left > 200)
        ask *= clamp(0.6 + (gap - 2.1) * 0.2, 0.52, 1);
      if ((!player || this.auto) && this.elapsed > r.nextMove && Math.abs(r.lane * laneWidth - r.x) < 0.05) {
        r.nextMove = this.elapsed + 0.7 + (r.id % 7) * 0.12;
        const pass = leader && gap < 3.9 && (r.v > leader.v + 0.12 || ask > leader.watts + 18);
        let best = pass ? -1 : r.draft + 0.075;
        let lane = r.lane;
        for (const dir of [-1, 1]) {
          const n = r.lane + dir;
          if (!this.free(r, n)) continue;
          const x = n * laneWidth;
          const ahead = order.findLast((o) => o.s > r.s && o.lane === n);
          if (pass && ahead && ahead.s - r.s < 4.3) continue;
          const score = shelter(this.riders, r.s, x) - 0.018 * Math.abs(n);
          if (score > best) {
            best = score;
            lane = n;
          }
        }
        r.lane = lane;
      }
      r.x += clamp(r.lane * laneWidth - r.x, -dt * 1.12, dt * 1.12);
      const limit = r.threshold + Math.min(450, r.reserve / dt);
      r.watts = Math.min(limit, ask);
      const extra = r.watts - r.threshold;
      if (extra >= 0) r.reserve = r.reserve - extra * dt < 1e-8 ? 0 : r.reserve - extra * dt;
      else r.reserve += (capacity - r.reserve) * (1 - Math.exp(-dt / (546 * Math.exp(0.01 * extra) + 316)));
      const f = forces(r.mass, r.v, r.watts, g, this.wind, r.draft);
      if (player) {
        this.work += r.watts * dt;
        this.saved += Math.max(0, (f.drag / (1 - r.draft)) * r.draft * r.v * dt);
      }
      let v = Math.max(0, r.v + f.accel * dt);
      // Maintain wheel clearance when moving into a slower line.
      const front = order.findLast((o) => o !== r && o.s > r.s && Math.abs(o.x - r.x) < 0.78);
      if (front) {
        const space = front.s - r.s - 2 - front.v * dt;
        v = Math.min(v, Math.max(0, front.v + space * 1.35), Math.max(0, (front.s - r.s - 1.94) / dt));
      }
      const ds = v * dt;
      r.s += ds / Math.hypot(1, g);
      r.v = v;
      r.wheel = (r.wheel + ds / 0.34) % tau;
      const rpm = r.watts > 0 ? Math.min(v * 22, clamp(72 + r.watts * 0.06, 65, 112)) : 0;
      r.crank = (r.crank + (rpm * dt * tau) / 60) % tau;
      if (r.s >= finish && !r.time) r.time = this.elapsed - (r.s - finish) / Math.max(v, 0.01);
    }
  }
}
