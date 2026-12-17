import test from 'node:test';
import assert from 'node:assert/strict';
import { Race, capacity, cp, elevation, finish, forces, grade, shelter } from '../src/race.ts';

test('route endpoints and integrated rise agree with the track', () => {
  assert.equal(finish, 3280);
  assert.equal(elevation(0), 11.46);
  assert.equal(elevation(finish), 206.42);
  let total = 0;
  for (let s = 0.5; s < finish; s++) total += grade(s);
  assert.ok(Math.abs(total - 194.96) < 0.05);
});

test('power balances rolling and aerodynamic losses on the flat', () => {
  const v = 10,
    m = 78;
  const watts = ((0.004 * m * 9.80665 + 0.5 * 1.2 * 0.31 * v * v) * v) / 0.975;
  const f = forces(m, v, watts, 0, 0, 0);
  assert.ok(Math.abs(f.accel) < 1e-10);
  assert.ok(forces(m, v, watts, 0.06, 0, 0).accel < 0);
  assert.ok(forces(m, v, watts, 0, 3, 0).accel < 0);
  assert.ok(forces(m, v, watts, 0, 0, 0.4).accel > 0);
  assert.ok(forces(m, v, 0, -0.08, 0, 0).accel > 0);
  assert.equal(forces(m, 0, 0, 0, 0, 0).drive, 0);
});

test('draft decays with distance and lateral offset and leaves gravity unchanged', () => {
  const wheel = [{ s: 2.1, x: 0 }];
  const slip = shelter(wheel, 0, 0);
  assert.ok(slip > 0.4 && slip < 0.5);
  assert.ok(slip > shelter(wheel, -3, 0));
  assert.ok(slip > shelter(wheel, 0, 1.1));
  assert.equal(shelter(wheel, 3, 0), 0);
  const exposed = forces(78, 9, 260, 0.07, 0, 0),
    tucked = forces(78, 9, 260, 0.07, 0, slip);
  assert.equal(exposed.gravity, tucked.gravity);
  assert.equal(exposed.rolling, tucked.rolling);
  assert.equal(exposed.drag * (1 - slip), tucked.drag);
});

test('sprint draws finite work above critical power and easing off restores reserve', () => {
  const r = new Race();
  r.sprint = true;
  for (let i = 0; i < 600; i++) r.step(1 / 60);
  assert.ok(Math.abs(r.me.reserve - (capacity - (680 - cp) * 10)) < 0.001);
  for (let i = 0; i < 2400; i++) r.step(1 / 60);
  assert.equal(r.me.reserve, 0);
  assert.equal(r.me.watts, cp);
  r.sprint = false;
  r.target = 100;
  for (let i = 0; i < 1200; i++) r.step(1 / 60);
  assert.ok(r.me.reserve > 0 && r.me.reserve < capacity);
});

test('complete climbs finish in order with clear wheels and finite speed', () => {
  function ride(target) {
    const r = new Race();
    r.target = target;
    for (let i = 0; i < 60 * 1000 && !r.me.time; i++) {
      r.step(1 / 60);
      if (i % 12 === 0)
        for (const a of r.riders) {
          assert.ok(a.v >= 0 && Number.isFinite(a.s));
          assert.ok(a.reserve >= 0 && a.reserve <= capacity);
          for (const b of r.riders)
            if (a !== b && Math.abs(a.x - b.x) < 0.55) assert.ok(Math.abs(a.s - b.s) > 1.8);
        }
    }
    assert.ok(r.me.time > 0 && r.me.s >= finish);
    assert.ok(r.saved > 0);
    assert.equal(r.rank, 1 + r.riders.filter((o) => o.time && o.time < r.me.time).length);
    return r;
  }
  const slow = ride(250),
    fast = ride(300);
  assert.ok(slow.me.time > fast.me.time && slow.rank > fast.rank);
});

