import './style.css';
import { world } from './world';
import { Race, grade, elevation, capacity, cp, finish, clamp, forces } from './race';
import { heights } from './profile';

const icons: Record<string, string> = {
  camera: 'M3 7h4l2-3h6l2 3h4q1 0 1 1v11q0 1-1 1H3q-1 0-1-1V8q0-1 1-1 M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  tune: 'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h3m4 0h11M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1-1.5 2.4m0 3v.1',
  group:
    'M14 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M3 20v-1a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v1M17 5a3.5 3.5 0 0 1 0 6.5m2 3a5 5 0 0 1 3 5',
  wind: 'M2 8h10a3 3 0 1 0-3-3M3 12h16a3 3 0 1 0-3-3M2 16h10a3 3 0 1 1-3 3',
  cadence: 'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M3 4h4l5 8 5 8h4M10 12h4',
  speed: 'M3 18a10 10 0 1 1 18 0H3ZM12 14l5-6M6 13h1m1-5 1 1m3-3v1',
  bolt: 'M13.5 2 4 14h7l-1 8 10-13h-7Z',
  slope: 'M2 19h20L18 5Z M4 10l5-4m-4 0h4v4',
  clock: 'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 9v5l3 2M10 1h4',
  flag: 'M4 22V3m0 1c6-5 9 4 17-1v11c-8 5-11-4-17 1',
  back: 'M4 19v-8a7 7 0 0 1 14 0v8m-5-5 5 5 5-5',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  close: 'M5 5l14 14m0-14L5 19',
  play: 'M6 3l14 9-14 9Z',
  pause: 'M8 5v14m8-14v14',
};
const svg = (name: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
const el = (id: string) => document.getElementById(id)!;
const txt = (id: string, value: string | number) => {
  const a = el(id);
  if (a.textContent !== String(value)) a.textContent = String(value);
};
document
  .querySelectorAll<HTMLElement>('[data-icon]')
  .forEach((a) => a.insertAdjacentHTML('afterbegin', svg(a.dataset.icon!)));
const slider = el('watts') as HTMLInputElement,
  dialog = el('dialog') as HTMLDialogElement;
const speeds = [1, 2, 4, 8, 16];
const cameras = ['Chase camera', 'Handlebar camera', 'Aerial camera'];
const path = heights
  .map(
    (h, i) => (i ? 'L' : 'M') + ((i * 400) / (heights.length - 1)).toFixed(2) + ' ' + (72 - h * 0.277).toFixed(2),
  )
  .join('');
el('line').setAttribute('d', path);
el('area').setAttribute('d', path + 'V74H0Z');
const timer = document.createElement('span');
el('time').lastChild!.replaceWith(timer);
const clock = (t: number) =>
  [Math.floor(t / 60), Math.floor(t % 60)].map((n) => String(n).padStart(2, '0')).join(':');
let race = new Race(),
  view = 0,
  rate = 0,
  dirty = true,
  running = false,
  carry = 0,
  last = 0,
  notice = 0;
function toast(message: string) {
  txt('toast', message);
  el('toast').classList.add('show');
  clearTimeout(notice);
  notice = window.setTimeout(() => el('toast').classList.remove('show'), 1650);
}
function target(w: number) {
  race.target = clamp(w, 0, 500);
  slider.value = String(race.target);
  slider.style.setProperty('--fill', race.target / 5 + '%');
  txt('target', race.target + ' W');
  if (!race.elapsed) {
    race.me.watts = Math.min(race.target, race.me.reserve > 0 ? 500 : cp);
    txt('power', race.me.watts);
  }
}
// A tap gives one precise step. Holding ramps in real time, independent of
// keyboard repeat settings, frame rate and simulated time.
let powerInput = '',
  powerStart = 0,
  powerBase = 0,
  powerDir = 0;
function releasePower(source?: string) {
  if (source && source !== powerInput) return;
  powerInput = '';
  el('plus').classList.remove('adjusting');
  el('minus').classList.remove('adjusting');
}
function pressPower(source: string, dir: number) {
  releasePower();
  powerInput = source;
  powerStart = performance.now();
  powerBase = race.target;
  powerDir = dir;
  el(dir > 0 ? 'plus' : 'minus').classList.add('adjusting');
  target(powerBase + 10 * dir);
}
function rampPower(now: number) {
  const held = Math.max(0, (now - powerStart) / 1000 - 0.18);
  const delta = 10 + 5 * Math.floor((125 * Math.min(0.65, held) + 250 * Math.max(0, held - 0.65)) / 5);
  const w = clamp(powerBase + powerDir * delta, 0, 500);
  if (w !== race.target) target(w);
}
function update() {
  const me = race.me,
    s = Math.min(finish, me.s),
    h = elevation(s),
    reserve = (100 * me.reserve) / capacity;
  txt('speed', (me.v * 3.6).toFixed(1));
  const accel = running ? race.acceleration : 0;
  const trend = Math.abs(accel) < 0.065 ? 0 : Math.sign(accel) * (Math.abs(accel) > 0.33 ? 2 : 1);
  const pace = el('pace');
  if (pace.dataset.trend !== String(trend)) {
    pace.dataset.trend = String(trend);
    pace.setAttribute('aria-label', trend > 0 ? 'Accelerating' : trend < 0 ? 'Slowing' : 'Steady speed');
  }
  txt('rpm', Math.round(me.cadence));
  const limited = running && me.reserve < 1 && (race.sprint || race.target > me.threshold);
  const pacing = running && race.following && (race.sprint || race.target >= me.threshold);
  el('limit').hidden = !limited && !pacing;
  txt('limit', limited ? 'Reserve empty' : 'Holding wheel');
  txt('grade', (grade(s) * 100).toFixed(1));
  txt('power', Math.round(me.watts));
  txt('rank', race.rank);
  txt('draft', Math.round(me.draft * 100));
  txt('dist', (s / 1000).toFixed(2));
  txt('altitude', Math.round(h) + ' m');
  timer.textContent = clock(me.time || race.elapsed);
  el('riderDot').style.left = (100 * s) / finish + '%';
  el('riderDot').style.bottom = 'calc(17px + var(--chart) * ' + (2 + h * 0.277) / 74 + ')';
  txt('percent', Math.round(reserve) + '%');
  el('reserve').style.width = reserve + '%';
  el('reserve').style.background = reserve < 20 ? '#ff785f' : '';
  el('auto').setAttribute('aria-pressed', String(race.auto));
  txt('auto', race.auto ? 'Auto line' : 'Manual');
}
function sprint(on: boolean) {
  race.sprint = on && running;
  el('sprint').classList.toggle('active', race.sprint);
}
const rearButton = el('lookBack');
const rearInputs = new Set<string>();
function lookBack(input?: string, held = false) {
  const wasLooking = rearInputs.size > 0;
  if (!input) rearInputs.clear();
  else if (held) rearInputs.add(input);
  else if (!rearInputs.delete(input)) return;
  const rear = rearInputs.size > 0;
  if (rear === wasLooking) return;
  rearButton.ariaPressed = String(rear);
  if (rear) el('toast').classList.remove('show');
  dirty = true;
}
function play(on: boolean) {
  if (race.me.time && on) {
    reset();
    return;
  }
  clearSteering();
  releasePower();
  lookBack();
  running = on;
  dirty = true;
  last = performance.now();
  sprint(false);
  el('pause').hidden = el('sprint').hidden = el('steer').hidden = !on;
  el('go').hidden = on;
  el('go').innerHTML = svg('play') + (race.me.time ? 'Ride again' : race.elapsed ? 'Resume ride' : 'Start ride');
}
function reset() {
  if (dialog.open) dialog.close();
  const old = race;
  race = new Race();
  race.wind = old.wind;
  race.me.mass = old.me.mass;

  carry = 0;
  rate = 0;
  view = 0;
  txt('rate', '1×');
  target(250);
  play(false);
  dirty = true;
  update();
}
// Key repeat varies by OS. Use press/release state for both keys and touch.
const steering = new Map<string, number>();
function steer(input: string, dir: number) {
  if (!running || dialog.open) return;
  if (dir) steering.set(input, dir);
  else if (!steering.delete(input)) return;
  const active = [...steering.values()].at(-1) ?? 0;
  race.steer(active);
  el('left').classList.toggle('steering', active === -1);
  el('right').classList.toggle('steering', active === 1);
}
function clearSteering() {
  steering.clear();
  race.stopSteering();
  el('left').classList.remove('steering');
  el('right').classList.remove('steering');
}
function toggleLine() {
  clearSteering();
  race.auto = !race.auto;
  dirty = true;
}
function camera() {
  if (rearInputs.size) return;
  view = (view + 1) % 3;
  if (view === 1) el('toast').classList.remove('show');
  else toast(cameras[view]!);
  dirty = true;
}
function changeRate() {
  rate = (rate + 1) % speeds.length;
  txt('rate', speeds[rate] + '×');
  toast('Simulation speed ' + speeds[rate] + '×');
}
function show(title: string, html: string, eyebrow = 'Cap de Formentor') {
  clearSteering();
  releasePower();
  lookBack();
  sprint(false);
  el('content').innerHTML = `<div class="eyebrow">${eyebrow}</div><h2>${title}</h2>` + html;
  dialog.showModal();
}
function help() {
  const commands = [
    ['Start or resume', 'Space', 'Start ride or Resume ride'],
    ['Adjust power', '↑ ↓', 'Slide or hold + / −'],
    ['Steer', '← →', 'Tap or hold the arrows'],
    ['Sprint', 'Space', 'Hold the sprint button'],
    ['Auto positioning', 'F', 'Auto line or Manual'],
    ['Pause', 'P', 'Pause button'],
    ['Change camera', 'C', 'Camera button'],
    ['Look back', 'B', 'Hold Look back'],
    ['Simulation speed', 'T', 'Speed button (1× to 16×)'],
  ] as const;
  const rows = commands
    .map(
      ([action, keys, touch]) =>
        `<div><dt>${action}</dt><dd>${touch}</dd><dd>${action === 'Sprint' || action === 'Look back' ? 'Hold ' : ''}${keys
          .split(' ')
          .map((key) => '<kbd>' + key + '</kbd>')
          .join('')}</dd></div>`,
    )
    .join('');
  show(
    'Ride controls',
    `
 <p class="identity"><b>You · #17</b> Look for the yellow jersey and helmet.</p>
 <dl class="commands">${rows}</dl>
 <p><b>Draft</b> shows how much air drag you save behind other riders. Tap an arrow for a small move or hold to steer through the pack. Release to hold your line. Press <b>F</b> or tap <b>Manual</b> to follow a wheel again.</p>
 <p>Tap for <b>10 W</b> or hold to ramp power. Pedal speed is shown in rpm. Arrows by your speed show acceleration or slowing. <b>Holding wheel</b> means a rider ahead limits your pace.</p>
 <p>Above <b>285 W</b> you spend your reserve. Auto line looks for a pass at <b>325 W</b> or more. Sprint at up to <b>680 W</b>, then ease below 285 W to recover.</p>
 <footer>Elevation adapted from <a href="https://www.doctorbicycles.com/p/port-de-pollenca-coll-de-la-creueta-bay-views/" target="_blank" rel="noopener">Doctor Bicycles</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. Scenery and bends are illustrative.</footer>
 <button class="primary" id="ok">Got it</button>`,
  );
  el('ok').onclick = () => dialog.close();
}
function settings() {
  show(
    'Ride settings',
    `
 <label for="weight">Rider weight <b id="weightOut"></b></label><input id="weight" type="range" min="45" max="110" step="1" value="${race.me.mass - 8}">
 <label for="wind">Wind <b id="windOut"></b></label><input id="wind" type="range" min="-6" max="10" step=".5" value="${race.wind}">
 <label for="lineMode">Automatic positioning <input type="checkbox" id="lineMode" ${race.auto ? 'checked' : ''}></label>
 <div id="physics">
   <small>Resistance at <span id="velocity"></span></small>
   <div><span>Gravity<b id="gravity"></b></span><span>Rolling<b id="rolling"></b></span><span>Air drag<b id="drag"></b></span></div>
   <p id="benefit"></p>
 </div>
 <p>Bike and kit add 8 kg. Wind acts along the road. Negative values mean the force helps you move.</p>
 <button class="primary" id="apply">Apply settings</button><button class="secondary" id="restart">Restart climb</button>`,
  );
  const weight = el('weight') as HTMLInputElement,
    wind = el('wind') as HTMLInputElement;
  function label() {
    txt('weightOut', weight.value + ' kg');
    txt(
      'windOut',
      +wind.value === 0 ? 'Calm' : Math.abs(+wind.value) + ' m/s ' + (+wind.value > 0 ? 'headwind' : 'tailwind'),
    );
    const r = race.me;
    const f = forces(+weight.value + 8, r.v, r.watts, grade(r.s), +wind.value, r.draft);
    txt('velocity', (r.v * 3.6).toFixed(1) + ' km/h');
    for (const key of ['gravity', 'rolling', 'drag'] as const) txt(key, Math.round(f[key] * r.v) + ' W');
    const benefit = (f.drag * r.v * r.draft) / (1 - r.draft);
    txt(
      'benefit',
      benefit > 0
        ? 'Drafting saves about ' + Math.round(benefit) + ' W at the wheel.'
        : 'No drafting benefit at this speed and wind.',
    );
  }
  weight.oninput = wind.oninput = label;
  label();
  function apply() {
    race.me.mass = 8 + Number(weight.value);
    race.wind = Number(wind.value);
    race.auto = (el('lineMode') as HTMLInputElement).checked;
    dialog.close();
    dirty = true;
  }
  el('apply').onclick = apply;
  el('restart').onclick = () => {
    apply();
    reset();
  };
}
function finishRide() {
  play(false);
  const stats = [
    ['Time', clock(race.me.time)],
    ['Average speed', ((finish / race.me.time) * 3.6).toFixed(1) + ' km/h'],
    ['Average power', Math.round(race.work / race.elapsed) + ' W'],
    ['Work saved by drafting', (race.saved / 1000).toFixed(1) + ' kJ'],
    ['Elevation gain', '195 m'],
  ];
  show(
    'Summit reached',
    `<p>You finished <b>${race.rank} of 16</b> at Coll de la Creueta.</p>` +
      stats.map(([a, b]) => `<div class="stat">${a}<b>${b}</b></div>`).join('') +
      '<button id="restart" class="primary">Ride again</button>',
    '3.28 km · Finish',
  );
  el('restart').onclick = reset;
}
el('close').onclick = () => dialog.close();
dialog.onclose = () => {
  last = performance.now();
  dirty = true;
};
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
el('settings').onclick = settings;
el('help').onclick = help;
el('go').onclick = () => play(true);
el('pause').onclick = () => play(false);
el('rate').onclick = changeRate;
el('camera').onclick = camera;
rearButton.onpointerdown = (e) => {
  if (e.button !== 0) return;
  rearButton.setPointerCapture(e.pointerId);
  lookBack('pointer' + e.pointerId, true);
};
rearButton.onlostpointercapture =
  rearButton.onpointerup =
  rearButton.onpointercancel =
    (e) => lookBack('pointer' + e.pointerId);
rearButton.oncontextmenu = (e) => e.preventDefault();
for (const [id, dir] of [
  ['left', -1],
  ['right', 1],
] as const) {
  const button = el(id);
  button.onpointerdown = (e) => {
    if (e.button !== 0) return;
    button.setPointerCapture(e.pointerId);
    steer(id, dir);
  };
  button.onlostpointercapture = button.onpointerup = button.onpointercancel = () => steer(id, 0);
  button.oncontextmenu = (e) => e.preventDefault();
  button.onclick = (e) => {
    if (!e.detail) {
      steer(id, dir);
      steer(id, 0);
    }
  };
}
el('auto').onclick = toggleLine;
slider.oninput = () => {
  releasePower();
  target(+slider.value);
};
for (const [id, dir] of [
  ['plus', 1],
  ['minus', -1],
] as const) {
  const button = el(id);
  button.onpointerdown = (e) => {
    if (e.button !== 0) return;
    button.setPointerCapture(e.pointerId);
    pressPower(id, dir);
  };
  button.onlostpointercapture = button.onpointerup = button.onpointercancel = () => releasePower(id);
  button.oncontextmenu = (e) => e.preventDefault();
  button.onclick = (e) => {
    if (!e.detail) target(race.target + dir * 10);
  };
}
const dash = el('sprint');
dash.onpointerdown = (e) => {
  dash.setPointerCapture(e.pointerId);
  sprint(true);
};
dash.onlostpointercapture = dash.onpointerup = dash.onpointercancel = () => sprint(false);
dash.oncontextmenu = (e) => e.preventDefault();
window.onkeydown = (e) => {
  if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
  const key = e.key.toLowerCase();
  if (key.startsWith('arrow') || key === ' ') e.preventDefault();
  if (e.repeat) return;
  if (['arrowup', 'w', '+', '='].includes(key)) pressPower(e.code || key, 1);
  if (['arrowdown', 's', '-'].includes(key)) pressPower(e.code || key, -1);
  if (key === ' ') {
    if (!running) play(true);
    else sprint(true);
  }
  if (key === 'p' || (key === 'escape' && running)) play(!running);
  if (key === '?' || key === 'h') help();
  if (key === 'b' || (key === 'enter' && e.target === rearButton)) lookBack(key, true);
  if (key === 'c') camera();
  if (key === 't') changeRate();
  if (key === 'f') toggleLine();
  if (['a', 'arrowleft'].includes(key)) steer(key, -1);
  if (['d', 'arrowright'].includes(key)) steer(key, 1);
};
window.onkeyup = (e) => {
  lookBack(e.key.toLowerCase());
  releasePower(e.code || e.key.toLowerCase());
  if (e.key === ' ') sprint(false);
  steer(e.key.toLowerCase(), 0);
};
window.onblur = () => {
  lookBack();
  releasePower();
  sprint(false);
  if (running) play(false);
};
document.onvisibilitychange = () => {
  if (document.hidden) {
    lookBack();
    releasePower();
  }
  if (document.hidden && running) play(false);
};
function start() {
  const w = world();
  window.onresize = () => {
    w.size();
    dirty = true;
  };
  function frame(now: number) {
    const dt = clamp((now - last) * 0.001, 0, 0.25);
    last = now;
    if (powerInput) rampPower(now);
    if (running && !dialog.open) {
      carry += dt * speeds[rate]!;
      while (carry >= 1 / 60 && !race.me.time) {
        race.step(1 / 60, speeds[rate]!);
        carry -= 1 / 60;
      }
      dirty = true;
      if (race.me.time) finishRide();
    }
    if (dirty) {
      update();
      const rear = rearInputs.size > 0;
      const helmet = w.draw(race, rear ? 'rear' : view);
      const marker = el('player');
      marker.hidden = !helmet;
      el('firstPerson').hidden = !!helmet;
      if (rear) {
        let count = 0,
          gap = Infinity;
        for (const other of race.riders) {
          if (other.s >= race.me.s) continue;
          count++;
          gap = Math.min(gap, race.me.s - other.s);
        }
        txt('viewName', 'Rear view');
        txt('viewInfo', count ? `${count} behind · ${gap.toFixed(1)} m gap` : 'No riders behind');
      } else if (!helmet) {
        txt('viewName', 'You · #17');
        txt('viewInfo', 'Handlebar view');
      }
      if (helmet) {
        marker.style.left = (helmet.x + 1) * 50 + '%';
        marker.style.top = (1 - helmet.y) * 50 + '%';
      }
      dirty = false;
    }
    requestAnimationFrame(frame);
  }
  frame(performance.now());
  el('loading').remove();
}
try {
  start();
} catch (error) {
  console.error(error);
  txt('loading', 'The course needs WebGL 2. Enable hardware acceleration and reload.');
}
