// 景色の素材を、起動時に GPU で「描く」。画像ファイルは 1 枚も読み込まない。
// 1 筆 = 1 枚の細長い帯。葉も岩も幹も、同じ帯に違う模様を描いたもの。
//
// 色は塗らず、R = 明るさ、G = 素材（0 岩や幹 / 1 葉や苔）、B = 色みのゆらぎ、A = 形 だけを残す。
// 色は毎コマ画風の設定から決まるので、同じ絵が森にも版画にも溶岩にもなる。
import { noiseGLSL, cellGLSL } from './glsl.mjs';
import { seeded } from './actors.mjs';

export const LEAF = 0, BLADE = 1, ROCK = 2, TRUNK = 3, CLUMP = 4, CATTAIL = 5, GROUND = 6, FIR = 7;
export const SPAN = 3.6;     // 素材 1 枚が受け持つ横幅
const SEGMENTS = 9;

const vertex = `
layout(location=0) in vec4 place;  // 根元の x y、長さ、半幅
layout(location=1) in vec4 pose;   // 向き、曲がり、種類、乱数
layout(location=2) in vec3 tone;   // 明るさ、素材、色み
uniform vec4 area;                 // 左下 x y、幅、高さ
out vec2 q; out vec2 extent;
flat out vec4 kind; flat out vec3 paint;
void main(){
  float t=float(gl_VertexID/2)/${(SEGMENTS - 1).toFixed(1)},s=float(gl_VertexID%2)*2.-1.;
  t=t*1.04-.02; s*=1.06;
  // 根元から先へ行くほど大きく曲がる
  vec2 p=vec2(t*place.z,s*place.w+pose.y*place.z*t*t);
  vec2 along=normalize(vec2(1.,2.*pose.y*t));
  p=vec2(t*place.z,pose.y*place.z*t*t)+vec2(-along.y,along.x)*s*place.w;
  float c=cos(pose.x),n=sin(pose.x);
  p=place.xy+vec2(c*p.x-n*p.y,n*p.x+c*p.y);
  q=vec2(t,s); extent=place.zw; kind=vec4(pose.zwx,0.); paint=tone;
  gl_Position=vec4((p-area.xy)/area.zw*2.-1.,0.,1.);
}`;