test('a tap on either side moves off the starting line, even with a neighbouring wheel', () => {
  for (const dir of [-1, 1]) {
    const race = new Race();
    assert.equal(race.free(race.me, dir), false);
    race.steer(dir);
    race.steer(0);
    for (let i = 0; i < 60; i++) race.step(1 / 60);
    assert.equal(race.auto, false);
    assert.ok(Math.abs(race.me.x - dir * 0.46) < 0.02);
    const heldLine = race.me.x;
    for (let i = 0; i < 240; i++) race.step(1 / 60);
    assert.ok(Math.abs(race.me.x - heldLine) < 0.01);
  }
});

test('manual steering reverses mid-move and auto line can take over again', () => {
  const race = new Race();
  race.steer(-1);
  for (let i = 0; i < 10; i++) race.step(1 / 60);
  const x = race.me.x;
  assert.ok(x < -0.1);
  race.steer(1);
  for (let i = 0; i < 12; i++) race.step(1 / 60);
  assert.ok(race.me.x > x);
  race.auto = true;
  assert.equal(race.direction, 0);
  for (let i = 0; i < 120; i++) race.step(1 / 60);
  assert.ok(Math.abs(race.me.x) < 0.02);
});

test('held steering moves through traffic at all time scales without intersecting bikes', () => {
  for (const rate of [1, 2, 4, 8, 16]) {
    const race = new Race();
    const check = (frames) => {
      for (let i = 0; i < frames * rate; i++) {
        const previous = race.me.x;
        race.step(1 / 60, rate);
        assert.ok(Math.abs(race.me.x - previous) <= 1.801 / (60 * rate));
        for (const a of race.riders) {
          assert.ok(Math.abs(a.x) <= 3.08);
          for (const b of race.riders) {
            if (a.id < b.id && Math.abs(a.x - b.x) < 0.7) assert.ok(Math.abs(a.s - b.s) > 1.9);
          }
        }
      }
    };
    race.steer(1);
    check(180);
    assert.ok(race.me.x > 2);
    race.steer(-1);
    check(360);
    assert.ok(race.me.x < -2);
    race.steer(0);
    const released = race.me.x;
    check(60);
    assert.ok(Math.abs(race.me.x - released) < 0.2);
  }
});

test('a surge in the bunch opens a passing line without jumping speed or clipping wheels', () => {
  const steady = new Race();
  const attack = new Race();
  for (const race of [steady, attack]) {
    race.target = 250;
    for (let i = 0; i < 45 * 60; i++) race.step(1 / 60);
  }
  attack.target = 500;
  for (let i = 0; i < 300; i++) {
    steady.step(1 / 60);
    attack.step(1 / 60);
    if (i === 0) {
      assert.equal(attack.me.watts, 500);
      assert.ok(Math.abs(attack.me.v - steady.me.v) < 0.02);
    }
    for (const a of attack.riders) {
      for (const b of attack.riders) {
        if (a.id < b.id && Math.abs(a.x - b.x) < 0.7) assert.ok(Math.abs(a.s - b.s) > 1.9);
      }
    }
  }
  assert.ok(attack.me.v > steady.me.v + 1);
  assert.ok(attack.rank < steady.rank);
});

test('pedalling responds to power while manual steering and rolling momentum are preserved', () => {
  const race = new Race();
  race.auto = false;
  const start = race.me.v;
  race.target = 500;
  for (let i = 0; i < 60; i++) race.step(1 / 60);
  const peak = race.me.v;
  assert.ok(peak > start);
  assert.ok(race.me.cadence > 110 && race.me.effort > 0.9);
  assert.equal(race.me.x, 0);
  race.target = 0;
  for (let i = 0; i < 60; i++) race.step(1 / 60);
  assert.equal(race.me.cadence, 0);
  assert.ok(race.me.effort < 0.01);
  assert.ok(race.me.v > 0 && race.me.v < peak);
  assert.ok(race.acceleration < 0);
});
