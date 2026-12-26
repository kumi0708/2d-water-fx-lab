// 水の外側の絵（空と岸）、水の中の絵（底と水草と魚）、光の柱。
import { declarations } from './settings.mjs';
import { noiseGLSL, cellGLSL } from './glsl.mjs';
import { swells, N, HALF, ROWS, SPEED } from './waves.mjs';
import { HORIZON, SPAN } from './painter.mjs';

const f = x => { const s = String(x); return /[.e]/.test(s) ? s : s + '.'; };

export const layerKeys = ['bed', 'depth', 'reflection', 'fresnel', 'waves', 'refraction', 'caustics', 'micro', 'glints', 'foam', 'spray'];

// どのパスでも共通の、画面と世界の対応。行列はなく、足し算と割り算だけ
export const commonGLSL = `
${declarations}
${layerKeys.map(k => `uniform float ${k}Layer;`).join('\n')}
uniform vec2 view,span;       // 画面の中心と、画面に入る広さ
uniform float clock,seconds;  // 流れで伸び縮みする時計と、実時間
uniform vec3 ball;            // x、y、傾き
uniform vec2 sun;             // 太陽の位置（画面中央からの横、水平線からの高さ）
const float H=${f(HORIZON)};      // 向こう岸の水際の高さ
const float R=0.088;          // 浮き球の半径
const float FLOOR=-0.30;
// 1 の長さを進むあいだに減る割合。水の色に多い色ほど減りにくい。
// 青緑の水なら赤から、沼の水なら青から消えていく
vec3 decay(){vec3 t=waterTint/max(.0001,max(waterTint.r,max(waterTint.g,waterTint.b)));return absorb*(.45+2.5*(1.-t));}
vec2 toWorld(vec2 uv){return view+(uv-.5)*span;}
vec2 toUv(vec2 p){return (p-view)/span+.5;}
`;

export const waveGLSL = `
uniform sampler2D waveMap; uniform float head;
const vec4 swellShape[${swells.length}]=vec4[](${swells.map(s => `vec4(${s.slice(0, 4).map(f)})`)});
const float swellPhase[${swells.length}]=float[](${swells.map(s => f(s[4]))});
// 奥行き Z の水面には、Z / 波速 だけ前の手前の水面が届いている
vec2 pastWave(float x,float Z){
  float ticks=min(Z*${f(+(60 / SPEED).toFixed(3))},${f(ROWS - 3)});
  vec2 at=vec2((x+${f(HALF)})/${f(2 * HALF)}*${f((N - 1) / N)}+${f(.5 / N)},(head+.5-ticks)/${f(ROWS)});
  return textureLod(waveMap,at,0.).rg*exp(-Z*.55)*step(abs(x),${f(HALF)});
}
float swell(vec2 P){
  float y=0.;
  for(int i=0;i<${swells.length};i++)y+=swellShape[i].w*sin(dot(P,swellShape[i].xy)+clock*swellShape[i].z+swellPhase[i]);
  return y*swellHeight;
}
float surfaceAt(float x,float Z){return wavesLayer*(pastWave(x,Z).x+swell(vec2(x,Z)));}
`;

const spriteGLSL = `
// 素材を 1 枚引く。p は視差（1 で水面と一緒に動き、小さいほど遠くに見える）
vec4 sprite(sampler2D map,vec2 range,vec2 p,float parallax,float bias){
  vec2 q=vec2((p.x-view.x*(1.-parallax))/${f(SPAN)}+.5,(p.y-range.x)/(range.y-range.x));
  return texture(map,q,bias)*step(0.,q.y)*step(q.y,1.);
}
`;

