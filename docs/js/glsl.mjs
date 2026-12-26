// 複数のシェーダーで使う、乱数・ノイズ・セルの共通部品。
export const noiseGLSL = `
// PCG 系の整数ハッシュ。sin を使わないので、機種が変わっても模様が変わらない
uvec2 scramble(uvec2 v){
  v=v*1664525u+1013904223u; v.x+=v.y*1664525u; v.y+=v.x*1664525u;
  v^=v>>16u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u;
  return v;
}
vec2 hash(vec2 p){return vec2(scramble(uvec2(ivec2(floor(p)))))*2.3283064e-10;}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p),s=f*f*(3.-2.*f);
  return mix(mix(hash(i).x,hash(i+vec2(1,0)).x,s.x),mix(hash(i+vec2(0,1)).x,hash(i+vec2(1,1)).x,s.x),s.y);
}
float fbm(vec2 p){
  float sum=0.,a=.5;
  for(int i=0;i<5;i++){sum+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}
  return sum/.96875;
}
float fbm3(vec2 p){return .57*noise(p)+.29*noise(p*2.07+5.1)+.14*noise(p*4.31+9.7);}
`;
export const cellGLSL = `
// 動く点でなわばりを作る。xy = 一番近い点の番号、z = 境界までの近さ（0 が境界線の上）
vec3 cells(vec2 p,float jitter,float time){
  vec2 g=floor(p),w=fract(p),id=vec2(0.);
  float a=8.,b=8.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 c=vec2(i,j),d=c+.5+jitter*sin(6.2832*hash(g+c)+time)-w;
    float l=dot(d,d);
    if(l<a){b=a;a=l;id=g+c;}else b=min(b,l);
  }
  return vec3(id,sqrt(b)-sqrt(a));
}
`;
