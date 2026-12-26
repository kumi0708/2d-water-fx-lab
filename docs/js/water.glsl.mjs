// 主役。岸の絵・水中の絵・光の柱・しぶきの 4 枚を、波の形にそって 1 枚に重ねる。
import { commonGLSL, waveGLSL } from './scene.glsl.mjs';
import { noiseGLSL, cellGLSL } from './glsl.mjs';

export const waterFragment = `
in vec2 uv; out vec4 color;
${commonGLSL}${noiseGLSL}${cellGLSL}${waveGLSL}
uniform sampler2D backdrop,beneath,beams,splash;
// 岸と水中の絵は、画面とは別の縦の範囲で描いてある。映り込みや屈折が画面の外を引いても絵が足りるように
uniform vec2 skyFrame,deepFrame;    // 下端の高さと、縦の広さ
uniform float texel;                // 画面の 1 画素ぶんの長さ
vec2 inFrame(vec2 p,vec2 frame){return clamp(vec2((p.x-view.x)/span.x+.5,(p.y-frame.x)/frame.y),.001,.999);}
vec3 shoreAt(vec2 p){return textureLod(backdrop,inFrame(p,skyFrame),0.).rgb;}
vec3 beneathAt(vec2 p){return textureLod(beneath,inFrame(p,deepFrame),0.).rgb;}
float beamAt(vec2 p){return textureLod(beams,inFrame(p,deepFrame),0.).r;}
const float VANISH=1.54,REACH=.78;  // 消失点の高さと、奥行きの縮み方
float px;                           // 1 画素ぶんの長さ

// 帯の中の高さ v（0 = 手前、1 = 向こう岸）から、水面の模様の座標を作る。
// ゲーム機の「モード 7」と同じ、行ごとに拡大率を変えるだけの遠近
float widen(float v){return VANISH/(VANISH-v);}
vec2 plane(float x,float v){return vec2(view.x+(x-view.x)*widen(v),REACH*v/(VANISH-v));}
float climb(float x,float v){vec2 P=plane(x,v);return v*H+surfaceAt(P.x,P.y)/widen(v);}

vec3 through(float path){return exp(-path*decay());}
float cut(float x){float w=max(.004,.8*fwidth(x));return smoothstep(.5-w,.5+w,x);}

// セルの境目が作る光の網。foot は 1 画素が模様の上でおおう大きさ
float lines(vec2 P,float foot){
  vec2 c=P*causticScale;
  c+=causticWarp*.38*(vec2(noise(c*.8+.22*clock),noise(c*.8+9.-.19*clock))-.5);
  float e=cells(c+vec2(.10,-.13)*clock,causticJitter,clock*.8).z;
  float sharp=min(causticSharp,1.1/max(1e-4,foot*causticScale));
  float vary=mix(1.,.30+1.4*noise(P*vec2(2.1,3.4)+.12*clock),causticPatches);
  return (exp(-sharp*e)*vary+causticGlow*exp(-4.5*e)*vary)*causticsLayer*causticStrength;
}
vec2 plateOf(vec2 P){
  vec2 c=P*causticScale;
  c+=causticWarp*.38*(vec2(noise(c*.8+.22*clock),noise(c*.8+9.-.19*clock))-.5);
  return hash(cells(c+vec2(.10,-.13)*clock,causticJitter,clock*.8).xy);
}
vec3 inkLines(vec3 col,float line,float amount){
  float a=mix(min(1.,line),cut(line),causticCut)*amount;
  vec3 tone=mix(causticTint,causticCore,smoothstep(.75,1.5,line)*(1.-causticCut));
  return mix(col,tone*mix(max(1.,line),1.,causticCut),a);
}
// 水に浮かぶ岩・雪・浮き草。rgb = 色、a = おおう割合
vec4 cover(vec2 P,vec2 g,float broken,float foot){
  vec2 c=P*crustScale;
  float body=fbm3(c)+.10*(noise(c*7.)-.5)+.06*(noise(c*19.)-.5),line=mix(.86,.20,crust);
  float a=smoothstep(line-.008,line+.014+foot*crustScale,body-.75*broken);
  vec2 bump=vec2(fbm3(c+vec2(.10,0.)),fbm3(c+vec2(0.,.10)))-fbm3(c);
  float seen=1.-smoothstep(.12,.5,foot*crustScale*9.);
  bump+=.12*seen*(vec2(noise(c*9.+.3),noise(c*9.+7.))-.5);
  vec3 tone=crustTint*(.62+.55*clamp(dot(normalize(vec3(-g*.9-bump*4.5,1.)),normalize(vec3(.42,.5,.62))),0.,1.));
  tone*=mix(1.,.72+.56*noise(c*13.),seen);
  if(crustPieces>0.){
    // 1 粒ずつが丸い葉。塊のふちでは粒が離ればなれになる
    vec2 q=c*vec2(8.5,8.5),i=floor(q),w=fract(q),near=vec2(0.),id=i; float best=9.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 o=vec2(x,y),k=hash(i+o),d=(o+.5+.55*(k-.5)-w)/(.34+.26*k.y);
      if(dot(d,d)<best){best=dot(d,d);near=d;id=i+o;}
    }
    float size=foot*crustScale*8.5*1.4,far=smoothstep(.35,1.3,size);
    vec2 k=hash(id+5.);
    float here=smoothstep(line-.03,line+.05,fbm3((id+.5)/8.5)+.20*(k.x-.5)-.75*broken);
    float leaf=here*(1.-smoothstep(1.-size,1.+size,sqrt(best)));
    vec3 green=crustTint*mix(vec3(.55,.72,.45),vec3(1.35,1.25,.95),k.y)*(.78+.30*dot(near,vec2(-.5,-.6)));
    a=mix(a,mix(leaf,here*.8,far),crustPieces);
    tone=mix(tone,mix(green,crustTint*.92,far),crustPieces);
  }
  return vec4(tone*mix(sunStrength*.55+ambient*.55,1.,.35),a);
}
// 1 つずつ勝手に明滅する光の点
float sparks(vec2 P,float foot){
  float sum=0.;
  for(int i=0;i<3;i++){
    float k=i==0?38.:i==1?74.:150.; vec2 q=P*k+float(i)*7.,c=floor(q),h=hash(c);
    float d=length(fract(q)-.5-.6*(h-.5)),size=max(.11,.7*foot*k);
    sum+=step(.45,h.y)*(.4+.6*pow(.5+.5*sin(seconds*(1.5+3.*h.x)+40.*h.y),2.))*mix(3.2*exp(-d*d/(size*size*.6)),.35,smoothstep(.4,1.,size));
  }
  return sum;
}

// 水面の帯
vec4 paintSurface(vec2 p,float v){
  vec2 P=plane(p.x,v); float wide=widen(v),foot=px*wide,footZ=px*REACH*VANISH/((VANISH-v)*(VANISH-v)*H);
  float e=.007*wide,h=surfaceAt(P.x,P.y);
  vec2 g=vec2(surfaceAt(P.x+e,P.y)-surfaceAt(P.x-e,P.y),surfaceAt(P.x,P.y+e)-surfaceAt(P.x,max(0.,P.y-e)))/vec2(2.*e,min(P.y,e)+e);
  vec2 wave=g; vec2 past=pastWave(P.x,P.y);
  float bubbles=past.y*foamStrength*foamLayer;
  // 波の計算より細かい傾き。画素より小さくなる遠くでは消す
  float t=clock; vec2 fine=vec2(0.);
  for(int i=0;i<3;i++){
    vec2 k=i==0?vec2(8.,17.):i==1?vec2(19.,41.):vec2(47.,96.);
    vec2 q=P*k+t*(i==0?vec2(.35,-1.1):i==1?vec2(-.8,1.3):vec2(1.7,-1.2));
    float seen=1.-smoothstep(.25,.75,k.y*footZ);
    fine+=seen*(i==0?.30:i==1?.23:.14)*(vec2(noise(q),noise(q+31.))-.5);
  }
  g+=fine*chop*microLayer;
  vec2 plate=vec2(.5);
  if(plates>0.){plate=plateOf(P);g+=.34*plates*(plate-.5);}

  // 水面ごしに見る底。手前ほど真下、奥ほど浅い角度でのぞくので、水の中を通る道のりが延びる
  vec2 bend=refractionLayer*refractionStrength*g*.16;
  vec2 look=vec2(p.x,mix(-.415,-.245,v))+bend;
  vec3 bed=beneathAt(look);
  float path=mix(.30,1.25,v);
  if(depthBand>0.)path=mix(path,(floor(path*4.+.35*h*20.)+.5)/4.,depthBand);
  vec3 T=mix(vec3(1.),through(path),depthLayer);
  vec3 col=bed*T+waterTint*mix(1.25,.85,v)*(1.-T);
  float focus=causticsLayer>0.?lines(P+g*.05,foot):0.;
  col+=causticTint*focus*(1.-causticLift)*.10*(1.-v)*bedLayer;
  vec3 flat_=flatTint*mix(1.,.80+.32*noise(P*vec2(1.6,3.)+.1*clock),.35);
  col=mix(flat_,col,bedLayer*transmission);
  float id=.50;

  if(contour>0.){
    // 高さの等高線。ゆっくりしたうねりを足して、静かな水でも線が途切れないようにする
    float level=(h*1.5+.50*P.y+.040*P.x+.30*noise(P*vec2(1.3,3.0)+vec2(.07,-.10)*clock)+.07*noise(P*vec2(4.2,9.)-.13*clock))*17.;
    float w=fwidth(level),taper=mix(.05,.46,noise(P*vec2(1.7,5.2)+3.)),k=abs(fract(level)-.5);
    float line=smoothstep(taper+w,taper-w,k),lip=line*smoothstep(-.02,.02,fract(level)-.5-taper*.45);
    float calm=1.-smoothstep(.4,1.,w);
    col=mix(col,contourTint,contour*line*calm); col=mix(col,foamTint,contour*lip*calm*.9);
  }
  if(plates>0.)col*=mix(1.,.68+.64*plate.x,plates);

  // 反射: 水際で上下に折り返した岸の絵を、傾きのぶんだけずらして引く
  float calm=mix(1.,.42,v);
  vec2 off=vec2(g.x*.17,abs(g.y)*.26+g.y*.10)*calm*wavesLayer;
  if(wavesLayer<1.)off+=vec2(fine.x*.17,fine.y*.2)*calm*chop*microLayer*(1.-wavesLayer);
  vec2 back=vec2(p.x,2.*H-p.y+(H-p.y)*.55)+off;
  back.y=max(back.y,H+.003);
  vec3 image=vec3(0.);
  float smear=.010*(1.-v)*microLayer*min(1.,chop+.2);
  for(int i=-1;i<=1;i++)image+=shoreAt(back+vec2(0.,float(i)*smear));
  image/=3.;
  // フレネル: 浅い角度で見るほど鏡になる。帯では、奥へ行くほど角度が浅い
  float facing=clamp(mix(.70,.07,pow(v,.75))-g.y*.42-abs(g.x)*.05,.02,1.);
  float mirror=mix(.42,.03+.97*pow(1.-facing,3.6),fresnelLayer);
  col=mix(col,image,clamp(mirror*mirrorStrength*reflectionLayer,0.,1.));

  // きらめき: 傾きがちょうど太陽の像を映す向きになった粒だけが光る
  if(glintStrength>0.&&glintsLayer>0.){
    float seen=1.-smoothstep(.3,1.1,footZ*150.);
    vec2 jag=fine*1.5+seen*.55*(vec2(noise(P*vec2(84.,170.)+t*2.2),noise(P*vec2(84.,170.)-t*1.9+50.))-.5);
    vec2 q=vec2(p.x-view.x-sun.x,(H-p.y)*1.55-sun.y)+(wave*.5+jag*min(1.4,chop+.35))*vec2(1.15,1.5);
    float spark=exp(-dot(q*vec2(7.,13.),q*vec2(7.,13.)));
    col+=glintsLayer*glintStrength*glintTint*sunTint*(sunStrength*4.2+discGlow*1.2)*spark*spark*(1.-.4*v);
  }
  float line=0.;
  if(causticLift>0.){
    line=lines(P+.10*wave,max(foot,footZ*.6))*causticLift;
  }
  float covered=0.;
  if(crust>0.){
    vec4 top=cover(P,wave*wavesLayer,smoothstep(.02,.45,past.y)+smoothstep(.35,1.1,length(wave)),max(foot,footZ*.6));
    if(plates>0.)top.rgb*=mix(1.,.6+.8*plate.y,plates);
    covered=top.a*(1.-smoothstep(.10,.55,line)*(1.-crustPieces)*step(.01,causticGlow));
    col=mix(col,top.rgb,covered);
    if(covered>.5)id=.53;
  }
  if(line>0.){float on=1.-covered*.9; col=inkLines(col,line,on); if(causticCut>.5&&cut(line)*on>.5)id=.515;}
  if(rippleLight>0.){
    float steep=smoothstep(.05,.42,length(wave-vec2(swellHeight*.02)));
    float glow=mix(steep,steep*sparks(P+.04*wave,max(foot,footZ*.5)),rippleGrain);
    col=mix(col,rippleTint*(1.+rippleGlow),clamp(rippleLight*glow*(1.-rippleGrain),0.,1.));
    col+=rippleTint*rippleGlow*rippleLight*glow*rippleGrain;
  }
  // 泡: 空気の量としきい値の比べっこ。細かな泡のすき間から水がのぞく
  float shore=0.;
  if(shoreWaves>0.){
    float s=(1.-v)*4.6+.55*noise(vec2(P.x*1.6,1.))+.18*noise(vec2(P.x*6.,4.))-.16*seconds*min(1.,flow);
    float k=abs(fract(s)-.5),w=fwidth(s);
    shore=smoothstep(.10+w,.10-w,k-.09*noise(vec2(P.x*5.,floor(s))))*smoothstep(.60,.80,v+.10*noise(vec2(P.x*3.,floor(s)+3.)))*shoreWaves*foamLayer*.9;
  }
  if(foamLine>0.)shore=max(shore,foamLine*foamLayer*smoothstep(.962,.972,v+.02*(noise(vec2(P.x*9.,2.))-.5)));
  float froth=fbm3(P*vec2(13.,20.)+vec2(.2,-.3)*clock),lace=cells(P*vec2(46.,66.)+4.*froth,.4,seconds*.5).z;
  float amount=bubbles*1.25-.62*froth-.05;
  float soft=smoothstep(.02,.42,amount)*(.50+.50*smoothstep(.42,.05,lace-.5*amount));
  float hard=smoothstep(-fwidth(amount),fwidth(amount),amount-.02);
  float foam_=max(mix(soft,hard,foamCut),shore);
  col=mix(col,foamTint*mix(.55+.55*froth+.3*sunStrength,1.,max(foamCut,flatLight))*mix(ambient*.7+.3,1.,flatLight)+foamTint*foamGlow,clamp(foam_,0.,1.));
  if(foam_>.5)id=.56;
  return vec4(col,id);
}

// 水の断面
vec4 paintBody(vec2 p,float h0,float slope0,vec2 past){
  float d=max(0.,h0-p.y),id=.60,t=seconds;
  // 屈折: 水面の傾きに引っぱられて絵がずれる。深いところほど小さい
  vec2 off=refractionLayer*refractionStrength*(vec2(slope0*.16,abs(slope0)*.03)*exp(-d*6.)
    +.0085*(vec2(noise(p*vec2(8.,15.)+vec2(.3,.6)*clock),noise(p*vec2(9.,13.)+vec2(-.5,.4)*clock+20.))-.5)*microLayer);
  vec3 bed=beneathAt(p+off);
  float deep=d;
  if(depthBand>0.){float s=d*13.+.5*(noise(vec2(p.x*3.,1.+.1*clock))-.5)+slope0*.4;deep=mix(d,(floor(s)+.5)/13.,depthBand);}
  vec3 T=mix(vec3(1.),through(deep*1.15),depthLayer);
  float dx=2.2*span.x/900.;
  float sunlit=.4*beamAt(p)+.3*(beamAt(p+vec2(dx,0.))+beamAt(p-vec2(dx,0.)));
  sunlit=mix(1.,sunlit,causticsLayer*min(1.,shafts));
  vec3 col=bed*T+waterTint*.55*(1.-T)*smoothstep(.62,.0,d);
  col*=mix(1.,.66+.36*sunlit,1.-flatLight);
  // 光の柱そのもの。水中の細かなちりが光って見える
  float ray=max(0.,sunlit-.72),fadeRay=exp(-d*3.4)*smoothstep(.0,.03,d);
  float dust=.72+.56*noise(p*vec2(30.,22.)+vec2(.2,-.3)*seconds);
  vec3 rayTone=mix(waterTint*1.05+causticTint*.20,causticTint*.5+waterTint,flatLight);
  float shaft=mix(ray*dust,smoothstep(.45,.62,ray)*.42,flatLight);
  col+=rayTone*T*shaft*fadeRay*shafts*causticsLayer*mix(.95*sunStrength+.12,.55,flatLight);
  col=mix(flatTint*mix(1.,.42,smoothstep(0.,.5,d)),col,bedLayer*transmission);

  vec2 P=vec2(p.x,-d*1.25); float foot=px*1.3;
  if(causticFace>0.){
    // 水面の模様を、そのまま断面へ折り曲げて続ける
    float fall=exp(-d*mix(2.4,5.5,step(.5,transmission)));
    if(plates>0.){vec2 k=plateOf(P);col*=mix(1.,.72+.56*k.x,plates);}
    if(melt>0.){
      // 溶岩の中身: 熱い流れと、冷えかけの黒い筋
      float hot=fbm(vec2(p.x*3.4+.6*fbm(p*4.+.07*seconds),d*6.-.10*seconds)),core=smoothstep(.30,.72,hot);
      vec3 lava=mix(flatTint*.32,mix(causticTint,causticCore,smoothstep(.58,.82,hot))*1.15,core);
      col=mix(col,lava*mix(1.15,.34,smoothstep(0.,.46,d)),.85*melt);
    }
    float line=lines(P,foot);
    col=inkLines(col,line*fall,causticFace);
  }else if(causticLift>0.&&causticCut>0.){
    // 水面の下にもう 1 枚、ぼんやりした網
    float line=cut(lines(vec2(p.x+d*.4,-d*1.9)+3.,foot));
    col=mix(col,col*1.10+waterTint*.10,line*exp(-d*4.));
  }
  if(contour>0.){
    float s=(d+.16*h0)*17.+.9*noise(vec2(p.x*2.3,1.+.12*clock))+.35*noise(vec2(p.x*7.,d*9.-.2*clock));
    float w=fwidth(s),taper=mix(-.10,.17,noise(vec2(p.x*3.1,floor(s)*1.7+.05*clock)))*exp(-d*2.2);
    float on=smoothstep(taper+w,taper-w,abs(fract(s)-.5));
    col=mix(col,contourTint,contour*on*.8*smoothstep(.42,.18,d));
  }
  if(crust>0.&&d<crustDeep*1.6+.06){
    float broken=smoothstep(.02,.45,past.y);
    vec4 top=cover(vec2(p.x,.004),vec2(slope0,0.),broken,foot);
    // 板の厚みは、おおう量の元になるゆるい起伏から決める。縁へ向かって自然に薄くなる
    float edge=mix(.86,.20,crust),bulk=smoothstep(edge-.02,edge+.16,fbm3(vec2(p.x,.004)*crustScale)-.75*broken);
    float thick=crustDeep*mix(bulk,top.a,crustPieces)*(.75+.5*noise(vec2(p.x*9.,2.)))+.0016*noise(vec2(p.x*90.,4.))*bulk;
    if(crustPieces>0.){
      // 浮き草の根
      float x=p.x*230.,k=hash(vec2(floor(x),3.)).x,root=smoothstep(.34,.12,abs(fract(x+2.*sin(d*50.+k*9.+seconds))-.5))*step(d,.010+.045*k*k)*top.a;
      col=mix(col,crustTint*.35,root*.7);
    }
    float a=smoothstep(thick+px,thick-px,d)*smoothstep(0.,px*2.,thick);
    vec3 tone=mix(crustTint*.75,crustTint*.40,smoothstep(0.,1.,d/max(thick,.001)))*(.7+.6*noise(p*vec2(70.,110.)));
    tone+=melt*waterGlowTint*waterGlow*.35*smoothstep(.45,1.,d/max(thick,.001));
    col=mix(col,tone,a);
    if(a>.5)id=.53;
  }
  if(rippleLight>0.){
    float steep=smoothstep(.06,.5,abs(slope0))+smoothstep(.1,.7,past.y);
    float glow=steep*exp(-d*21.);
    col+=rippleTint*rippleGlow*rippleLight*mix(glow*.5,glow*sparks(p*1.1+.02*noise(p*9.),px*1.1)*.6,rippleGrain);
  }
  // 水面の裏側。すぐ下は鏡のように明るい
  float skin=exp(-d*85.);
  col+=skin*reflectionLayer*mirrorStrength*mix(waterTint,skyHorizon,.45)*.42*(1.-flatLight)*(1.-crust);
  return vec4(col,id);
}

// 浮き球。円の中だけで傾きを作り、丸く見せる
vec4 paintBall(vec2 p,bool wet){
  vec2 q=(p-ball.xy)/R; float r=length(q),a=smoothstep(1.+px/R,1.-px/R,r);
  if(a<=0.)return vec4(0.);
  vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));
  float c=cos(ball.z),s=sin(ball.z); vec2 o=vec2(c*q.x+s*q.y,-s*q.x+c*q.y);
  // 帯を少し弓なりにすると、平らな円が球に見える
  float lat=o.y+.20*(1.-n.z)*sign(o.y)-.17*n.z+.10,w=1.5*px/R;
  float white=smoothstep(.27+w,.27-w,abs(lat)),rule=smoothstep(w,0.,abs(abs(lat)-.215)-.012);
  vec3 base=mix(vec3(.80,.055,.012),vec3(.88,.83,.72),white);
  base=mix(base,vec3(.03,.05,.09),rule*.85);
  vec3 L=normalize(vec3(.42,.72,.56)); float lit=max(0.,dot(n,L));
  vec3 dome=mix(skyHorizon,skyTop,.35)*ambient;
  vec3 soft=base*(dome*(.34+.52*n.y)+sunStrength*sunTint*1.25*lit+waterTint*.9*max(0.,-n.y));
  if(wet)soft+=base*(waterTint*1.5+.10*dome)*(1.1-.5*n.y);
  vec2 k=n.xy-vec2(.36,.52);
  float edge=pow(1.-n.z,3.);
  if(!wet){
    soft+=sunTint*sunStrength*(1.7*exp(-dot(k,k)*85.)+.22*exp(-dot(k,k)*9.))+dome*edge*.38;
    // 森の映り込みを、うっすら
    soft+=shoreAt(vec2(p.x+n.x*.35,H+.20+n.y*.16))*(.03+.20*edge)*smoothstep(-.5,.3,n.y);
  }
  vec3 cutTone=base*mix(.60,1.,step(.20,dot(n,normalize(vec3(.42,.8,.1)))));
  if(!wet)cutTone=mix(cutTone,vec3(1.),smoothstep(.13+w,.13-w,length((n.xy-vec2(.40,.52))*vec2(1.,1.25)))*.9);
  vec3 col=mix(soft,cutTone*mix(1.,min(1.,ambient),.6),flatLight);
  col+=base*waterGlow*waterGlowTint*(.95*max(0.,-n.y+.25)+.4*edge);
  return vec4(col,a);
}

void main(){
  vec2 p=toWorld(uv); px=texel;
  float h0=surfaceAt(p.x,0.),slope0=(surfaceAt(p.x+.006,0.)-surfaceAt(p.x-.006,0.))/.012;
  vec2 past=pastWave(p.x,0.);
  vec4 col=textureLod(backdrop,inFrame(p,skyFrame),0.);

  float under=smoothstep(-px,px,h0-p.y);
  if(under<1.&&p.y<H+.12){
    // 手前から奥へ進み、最初にこの画素の高さへ届いた水面を探す。手前の波が奥の波を隠す
    float lo=0.,hi=-1.,was=0.;
    for(int i=1;i<=22;i++){
      float v=float(i)/22.; v=v*(.55+.45*v);
      if(climb(p.x,v)>=p.y){hi=v;lo=was;break;}
      was=v;
    }
    if(hi>0.){
      for(int i=0;i<5;i++){float m=.5*(lo+hi);if(climb(p.x,m)>=p.y)hi=m;else lo=m;}
    }
    float top=climb(p.x,1.),on=max(smoothstep(-px,px,top-p.y),step(0.,hi));
    if(on>0.){
      vec4 s=paintSurface(p,hi>0.?.5*(lo+hi):1.);
      // 球のまわりは、落ちる影で少し暗い
      vec2 k=(p-ball.xy-vec2(-.012,-.03))/vec2(1.5,.75);
      s.rgb*=1.-.42*exp(-dot(k,k)/(R*R)*1.1)*step(ball.y-R,h0+.02)*(1.-flatLight*.5)*step(ball.y-R*.98,H);
      // 向こう岸のきわは、岸の影と濡れで締める
      s.rgb*=mix(1.,.62,smoothstep(.90,1.,s.a<.55?(p.y/H):0.)*(1.-flatLight)*(1.-causticGlow));
      col.rgb=mix(col.rgb,s.rgb,on); if(on>.5)col.a=s.a;
    }
  }
  vec4 b=paintBall(p,false);
  col.rgb=mix(col.rgb,b.rgb,b.a); if(b.a>.5)col.a=.75;

  if(under>0.){
    vec4 s=paintBody(p,h0,slope0,past);
    float d=max(0.,h0-p.y);
    vec2 bend=refractionLayer*refractionStrength*vec2(slope0*.05*exp(-d*8.)+.0045*sin(p.y*60.+seconds*2.)*microLayer,0.);
    // 水の中の像は、水面で少し横にずれて大きく見える
    vec2 q=ball.xy+(p-ball.xy-vec2(.003*refractionLayer,0.))/mix(1.,1.045,refractionLayer)+bend;
    b=paintBall(q,true);
    vec3 T=mix(vec3(1.),through(.03+d*.8),depthLayer),wet=b.rgb*T+waterTint*.7*(1.-T);
    float seen=mix(.16,1.,smoothstep(0.,.45,transmission))*mix(.35,1.,bedLayer);
    s.rgb=mix(s.rgb,wet,b.a*seen);
    if(b.a*seen>.5)s.a=.72;
    col.rgb=mix(col.rgb,s.rgb,under); if(under>.5)col.a=s.a;
  }
  // 手前の水際。泡のある所は厚く、ない所は細い光の線
  float gap=p.y-h0,cap=past.y*foamStrength*foamLayer;
  float rim=smoothstep(1.7*px,0.,abs(gap+.6*px));
  col.rgb+=rim*wavesLayer*mix(skyHorizon,vec3(1.),.3)*mix(.42,.0,flatLight)*min(1.,ambient)*(1.-crust*.8)*reflectionLayer;
  float thick=.0016*foamLine*2.+cap*.020*(.45+1.1*fbm3(vec2(p.x*34.,seconds*.7)));
  float froth=noise(p*vec2(170.,190.)+vec2(0.,seconds)),capMask=smoothstep(thick+px,thick-px,abs(gap+thick*.35))*step(.0012,thick);
  capMask*=mix(.55+.6*froth,1.,max(foamCut,flatLight));
  // 泡のすそ。断面の側へ、レースのように垂れる
  float hang=cap*1.15-(-gap)*15.-.85*fbm3(p*vec2(26.,30.)+vec2(0.,.35*seconds));
  capMask=max(capMask,under*mix(.55*smoothstep(0.,.5,hang),smoothstep(-fwidth(hang),fwidth(hang),hang),foamCut));
  col.rgb=mix(col.rgb,foamTint*(1.+foamGlow)*mix(.55+.45*min(1.4,sunStrength+ambient*.4),1.,flatLight),clamp(capMask,0.,1.)*foamLayer);
  if(capMask*foamLayer>.5)col.a=.66;

  // しぶき: ぼかした点を足し合わせ、濃さがしきい値を超えた所だけを水とみなす
  if(sprayLayer>0.){
    vec2 cell=1./vec2(textureSize(splash,0)); float m=texture(splash,uv).r;
    if(m>.02){
      cell*=1.5*max(1.,1./span.y);
      vec2 slope=vec2(texture(splash,uv+vec2(cell.x,0.)).r-texture(splash,uv-vec2(cell.x,0.)).r,
                      texture(splash,uv+vec2(0.,cell.y)).r-texture(splash,uv-vec2(0.,cell.y)).r);
      float w=clamp(.7*fwidth(m),.02,.4),a=smoothstep(.42-w,.42+w,m)*sprayLayer;
      // 濃い所ほど平らとみなして、粒の継ぎ目を隠す
      vec2 n=-slope*exp(-.55*m)*3.2; n/=sqrt(1.+dot(n,n));
      float thin=1.-smoothstep(.42,1.5,m);
      // 粒の中は、うしろの景色が上下さかさまに縮んで見える
      vec3 seen=shoreAt(vec2(p.x-n.x*.12,H+.10-n.y*.09));
      vec3 sky=mix(skyHorizon,vec3(1.),.25)*ambient;
      vec3 water=seen*mix(.80,.42,thin)+waterTint*.16+sky*.62*thin*smoothstep(-.4,.9,n.y)
        +sunTint*sunStrength*(3.2*pow(clamp(dot(n,normalize(vec2(.5,.86))),0.,1.),7.)*smoothstep(.45,.8,m)+.05);
      vec3 paint=sprayTint*(1.+sprayGlow*(1.-.75*thin))*mix(1.,.86+.14*step(-.2,n.y),flatLight);
      // 真ん中は透けて、ふちほど濃く見える
      col.rgb=mix(col.rgb,mix(water,paint,sprayFlat),a*mix(mix(.62,.95,thin),1.,sprayFlat));
      col.rgb+=sprayTint*(.05+.35*sprayGlow)*smoothstep(.02,.42,m)*(1.-a)*sprayLayer*(1.-flatLight)*mix(.6,1.,sprayFlat);
      if(a>.5)col.a=.90;
    }
  }
  color=vec4(max(col.rgb,0.),col.a);
}`;

