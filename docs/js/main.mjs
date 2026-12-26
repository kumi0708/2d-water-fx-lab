// 時計、入力、視点、画風の切り替え。
import { Water, DT } from './waves.mjs';
import { Ball, Spray, School, RADIUS } from './actors.mjs';
import { createRenderer } from './renderer.mjs';
import { defaults, settings, isColor, toLinear, toHex } from './settings.mjs';
import { looks } from './looks.mjs';
import { layers as layerList, parents } from './text.mjs';
import { createUI } from './ui.mjs';

const canvas = document.querySelector('canvas'), query = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const sim = { water: new Water(), ball: new Ball(), spray: new Spray(), school: new School() };
const view = { x: 0, y: 0.08, zoom: 1, vx: 0 };
const values = { ...defaults };
const on = Object.fromEntries(layerList.map(([key]) => [key, true]));
const layers = Object.fromEntries(layerList.map(([key]) => [key, 1]));
let look = 0, from = null, goal = { ...defaults }, blend = 1, seconds = 0, paused = false, touched = false, peek = query.get('peek') ?? 'final';

const spanNow = () => { const a = canvas.clientWidth / Math.max(1, canvas.clientHeight), z = Math.max(view.zoom, a / 3.1); return [a / z, 1 / z]; };
const center = () => [view.x, view.y];
function keepInside() {
  const [w, h] = spanNow();
  view.x = clamp(view.x, -Math.max(0, 1.55 - w / 2), Math.max(0, 1.55 - w / 2));
  view.y = clamp(view.y, -0.42 + h / 2, Math.max(-0.42 + h / 2, 0.58 - h / 2));
}

// ---- 水への働きかけ
function splash(x, power = 0.8) {
  const y = sim.water.heightAt(x);
  if (!sim.water.strength) { sim.spray.crown(x, y, power * 0.35); return; }
  sim.water.impact(x, power);
  sim.spray.crown(x, y, power);
  sim.spray.plume(x, y, power);
  sim.school.scare(x, y, power);
}
const pebbles = [];
function tap(x, y) {
  const level = sim.water.heightAt(x);
  if (y > 0.21) pebbles.push({ x, y, vy: 0 });              // 空をタップ: 小石のように水が落ちる
  else if (y < level - 0.05) {                              // 水中をタップ: 泡がわき、水面が盛り上がる
    sim.spray.plume(x, y + 0.03, 0.55); sim.water.push(x, 0.07, 0.8, 0.1); sim.school.scare(x, y, 1);
  } else splash(x, 0.55 + 0.5 * Math.random());
}

function tick() {
  const { water, ball, spray, school } = sim;
  water.strength = values.rippleStrength; water.swell = values.swellHeight * layers.waves; water.flow = values.flow;
  ball.step(water, spray); water.step(); spray.step(water); school.step(ball, water);
  for (const p of pebbles) {
    p.vy -= 2.7 * DT; p.y += p.vy * DT;
    spray.toss(p.x, p.y, 0, p.vy * 0.98, 0.010);
    if (p.y < water.heightAt(p.x)) { p.gone = true; splash(p.x, clamp(-p.vy * 0.62, 0.35, 1.1)); }
  }
  for (let i = pebbles.length; i--;) if (pebbles[i].gone) pebbles.splice(i, 1);
  // 水草のあいだから、ときどき泡が昇る
  if (spray.random() < 0.05 && values.flow) spray.breathe([-1.02, -0.5, 0.42, 1.1][spray.random() * 4 | 0] + (spray.random() - 0.5) * 0.02, -0.28);
  seconds += DT;
  history.write(water);
}