export const backdropFragment = `
in vec2 uv; out vec4 color;
${commonGLSL}${noiseGLSL}${cellGLSL}${spriteGLSL}
uniform sampler2D farTreesMap,treesMap,firsMap,shoreMap,plantsMap,reedsMap;
uniform vec2 farTreesRange,treesRange,firsRange,shoreRange,plantsRange,reedsRange;
float hill(float x,float s){return .55*noise(vec2(x*1.7,s))+.28*noise(vec2(x*4.1,s+3.))+.12*noise(vec2(x*9.7,s+7.))+.05*noise(vec2(x*23.,s+9.));}
vec3 discAt(vec2 d){return mix(discLow,discTint,smoothstep(-.7,.7,d.y/max(disc,.001)));}

float bank(vec2 p,float s){
  float best=9.,tall=.30-.095*s;
  for(int k=0;k<2;k++){
    float w=(k==0?.105:.058)*(1.-.14*s),g=p.x/w;
    for(int i=-2;i<=2;i++){
      float id=floor(g)+float(i); vec2 r=hash(vec2(id,s*3.+float(k)+20.));
      float hump=smoothstep(.30,.95,noise(vec2(id*w*2.6+s*5.,s*7.+2.)));
      vec2 c=vec2((id+.5+.7*(r.x-.5))*w,hump*tall*(k==0?.62:.40+.55*r.y));
      best=min(best,length(p-c)-w*(k==0?.62+.22*r.y:.50+.35*r.x));
    }
  }
  return best;
}
vec4 paintSky(vec2 p){
  float x=p.x-view.x*.96,y=max(0.,p.y-H),id=0.;
  vec2 d=vec2(p.x-view.x,y)-sun;
  float r=length(d);
  // 版画では、上の端だけを濃くぼかす（一文字ぼかし）。ドット絵では 7 段に切る
  float fall=pow(clamp(y/.42,0.,1.),mix(.72,3.2,paper));
  float steps=mix(fall,floor(fall*7.+.5)/7.,palette);
  vec3 col=mix(skyHorizon,skyTop,steps);
  if(stars>0.){
    vec2 g=vec2(x,y)*46.,c=floor(g),k=hash(c);
    float s=length(fract(g)-.5-.35*(k-.5)*2.),size=.05+.09*k.x*k.x;
    float twinkle=.55+.45*sin(seconds*(1.+2.*k.y)+k.x*40.);
    col+=stars*step(.62,k.y)*twinkle*smoothstep(.02,.25,y)*(smoothstep(size,0.,s)*1.6+.12*exp(-s*12.))*mix(vec3(.7,.85,1.),vec3(1.,.9,.75),k.x);
    float milky=fbm(vec2(x*1.4-y*1.2,y*2.4+x*.8)*2.);
    col+=stars*.05*smoothstep(.45,.8,milky)*vec3(.55,.75,1.)*smoothstep(.03,.2,y);
  }
  if(disc>0.){
    float band=1.;
    if(discBands>0.){
      // 下へ行くほど太くなる切れ目
      float k=(.45*disc-d.y)/disc,cut=smoothstep(-.03,.03,abs(fract(k*4.4-seconds*.06)-.5)-(.03+.22*clamp(k,0.,1.4)));
      band=mix(1.,cut,discBands*step(0.,k));
    }
    float soft=max(fwidth(r),.0008);
    vec3 tone=discAt(d);
    if(stars>.7)tone*=.82+.26*fbm(d*46.);
    float face=smoothstep(soft,-soft,r-disc)*band;
    col+=discGlow*tone*(.32*exp(-max(0.,r-disc)*9.)+.16*exp(-max(0.,r-disc)*2.6))*(1.-face);
    col=mix(col,tone*(1.+discGlow),face);
  }
  if(clouds>0.){
    // 地平に近いほど細かく詰まる雲。横長に引きのばして遠さを出す
    float far=1./(y+.10);
    vec2 g=vec2(x*far*.55+seconds*.006,far*.62);
    float c=fbm(g*2.+2.*vec2(fbm(g),0.)),edge=mix(.72,.36,clouds);
    float soft=mix(smoothstep(edge,edge+.34,c),smoothstep(edge,edge+max(.012,1.2*fwidth(c)),c),cloudCut);
    float lit=mix(.72+.55*smoothstep(edge,edge+.4,fbm(g*2.+vec2(.16,-.1)+2.*vec2(fbm(g),0.))),1.,cloudCut);
    float fade=smoothstep(.015,.10,y);
    col=mix(col,cloudTint*lit*mix(1.,.35,step(.6,stars)),soft*fade*mix(.85,.9,cloudCut));
    id=mix(id,.05,step(.5,soft*fade)*cloudCut);
  }
  if(puffs>0.){
    // 入道雲: 大小の円を 3 列に並べて重ねる。同じ形を右上へずらし、重ならない所を陰にする
    for(int row=0;row<3;row++){
      float s=float(row); vec2 at=vec2(x*(1.-.15*s)+seconds*.003*(1.+s)+s*3.7,y);
      float shape=bank(at,s),lit=bank(at-vec2(.010,.014),s),soft=.0011;
      vec3 dark=mix(skyHorizon,skyTop,.30-.09*s),tone=mix(dark,vec3(1.),smoothstep(soft,-soft,lit));
      tone=mix(tone,skyHorizon,.30*smoothstep(.10,.0,y));
      col=mix(col,tone,smoothstep(soft,-soft,shape)*puffs);
    }
  }
  if(ridge>0.){
    for(int row=0;row<3;row++){
      float s=float(row),px=p.x-view.x*(.94-.05*s),top=ridge*(.20-.055*s)*(.30+hill(px*(1.+.25*s),s*5.+2.));
      float peak=0.;
      if(row==0&&ridgePeak>0.){
        // 裾を長く引く、ひとつの峰
        float u=abs(px+.33);
        peak=ridgePeak*.315*ridge*(.18*exp(-u*2.2)+.92*exp(-u*5.4))-.018*exp(-u*u*1500.)+.007*(noise(vec2(px*42.,1.))-.5)*exp(-u*4.);
        top=max(top*.55,peak);
      }
      float a=smoothstep(-.0009,.0009,top-y),k=(y)/max(.001,ridge*.30);
      if(a<=0.)continue;
      vec3 tone=ridgeTint*mix(1.,.72,s*.5);
      float rough=fbm(vec2(px*13.,y*26.+s*7.)),side=smoothstep(-.03,.05,rough-.5+(px+.33)*-1.2*step(.01,peak));
      tone*=mix(mix(.74,1.16,side),mix(.88,1.06,step(.5,side)),flatLight);
      if(ridgeSnow>0.){
        float cap=mix(1.05,.18,ridgeSnow)+.30*(noise(vec2(px*44.,s))-.5)+.22*(noise(vec2(px*17.,s+3.))-.5);
        float on=smoothstep(cap,cap+mix(.05,.015,flatLight),k);
        tone=mix(tone,ridgeCap*mix(.80+.3*side,1.,flatLight),on);
      }
      if(landGrid>0.){
        // 稜線にそって光る線
        vec2 g=abs(fract(vec2(px*17.,(top-y)*30.))-.5),w=fwidth(vec2(px*17.,(top-y)*30.));
        float line=max(smoothstep(1.4*w.x,0.,.5-g.x),smoothstep(1.4*w.y,0.,.5-g.y));
        tone+=landGrid*ridgeCap*(line*.55*exp(-(top-y)*7.)+1.8*exp(-(top-y)*260.));
      }
      tone=mix(tone,mix(skyHorizon,skyTop,.12),ridgeHaze*(1.-.38*s));
      col=mix(col,tone,a); id=mix(id,.08+.04*s,step(.5,a));
    }
  }
  return vec4(col,id);
}

// 素材の「明るさ・素材・色み」に、画風の色と光を当てる
vec3 shade(vec4 s,vec3 leaf,float y){
  vec3 m=s.rgb/max(s.a,.001); float l=m.r;
  vec3 base=mix(stoneTint,leaf,m.g);
  base*=mix(mix(vec3(.62,.86,1.02),vec3(1.62,1.24,.50),m.b),vec3(1.),max(flatLight,.55*(1.-m.g)));
  base=mix(base,coatTint,coat*smoothstep(.50,.62,l));
  vec3 dome=mix(skyHorizon,skyTop,.35);
  vec3 soft=base*(ambient*dome*(.12+1.05*l*l)+2.3*sunStrength*sunTint*smoothstep(.46,1.,l));
  vec3 cut=base*mix(mix(.52,.80,step(.36,l)),1.08,step(.52,l));
  vec3 col=mix(soft,cut,flatLight);
  return col+waterGlow*waterGlowTint*base*2.6*exp(-max(0.,y-H)*17.)*(1.1-l);
}
void lay(inout vec4 col,vec4 s,float amount,float haze,float id,float y,vec3 leaf){
  s*=amount; if(s.a<.002)return;
  vec3 c=mix(shade(s,leaf,y),mix(skyHorizon,skyTop,.10),haze);
  col.rgb=mix(col.rgb,c,s.a);
  if(s.a>.5)col.a=id;
}
void main(){
  vec2 p=toWorld(uv);
  // 水際より下は使われないので描かない
  if(p.y<H-.03){color=vec4(0.);return;}
  vec4 col=paintSky(p);
  float up=p.y-H,x=p.x-view.x;
  // もやは低いところほど濃く、ゆっくり流れる
  float fog=mist*(.35+.65*fbm(vec2(p.x*2.2-seconds*.018,p.y*7.)))*exp(-max(0.,up)*4.6);
  vec3 fogTone=mix(skyHorizon,vec3(1.),.10)*mix(1.,.9,flatLight);
  float sway=.0022*sin(seconds*1.1+p.x*9.)+.0012*sin(seconds*2.3+p.x*21.);
  if(trees>0.){
    lay(col,sprite(farTreesMap,farTreesRange,p,.10,0.),trees,.80,.16,p.y,leafTint);
    col.rgb=mix(col.rgb,fogTone,.55*fog*trees);
    vec2 q=vec2(p.x*1.35+.4,H+(p.y-H)*1.12); q.x+=sway*smoothstep(.1,.4,up);
    lay(col,sprite(treesMap,treesRange,q,.22,0.),trees,.52,.20,p.y,leafTint*1.05);
    col.rgb=mix(col.rgb,fogTone,.50*fog*trees);
    q=p; q.x+=sway*2.*smoothstep(.1,.4,up);
    lay(col,sprite(treesMap,treesRange,q,.30,0.),trees,.13,.24,p.y,leafTint);
  }
  if(firs>0.)lay(col,sprite(firsMap,firsRange,p,.27,0.),firs,.22*(1.-flatLight)+.1*mist,.26,p.y,leafTint*vec3(.72,.86,.92));
  col.rgb=mix(col.rgb,fogTone,.36*fog);
  if(rays>0.){
    // 木漏れ日: 太陽から見た角度だけで決まる縞
    vec2 d=vec2(x-.62,up-.62); float a=atan(d.x,-d.y);
    float beam=smoothstep(.40,.86,noise(vec2(a*15.+seconds*.03,2.))*.65+.35*noise(vec2(a*41.-seconds*.05,5.)));
    beam*=smoothstep(1.35,.15,length(d))*(.55+.45*fbm(p*5.+seconds*.05));
    col.rgb+=rays*beam*sunTint*sunStrength*.34;
  }
  vec4 land=sprite(shoreMap,shoreRange,p,.35,0.);
  lay(col,land,1.,.05,.32,p.y,leafTint*.62);
  if(landGrid>0.&&land.a>.5){
    vec2 g=vec2((p.x-view.x*.65)*24.,up*40.),w=fwidth(g),l=abs(fract(g)-.5);
    col.rgb+=landGrid*ridgeCap*.8*max(smoothstep(1.5*w.x,0.,.5-l.x),smoothstep(1.5*w.y,0.,.5-l.y));
  }
  if(plants>0.){vec2 q=p; q.x+=sway*1.4*smoothstep(.02,.12,up); lay(col,sprite(plantsMap,plantsRange,q,.35,0.),plants,.02,.36,p.y,leafTint);}
  if(reeds>0.){vec2 q=p; q.x+=sway*5.*up; lay(col,sprite(reedsMap,reedsRange,q,.42,0.),reeds,.0,.40,p.y,leafTint*vec3(1.05,1.,.7));}
  color=col;
}`;