// しぶきの 1 粒。進む向きへ引きのばした、ふちのぼけた点
export const dropVertex = `
layout(location=0) in vec4 drop;  // x y、速さ x y
layout(location=1) in float size;
out vec2 q;
${commonGLSL}
void main(){
  q=vec2(float(gl_VertexID%2),float(gl_VertexID/2))*2.-1.;
  float v=length(drop.zw); vec2 along=v>.01?drop.zw/v:vec2(0.,1.);
  float r=size*spraySize*2.05,stretch=1.+min(1.7,v*1.05)*(1.-.75*step(1.5,spraySize));
  vec2 p=drop.xy+along*q.y*r*stretch+vec2(along.y,-along.x)*q.x*r;
  gl_Position=vec4(toUv(p)*2.-1.,0.,1.);
}`;
export const dropFragment = `
in vec2 q; out vec4 color;
void main(){float k=max(0.,1.-dot(q,q));color=vec4(k*k*1.25,0.,0.,1.);}`;

// 泡と、空気中を舞うもの
export const speckVertex = `
layout(location=0) in vec4 speck; // x y、半径、種類（0 泡 / 1 舞うもの）
layout(location=1) in float seed;
out vec2 q; flat out float kind; flat out float glow; out vec2 at;
${commonGLSL}
void main(){
  q=vec2(float(gl_VertexID%2),float(gl_VertexID/2))*2.-1.; kind=speck.w; glow=1.;
  vec2 p=speck.xy; float r=speck.z*1.25;
  if(kind>.5){
    // 位置は時刻だけで決まるので、CPU では何も覚えない
    float k=seed,near=.35+1.1*fract(k*7.31),y=fract(k*3.77+seconds*moteRise*.075*near),x=fract(k*13.13+seconds*.004*near);
    vec2 wander=vec2(sin(seconds*(.35+.5*fract(k*5.1))+k*40.),cos(seconds*(.3+.4*fract(k*9.7))+k*70.))*(.012+.03*step(abs(moteRise),.01));
    p=vec2(view.x+(x-.5)*(span.x+.2),H-.02+y*.46)+wander;
    r=.0032*moteSize*near*step(fract(k*17.7),motes)*3.2;
    float blink=step(abs(moteRise),.01);
    glow=mix(1.,pow(.5+.5*sin(seconds*(.7+fract(k*3.3))+k*90.),3.),blink)*smoothstep(0.,.06,y)*smoothstep(1.,.75,y);
  }
  at=p; gl_Position=vec4(toUv(p+q*r)*2.-1.,0.,1.);
}`;
export const speckFragment = `
in vec2 q; flat in float kind; flat in float glow; in vec2 at; out vec4 color;
${commonGLSL}
void main(){
  float r=length(q); if(r>1.)discard;
  if(kind>.5){
    float core=smoothstep(.36,.22,r),halo=pow(1.-r,2.5);
    // アルファ 0 で出すと足し算に、1 で出すと上塗りになる
    float a=mix(core,.0,min(1.,moteGlow))*glow*.9;
    vec3 tone=moteTint*(core*(.9+moteGlow*.8)+halo*.30*moteGlow)*glow;
    color=vec4(mix(moteTint*a,tone,min(1.,moteGlow)),a);
    return;
  }
  float w=1.5*fwidth(r),ring=smoothstep(.82+w,.82,r)*smoothstep(.50,.80,r);
  float spot=smoothstep(.26,.10,length(q-vec2(-.30,.36))),low=smoothstep(.30,.1,length(q-vec2(.26,-.34)))*.4;
  vec3 tone=mix(mix(waterTint*1.6+.10*skyHorizon,skyHorizon,.55)*min(1.,.35+ambient*.6),foamTint,flatLight);
  tone=mix(tone,sprayTint*(.8+sprayGlow),step(.05,sprayGlow)*sprayFlat);
  float a=(ring*.72+spot+low+.06*step(r,.82))*bubbles*sprayLayer*exp(-max(0.,-at.y)*absorb*.9);
  color=vec4(tone*a,a*.8);
}`;