// ---- 画風の切り替え。数も色も、今の値から目標へすべらせる
function setLook(index, instant = false) {
  look = index; from = { ...values }; goal = { ...defaults, ...looks[index].settings };
  blend = instant || calm.matches ? 1 : 0;
  if (blend === 1) Object.assign(values, goal);
  ui.refresh();
}
function setValue(key, value) { goal[key] = values[key] = value; if (from) from[key] = value; }
function ease(dt) {
  if (blend < 1) {
    blend = Math.min(1, blend + dt / 0.9);
    const k = blend * blend * (3 - 2 * blend);
    for (const [key] of settings) {
      const a = from[key], b = goal[key];
      if (a === b) values[key] = b;
      else if (isColor(b)) { const p = toLinear(a), q = toLinear(b); values[key] = k === 1 ? b : toHex(p.map((c, i) => c + (q[i] - c) * k)); }
      else values[key] = a + (b - a) * k;
    }
    ui.sync();
  }
  for (const key in layers) {
    const want = on[key] && (!parents[key] || on[parents[key]]) ? 1 : 0, step = calm.matches ? 1 : dt / 0.3;
    layers[key] += clamp(want - layers[key], -step, step);
  }
}

// ---- 分解して見る
const tour = { stage: null, running: false, age: 0, done: false };
const acts = { waves: 0.35, refraction: 0.6, caustics: 0.4, foam: 0.4, spray: 0.35 };
function showStage(i) {
  tour.stage = i; tour.age = 0;
  layerList.forEach(([key], n) => { on[key] = n <= i; });
  ui.refresh();
}
function endTour(done = false) { tour.stage = null; tour.running = false; tour.done = done; ui.refresh(); }
function toggleTour() {
  touched = true;
  if (tour.stage === null) { if (look) setLook(0); peek = 'final'; showStage(-1); }
  tour.running = !tour.running; ui.refresh();
}
function advanceTour(dt) {
  if (!tour.running) return;
  const was = tour.age, key = tour.stage >= 0 ? layerList[tour.stage][0] : null; tour.age += dt;
  if (key in acts && was < acts[key] && tour.age >= acts[key]) splash(view.x + (tour.stage % 2 ? -0.36 : 0.44), 0.95);
  if (tour.age > (tour.stage < 0 ? 1.8 : 2.8)) tour.stage === layerList.length - 1 ? endTour(true) : showStage(tour.stage + 1);
}

// ---- 入力
const pointers = new Map(); let pinch = null, slide = null;
const locate = e => { const r = canvas.getBoundingClientRect(), [w, h] = spanNow(); return { x: view.x + ((e.clientX - r.left) / r.width - 0.5) * w, y: view.y - ((e.clientY - r.top) / r.height - 0.5) * h }; };
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); touched = true;
  const p = locate(e); pointers.set(e.pointerId, { sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, time: performance.now(), moved: false });
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.zoom }; slide = null; sim.ball.hold = null; pointers.forEach(q => { q.moved = true; }); return; }
  if (Math.hypot(p.x - sim.ball.x, p.y - sim.ball.y) < RADIUS * (e.pointerType === 'touch' ? 1.5 : 1.12)) { sim.ball.hold = p; canvas.classList.add('holding'); }
  else slide = { x: view.x, y: view.y };
});
canvas.addEventListener('pointermove', e => {
  const q = pointers.get(e.pointerId), p = locate(e);
  if (!q) { canvas.classList.toggle('near', Math.hypot(p.x - sim.ball.x, p.y - sim.ball.y) < RADIUS); return; }
  q.x = e.clientX; q.y = e.clientY;
  if (Math.hypot(q.x - q.sx, q.y - q.sy) > 7) q.moved = true;
  if (pinch && pointers.size === 2) { const [a, b] = [...pointers.values()]; view.zoom = clamp(pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(20, pinch.d), 1, 3.5); keepInside(); }
  else if (sim.ball.hold) sim.ball.hold = p;
  else if (slide && q.moved) { const r = canvas.getBoundingClientRect(), [w, h] = spanNow(); view.x = slide.x - (q.x - q.sx) / r.width * w; view.y = slide.y + (q.y - q.sy) / r.height * h; keepInside(); }
});
function release(e) {
  const q = pointers.get(e.pointerId); if (!q) return;
  pointers.delete(e.pointerId);
  if (e.type === 'pointerup' && !q.moved && !sim.ball.hold && performance.now() - q.time < 450) { const p = locate(e); tap(p.x, p.y); }
  if (sim.ball.hold) { sim.ball.hold = null; canvas.classList.remove('holding'); }
  if (pointers.size < 2) pinch = null;
  if (!pointers.size) slide = null;
}
canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
canvas.addEventListener('wheel', e => {
  e.preventDefault(); const p = locate(e), was = view.zoom;
  view.zoom = clamp(view.zoom * Math.exp(-e.deltaY * 0.0016), 1, 3.5);
  const k = was / view.zoom; view.x = p.x + (view.x - p.x) * k; view.y = p.y + (view.y - p.y) * k; keepInside();
}, { passive: false });
canvas.addEventListener('keydown', e => {
  const move = { ArrowLeft: [-0.06, 0], ArrowRight: [0.06, 0], ArrowUp: [0, 0.04], ArrowDown: [0, -0.04] }[e.key];
  if (move) { view.x += move[0]; view.y += move[1]; keepInside(); }
  else if (e.key === ' ') { if (!e.repeat) splash(view.x + (Math.random() - 0.5) * spanNow()[0] * 0.6, 0.6 + 0.5 * Math.random()); }
  else if (e.key === 'p') paused = !paused;
  else return;
  touched = true; e.preventDefault();
});
addEventListener('resize', keepInside);

