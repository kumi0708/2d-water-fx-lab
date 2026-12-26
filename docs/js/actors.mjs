// 水のまわりで動くもの: 浮き球、しぶき、泡、魚。すべて 2 次元の点や円として動く。
import { DT, HALF } from './waves.mjs';

export const GRAVITY = 2.7;
export const FLOOR = -0.31;
export const RADIUS = 0.088;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 円のうち、水面より下にある面積の割合（弓形の面積）
export function submerged(depth, r) {
  const d = clamp(depth / r, -1, 1);
  return (Math.acos(-d) + d * Math.sqrt(1 - d * d)) / Math.PI;
}

export class Ball {
  x = 0.12; y = 0.42; vx = 0; vy = 0; angle = -0.32; spin = 0; hold = null; wet = 0;
  step(water, spray) {
    const level = water.heightAt(this.x), was = this.y - RADIUS < level;
    const s = submerged(level - this.y, RADIUS), density = 0.40;
    // アルキメデス: 押しのけた水の重さだけ上向きに押される
    let ax = 0, ay = GRAVITY * (s / density - 1);
    ax -= GRAVITY * (s / density) * 0.55 * water.slopeAt(this.x, RADIUS);
    if (this.hold) {
      ax += 150 * (this.hold.x - this.x) - 17 * this.vx;
      ay += 150 * (this.hold.y - this.y) - 17 * this.vy - GRAVITY * (s / density - 1) * 0.8;
    }
    this.vx += ax * DT; this.vy += ay * DT;
    const drag = Math.exp(-(0.15 + 3.4 * s) * DT);
    this.vx *= drag; this.vy *= drag;
    const v = Math.hypot(this.vx, this.vy), top = 3.2;
    if (v > top) { this.vx *= top / v; this.vy *= top / v; }
    this.x += this.vx * DT; this.y += this.vy * DT;
    if (Math.abs(this.x) > HALF - 0.32) { this.x = Math.sign(this.x) * (HALF - 0.32); this.vx *= -0.4; }
    if (this.y < FLOOR + RADIUS * 0.8) { this.y = FLOOR + RADIUS * 0.8; this.vy = Math.abs(this.vy) * 0.3; }
    // 重りが下にある玉のように、傾いてもゆっくり戻る
    this.spin += (-7 * (this.angle + 0.32) - 5.2 * this.vx - 3.2 * this.spin + 5 * s * water.slopeAt(this.x, RADIUS)) * DT;
    this.angle += this.spin * DT;
    water.displace(this.x, this.y, RADIUS);

    const now = this.y - RADIUS < water.heightAt(this.x);
    if (now && !was && this.vy < -0.42) {
      const p = clamp(-this.vy * 0.68, 0.25, 1.25);
      water.push(this.x, RADIUS * 1.1, -0.35 * p, 0.6);
      spray.crown(this.x, level, p, RADIUS * 0.86);
    }
    if (s > 0.03 && s < 0.97) {
      const run = Math.abs(this.vx);
      if (run > 0.35) {
        const side = this.x + Math.sign(this.vx) * RADIUS * 0.95;
        water.push(side, 0.03, 0.03 * run, 0.05 * run);
        if (water.strength && spray.random() < run * 0.55) spray.toss(side, water.heightAt(side), this.vx * 0.7, 0.35 + 0.45 * run * spray.random(), 0.0045);
      }
    }
    // 引き上げた直後は、しずくが垂れる
    this.wet = s > 0.05 ? 1 : this.wet * 0.985;
    if (s < 0.01 && this.wet > 0.1 && spray.random() < this.wet * 0.4) {
      const a = -Math.PI / 2 + (spray.random() - 0.5) * 1.1;
      spray.toss(this.x + Math.cos(a) * RADIUS, this.y + Math.sin(a) * RADIUS, this.vx * 0.5, this.vy * 0.4, 0.0042);
    }
    this.s = s;
  }
}