export const underwaterFragment = `
in vec2 uv; out vec4 color;
${commonGLSL}${noiseGLSL}${cellGLSL}${spriteGLSL}
uniform sampler2D deepMap,stonesMap,weedsMap,beams;
uniform vec2 deepRange,stonesRange,weedsRange;
// 赤は早く、青緑は遅く消える
vec3 through(float path){return exp(-path*depthLayer*decay());}
vec3 hazeAt(float y){
  vec3 tone=waterTint*mix(1.55,.42,smoothstep(.02,-.40,y));
  return mix(bedTint*.42,tone,depthLayer);
}
float light(vec2 p){return mix(1.,textureLod(beams,toUv(p),0.).r,causticsLayer);}
vec3 lit(vec4 s,vec3 leaf,float focus){
  vec3 m=s.rgb/max(s.a,.001); float l=m.r;
  vec3 base=mix(mix(stoneTint,bedTint,.25),leaf,m.g);
  base*=mix(mix(vec3(.75,.9,1.),vec3(1.35,1.15,.7),m.b),vec3(1.),max(flatLight,.5*(1.-m.g)));
  base=mix(base,coatTint,.25*coat*smoothstep(.52,.62,l));
  vec3 soft=base*(.10+1.15*l*l+1.1*focus*smoothstep(.40,.95,l));
  return mix(soft,base*mix(.62,1.,step(.48,l)),flatLight)*mix(1.,.5+.5*ambient,.6);
}
void main(){
  vec2 p=toWorld(uv);
  if(p.y>.14){color=vec4(0.,0.,0.,1.);return;}
  float beam=light(p),t=seconds;
  vec3 col=hazeAt(p.y);
  // いちばん奥の岩かげ
  vec4 s=sprite(deepMap,deepRange,p+vec2(.003*sin(t*.7+p.y*18.),0.),.5,0.);
  if(s.a>.002){
    vec3 c=lit(s,leafTint,.4*beam)*mix(vec3(1.),through(1.5),depthLayer);
    c+=hazeAt(p.y)*(1.-through(1.5));
    col=mix(col,c,s.a*mix(1.,plants*.5+.5,s.g/max(s.a,.001)));
  }
  // 砂の床。上ほど遠いので模様を細かく、もやを濃くする
  float top=FLOOR+.012*(fbm(vec2(p.x*4.,3.))-.5)+.004*sin(p.x*17.);
  if(p.y<top){
    float v=clamp((top-p.y)/.15,0.,1.),scale=1./(.32+.9*v);
    vec2 g=vec2(view.x+(p.x-view.x)*scale,2.2*scale);
    float dune=sin(g.y*24.+7.*fbm(g*vec2(2.6,1.8))+1.6*g.x),grain=noise(g*170.)-.5,blot=fbm(g*5.);
    float l=.62+.13*dune+.28*(blot-.5)+.30*grain*(1.-flatLight);
    vec3 sand=bedTint*mix(l,mix(.84,1.,step(-.2,dune+1.5*(blot-.5))),flatLight);
    // 床に落ちる網目。セルの境目が明るい
    vec2 c=g*causticScale*.62;
    c+=causticWarp*.35*(vec2(noise(c*.9+.2*clock),noise(c*.9+9.-.17*clock))-.5);
    float net=exp(-causticSharp*.62*cells(c+vec2(.12,-.2)*clock,causticJitter,clock*.8).z);
    float focus=causticsLayer*causticStrength*net*(.35+.75*smoothstep(.7,1.6,beam))*(1.-causticLift*.6);
    sand*=mix(1.,.42+.60*beam,causticsLayer*(1.-flatLight));
    sand+=causticTint*bedTint*focus*mix(1.25,.35,flatLight);
    if(landGrid>0.){
      vec2 k=vec2(g.x*9.,scale*7.),w=fwidth(k),n=abs(fract(k)-.5);
      sand+=landGrid*ridgeCap*max(smoothstep(1.4*w.x,0.,.5-n.x),smoothstep(1.4*w.y,0.,.5-n.y));
    }
    float path=mix(1.1,.16,sqrt(v));
    vec3 c2=sand*through(path)+hazeAt(p.y)*(1.-through(path));
    col=mix(c2,col,smoothstep(top-.004,top,p.y));
  }
  s=sprite(stonesMap,stonesRange,p,.92,0.);
  if(s.a>.002){
    float l=s.r/max(s.a,.001);
    vec2 c=p*vec2(1.,1.5)*causticScale*1.5; c+=causticWarp*.35*(vec2(noise(c+.2*clock),noise(c+9.-.17*clock))-.5);
    float net=exp(-causticSharp*.6*cells(c+vec2(.12,.2)*clock,causticJitter,clock*.8).z);
    float focus=causticsLayer*causticStrength*net*(.4+.6*beam)*(1.-causticLift*.6)*(1.-flatLight);
    vec3 c3=lit(s,leafTint*.8,mix(1.,.3+.8*beam,causticsLayer));
    c3+=causticTint*focus*smoothstep(.38,.72,l)*.55*mix(stoneTint,vec3(.6),.4);
    c3=c3*through(.24)+hazeAt(p.y)*(1.-through(.24));
    // 岩の根元に落ちる影
    col=mix(col,c3,s.a);
  }
  if(plants>0.){
    float up=max(0.,p.y-FLOOR);
    vec2 q=p; q.x+=(.30*up*up+.05*up)*(sin(t*.9+p.x*4.-up*9.)+.4*sin(t*1.7+p.x*9.-up*15.))*wavesLayer;
    s=sprite(weedsMap,weedsRange,q,.96,0.)*plants;
    if(s.a>.002){
      vec3 c4=lit(s,leafTint*vec3(.9,1.,.85),mix(1.,.2+.9*beam,causticsLayer));
      c4=c4*through(.20)+hazeAt(p.y)*(1.-through(.20));
      col=mix(col,c4,s.a);
    }
  }
  color=vec4(max(col,0.),1.);
}`;