// ---- 起動
const app = {
  sim, view, values, on, layers, tour, looks,
  get look() { return look; }, get peek() { return peek; }, set peek(x) { peek = x; }, get goal() { return goal; },
  setLook, setValue, toggleTour, endTour, splash, tap, tick,
  setLayer(key, value) { if (tour.stage !== null) endTour(); touched = true; on[key] = value; ui.refresh(); if (value && key in acts) splash(view.x + 0.4, 0.8); },
  setAll(value) { if (tour.stage !== null) endTour(); for (const key in on) on[key] = value; ui.refresh(); },
};
const ui = createUI(app, query.get('lang'));
let renderer, history;
try { renderer = createRenderer(canvas); history = renderer.history; }
catch (error) { ui.fail(); throw error; }

if (query.has('ui')) document.body.classList.toggle('bare', query.get('ui') === '0');
if (query.has('layers')) { const keep = query.get('layers').split(','); for (const key in on) { on[key] = keep.includes(key); layers[key] = on[key] ? 1 : 0; } }
setLook(Math.max(0, looks.findIndex(l => l.id === query.get('look'))), true);
sim.ball.y = 0.40;

function draw() { renderer.draw({ values, layers, view: center(), span: spanNow(), sim, seconds, peek }); }
let last = 0, owed = 0, slow = 0, idle = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || DT); last = now;
  if (paused || app.manual) { if (!app.manual) draw(); return; }
  owed = Math.min(owed + dt, 4 * DT);
  while (owed >= DT * 0.98) { tick(); owed -= DT; }
  ease(dt); advanceTour(dt);
  // だれも触っていない間は、ときどき水滴が落ちて動きを見せる
  idle += dt;
  if (!touched && !calm.matches && idle > 4.5) { idle = 0; pebbles.push({ x: view.x + (Math.random() < 0.5 ? -1 : 1) * spanNow()[0] * (0.15 + 0.2 * Math.random()), y: 0.5, vy: 0 }); }
  draw();
  // 重い端末では、絵の細かさを下げて動きを守る
  slow = dt > 0.022 ? slow + 1 : Math.max(0, slow - 0.6);
  if (slow > 30 && renderer.scale > 0.5) { renderer.scale *= 0.82; slow = 0; }
}
// 撮影や検証のために、時計を手で進める入口
app.advance = (ticks, dt = DT) => { app.manual = true; for (let i = 0; i < ticks; i++) { tick(); ease(dt); advanceTour(dt); } draw(); };
app.draw = draw; app.renderer = renderer;
window.lab = app;
draw();
ui.ready();
requestAnimationFrame(frame);