export class Spray {
  random = seeded(7);
  drops = [];
  bubbles = [];
  queue = [];
  toss(x, y, vx, vy, r) { if (this.drops.length < 1100) this.drops.push({ x, y, vx, vy, r, age: 0 }); }
  // 着水で立つ水の壁。断面で見ると左右 2 枚のひれになる
  crown(x, y, p, gap = 0.02) { this.queue.push({ x, y, p, gap, age: 0 }); }
  #emit(c) {
    const rnd = this.random, p = c.p, t = c.age;
    if (t < 0.10) {
      const fade = 1 - t / 0.10, n = Math.round((25 + 10 * rnd()) * Math.sqrt(p) * (0.4 + 0.6 * fade));
      for (let i = 0; i < n; i++) {
        const side = rnd() < 0.5 ? -1 : 1, u = rnd();
        // 先に飛び出した粒ほど速い。そのため根元から先端まで薄くつながった膜に見える
        const speed = (0.38 + 0.92 * u) * (0.55 + 0.45 * fade) * Math.sqrt(p) * 1.12;
        const a = 1.02 + 0.32 * fade * (1 - u) + 0.24 * (rnd() - 0.5) * (0.3 + u);
        this.toss(c.x + side * (c.gap + 0.012 + 0.2 * t), c.y, side * Math.cos(a) * speed, Math.sin(a) * speed, (0.0082 - 0.0048 * u) * (0.6 + 0.8 * rnd()));
      }
      for (let i = 0; i < 13 * p; i++) {
        const a = 0.35 + 2.45 * rnd(), v = (0.45 + 0.95 * rnd()) * Math.sqrt(p);
        this.toss(c.x + (rnd() - 0.5) * 2 * c.gap, c.y, Math.cos(a) * v * 0.8, Math.sin(a) * v, 0.0014 + 0.0030 * rnd() ** 2);
      }
    }
    // くぼみが閉じるとき、中央から細い水柱が立つ
    if (t > 0.20 && t < 0.29 && c.gap < 0.05) {
      for (let i = 0; i < 7 * p; i++) {
        const u = rnd();
        this.toss(c.x + (rnd() - 0.5) * 0.014, c.y, (rnd() - 0.5) * 0.09, (0.3 + 0.9 * u) * Math.sqrt(p), 0.0088 - 0.0036 * u);
      }
    }
  }
  plume(x, y, p) {
    const rnd = this.random, n = Math.round(46 * p);
    for (let i = 0; i < n && this.bubbles.length < 260; i++) {
      const u = rnd();
      this.bubbles.push({ x: x + (rnd() - 0.5) * 0.10 * p, y: y - 0.01 - 0.03 * rnd(), vx: (rnd() - 0.5) * 0.5 * p, vy: -(0.15 + 1.1 * rnd()) * p, r: 0.0016 + 0.0075 * u * u * u, phase: rnd() * TAU, age: 0 });
    }
  }
  breathe(x, y) {
    const rnd = this.random;
    if (this.bubbles.length < 260) this.bubbles.push({ x, y, vx: 0, vy: 0, r: 0.0014 + 0.003 * rnd(), phase: rnd() * TAU, age: 0 });
  }
  step(water) {
    for (const c of this.queue) { this.#emit(c); c.age += DT; }
    this.queue = this.queue.filter(c => c.age < 0.35);
    this.drops = this.drops.filter(d => {
      d.age += DT;
      // 小さい粒ほど空気に負けて早く失速する
      const slow = Math.exp(-(0.0036 / d.r) * DT * 1.2);
      d.vx *= slow; d.vy = d.vy * slow - GRAVITY * DT;
      d.x += d.vx * DT; d.y += d.vy * DT;
      if (d.vy < 0 && d.y < water.heightAt(d.x)) {
        if (d.age > 0.05) water.push(d.x, 0.010, d.vy * d.r * 0.9, d.r * 4);
        if (d.r > 0.006 && this.random() < 0.18) this.bubbles.length < 260 && this.bubbles.push({ x: d.x, y: d.y, vx: d.vx * 0.3, vy: d.vy * 0.25, r: 0.0015 + 0.002 * this.random(), phase: this.random() * TAU, age: 0 });
        return false;
      }
      return d.age < 4;
    });
    this.bubbles = this.bubbles.filter(b => {
      b.age += DT;
      const rise = 0.10 + 17 * b.r;
      b.vy += (rise - b.vy) * 3.6 * DT; b.vx += (0.05 * Math.sin(b.age * 7 + b.phase) - b.vx) * 3.4 * DT;
      b.x += b.vx * DT; b.y += b.vy * DT;
      if (b.y < FLOOR) b.y = FLOOR;
      if (b.y > water.heightAt(b.x) - b.r) { water.foam[Math.round(clamp((b.x + HALF) / (2 * HALF), 0, 1) * (water.foam.length - 1))] += b.r * 6; return false; }
      return b.age < 9;
    });
  }
}