// 魚: 1 匹 = 1 枚の帯。尾へ行くほど大きくしならせる
export const fishVertex = `
layout(location=0) in vec4 place;  // x y、長さ、向き
layout(location=1) in vec4 pose;   // 進む角度、尾びれの位相、種類、色
out vec2 q; flat out vec2 kind; out float deep;
${commonGLSL}
void main(){
  float t=float(gl_VertexID/2)/11.,s=float(gl_VertexID%2)*2.-1.;
  q=vec2(t,s*1.05); kind=pose.zw;
  float bend=sin(pose.y-t*3.6)*.085*t*t+.03*sin(pose.y*.5);
  vec2 p=vec2((.42-t)*place.w,s*.30+bend)*place.z*2.;
  float c=cos(pose.x),n=sin(pose.x);
  p=place.xy+vec2(c*p.x-n*p.y,n*p.x+c*p.y);
  deep=p.y;
  gl_Position=vec4(toUv(p)*2.-1.,0.,1.);
}`;
export const fishFragment = `
in vec2 q; flat in vec2 kind; in float deep; out vec4 color;
${commonGLSL}${noiseGLSL}
float edge(float d){return clamp(.5-d/max(1e-5,fwidth(d)),0.,1.);}
void main(){
  float t=q.x,s=q.y,koi=kind.x;
  float w=mix(.46,.58,koi)*pow(max(0.,sin(3.14159*pow(clamp(t/.80,0.,1.),.62))),.75)+.05*step(t,.82);
  float body=edge(abs(s)-w*step(t,.84));
  // 尾びれは二また、背びれと腹びれは半透明
  float k=(t-.76)/.24,tail=edge(abs(s)-(.08+.90*k))*step(0.,k)*step(k,.62+.42*abs(s));
  float fin=edge(abs(s-.50*w)-.42*smoothstep(.28,.42,t)*smoothstep(.66,.45,t))*step(0.,s);
  float belly=edge(abs(s+.62*w)-.34*smoothstep(.30,.38,t)*smoothstep(.52,.40,t))*step(s,0.);
  float a=max(body,.62*max(tail,max(fin,belly)));
  if(a<.01)discard;
  float up=s/max(w,.05);
  vec3 white=vec3(.95,.90,.82),red=mix(vec3(.90,.16,.03),vec3(.95,.42,.04),kind.y);
  float patches=smoothstep(.47,.53,fbm(vec2(t*4.6,s*1.3)+kind.y*31.)+.12*up);
  vec3 tone=mix(white,red,patches);
  vec3 small=mix(vec3(.24,.40,.36),vec3(.78,.88,.84),smoothstep(.5,-.4,up));
  small=mix(small,vec3(.95,.45,.12),.75*smoothstep(.16,.05,abs(up-.12))*step(.18,t));
  tone=mix(small,tone,koi);
  float scale=.92+.16*noise(vec2(t*60.,s*16.));
  tone*=mix((.55+.55*smoothstep(-.9,.7,up))*scale+.25*exp(-pow((up-.45)*4.,2.)),mix(.78,1.,step(-.1,up)),flatLight);
  float eye=length(vec2((t-.105)*2.4,(s-.12)*.62));
  tone=mix(tone,vec3(.01),smoothstep(.05,.035,eye)*body);
  tone=mix(tone,tone*.7+.2,1.-body);
  float path=.30; vec3 T=exp(-path*depthLayer*decay());
  vec3 haze=waterTint*mix(1.55,.42,smoothstep(.02,-.40,deep));
  vec3 col=tone*mix(1.,.5+.5*min(ambient,1.),.7)*T+haze*(1.-T);
  // 夜光虫の海では、泳いだ跡が光の輪郭になる
  col=mix(col,col*.35+rippleTint*fishGlow*(.25+1.1*pow(abs(up),3.)*body),min(1.,fishGlow));
  a*=fish*bedLayer;
  color=vec4(col*a,a);
}`;

