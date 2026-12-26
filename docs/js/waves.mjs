// 水面は横一列の「高さ」だけで表す。1 次元なので 1 コマの計算は 768 マス × 2 回で済む。
// 長さの単位は「画面の高さ = 1」。

export const N = 768;             // マスの数
export const HALF = 1.7;          // 水槽の半分の幅
export const ROWS = 256;          // 覚えておく過去のコマ数
export const SPEED = 0.42;        // 波の速さ
export const DT = 1 / 60;
const DX = 2 * HALF / (N - 1);
const SUB = 2;
const RETURN = 14;                // 水位を 0 へ戻す強さ

// 止まらないうねり。横の波数、奥行きの波数、角速度、振幅、位相
export const swells = [
  [5.2, 3.1, -1.75, 0.0042, 0.0],
  [-9.4, 4.6, -2.45, 0.0025, 1.7],
  [16.5, -7.2, -3.30, 0.0012, 4.1],
  [-27.0, 12.0, -4.20, 0.0006, 2.6],
];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const column = x => (x + HALF) / DX;

export class Water {
  h = new Float32Array(N);
  v = new Float32Array(N);
  foam = new Float32Array(N);
  keep = new Float32Array(N);
  body = new Float32Array(N);
  bodyWas = new Float32Array(N);
  scratch = new Float32Array(N);
  row = new Float32Array(2 * N);
  head = 0;
  clock = 0;
  strength = 1;
  swell = 1;
  flow = 1;
  constructor() {
    // 両端に近づくほど波を弱め、跳ね返りを防ぐ
    for (let i = 0; i < N; i++) {
      const edge = clamp(Math.min(i, N - 1 - i) / 60, 0, 1);
      this.keep[i] = 0.9958 * (0.90 + 0.10 * edge * edge * (3 - 2 * edge));
    }
  }
  swellAt(x) {
    let y = 0;
    for (const [k, , w, a, p] of swells) y += a * Math.sin(k * x + w * this.clock + p);
    return y * this.swell;
  }
  heightAt(x) {
    const c = clamp(column(x), 0, N - 1.001), i = c | 0, f = c - i;
    const h = this.h[i] * (1 - f) + this.h[i + 1] * f;
    return h / (1 + 2.4 * Math.abs(h)) + this.swellAt(x);
  }
  slopeAt(x, e = 0.03) { return (this.heightAt(x + e) - this.heightAt(x - e)) / (2 * e); }
  // 速度を与える。負なら水面がへこむ
  push(x, r, speed, air = 0) {
    const c = column(x), w = Math.max(2, r / DX);
    for (let i = Math.max(1, Math.ceil(c - w)); i <= Math.min(N - 2, c + w); i++) {
      const u = 1 - ((i - c) / w) ** 2;
      this.v[i] += u * u * speed * this.strength;
      this.foam[i] = Math.min(1.2, this.foam[i] + u * air);
    }
  }
  // 着水。中央を押し下げ、同じ量の水を両脇へ持ち上げる
  impact(x, power) {
    const r = 0.052 * Math.sqrt(power);
    this.push(x, r, -0.95 * power, 0.95 * power);
    this.push(x - r * 1.6, r, 0.475 * power, 0.4 * power);
    this.push(x + r * 1.6, r, 0.475 * power, 0.4 * power);
  }
  // 物体が沈んだぶんだけ、まわりの水が上がる（Müller 2008 の考え方の 1 次元版）。
  // 沈み具合は止まった水位から測る。揺れる水面から測ると、揺れが揺れを育ててしまう
  displace(bx, by, r) {
    const { body, bodyWas, scratch, h } = this;
    for (let i = 0; i < N; i++) {
      const dx = i * DX - HALF - bx;
      let chord = 0;
      if (dx * dx < r * r) {
        const half = Math.sqrt(r * r - dx * dx), top = Math.min(0, by + half);
        chord = Math.max(0, top - (by - half));
      }
      body[i] = chord;
    }
    // 角ばった形のまま渡すと細かい波が立つので、2 回ならす
    for (let k = 0; k < 2; k++) {
      for (let i = 4; i < N - 4; i++) scratch[i] = (body[i - 4] + body[i - 2] + body[i] + body[i + 2] + body[i + 4]) / 5;
      body.set(scratch);
    }
    for (let i = 1; i < N - 1; i++) {
      h[i] += 0.30 * this.strength * clamp(body[i] - bodyWas[i], -0.03, 0.03);
      bodyWas[i] = body[i];
    }
  }
  step() {
    const { h, v, keep, foam, scratch } = this, dt = DT / SUB, k = SPEED * SPEED / (DX * DX) * dt;
    for (let s = 0; s < SUB; s++) {
      // 加速度 = 波速² × 曲がり具合。両隣より低ければ上へ、高ければ下へ
      // 1 次元の波は、通りすぎたあとに段差を残す。平らへ戻す弱い力（RETURN）で消す
      for (let i = 1; i < N - 1; i++) v[i] = (v[i] + k * (h[i - 1] + h[i + 1] - 2 * h[i]) - RETURN * dt * h[i]) * keep[i];
      // 粘り。隣と速度をならし、マス目サイズのギザギザを消す
      for (let i = 1; i < N - 1; i++) scratch[i] = v[i] + 0.055 * (v[i - 1] + v[i + 1] - 2 * v[i]);
      for (let i = 1; i < N - 1; i++) { v[i] = scratch[i]; h[i] = (h[i] + v[i] * dt) * 0.9985; }
    }
    for (let i = 1; i < N - 1; i++) {
      const steep = Math.abs(h[i + 1] - h[i - 1]) / (2 * DX);
      foam[i] = Math.min(1.2, foam[i] * 0.982 + Math.max(0, steep - 0.6) * 0.03);
    }
    for (let i = 1; i < N - 1; i++) scratch[i] = foam[i] + 0.12 * (foam[i - 1] + foam[i + 1] - 2 * foam[i]);
    foam.set(scratch.subarray(1, N - 1), 1);
    this.clock += DT * this.flow;
    this.head = (this.head + 1) % ROWS;
    for (let i = 0; i < N; i++) { this.row[2 * i] = h[i] / (1 + 2.4 * Math.abs(h[i])); this.row[2 * i + 1] = foam[i]; }
  }
}

// 過去の列を 1 行ずつ積んだテクスチャ。縦軸が時間になる
export function createHistory({ gl }) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, N, ROWS, 0, gl.RG, gl.FLOAT, new Float32Array(2 * N * ROWS));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return {
    texture,
    write(water) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, water.head, N, 1, gl.RG, gl.FLOAT, water.row);
    },
  };
}