// 魚は「群れにそろえる・離れすぎない・ぶつからない」と、驚きの 4 つの力で泳ぐ
export class School {
  random = seeded(23);
  fish = [];
  constructor() {
    const rnd = this.random;
    for (let i = 0; i < 17; i++) {
      const koi = i < 4;
      this.fish.push({
        koi, x: (rnd() - 0.5) * 2.4, y: -0.12 - 0.15 * rnd(), vx: (rnd() < 0.5 ? -1 : 1) * 0.08, vy: 0, turn: 1,
        size: koi ? 0.047 + 0.014 * rnd() : 0.017 + 0.007 * rnd(), beat: rnd() * TAU, fear: 0, hue: rnd(), goal: rnd() * TAU,
      });
      const f = this.fish[i]; f.turn = Math.sign(f.vx);
    }
  }
  scare(x, y, p) {
    for (const f of this.fish) {
      const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy) + 0.02;
      if (d > 0.5) continue;
      const k = p * (1 - d / 0.5) * 0.9;
      f.vx += dx / d * k; f.vy += dy / d * k * 0.6; f.fear = 1;
    }
  }
  step(ball, water) {
    for (const f of this.fish) {
      f.goal += DT * 0.25;
      let ax = Math.sign(f.vx || 1) * 0.05, ay = 0.05 * Math.sin(f.goal * 2.3) - 0.35 * (f.y + 0.19);
      for (const g of this.fish) {
        if (g === f || g.koi !== f.koi) continue;
        const dx = g.x - f.x, dy = g.y - f.y, d = Math.hypot(dx, dy);
        if (d > 0.34 || d < 1e-4) continue;
        const near = f.size * 2.4;
        if (d < near) { ax -= dx / d * 0.5 * (1 - d / near); ay -= dy / d * 0.5 * (1 - d / near); }
        else if (!f.koi) { ax += dx * 0.18 + (g.vx - f.vx) * 0.09; ay += dy * 0.16 + (g.vy - f.vy) * 0.09; }
      }
      const bx = f.x - ball.x, by = f.y - ball.y, bd = Math.hypot(bx, by);
      if (bd < RADIUS + 0.09) { ax += bx / bd * 1.4; ay += by / bd * 1.4; }
      if (Math.abs(f.x) > 1.45) ax -= Math.sign(f.x) * 0.5;
      const roof = water.heightAt(f.x) - 0.045 - f.size * 0.5;
      if (f.y > roof) { ay -= 1.6; f.vy = Math.min(f.vy, 0.05); }
      if (f.y < FLOOR + 0.03 + f.size * 0.4) ay += 1.2;
      f.vx += ax * DT; f.vy += ay * DT;
      f.fear *= 0.985;
      const cruise = (f.koi ? 0.055 : 0.085) * (1 + 4 * f.fear), v = Math.hypot(f.vx, f.vy) + 1e-5, want = v > cruise ? v + (cruise - v) * 0.05 : v + (cruise - v) * 0.02;
      f.vx *= want / v; f.vy *= want / v; f.vy *= 0.985;
      f.x += f.vx * DT; f.y += f.vy * DT;
      f.turn += clamp(Math.sign(f.vx) * 1.0 - f.turn, -3.2 * DT, 3.2 * DT);
      f.beat += DT * (4 + 60 * want);
    }
  }
}