const fragment = `
in vec2 q; in vec2 extent;
flat in vec4 kind; flat in vec3 paint;
out vec4 color;
${noiseGLSL}${cellGLSL}
float edge(float d){return clamp(.5-d/max(1e-5,fwidth(d)),0.,1.);}
void main(){
  int type=int(kind.x+.5);
  float seed=kind.y*57.,t=q.x,s=q.y,a=0.,light=paint.x,hue=paint.y,tint=paint.z;
  if(type==${LEAF}){
    float w=pow(max(0.,sin(3.14159*pow(clamp(t,0.,1.),.72))),.85);
    a=edge(abs(s)-w)*step(0.,t)*step(t,1.);
    // 葉脈を境に、片側だけ光を受ける
    light+=.13*smoothstep(-.12,.12,s*cos(kind.z)+.1)-.06+.10*(t-.5);
    light+=.07*exp(-abs(s)*16.)-.05*smoothstep(.5,1.,abs(sin((t*9.-abs(s)*2.4)*3.14)))*step(.012,extent.y);
  }else if(type==${BLADE}){
    float w=pow(max(0.,1.-t),.62)*(.55+.45*smoothstep(0.,.25,t));
    a=edge(abs(s)-w)*step(0.,t);
    light+=.30*(t-.45)+.10*s;
  }else if(type==${ROCK}){
    vec2 c=vec2(t*2.-1.,s);
    float r=length(c),b=.80+.30*(noise(c/max(r,.01)*1.25+seed)-.5)+.10*(noise(c/max(r,.01)*3.1+seed)-.5);
    b=mix(b,min(b,.70/max(.05,abs(c.y)/max(r,.01))),.65);
    a=edge(r-b);
    vec2 u=c/b; float z=sqrt(max(0.,1.-dot(u,u)));
    vec2 g=c*vec2(extent.x*.5/extent.y,1.);
    vec2 facet=hash(cells(g*1.9+seed,.42,0.).xy)-.5;
    vec2 facet2=hash(cells(g*4.6+seed*2.,.42,0.).xy)-.5;
    float e=.03;
    float f0=fbm(g*3.4+seed),fx=fbm((g+vec2(e,0.))*3.4+seed)-f0,fy=fbm((g+vec2(0.,e))*3.4+seed)-f0;
    float g0=noise(g*24.+seed),gx=noise(g*24.+vec2(.5,0.)+seed)-g0,gy=noise(g*24.+vec2(0.,.5)+seed)-g0;
    vec3 n=normalize(vec3(u*.95+facet*.85+facet2*.36-vec2(fx,fy)*7.-vec2(gx,gy)*.34,z*.9+.22));
    float lit=max(0.,dot(n,normalize(vec3(.42,.80,.42))));
    light+=-.36+.66*lit+.10*(f0-.5);
    light*=mix(.52,1.,smoothstep(-.75,.1,c.y));
    float crack=cells(g*1.9+seed,.42,0.).z;
    light-=.10*exp(-crack*30.)*smoothstep(.3,.6,noise(g*3.+seed));
    // 上を向いた面にだけ苔がつく
    float moss=smoothstep(.22,.50,n.y*.62+.55*(fbm(g*5.+seed+3.)-.5)+paint.y-.62);
    hue=moss; light=mix(light,.20+.52*lit+.26*(noise(g*46.)-.5),moss);
    tint=mix(tint+.5*(f0-.5),.35+.5*noise(g*9.),moss);
  }else if(type==${TRUNK}){
    float flare=1.-.30*smoothstep(0.,1.,t)-.12*smoothstep(.0,.2,t);
    float wob=.09*(noise(vec2(t*7.,seed+step(0.,s)*9.))-.5);
    a=edge(abs(s)-flare*.94-wob)*step(-.01,t);
    float u=clamp(s/flare,-1.,1.);
    vec2 g=vec2(asin(u)*3.2,t*extent.x/extent.y*.34);
    float bark=fbm(vec2(g.x*2.6+1.3*noise(g*vec2(1.,1.5)+seed),g.y*.8)+seed);
    float ridge=abs(fract(g.x*1.25+1.7*noise(g*vec2(.9,.55)+seed)+bark)-.5)*2.;
    // 帯の向きが変わっても、光は常に右上から当てる
    float side=mix(-s,s,step(.8,abs(cos(kind.z))));
    light+=-.26+.34*smoothstep(-1.,.9,side)+.20*(bark-.5)+.20*(ridge-.5)-.20*pow(abs(u),6.);
    float moss=smoothstep(.55,.78,fbm(g*vec2(1.5,1.2)+seed*2.)+.35*(paint.y)-.45*t);
    hue=moss*step(.01,paint.y); light+=.10*moss*(noise(g*14.)-.2);
    tint+=.5*(bark-.5);
  }else if(type==${CLUMP}){
    vec2 c=vec2(t*2.-1.,s),g=c*vec2(extent.x*.5,extent.y);
    float r=length(c)+.55*(fbm(g*30.+seed)-.5)+.34*(noise(g*120.+seed)-.5);
    a=edge(r-.72);
    light+=.22*c.y+.36*(noise(g*95.+seed)-.5)+.20*(fbm(g*26.+seed)-.5);
  }else if(type==${CATTAIL}){
    float w=smoothstep(.0,.05,t)*(1.-smoothstep(.95,1.,t));
    a=edge(abs(s)-w)*step(0.,t);
    light+=.26*sqrt(max(0.,1.-s*s))-.12+.12*s;
  }else if(type==${GROUND}){
    // 全幅の地面。上の縁の形だけをノイズで決める
    float x=(t-.5)*${SPAN.toFixed(1)},top=.62+.30*(fbm(vec2(x*2.3+seed,1.))-.5)+.10*(noise(vec2(x*19.,seed))-.5);
    float y=(s+1.)*.5; a=edge((y-top)*extent.y);
    vec2 g=vec2(x,y*extent.y*2.);
    float f0=fbm(g*vec2(9.,22.)+seed),f1=noise(g*vec2(90.,150.));
    light+=.30*(f0-.5)+.20*(f1-.5)+.24*smoothstep(.16,.0,top-y);
    float moss=smoothstep(.46,.62,fbm(g*vec2(5.,9.)+seed+5.)+.35*smoothstep(.25,.0,top-y)-.12);
    hue=moss*paint.y; tint+=.6*(noise(g*vec2(16.,30.))-.5);
  }else{
    // 針葉樹。段ごとに広がるぎざぎざの三角
    float tier=fract(t*9.5),w=(1.-t)*(.42+.62*(1.-tier))+.02;
    w*=.86+.28*noise(vec2(t*60.,seed+step(0.,s)*5.));
    w=t<.07?.09:w;
    a=edge(abs(s)-w)*step(0.,t);
    float up=smoothstep(.55,.95,1.-tier);
    light+=-.18+.34*(1.-tier)*smoothstep(-.9,.6,s/max(.05,w))+.22*(noise(vec2(t*90.,s*30.+seed))-.5);
    hue=t<.07?0.:1.; light=mix(light,max(light,.60),up*.0);
  }
  if(a<.004)discard;
  color=vec4(clamp(vec3(light,hue,tint),0.,1.)*a,a);
}`;