// 光の柱: 水面の隣り合う 2 点で屈折した光が、深さごとにどれだけの幅に広がるかを帯で描く
export const COLUMNS = 900, STEPS = 22;
export const beamVertex = `
${commonGLSL}${waveGLSL}
out float power; out vec2 at;
uniform float grain;          // 光の柱の絵の 1 画素ぶん
// ごく細かい波。高さは見えないほど小さいが、傾きは光を集めるのに十分
float fineSlope(float x){
  float t=clock,k=chop*.6+.4;
  return k*(.052*sin(31.*x+1.9*t)+.050*sin(-47.*x+2.3*t+1.3)+.042*sin(73.*x+2.9*t+4.1)+.034*sin(-109.*x+3.4*t+2.2)+.020*sin(171.*x+4.1*t+.7));
}
float height(float x){return surfaceAt(x,0.);}
// 2 次元のスネルの法則。角度は真下から測る
float bent(float x){
  const float e=.007;
  float slope=(height(x+e)-height(x-e))/(2.*e)+wavesLayer*fineSlope(x);
  float tilt=atan(slope),enter=-.34;
  return tan(tilt+asin(clamp(sin(enter-tilt)/1.333,-1.,1.)));
}
void main(){
  float width=span.x+.7,dx=width/${f(COLUMNS)};
  float a=view.x-width*.5+.12+float(gl_InstanceID)*dx,b=a+dx,m=a+.5*dx;
  float d=float(gl_VertexID/2)/${f(STEPS - 1)}*.56,s=float(gl_VertexID%2)*2.-1.;
  float h=height(m),A=a+bent(a)*d,B=b+bent(b)*d;
  // 中央が濃い三角の山にすると、となりの帯と足したとき継ぎ目が消える
  float half_=max(abs(B-A),grain*2.2);
  // 幅が半分になれば明るさは 2 倍。光の量は変わらない
  power=dx/half_;
  float gap=m-ball.x,sunk=smoothstep(R*1.1,R*.2,ball.y-h)*step(-R*.3,h-ball.y+R);
  power*=1.-.88*sunk*smoothstep(R*1.02,R*.86,abs(gap));
  power=min(power,9.);
  vec2 p=vec2((A+B)*.5+s*half_,h-d); at=vec2(s,d);
  gl_Position=vec4(toUv(p)*2.-1.,0.,1.);
}`;
export const beamFragment = `
in float power; in vec2 at; out vec4 color;
void main(){color=vec4(power*(1.-abs(at.x)),0.,0.,1.);}`;
