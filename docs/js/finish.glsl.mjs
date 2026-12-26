// 仕上げ: にじみ、輪郭線、ドット化、色数の制限、紙の目。
import { commonGLSL } from './scene.glsl.mjs';
import { noiseGLSL } from './glsl.mjs';

export const shrinkFragment = `
in vec2 uv; out vec4 color;
uniform sampler2D map; uniform float bright;
vec3 take(vec2 o){
  vec3 c=min(texture(map,uv+o/vec2(textureSize(map,0))).rgb,vec3(8.));
  float peak=max(c.r,max(c.g,c.b));
  return c*mix(1.,max(0.,peak-.85)/max(.001,peak),bright);
}
void main(){color=vec4((take(vec2(1.,1.))+take(vec2(-1.,1.))+take(vec2(1.,-1.))+take(vec2(-1.,-1.)))*.25,1.);}`;
export const widenFragment = `
in vec2 uv; out vec4 color;
uniform sampler2D map,wide;
void main(){
  vec2 s=1./vec2(textureSize(wide,0)); vec3 c=vec3(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=float((2-abs(x))*(2-abs(y)))*texture(wide,uv+vec2(x,y)*s).rgb;
  color=vec4(texture(map,uv).rgb+c/16.,1.);
}`;

// 暗い色から明るい色へ、素材ごとに並べた 32 色
export const inks = ['14183a', '232f66', '2a4a96', '2f6fc4', '3f98e0', '6cbcf0', 'a2dcf8', 'e0f6ff',
  '0e4a5c', '14787f', '1fae9f', '66d6b4', 'b6f0cc', '173f33', '2a6b3a', '4f9a3c',
  '8cc34a', 'd2e06a', '4a2f33', '7d4b3a', 'b47a48', 'dcae6a', 'f3d596', 'fff3c4',
  '3b3d57', '61667f', '8f97ad', 'c4cbd8', 'ffffff', '7a1830', 'd2352b', 'f58a3c'];
const inkList = inks.map(h => `vec3(${[0, 2, 4].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4))})`).join(',');

export const finishFragment = `
in vec2 uv; out vec4 color;
${commonGLSL}${noiseGLSL}
uniform sampler2D picture,glowMap; uniform vec2 canvasSize;
const vec3 inks[32]=vec3[](${inkList});
const float checker[16]=float[](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
vec3 film(vec3 c){c*=.92;return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);}
vec3 encode(vec3 c){c=clamp(c,0.,1.);return mix(1.055*pow(c,vec3(1./2.4))-.055,c*12.92,lessThanEqual(c,vec3(.0031308)));}
vec3 closest(vec3 c){
  vec3 best=c; float least=9.;
  for(int i=0;i<32;i++){vec3 d=c-inks[i];float r=.5*(c.r+inks[i].r),l=dot(vec3(2.+r,4.,3.-r),d*d);if(l<least){least=l;best=inks[i];}}
  return best;
}
void main(){
  ivec2 size=textureSize(picture,0); vec2 cell=1./vec2(size);
  bool blocky=pixelSize>1.01;
  vec2 at=blocky?(floor(uv*vec2(size))+.5)*cell:uv;
  vec4 raw=texture(picture,at); vec3 col=raw.rgb;
  vec3 picked=col+bloom*.55*texture(glowMap,at).rgb;
  vec2 k=uv-.5;
  col=picked*(1.05-.62*dot(k,k));
  col=mix(vec3(dot(col,vec3(.21,.72,.07))),col,1.06);
  col=mix(picked,film(col),filmic);
  if(outline>0.){
    // 奥行きの代わりに、アルファへ書いておいたレイヤー番号の段差をなぞる
    vec2 reach=blocky?cell:cell*max(1.,float(size.y)/900.)*1.15; float jump=0.;
    for(int i=0;i<8;i++){float a=.7854*float(i);jump=max(jump,abs(texture(picture,at+vec2(cos(a),sin(a))*reach).a-raw.a));}
    if(blocky)jump=max(texture(picture,at+vec2(cell.x,0.)).a-raw.a,texture(picture,at-vec2(0.,cell.y)).a-raw.a);
    col=mix(col,outlineTint,outline*smoothstep(.012,.028,jump));
  }
  vec3 shown=encode(col);
  if(paper>0.){
    vec2 s=uv*vec2(canvasSize.x/canvasSize.y,1.);
    // 版木の木目が横に流れ、和紙の繊維がすけて見える
    float wood=.62*noise(s*vec2(3.,170.)+2.*noise(s*vec2(2.,9.)))+.38*noise(s*vec2(8.,460.));
    float fiber=noise(s*430.)*.5+noise(s*vec2(90.,700.))*.5,blot=fbm(s*3.);
    shown=mix(shown,vec3(.955,.895,.765),paper*(.04+.16*smoothstep(.50,.95,wood)+.13*smoothstep(.60,1.,fiber)+.10*smoothstep(.5,.8,blot)));
    shown*=1.-paper*(.05*noise(s*270.)+.10*smoothstep(.30,.72,length(k)));
  }
  if(palette>0.){
    vec2 c=mod(floor(uv*vec2(size)),4.); float order=checker[int(c.x)+4*int(c.y)];
    shown=mix(shown,closest(shown+(order/15.-.5)*.24*dither),palette);
  }
  // 暗いぼかしに出る縞を、目に見えない粒で崩す
  shown+=(hash(gl_FragCoord.xy+floor(seconds*24.)).x-.5)*mix(.012,.004,max(palette,flatLight));
  color=vec4(shown,1.);
}`;

// 「しくみ」タブ用: 途中の絵をそのまま見せる
export const peekFragment = `
in vec2 uv; out vec4 color;
uniform sampler2D map; uniform float mode; uniform vec2 crop; // crop: 絵の下端と縦の広さ（画面を 1 として）
vec3 encode(vec3 c){c=clamp(c,0.,1.);return pow(c,vec3(1./2.2));}
vec3 rainbow(float x){return clamp(abs(mod(x*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
void main(){
  vec2 at=vec2(uv.x,(uv.y-crop.x)/crop.y);
  vec4 s=texture(map,at)*step(0.,at.y)*step(at.y,1.);
  if(mode<.5)color=vec4(encode(s.rgb),1.);
  else if(mode<1.5)color=vec4(encode(vec3(s.r*.28)*vec3(1.,.93,.72)),1.);
  else if(mode<2.5){float m=s.r;color=vec4(mix(encode(vec3(m*.20,m*.45,m*.8)),vec3(1.),smoothstep(.40,.44,m)*smoothstep(.52,.48,m)),1.);}
  else if(mode<3.5)color=vec4(mix(vec3(.12),rainbow(s.a*.93)*.75+.18,step(.001,s.a)),1.);
  else color=vec4(vec3(.5+s.r*6.,.5+s.r*2.+s.g*.4,.5-s.r*5.),1.);
}`;