export function createPainter(kit, detail) {
  const { gl } = kit, shader = kit.program('painter', vertex, fragment);
  const brush = kit.instances([4, 4, 3], 26000);
  return function paint({ low, high, scale = 1 }, draw) {
    const width = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), Math.round(detail * scale));
    const sheet = kit.target('rgba8', { wrap: gl.MIRRORED_REPEAT, mips: true });
    sheet.resize(width, width * (high - low) / SPAN);
    let n = 0;
    draw((type, x, y, length, half, rot = 0, bend = 0, light = 0.5, hue = 0, tint = 0.5, seed = 0) => {
      if (n >= brush.capacity) return;
      brush.data.set([x, y, length, half, rot, bend, type, seed, light, hue, tint], n++ * brush.stride);
    });
    kit.into(sheet, [0, 0, 0, 0]);
    kit.blend('over');
    shader.use({ area: [-SPAN / 2, low, SPAN, high - low] });
    brush.draw(n, SEGMENTS * 2);
    kit.blend(null);
    sheet.makeMips();
    sheet.range = [low, high];
    return sheet;
  };
}

export const HORIZON = 0.17;

// 素材ごとの筆の運び。x は左右、y は上。奥の筆から順に置く。
export function paintScenery(paint) {
  const rnd = seeded(41), H = HORIZON, W = SPAN / 2;
  const span = (a, b) => a + (b - a) * rnd(), pick = () => rnd();
  const across = (n, f) => { for (let i = 0; i < n; i++) f(-W + (i + rnd()) / n * 2 * W, i); };
  const up = Math.PI / 2;

  function rock(b, x, y, w, h, moss, light = 0.5) { b(ROCK, x - w, y, 2 * w, h, 0, 0, light, moss, span(0.35, 0.65), pick()); }
  function fern(b, x, y, size, light = 0.5) {
    const fronds = 7 + (rnd() * 4 | 0);
    for (let i = 0; i < fronds; i++) {
      const lean = (i / (fronds - 1) - 0.5) * 2.5 + span(-0.15, 0.15), dir = up - lean, droop = -Math.sin(lean) * span(0.5, 1.25);
      const len = size * span(0.75, 1.1) * (1 - 0.18 * Math.abs(lean)), tone = light + span(-0.10, 0.10), pairs = 15;
      b(BLADE, x, y, len, size * 0.012, dir, droop / 2, tone - 0.1, 0.9, 0.4, 0);
      for (let k = 1; k < pairs; k++) {
        const t = k / pairs, c = Math.cos(dir), s = Math.sin(dir), px = t * len, py = droop / 2 * len * t * t;
        const angle = dir + Math.atan(droop * t), leaf = len * 0.30 * Math.pow(Math.sin(Math.PI * (0.10 + 0.88 * t)), 0.8);
        for (const side of [-1, 1]) b(LEAF, x + c * px - s * py, y + s * px + c * py, leaf * span(0.8, 1.12), leaf * span(0.13, 0.19), angle + side * span(0.95, 1.2), -side * span(0.05, 0.3), tone + (side > 0 ? 0.05 : -0.04) + 0.14 * t, 1, span(0.35, 0.75), pick());
      }
    }
  }
  function grass(b, x, y, size, n, light = 0.5) {
    for (let i = 0; i < n; i++) { const l = span(-0.55, 0.55); b(BLADE, x + span(-0.4, 0.4) * size * 0.5, y, size * span(0.5, 1.1), size * span(0.014, 0.026), up + l, -l * 0.5 + span(-0.12, 0.12), light + span(-0.15, 0.12), 1, span(0.3, 0.8), pick()); }
  }
  function foliage(b, x, y, r, n, size, light, tint = 0.5) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r, dy = Math.sin(a) * d * 0.62;
      b(LEAF, x + Math.cos(a) * d, y + dy, size * span(0.7, 1.3), size * span(0.22, 0.34), span(-2.6, -0.5), span(-0.2, 0.2), light + 0.22 * dy / r + span(-0.14, 0.16), 1, tint + span(-0.28, 0.28), pick());
    }
  }
  function bush(b, x, y, r, light) {
    b(CLUMP, x - r, y + r * 0.35, 2 * r, r * 0.8, 0, 0, light - 0.16, 1, 0.45, pick());
    foliage(b, x, y + r * 0.45, r * 1.02, Math.round(150 * Math.min(1, r / 0.09)), 0.021, light);
  }

  const sheets = {};
  // いちばん奥の木立。もやに溶けるので輪郭だけあればよい
  sheets.farTrees = paint({ low: H - 0.01, high: H + 0.47, scale: 0.5 }, b => {
    across(30, x => b(TRUNK, x, H - 0.01, 0.6, span(0.006, 0.017), up + span(-0.05, 0.05), span(-0.03, 0.03), 0.45, 0, 0.5, pick()));
    across(70, x => b(CLUMP, x - 0.13, H + span(0.30, 0.47), 0.26, span(0.05, 0.10), 0, 0, span(0.38, 0.62), 1, pick(), pick()));
    across(60, x => b(CLUMP, x - 0.10, H + span(0.0, 0.05), 0.20, span(0.03, 0.06), 0, 0, span(0.36, 0.52), 1, pick(), pick()));
  });
  sheets.trees = paint({ low: H - 0.02, high: H + 0.46 }, b => {
    across(13, (x, i) => {
      const w = i % 3 ? span(0.017, 0.028) : span(0.036, 0.052), lean = span(-0.07, 0.07);
      for (const side of [-1, 1]) for (let k = 0; k < 3; k++) b(TRUNK, x + side * w * 0.55, H + 0.045 * (1 - k * 0.2), w * span(1.4, 2.4), w * span(0.20, 0.36), -up + side * span(0.55, 1.15), side * 0.28, 0.44, 0.5, 0.5, pick());
      b(TRUNK, x, H + 0.005, 0.60, w, up + lean, span(-0.05, 0.05), 0.52, 0.55, 0.5, pick());
      for (let k = 0; k < 3; k++) { const s = rnd() < 0.5 ? -1 : 1, y = H + span(0.19, 0.40); b(TRUNK, x + s * w * 0.4, y, span(0.12, 0.26), w * span(0.10, 0.20), up - s * span(0.7, 1.25), s * span(0.05, 0.3), 0.44, 0, 0.5, pick()); }
    });
    across(46, x => foliage(b, x, H + span(0.36, 0.49), span(0.06, 0.12), 120, 0.021, span(0.36, 0.60), span(0.35, 0.7)));
    across(16, x => foliage(b, x, H + span(0.24, 0.37), span(0.04, 0.075), 62, 0.019, span(0.42, 0.66), span(0.4, 0.75)));
    across(30, x => bush(b, x, H + span(0.0, 0.03), span(0.045, 0.085), span(0.34, 0.50)));
  });
  sheets.firs = paint({ low: H - 0.01, high: H + 0.40 }, b => {
    for (let row = 0; row < 3; row++) across(30 - row * 8, x => {
      const h = span(0.11, 0.19) * (1 + row * 0.35);
      if (Math.abs(x + 0.1) > 0.22 + 0.08 * row || rnd() < 0.2) b(FIR, x, H + 0.012 - row * 0.003, h, h * span(0.17, 0.24), up, 0, 0.44 + row * 0.03, 1, span(0.3, 0.6), pick());
    });
  });
  sheets.shore = paint({ low: H - 0.03, high: H + 0.25 }, b => {
    b(GROUND, -W, H + 0.02, SPAN, 0.050, 0, 0, 0.50, 0.75, 0.5, 0.13);
    // 右に大きな岩場、左に倒木。真ん中は開けておく
    for (const [x, y, w, h, m] of [[0.98, 0.07, 0.13, 0.105, 0.52], [1.23, 0.055, 0.12, 0.085, 0.6], [0.80, 0.035, 0.085, 0.058, 0.42], [1.10, 0.02, 0.09, 0.046, 0.5], [-1.30, 0.045, 0.15, 0.082, 0.55], [-1.52, 0.06, 0.13, 0.10, 0.5], [0.50, 0.026, 0.062, 0.036, 0.35], [-0.42, 0.024, 0.052, 0.030, 0.45]]) rock(b, x, H + y, w, h, m);
    b(TRUNK, -1.02, H + 0.040, 0.50, 0.024, -0.055, 0.02, 0.55, 0.62, 0.5, 0.37);
    across(58, x => { const w = span(0.014, 0.044); rock(b, x, H + span(-0.002, 0.010), w, w * span(0.45, 0.7), span(0.05, 0.5), span(0.44, 0.56)); });
    across(70, x => { const w = span(0.006, 0.014); rock(b, x, H + span(-0.006, 0.0), w, w * 0.6, 0.1, span(0.44, 0.6)); });
  });
  sheets.plants = paint({ low: H - 0.02, high: H + 0.27 }, b => {
    across(26, x => bush(b, x, H + span(0.012, 0.035), span(0.030, 0.055), span(0.28, 0.42)));
    across(24, x => fern(b, x, H + span(0.02, 0.055), span(0.045, 0.085), span(0.28, 0.44)));
    across(90, x => grass(b, x, H + span(0.006, 0.045), span(0.03, 0.075), 16, span(0.34, 0.54)));
    across(17, x => { if (Math.abs(x) > 0.25) fern(b, x, H + span(0.0, 0.022), span(0.055, 0.10), span(0.36, 0.56)); });
    // 白と黄の小さな花
    across(60, x => { const y = H + span(0.02, 0.06), s = span(0.0022, 0.0036); for (let k = 0; k < 5; k++) b(LEAF, x, y, s * 1.6, s * 0.5, k * 1.257 + x, 0, 0.98, 0, 0.85, 0); });
    across(50, x => foliage(b, x, H + span(0.006, 0.03), 0.022, 20, 0.011, span(0.45, 0.62), 0.6));
  });
  sheets.reeds = paint({ low: H - 0.10, high: H + 0.36 }, b => {
    for (const [cx, n, k] of [[-1.2, 34, 1], [-0.70, 22, 0.85], [0.66, 26, 0.95], [1.06, 40, 1.1], [1.52, 20, 0.9], [-1.62, 24, 1]]) for (let i = 0; i < n; i++) {
      const x = cx + (rnd() + rnd() - 1) * 0.17, l = span(-0.22, 0.22), h = span(0.16, 0.32) * k, y = H - span(0.028, 0.055);
      if (rnd() < 0.62) b(BLADE, x, y, h, span(0.0036, 0.0062), up + l, -l * 0.6 + span(-0.10, 0.10), span(0.36, 0.62), 1, span(0.35, 0.75), pick());
      else { const d = up + l * 0.4; b(CATTAIL, x, y, h * 0.98, 0.0012, d, 0, 0.42, 1, 0.5, 0); b(CATTAIL, x + Math.cos(d) * h * 0.80, y + Math.sin(d) * h * 0.80, 0.045 * k, 0.0062, d, 0, 0.38, 0, 0.75, 0); }
    }
  });
  const F = -0.30;
  sheets.deep = paint({ low: -0.44, high: 0.06, scale: 0.5 }, b => {
    across(18, x => { const w = span(0.09, 0.22); rock(b, x, F + span(-0.01, 0.05), w, w * span(0.5, 1.0), 0.3, span(0.42, 0.55)); });
    across(40, x => { const h = span(0.08, 0.24); b(BLADE, x, F, h, span(0.004, 0.008), up + span(-0.3, 0.3), span(-0.3, 0.3), 0.42, 1, 0.4, pick()); });
  });
  sheets.stones = paint({ low: -0.44, high: 0.0 }, b => {
    b(TRUNK, 0.62, F - 0.035, 0.46, 0.022, 0.20, -0.06, 0.55, 0.35, 0.5, 0.61);
    b(TRUNK, 0.88, F + 0.02, 0.18, 0.007, 1.05, -0.2, 0.5, 0.2, 0.5, 0.3);
    for (const [x, y, w, h] of [[-0.86, 0.005, 0.135, 0.092], [-0.66, -0.022, 0.085, 0.052], [-1.08, -0.02, 0.10, 0.060], [0.98, -0.01, 0.115, 0.075], [1.20, -0.02, 0.09, 0.055], [0.18, -0.030, 0.060, 0.034], [-0.24, -0.040, 0.047, 0.027], [1.5, 0, 0.15, 0.10], [-1.5, 0, 0.14, 0.09]]) rock(b, x, F + y, w, h, 0.36);
    for (let i = 0; i < 170; i++) { const v = i / 170, w = span(0.005, 0.017) * (0.7 + 1.2 * v); rock(b, span(-W, W), F - 0.012 - 0.105 * v, w, w * span(0.5, 0.7), 0.08, span(0.42, 0.62)); }
  });
  sheets.weeds = paint({ low: -0.44, high: 0.0 }, b => {
    for (const [cx, n, tall] of [[-1.0, 34, 0.24], [-0.52, 20, 0.15], [0.40, 16, 0.12], [0.80, 26, 0.19], [1.12, 38, 0.25], [-1.42, 26, 0.22], [1.55, 24, 0.22]]) for (let i = 0; i < n; i++) {
      const l = span(-0.32, 0.32); b(BLADE, cx + (rnd() + rnd() - 1) * 0.11, F - span(0.01, 0.06), tall * span(0.45, 1.05), span(0.0030, 0.0065), up + l, -l * 0.8 + span(-0.18, 0.18), span(0.36, 0.60), 1, span(0.3, 0.8), pick());
    }
    // 葉のついた水草
    for (const cx of [-0.76, -0.32, 0.55, 1.30, -1.24]) for (let k = 0; k < 4; k++) {
      const x = cx + span(-0.05, 0.05), h = span(0.09, 0.17), l = span(-0.15, 0.15);
      b(CATTAIL, x, F - 0.03, h, 0.0013, up + l, 0, 0.4, 1, 0.4, 0);
      for (let i = 2; i < 16; i++) { const t = i / 16, px = x + Math.cos(up + l) * h * t, py = F - 0.03 + Math.sin(up + l) * h * t; for (const s of [-1, 1]) b(LEAF, px, py, 0.026 * (1.15 - t), 0.0052 * (1.2 - t), up + l + s * 1.05, s * 0.25, span(0.42, 0.62), 1, span(0.45, 0.95), pick()); }
    }
  });
  return sheets;
}
