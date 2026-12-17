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
const roadLimit = 3.08;
const sideGap = 0.74;
const wheelGap = 1.96;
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
  lateralSpeed: number;
  lane: number;
  mass: number;
  threshold: number;
  watts: number;
  draft: number;
  crank: number;
  cadence: number;
  effort: number;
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
  lateralSpeed: 0,
  v: 8.6,
  mass: id === 11 ? 78 : 72 + ((id * 7) % 13),
  threshold: id === 11 ? cp : 251 + ((id * 13) % 43),
  watts: 250,
  draft: 0,
  crank: id * 2.39,
  cadence: 86,
  effort: 0,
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
  private automatic = true;
  private passing = false;
  acceleration = 0;
  following = false;
  private aimX = 0;
  private held = 0;
  private pending = 0;
  direction = 0;
  get auto() {
    return this.automatic;
  }
  set auto(value: boolean) {
    if (value === this.automatic) return;
    this.automatic = value;
    this.passing = false;
    this.stopSteering();
    this.me.lane = clamp(Math.round(this.me.x / laneWidth), -2, 2);
    this.me.nextMove = this.elapsed + 0.45;
  }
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
  stopSteering() {
    this.direction = this.pending = this.held = 0;
    if (!this.passing) this.aimX = this.me.x;
    this.me.lateralSpeed = 0;
  }

  steer(dir: number) {
    if (dir === this.direction) return;
    if (dir) {
      this.auto = false;
      // Taps add fine adjustments. A reversal always starts at the bike.
      const offset = clamp((this.aimX - this.me.x) * dir, 0, 0.55);
      this.aimX = clamp(this.me.x + dir * (0.46 + offset), -roadLimit, roadLimit);
      this.held = 0;
      this.pending = 1.2;
    } else if (this.held > 0.18) {
      // A long press ends where the player released, even in a tight pack.
      this.aimX = clamp(this.me.x + this.me.lateralSpeed * 0.07, -roadLimit, roadLimit);
      this.pending = 0.24;
    }
    this.direction = dir;
  }

  // An attack needs an exit from the bunch before the front wheel catches
  // the bike ahead. Commit to one side so a moving gap doesn't cause weaving.
  private passOnAttack() {
    const me = this.me;
    const power = this.sprint ? 680 : this.target;
    if (power < me.threshold + 40 || me.reserve <= 0) {
      if (this.passing) {
        this.passing = false;
        me.lane = clamp(Math.round(me.x / laneWidth), -2, 2);
        me.nextMove = this.elapsed;
      }
      return;
    }
    if (this.passing && this.elapsed < me.nextMove) return;
    const ahead = this.riders.filter(
      (o) =>
        o !== me &&
        o.s > me.s &&
        o.s - me.s < (this.passing ? 2.8 : 5 + 2 * Math.max(0, me.v - o.v)) &&
        Math.abs(o.x - me.x) < sideGap,
    );
    if (!ahead.length) return;
    // Seek the nearest line that clears the wheel ahead. Account for
    // riders crowding the approach as well as the final position.
    let best = Infinity;
    for (const dir of [-1, 1]) {
      for (let d = 0.84; d < 6.9; d += 0.54) {
        const x = clamp(me.x + d * dir, -roadLimit, roadLimit);
        if (ahead.some((o) => Math.abs(o.x - x) < sideGap + 0.04)) continue;
        let cost = d * 1.6;
        for (const o of this.riders) {
          if (o === me) continue;
          const ds = o.s - me.s;
          if (ds < -2 || ds > 9) continue;
          const clearance = Math.abs(x - o.x);
          if (clearance < sideGap) cost += (sideGap - clearance) * (ds < 0 ? 1 : Math.max(1, 6 - ds));
          if ((o.x - me.x) * dir > 0 && Math.abs(o.x - me.x) < Math.abs(x - me.x) && Math.abs(ds) < 2.5)
            cost += ds > 0 ? 3 : 1;
        }
        if (cost < best) {
          best = cost;
          this.aimX = x;
        }
        if (Math.abs(x) === roadLimit) break;
      }
    }
    if (!Number.isFinite(best)) return;
    this.passing = true;
    me.nextMove = this.elapsed + 1.4;
  }

  private positionRiders(dt: number, rate: number) {
    const me = this.me;
    // Keep fine control at 2×–16×. Physical clearance still uses every simulation step.
    const inputDt = dt / rate;
    if (this.auto) this.passOnAttack();
    if (this.direction) {
      this.held += inputDt;
      if (this.held > 0.18) this.aimX = clamp(me.x + this.direction * 0.48, -roadLimit, roadLimit);
    } else if (!this.auto) {
      this.pending = Math.max(0, this.pending - inputDt);
      if (!this.pending) this.aimX = me.x;
    }

    // Evaluate sideways movement before advancing any wheels, so every pair
    // uses the same longitudinal positions even at sprint speeds.
    for (const r of this.riders) {
      const manual = r === me && !this.auto;
      const directed = manual || (r === me && this.passing);
      let target = directed ? this.aimX : r.lane * laneWidth;
      if (r !== me && this.passing && Math.abs(r.s - me.s) < 5.5) {
        // Leave elbow room for a passing rider without crossing their line.
        const side = Math.sign(r.x - this.aimX);
        if (side && side * (target - this.aimX) < sideGap + 0.24) target = this.aimX + side * (sideGap + 0.24);
      } else if (r !== me && !this.auto && Math.abs(r.s - me.s) < 2.4) {
        const side = Math.sign(r.x - me.x);
        const toward = clamp((this.aimX - me.x) * side, 0, 0.28);
        // Riders on the requested side can shift off their usual line to make space.
        if (side && (Math.abs(r.s - me.s) < wheelGap || toward > 0))
          target = me.x + side * Math.max(side * (target - me.x), sideGap + toward);
      }
      const limit = Math.min(directed ? 1.8 : 1.15, r.v * 0.38);
      const time = manual ? inputDt : dt;
      const desired = clamp((target - r.x) * 6, -limit, limit);
      const current = clamp(r.lateralSpeed * (manual ? rate : 1), -limit, limit);
      const speed = mix(current, desired, 1 - Math.exp(-time * 14));
      let move = speed * time;
      for (const o of this.riders) {
        if (o === r || move * (o.x - r.x) <= 0) continue;
        const ds = o.s - r.s;
        const closing = Math.max(0, Math.sign(ds) * (r.v - o.v));
        if (Math.abs(ds) < wheelGap + 0.35 * closing) {
          const room = Math.max(0, Math.abs(o.x - r.x) - sideGap);
          move = clamp(move, -room, room);
        }
      }
      const next = clamp(r.x + move, -roadLimit, roadLimit);
      r.lateralSpeed = (next - r.x) / dt;
      r.x = next;
      if (directed) r.lane = Math.round(r.x / laneWidth);
    }
  }

  step(dt: number, rate = 1) {
    if (this.me.time) return;
    this.elapsed += dt;
    this.positionRiders(dt, rate);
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
      if (
        (!player || (this.auto && !this.passing)) &&
        this.elapsed > r.nextMove &&
        Math.abs(r.lane * laneWidth - r.x) < 0.05
      ) {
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
      // If two riders need the same space, the trailing rider eases off
      // progressively to open a gap. Never teleport a bike through its neighbour.
      if (!this.auto && Math.abs(this.aimX - this.me.x) > 0.05) {
        const me = this.me;
        for (const o of player ? order : [me]) {
          if (r === o || o.s < r.s || o.s - r.s >= 2.2) continue;
          const dx = player ? o.x - r.x : r.x - o.x;
          if (dx * (this.aimX - me.x) <= 0 || Math.abs(dx) > sideGap + 0.19) continue;
          if (v > o.v - 0.75) {
            v = Math.max(0, v - 1.55 * dt);
            break;
          }
        }
      }
      // Maintain wheel clearance when moving into a slower line.
      const front = order.findLast((o) => o !== r && o.s > r.s && Math.abs(o.x - r.x) < sideGap - 0.001);
      if (front) {
        const space = front.s - r.s - 2 - front.v * dt;
        v = Math.min(v, Math.max(0, front.v + space * 1.35), Math.max(0, (front.s - r.s - 1.94) / dt));
      }
      if (player) {
        this.following = !!front && v < r.v + f.accel * dt - 0.001 && front.s - r.s < 3;
        this.acceleration = mix(this.acceleration, (v - r.v) / dt, 1 - Math.exp(-dt * 8));
      }
      const ds = v * dt;
      // Steering spends part of the wheel travel moving across the road.
      const forward = Math.sqrt(Math.max(0, v * v - r.lateralSpeed * r.lateralSpeed));
      r.s += (forward * dt) / Math.hypot(1, g);
      r.v = v;
      r.wheel = (r.wheel + ds / 0.34) % tau;
      // Automatic shifting. Cadence changes quickly with effort, while road
      // speed evolves independently from the force balance above.
      const rpm = r.watts > 0 ? Math.min(v * 26, clamp(54 + r.watts * 0.128, 55, 120)) : 0;
      r.cadence = mix(r.cadence, rpm, 1 - Math.exp(-dt * 10));
      if (r.cadence < 0.5) r.cadence = 0;
      r.effort = mix(r.effort, clamp((r.watts - r.threshold - 20) / 175, 0, 1), 1 - Math.exp(-dt * 7));
      r.crank = (r.crank + (r.cadence * dt * tau) / 60) % tau;
      if (r.s >= finish && !r.time) r.time = this.elapsed - (r.s - finish) / Math.max(v, 0.01);
    }
  }
}
