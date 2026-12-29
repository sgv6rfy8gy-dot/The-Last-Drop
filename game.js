{
// ---------- Constants ----------
const $ = id => document.getElementById(id), W3 = s => [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16) / 255);
const HEX = ['#e0142c', '#1546ea', '#ffa200', '#07a04c', '#7d22d6', '#ff6db4', '#2bcdee', '#f1e6d2'], NAME = ['red', 'blue', 'amber', 'green', 'violet', 'pink', 'cyan', 'cream'], COL = HEX.map(W3);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const PROF = [0, 0, 0, 0, 206, 206, 206, 206, 206, 206, 206, 206, 206, 206, 206, 206, 206, 206, 206, 210, 217, 227, 238, 248, 255, 258, 261, 263, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 264, 263, 262, 260, 256, 252, 246, 238, 228, 214, 197, 173, 138, 53, 0, 0, 0, 0, 0];                       // inner half-width of the photographed jar, one entry per 12 photo px
const CY = 840, TOP = 257;                 // local jar units are photo pixels, origin at the jar's middle
const LIP = [205, -520], MOUTH = -535, BASE = 545;
const inner = y => { const f = (y + CY - TOP) / 12, i = Math.floor(f); return i < 0 || i >= PROF.length - 1 ? 0 : PROF[i] + (PROF[i + 1] - PROF[i]) * (f - i); };

// ---------- Liquid volume: level heights stay exact at any tilt ----------
const PTS = []; { let i = 1; const hal = (n, b) => { let f = 1, r = 0; while (n) { f /= b; r += f * (n % b); n = n / b | 0; } return r; };
  while (PTS.length < 2600) { const x = hal(i, 2) * 560 - 280, y = hal(i++, 3) * 1130 - 580; if (Math.abs(x) < inner(y)) PTS.push([x, y]); } }
const UNIT = PTS.filter(p => p[1] > -262).length / 4;
const upOf = a => [-Math.sin(a), -Math.cos(a)];
const BINS = 160, hist = new Float32Array(BINS);
function levels(a, vols) {
  const u = upOf(a), R = 620; hist.fill(0);
  for (const p of PTS) hist[((p[0] * u[0] + p[1] * u[1]) + R) / (2 * R) * BINS | 0]++;
  const out = []; let b = 0, acc = 0, sum = 0;
  for (const v of vols) { sum += v * UNIT; while (b < BINS && acc + hist[b] < sum) acc += hist[b++]; out.push(((b + (hist[b] ? (sum - acc) / hist[b] : 0)) / BINS) * 2 * R - R); }
  return out;
}
function span(a, h) {                       // where a level line meets the glass
  const u = upOf(a), t = [-u[1], u[0]]; let lo = 1e9, hi = -1e9;
  for (let k = -640; k <= 640; k += 8) { const x = u[0] * h + t[0] * k, y = u[1] * h + t[1] * k; if (Math.abs(x) < inner(y)) { if (k < lo) lo = k; if (k > hi) hi = k; } }
  return hi < lo ? [0, 1] : [(lo + hi) / 2, (hi - lo) / 2 + 4];
}
const LIPV = []; for (let d = 0; d <= 125; d += 5) { const a = d * Math.PI / 180, u = upOf(a), h = LIP[0] * u[0] + LIP[1] * u[1]; LIPV.push([a, PTS.filter(p => p[0] * u[0] + p[1] * u[1] < h).length / UNIT]); }
function tiltFor(v) { for (let i = 1; i < LIPV.length; i++) if (LIPV[i][1] <= v) { const [a0, v0] = LIPV[i - 1], [a1, v1] = LIPV[i]; return a0 + (a1 - a0) * (v0 - v) / (v0 - v1 || 1); } return LIPV[LIPV.length - 1][0]; }

// ---------- WebGL ----------
const cv = $('gl'), gl = cv.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false });
if (!gl) $('ttl').textContent = 'The Last Drop', $('msg').innerHTML = '<p>This game draws its glass with WebGL 2, which this browser has turned off.</p>';
const VS = `#version 300 es
in vec2 a;uniform vec4 box;uniform vec2 pos,view;uniform float rot,sc,sy;out vec2 p;out vec2 suv;
void main(){p=mix(box.xy,box.zw,a);vec2 q=p*sc*vec2(1.,sy);float c=cos(rot),s=sin(rot);vec2 w=pos+vec2(q.x*c-q.y*s,q.x*s+q.y*c);suv=w/view;gl_Position=vec4(suv*vec2(2,-2)+vec2(-1,1),0,1);}`;
const H = `#version 300 es
precision highp float;in vec2 p;in vec2 suv;out vec4 o;uniform sampler2D bg,atlas,tex;uniform float time;
float hash(vec2 q){return fract(sin(dot(q,vec2(12.98,78.23)))*43758.5);}`;
const FS = {
bg: H + `uniform sampler2D still,pool;uniform vec2 px;uniform vec4 water;uniform float frame;            // water: top, height, end, picture scale
vec3 cell(float f,vec2 u){f=mod(f,36.);vec2 c=vec2(mod(f,6.),floor(f/6.));u=clamp(u,vec2(.004),vec2(.996));return textureLod(pool,(c+u)/6.,0.).rgb;}
vec3 wave(vec2 u){float f=floor(frame);return mix(cell(f,u),cell(f+1.,u),frame-f);}
void main(){vec2 uv=p/px;vec3 c=texture(still,uv).rgb;
 if(p.y>water.x&&p.y<water.z){float v=(p.y-water.x)/water.y,hgt=min(water.y,225.),vv=(p.y-water.x)/hgt;float w=max(hgt*1.375,150.);
  float big=smoothstep(120.,230.,water.y);float t=frame*.17453;                                                       // one turn per sprite loop
  vec2 a=vec2(p.x/w,vv);if(a.y>1.)a.y=.4+abs(mod(a.y-1.,1.2)-.6);a.y=clamp(a.y,0.,1.);
  float n=a.x,x0=mod(n,.72);vec3 s1=wave(vec2(x0,a.y));vec3 s2=wave(vec2(min(x0+.72,1.),a.y));s1=mix(s2,s1,smoothstep(0.,.28,x0));                 // neighbours melt together: no seam, no mirror image
  float l=dot(s1,vec3(.3,.59,.11));float amp=mix(2.,7.,min(v*1.4,1.));
  vec2 off=vec2(sin(p.y*.11+t*2.)+.6*sin(p.x*.045-t*3.+p.y*.05),.7*sin(p.x*.06+t*2.)+.5*sin(p.y*.09-t*3.))*amp*.5;off+=vec2((l-.32)*9.,(l-.32)*14.)*smoothstep(0.,.12,v)*mix(1.,.45,big);
  vec3 r=texture(still,(p+off)/px).rgb;float k=smoothstep(.1,.5,v)*mix(.94,.3,big);vec3 g=mix(r,s1*1.12,mix(.32*(1.-big),k,smoothstep(.05,.45,v)));g+=max(s1-.42,0.)*.35*big;
  c=mix(c,g,smoothstep(0.,2.5,p.y-water.x));}
 vec2 q=uv-.5;c*=1.-dot(q,q)*.3;c+=(hash(gl_FragCoord.xy)-.5)/255.;o=vec4(c,1);}`,
copy: H + `void main(){o=vec4(texture(bg,suv).rgb,1.);}`,
shadow: H + `uniform vec3 tint;uniform float amt,dir,lift,clipy,edgey;
void main(){if(p.y>clipy)discard;float up=1.-lift;
 vec2 q=p/vec2(296.,30.);float ao=smoothstep(1.35,.45,length(q))*.62*up;                       // tight contact occlusion
 q=(p-vec2(0.,6.))/vec2(430.,82.);ao=1.-(1.-ao)*(1.-.34*exp(-dot(q,q)*1.7)*up);                  // wide ambient occlusion
 float t=clamp((p.y+8.)/330.,0.,1.);float w=236.*(1.+.18*t);float soft=22.+210.*t+260.*lift;       // cast shadow: penumbra opens with distance
 float c=smoothstep(w+soft,w-soft*.7,abs(p.x-dir*(t*330.+lift*120.)))*smoothstep(-26.,24.,p.y)*(1.-smoothstep(.25,1.,t))*(.5-.3*lift);
 c*=p.y>edgey?.72:1.;float a=1.-(1.-ao)*(1.-c);
 vec2 g=(p-vec2(dir*70.,34.))/vec2(330.,60.);float b=exp(-dot(g,g)*2.6);float ring=exp(-pow(length((p-vec2(dir*80.,38.))/vec2(205.,28.))-1.,2.)*9.);
 o=vec4(tint*(b*.42+ring*.34+c*.3)*amt*up,a);}`,
occ: H + `uniform vec2 up;uniform float hh[5];uniform vec3 col[4];uniform int n;                    // how much light a bottle lets through, and what colour
void main(){vec2 u=(p-vec2(-303.,-583.))/vec2(606.,1165.);float m=texture(atlas,vec2((clamp(u.x,.004,.996)+2.)*.25,u.y)).r;float cav=texture(atlas,vec2((clamp(u.x,.004,.996)+3.)*.25,u.y)).r;
 vec3 t=vec3(mix(.42,.8,cav));float h=dot(p,up);if(cav>.5)for(int i=n-1;i>=0;i--)if(h<hh[i+1])t=col[i]*.62+.03;o=vec4(mix(vec3(1.),t,m),1.);}`,
flat: H + `uniform vec3 tint;void main(){o=vec4(tint,1.);}`,
rays: H + `uniform sampler2D src;uniform vec2 px;uniform vec3 sun;uniform float unit;
void main(){vec2 w=suv*px,d=sun.xy-w;float L=length(d);const int N=26;vec3 a=vec3(0.);float st=L/float(N);float j=hash(floor(gl_FragCoord.xy))*.9;
 for(int i=0;i<N;i++){float s=(float(i)+j)*st;vec2 q=(w+d/max(L,1.)*s)/px;a-=log(max(textureLod(src,vec2(q.x,1.-q.y),clamp(log2(1.+s*sun.z/max(L,1.)*.22),0.,3.5)).rgb,.03))*st;}
 vec3 T=exp(-a/unit);float an=atan(d.y,d.x);
 float beam=.72+.34*sin(an*7.+1.2)*sin(an*4.3+.4)+.12*sin(an*17.+2.);                             // broken by the haze, fixed in place
 float f=exp(-L/(sun.z*8.))*smoothstep(sun.z*1.2,sun.z*4.,L);o=vec4(T*vec3(1.,.8,.47)*f*max(beam,0.),1.);}`,
add: H + `uniform sampler2D src;uniform float amt;void main(){vec3 c=texture(src,vec2(suv.x,1.-suv.y)).rgb*amt;o=vec4(c+(hash(gl_FragCoord.xy)-.5)/255.,1.);}`,
blur: H + `uniform sampler2D src;uniform vec2 px,c0,c1;uniform float dr;                               // open shutter: average the object along its path
void main(){vec4 a=vec4(0.);vec2 w=suv*px;for(int i=0;i<9;i++){float f=float(i)/8.;float k=cos(dr*f),s=sin(dr*f);vec2 q=w-mix(c1,c0,f);vec2 u=(c1+vec2(q.x*k-q.y*s,q.x*s+q.y*k))/px;a+=texture(src,vec2(u.x,1.-u.y));}if(a.a<.01)discard;o=a/9.;}`,
blob: H + `uniform vec3 tint;uniform float mode,len;
void main(){float nx,al;float y=p.y;
 if(mode<.5){float w=.78+.14*sin(y*.035-time*34.)+.07*sin(y*.09-time*51.);w*=1.-.22*clamp(y/len,0.,1.);nx=p.x/(30.*w);al=smoothstep(1.,.86,abs(nx))*smoothstep(0.,14.,y)*smoothstep(len,len-10.,y);}
 else{float t=clamp((y+70.)/110.,0.,1.);float w=y<8.?40.*pow(t,1.25)/.62:sqrt(max(0.,1.-pow((y-8.)/42.,2.)))*50.;w=min(w,50.);nx=p.x/max(w,1.);al=smoothstep(1.02,.9,abs(nx))*step(-70.,y)*step(y,50.);}
 if(al<.01)discard;float d=sqrt(max(0.,1.-nx*nx));
 vec3 r=texture(bg,suv+vec2(-nx*.05,0.)).rgb;
 vec3 c=tint*(.3+.62*d)+tint*r*.15+tint*exp(-pow(nx-.4,2.)*9.)*.25;
 float s=exp(-pow(nx+.5,2.)*60.)+.35*exp(-pow(nx-.72,2.)*90.);
 o=vec4(mix(c,vec3(1),clamp(s*.85,0.,1.))*al,al);}`,
drop: H + `uniform sampler2D img;uniform vec4 box;uniform vec3 tint;uniform float halo;                 // the neutral glass drop, dyed to any liquid colour
void main(){vec2 u=(p-box.xy)/(box.zw-box.xy);vec4 t=texture(img,u);vec3 n=t.rgb/max(t.a,.004);float L=dot(n,vec3(.3,.59,.11));
 vec3 b=tint;vec3 c=mix(b*b*.16,b*1.04,pow(smoothstep(.1,.84,L),1.3));                      // dark rim to full colour
 c=mix(c,vec3(1.,.985,.96),pow(smoothstep(.87,1.,L),1.3)*.82);                                 // highlights stay white
 c+=(n-L)*.75;                                                                               // rainbow glints survive the dye
 vec3 r=texture(bg,suv+vec2(-(u.x-.5)*.16,-(u.y-.6)*.12)).rgb;c=mix(c,c*(.55+r*.75),.35);      // a little of the scene, upside down
 float sh=textureLod(img,u-vec2(0.,.012),4.2).a*halo*(1.-t.a);
 o=vec4(max(c,0.)*t.a,t.a)+vec4(vec3(.02,.09,.12)*sh,sh);}`,
tex: H + `uniform vec4 box;uniform float flash;
void main(){vec4 c=texture(tex,(p-box.xy)/(box.zw-box.xy));o=vec4(mix(c.rgb,vec3(c.a),flash),c.a);}`,
jar: H + `uniform vec2 up,lv[5],px;uniform float hh[5];uniform vec3 col[4];uniform int n;uniform float flash,pick,fade,rip;
float k0(float y){return smoothstep(560.,585.,y);}
vec4 at(float i){vec2 u=(p-vec2(-303.,-583.))/vec2(606.,1165.);return texture(atlas,vec2((clamp(u.x,.004,.996)+i)*.25,u.y));}
vec3 shade,back;float nx,d,body,fw,gEdge;
// colour of the liquid at one point; the fourth value is 1 inside it, 0 outside
vec4 liquid(vec2 p){
 vec2 tn=vec2(-up.y,up.x);float h=dot(p,up),t=dot(p,tn);int L=-1;float seam=9.;float line=0.,surf=0.,deep=0.;
 for(int i=0;i<n;i++){float q=(t-lv[i+1].x)/lv[i+1].y;float e=lv[i+1].y*.105;float arc=sqrt(max(0.,1.-q*q));
  float bot=hh[i]-(i==0?9e3:lv[i].y*.105*sqrt(max(0.,1.-pow((t-lv[i].x)/lv[i].y,2.))));
  float front=hh[i+1]-e*arc;float tol=fw*(1.6+7.*smoothstep(.8,1.,abs(q)));if(i>0&&abs(h-bot)<tol)gEdge=1.;if(i==n-1&&(abs(h-front)<tol||abs(h-hh[i+1]-e*arc)<tol))gEdge=1.;
  if(h>=bot&&h<front){L=i;seam=9.;deep=(front-h);line=max(line,exp(-deep*.13));}
  if(i==n-1&&h>=front&&h<hh[i+1]+e*arc){L=i;surf=1.;float r=(h-hh[i+1])/e;deep=length(vec2(q,r));}}
 if(L<0)return vec4(0.);vec3 b=col[L];vec3 m;
  if(surf>.5){m=mix(b*.82,vec3(1.,.95,.88),.2)+vec3(.22)*smoothstep(.82,.99,deep)-b*.35*smoothstep(.95,.55,deep)*.5;
   m+=(b*.3+.07)*(sin(deep*13.-time*22.)+.5*sin(deep*21.-time*31.+t*.02))*rip*smoothstep(1.,.2,deep);              // rings running across the surface
   m+=vec3(1.,.95,.8)*.35*smoothstep(.55,0.,length(vec2((t-lv[L+1].x)/lv[L+1].y+.25,(h-hh[L+1])/(lv[L+1].y*.105)-.15)));}
  else{
   vec3 dk=pow(b,vec3(1.45));float low=smoothstep(-250.,540.,p.y);
   m=mix(dk*.16,mix(dk*.86,b*.9,.6),smoothstep(.12,.95,d));
   m*=1.06-.27*low;                                             // deeper toward the base
   m+=mix(b,vec3(1.,.9,.7),.14)*exp(-pow(nx-.5,2.)*11.)*(.2+.22*low)*body; // sun focused through the liquid
   m+=b*(back*back)*.30*d;                                      // sunset glowing through
   m-=b*.16*exp(-pow(nx+.2,2.)*9.);
   m+=vec3(1.,.93,.8)*line*.34*d; m-=b*exp(-pow(deep-34.,2.)*.004)*.10;
   vec2 bq=vec2(p.x,p.y+time*(24.+90.*rip))/26.,bc=floor(bq);float bh=hash(bc);vec2 bo=fract(bq)-.5-vec2(hash(bc+3.)-.5,hash(bc+7.)-.5)*.5;float br=.07+.13*hash(bc+11.);float bl=length(bo)/br;
   if(bh>.975-.16*rip&&bl<1.){m+=(b*.35+.1)*smoothstep(.55,1.,bl)*d+vec3(.8)*smoothstep(.35,.1,length(bo/br+.4))*d;}   // round rising bubbles
   m*=1.+.10*sin(p.y*.012+nx*2.);}
  m*=mix(vec3(1.),shade,.72);
 return vec4(m,1.);}
void main(){float mask=at(2.).r;if(mask<.01)discard;
 vec3 photo=at(0.).rgb;float lum=dot(photo,vec3(.3,.59,.11));float hi=at(1.).r;float cav=at(3.).r;
 float bw=mix(232.,283.,smoothstep(-385.,-255.,p.y));nx=clamp(p.x/bw,-1.,1.);d=sqrt(1.-nx*nx);
 body=smoothstep(-330.,-250.,p.y)*smoothstep(525.,450.,p.y);
 // empty glass: bends the painting behind it, darkens at the walls, keeps the photo's own fringes
 vec2 off=vec2(-nx*pow(abs(nx),2.5)*.09,(1.-lum)*.03)+(photo.rg-lum)*.12;
 back=texture(bg,suv+off).rgb;
 shade=pow(photo/.93,vec3(1.35));
 vec3 g=back*shade*vec3(.95,1.,.985);
 float ga=clamp(.16+pow(abs(nx),3.5)*.7+(1.-lum)*1.5,0.,1.);
 vec3 c=g;float al=ga;
 // liquid
 fw=max(fwidth(p.y),.001);gEdge=0.;vec2 ax=dFdx(p),ay=dFdy(p);vec4 lq=liquid(p);
 if(gEdge>.5)lq=(liquid(p+ax*.125+ay*.375)+liquid(p-ax*.375+ay*.125)+liquid(p-ax*.125-ay*.375)+liquid(p+ax*.375-ay*.125))*.25;   // four samples where a surface crosses the pixel
 if(lq.a>0.){vec3 m=lq.rgb/lq.a;
  float k=smoothstep(.25,.75,cav);k*=lq.a;c=mix(c,m,k);al=mix(al,.985,k);}
 // ambient occlusion: the foot of the bottle, the shoulder under the threads, the walls
 float oc=1.-.42*smoothstep(400.,575.,p.y)*(1.-.5*k0(p.y))-.16*smoothstep(-300.,-392.,p.y)*smoothstep(-470.,-392.,p.y)-.14*smoothstep(.7,1.,abs(nx))*body;c*=oc;
 // reflections on the outside of the glass
 float w=smoothstep(.055,.03,abs(nx+.66))*smoothstep(-255.,-215.,p.y)*smoothstep(420.,330.,p.y)*(.8+.2*step(.012,abs(fract(p.y/260.)-.5)));
 float w2=smoothstep(.02,.006,abs(nx-.83))*smoothstep(-230.,-120.,p.y)*smoothstep(440.,250.,p.y);
 float sp=hi*.62+w*.5+w2*.42;
 vec3 sc=vec3(1.,.97,.92);
 vec3 pre=c*al*(1.-min(sp,1.)*.8)+sc*min(sp,1.)*.8;al=max(al,sp*.8);
 float rim=smoothstep(.8,1.,abs(nx));pre+=vec3(1.,.83,.36)*pick*(rim*.7+.06);
 pre=mix(pre,vec3(1.),flash);al=mix(al,1.,max(flash,pick*rim*.5));
 o=vec4(pre,al)*mask*fade;}`
};
// Splashes: droplets are laid into a height field, so they fuse into strands and pull apart, then lit as one body of liquid
FS.field = `#version 300 es
precision highp float;in vec2 q;in vec3 c;out vec4 o;void main(){float d=dot(q,q);if(d>1.)discard;float w=(1.-d)*(1.-d);o=vec4(c*w,w);}`;
FS.fluid = H + `uniform sampler2D fld;uniform vec2 texel;
void main(){vec2 u=vec2(suv.x,1.-suv.y);vec4 f=texture(fld,u);float a=f.a;float cov=smoothstep(.2,.34,a);if(cov<.01)discard;
 vec3 b=f.rgb/a;vec2 g=vec2(texture(fld,u+vec2(texel.x,0.)).a-texture(fld,u-vec2(texel.x,0.)).a,texture(fld,u-vec2(0.,texel.y)).a-texture(fld,u+vec2(0.,texel.y)).a);
 float e=clamp(sqrt(max(0.,1.-sqrt(min(a,1.)))/.45),0.,1.);vec2 dir=length(g)>1e-5?-normalize(g):vec2(0.);vec3 n=vec3(dir*e,sqrt(max(0.,1.-e*e)));
 vec3 back=texture(bg,suv-n.xy*vec2(.075,.06)).rgb;                        // each drop shows the sunset upside down
 vec3 m=back*mix(b,vec3(1.),.10)*.72+b*(.2+.34*n.z);
 m+=mix(b,vec3(1.,.92,.75),.25)*.95*pow(max(dot(n,normalize(vec3(.42,.66,.5))),0.),7.); // light focused on the far side
 m*=mix(.42,1.,smoothstep(1.,.66,e));
 m+=vec3(1.,.96,.88)*.5*pow(e,5.)*smoothstep(.1,-.8,n.y);                   // sky on the upper rim
 float s=pow(max(dot(n,normalize(vec3(-.42,-.6,.68))),0.),90.)*1.35+pow(max(dot(n,normalize(vec3(.5,-.35,.79))),0.),260.)*.6;
 o=vec4(m+s,1.)*cov*.98;}`;
const P = {};
const VSI = `#version 300 es
in vec2 a;in vec4 i0,i1;uniform vec2 view;out vec2 q;out vec3 c;
void main(){q=a*2.-1.;vec2 e=q*i0.z*vec2(i0.w,1./sqrt(i0.w));float s=sin(i1.w),k=cos(i1.w);vec2 w=i0.xy+vec2(e.x*k-e.y*s,e.x*s+e.y*k);c=i1.rgb;gl_Position=vec4(w/view*vec2(2,-2)+vec2(-1,1),0,1);}`;
const MAXP = 520, INST = new Float32Array(MAXP * 8); let fld = null;
function prog(name) {
  const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(name + ' ' + gl.getShaderInfoLog(x)); return x; };
  const g = gl.createProgram(); gl.attachShader(g, mk(gl.VERTEX_SHADER, name === 'field' ? VSI : VS)); gl.attachShader(g, mk(gl.FRAGMENT_SHADER, FS[name])); gl.bindAttribLocation(g, 0, 'a'); if (name === 'field') { gl.bindAttribLocation(g, 1, 'i0'); gl.bindAttribLocation(g, 2, 'i1'); } gl.linkProgram(g);
  const u = {}; for (let i = 0; i < gl.getProgramParameter(g, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(g, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(g, n); }
  P[name] = { g, u };
}
const texs = {};
function upload(name, src, mip) {
  const t = texs[name] = texs[name] || gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + ['bg', 'atlas', 'tex', '', '', '', '', 'still', 'pool', 'drop'].indexOf(name)); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, name === 'tex' || name === 'drop'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
}
function initGL() {
  for (const k in texs) delete texs[k]; for (const k in tg) delete tg[k];
  Object.keys(FS).forEach(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const qb = gl.getParameter(gl.ARRAY_BUFFER_BINDING), va = gl.createVertexArray(), ib = gl.createBuffer(); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(va); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, INST.byteLength, gl.DYNAMIC_DRAW);
  for (const k of [1, 2]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, (k - 1) * 16); gl.vertexAttribDivisor(k, 1); } gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  fld = { va, ib, half: !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')), tex: gl.createTexture(), fb: gl.createFramebuffer(), w: 0, h: 0 };
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}
function quad(name, box, x, y, sc, rot, sy, set) {
  const { g, u } = P[name]; gl.useProgram(g); gl.uniform4f(u.box, ...box); gl.uniform2f(u.pos, x, y); gl.uniform2f(u.view, VW, VH); gl.uniform1f(u.rot, rot); gl.uniform1f(u.sc, sc); gl.uniform1f(u.sy, sy);
  if (u.time) gl.uniform1f(u.time, clock); if (u.bg) gl.uniform1i(u.bg, 0); if (u.atlas) gl.uniform1i(u.atlas, 1); if (u.tex) gl.uniform1i(u.tex, 2); if (u.px) gl.uniform2f(u.px, VW, VH);
  if (set) set(u); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function sizeField(d) {
  fld.w = Math.ceil(VW * d); fld.h = Math.ceil(VH * d); fld.d = d; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, fld.tex);
  const mk = half => { gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA8, fld.w, fld.h, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fld.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fld.tex, 0); return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; };
  if (!mk(fld.half)) mk(false); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
// Offscreen targets for light shafts (unit 4: what blocks the sun, unit 5: the shafts) and motion blur (unit 6: one moving object)
const tg = {}; let SUN = [0, 0, 50], fancy = true, vdt = .016;
function target(name, unit, w, h, mip) {
  const t = tg[name] = tg[name] && !tg[name].lost ? tg[name] : { tex: gl.createTexture(), fb: gl.createFramebuffer(), unit }; t.w = w; t.h = h; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function into(t) { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : cv.width, t ? t.h : cv.height); }
function shafts() {
  const m = tg.mask, a = tg.rays; into(m); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
  const t = ledgeOf(); const empty = poster(); if (!empty) for (const y of bases.slice(0, -1)) quad('flat', [0, y - t.top * .7, VW, y + t.lip + t.wood], 0, 0, 1, 0, 1, u => gl.uniform3f(u.tint, .6, .52, .45));
  if (!empty) for (const j of jars) if (j.fade > 0 && j.liq) quad('occ', [-303, -583, 303, 582], j.x + j.dx, j.y + j.dy - j.lift, SC, j.rot, j.sy, u => { gl.uniform2f(u.up, ...j.liq.up); gl.uniform1fv(u.hh, j.liq.hh); gl.uniform3fv(u.col, j.liq.col); gl.uniform1i(u.n, j.liq.n); });
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.generateMipmap(gl.TEXTURE_2D);
  into(a); gl.disable(gl.BLEND); quad('rays', [0, 0, VW, VH], 0, 0, 1, 0, 1, u => { gl.uniform1i(u.src, 4); gl.uniform3f(u.sun, ...SUN); gl.uniform1f(u.unit, SC * 420); }); gl.enable(gl.BLEND);
  into(null); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); quad('add', [0, 0, VW, VH], 0, 0, 1, 0, 1, u => { gl.uniform1i(u.src, 5); gl.uniform1f(u.amt, empty ? .2 : .44); }); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}
// draw something that moved from (x0,y0,r0): sharp when slow, smeared along its path when fast
function smear(o, x, y, rot, R, paintIt) {
  const px = o.mx ?? x, py = o.my ?? y, pr = o.mr ?? rot; o.mx = x; o.my = y; o.mr = rot; const k = vdt > 0 ? .008 / vdt : 0; let dx = (x - px) * k, dy = (y - py) * k, dr = (rot - pr) * k; const len = Math.hypot(dx, dy) + Math.abs(dr) * R * .5;
  if (calm || !fancy || len < 1.6 || Math.hypot(x - px, y - py) > VH * .35) return paintIt(); const q = Math.min(1, 46 / Math.max(1, Math.hypot(dx, dy))); dx *= q; dy *= q; dr = Math.max(-.16, Math.min(.16, dr));
  const m = R + Math.hypot(dx, dy) + 4, x0 = Math.max(0, x - m), x1 = Math.min(VW, x + m), y0 = Math.max(0, y - m), y1 = Math.min(VH, y + m); if (x1 <= x0 || y1 <= y0) return; const t = tg.move, d = t.w / VW;
  into(t); gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(x0 * d), Math.floor((VH - y1) * d), Math.ceil((x1 - x0) * d) + 1, Math.ceil((y1 - y0) * d) + 1); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); paintIt(); gl.disable(gl.SCISSOR_TEST); into(null);
  quad('blur', [x0, y0, x1, y1], 0, 0, 1, 0, 1, u => { gl.uniform1i(u.src, 6); gl.uniform2f(u.c1, x, y); gl.uniform2f(u.c0, x - dx, y - dy); gl.uniform1f(u.dr, dr); });
}
function drawFluid() {
  let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of parts) { if (p.t < 0 || n >= MAXP) continue; const sp = Math.hypot(p.vx, p.vy), st = p.stuck ? 1.25 : 1 + Math.min(1.7, sp / (680 * Math.sqrt(SC / .2))), R = p.r * p.k * 1.5, c = COL[p.c], o = n++ * 8; INST[o] = p.x; INST[o + 1] = p.y; INST[o + 2] = R; INST[o + 3] = st; INST[o + 4] = c[0]; INST[o + 5] = c[1]; INST[o + 6] = c[2]; INST[o + 7] = Math.atan2(p.vy, p.vx || .01); const m = R * st + 2; x0 = Math.min(x0, p.x - m); x1 = Math.max(x1, p.x + m); y0 = Math.min(y0, p.y - m); y1 = Math.max(y1, p.y + m); }
  if (!n) return; x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(VW, x1); y1 = Math.min(VH, y1); if (x1 <= x0 || y1 <= y0) return;
  const { g, u } = P.field, d = fld.d; gl.bindFramebuffer(gl.FRAMEBUFFER, fld.fb); gl.viewport(0, 0, fld.w, fld.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(x0 * d) - 2, Math.floor((VH - y1) * d) - 2, Math.ceil((x1 - x0) * d) + 5, Math.ceil((y1 - y0) * d) + 5); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(g); gl.uniform2f(u.view, VW, VH); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(fld.va); gl.bindBuffer(gl.ARRAY_BUFFER, fld.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, INST, 0, n * 8); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, cv.width, cv.height); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  quad('fluid', [x0, y0, x1, y1], 0, 0, 1, 0, 1, U => { gl.uniform1i(U.fld, 3); gl.uniform2f(U.texel, 1 / fld.w, 1 / fld.h); });
}
// Jar lid: gold screw band painted once
function lidCanvas() {
  const c = document.createElement('canvas'); c.width = 520; c.height = 190; const x = c.getContext('2d');
  const m = x.createLinearGradient(8, 0, 512, 0); [[0, '#4a2c08'], [.07, '#b27a20'], [.16, '#fff0b8'], [.24, '#e0aa3c'], [.45, '#a86d18'], [.62, '#f1c65c'], [.74, '#fff7d6'], [.82, '#c98f2a'], [.95, '#6b430d'], [1, '#2f1a04']].forEach(s => m.addColorStop(...s));
  x.fillStyle = m; x.beginPath(); x.moveTo(8, 38); x.lineTo(8, 158); x.quadraticCurveTo(260, 200, 512, 158); x.lineTo(512, 38); x.fill();
  for (let i = 0; i < 46; i++) { const a = Math.PI * (i + .5) / 46, px = 260 - Math.cos(a) * 250, w = Math.sin(a) * 5 + .8, dy = Math.sin(a) * 14; x.fillStyle = '#3a200455'; x.fillRect(px, 62 + dy, w * .5, 84); x.fillStyle = '#fff6cf66'; x.fillRect(px + w * .5, 62 + dy, w * .4, 84); }
  x.strokeStyle = '#3a200466'; x.lineWidth = 3; x.beginPath(); x.ellipse(260, 146, 251, 26, 0, 0, Math.PI); x.stroke();
  const t = x.createLinearGradient(20, 10, 500, 66); [[0, '#8a5a14'], [.3, '#f7d57a'], [.5, '#fffbe6'], [.62, '#e3b045'], [1, '#8d5c15']].forEach(s => t.addColorStop(...s));
  x.fillStyle = t; x.beginPath(); x.ellipse(260, 38, 252, 30, 0, 0, 7); x.fill(); x.strokeStyle = '#fff3c4'; x.lineWidth = 3; x.stroke(); x.strokeStyle = '#7a4d1066'; x.beginPath(); x.ellipse(260, 38, 212, 22, 0, 0, 7); x.stroke();
  return c;
}

// ---------- Layout ----------
let VW = 1, VH = 1, SC = .2, bases = [], S, cap = 3;
const jars = [], newJar = i => ({ i, x: 0, y: 0, hx: 0, hy: 0, rot: 0, lift: 0, layers: [], slosh: 0, sv: 0, sy: 1, lid: null, flash: 0, fade: 1, pick: 0, busy: null, dx: 0, dy: 0, rip: 0 });
const fx = $('fx'), X = fx.getContext('2d'); let D2 = 1;
// iOS bug: a Home Screen app is told its page is shorter than the screen by exactly the status bar. When that is the case, claim the real height.
function fill() {
  const st = $('safe').getBoundingClientRect().top - $('game').getBoundingClientRect().top, tall = innerHeight >= innerWidth, real = tall ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height), app = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const near = (a, b) => Math.abs(a - b) <= 4, full = innerHeight + st, duo = near(innerWidth, 669) && near(innerHeight, 869);   // duo: an open iPhone Duo held upright, measured from a real one
  const short = app && st > 15 && (near(real, full) || near(outerHeight, full) && !near(real, innerHeight) || duo); document.documentElement.style.setProperty('--h', short ? full + 'px' : '100%'); if (scrollY) scrollTo(0, 0);
}
function layout() {
  const r = $('game').getBoundingClientRect(); VW = r.width; VH = r.height; if (!VW || !VH) return;
  // Sideways modes. fold: an open iPhone Duo, whose crease runs down the middle of the screen
  const wide = VW > VH * 1.12, side = wide && VH <= 470, seg = window.viewport?.segments || window.visualViewport?.segments, coarse = matchMedia('(pointer:coarse)').matches;
  const fold = !wide || side ? 0 : seg?.length === 2 && seg[1].left > seg[0].left ? (seg[0].right + seg[1].left) / 2 - r.left : coarse && VW >= 780 && VW <= 1000 && VH >= 500 && VH <= 700 ? VW / 2 : 0;
  for (const [c, on] of [['wide', wide], ['side', side], ['fold', fold]]) $('game').classList.toggle(c, !!on);
  const sf = $('safe').getBoundingClientRect(), hud = $('hud').getBoundingClientRect(), bar = $('bar').getBoundingClientRect(); let L = sf.left - r.left + 8, R = sf.right - r.left - 8, top = hud.bottom - r.top + 4, bot = r.bottom - bar.top + 12;
  if (side) { L = hud.right - r.left + 4; R = bar.left - r.left - 10; top = sf.top - r.top + 2; bot = r.bottom - sf.bottom + 14; }
  if (R - L > 1100) { const m = (L + R) / 2; L = m - 550; R = m + 550; }
  const n = S.jars.length, tall = VH > VW * 1.75; let best = null;   // tall phones get slightly smaller bottles
  // each row: how many bottles stand left of the fold and right of it (one group when there is no fold)
  const G = 22, sets = fold ? (n > 6 ? [[[3, 2], [2, 2]], [[5, 4]]] : [[[3, 3]], [[2, 1], [1, 2]]]) : wide ? (n > 6 ? [[[9]], [[5], [4]]] : [[[6]], [[3], [3]]]) : n > 6 ? [[[5], [4]], [[3], [3], [3]]] : [[[3], [3]]];
  for (const rows of sets) { const cell = (fold ? Math.min(fold - G - L, R - fold - G) : R - L) / Math.max(...rows.flat()), rh = (VH - top - bot) / rows.length, s = Math.min(cell * (tall ? .69 : .8) / 566, (rh - 16) * (tall ? .84 : .93) / (1125 + 135)); if (!best || s > best.s) best = { rows, cell, rh, s }; }
  SC = best.s; const cw = Math.min(best.cell, SC * 566 * (tall ? 1.62 : 1.5)), rn = best.rows.length; bases = []; let i = 0;
  best.rows.forEach((row, k) => { const slack = best.rh - 16 - SC * 1260, y = top + best.rh * (k + 1) - 8 - slack * .3; bases.push(y);
    row.forEach((c, g) => { const mid = fold ? (g ? (fold + G + R) / 2 : (L + fold - G) / 2) : (L + R) / 2; for (let q = 0; q < c; q++) { const j = jars[i++]; j.hx = mid + (q - (c - 1) / 2) * cw; j.hy = y - BASE * SC; if (!j.busy && !j.act) { j.x = j.hx; j.y = j.hy; } } }); });
  const d = Math.min(devicePixelRatio || 1, cap); cv.width = Math.round(VW * d); cv.height = Math.round(VH * d); D2 = Math.min(d, 2.5); fx.width = VW * D2; fx.height = VH * D2;
  gl.viewport(0, 0, cv.width, cv.height); sizeField(Math.min(d, 2.5)); target('mask', 4, Math.ceil(VW / 2), Math.ceil(VH / 2), true); target('rays', 5, Math.ceil(VW / 2), Math.ceil(VH / 2)); target('move', 6, cv.width, cv.height); jars.forEach(j => j.mx = undefined); upload('still', paint(d, best.rh)); { const e = Math.min(d, 2.5); target('room', 0, Math.ceil(VW * e), Math.ceil(VH * e)); }
  $('tap').querySelectorAll('button').forEach((b, i) => { const j = jars[i], w = Math.max(cw - 2, 44); b.style.cssText = `left:${j.hx - w / 2}px;top:${j.hy - 640 * SC}px;width:${w}px;height:${1220 * SC}px`; });
}

// ---------- Backdrop: the desert house picture, terrazzo shelves and tiled wall, fitted to each screen ----------
const art = { scene: new Image(), shelf: new Image(), tile: new Image(), pool: new Image(), drop: new Image() };
const LOGO_AR = 1.014;                                                       // logo width / height
const ART = { w: 851, h: 1847, water: 1384, sun: [615, 395, 88], roof: 1085 };             // where the pool edge and the sun sit in the picture
const poster = () => $('game').classList.contains('menu');
const ledgeOf = () => { const t = Math.max(18, 52 * SC + 10); return { top: t * .75, lip: t * .4, wood: Math.max(12, t * 1.15 * .47) }; };
let WATER = [0, 1, 1];
function paint(d, rh) {
  const c = document.createElement('canvas'); c.width = Math.round(VW * d); c.height = Math.round(VH * d); const x = c.getContext('2d'); x.scale(d, d); x.imageSmoothingQuality = 'high';
  const W = VW, n = bases.length, y2 = bases[n - 1], lin = (a, b, ...st) => { const g = x.createLinearGradient(0, a, 0, b); st.forEach((v, i) => g.addColorStop(i / (st.length - 1), v)); return g; }, box = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  const k = Math.max(W / ART.w, VH / ART.h), H = ART.h * k, ox = (W - ART.w * k) * .55, edge = n > 1 ? lerp(bases[n - 2], y2, .7) : y2 - rh * .24, still = poster(), sb = $('game').getBoundingClientRect().bottom - $('safe').getBoundingClientRect().bottom, oy = Math.max(VH - H, Math.min(0, (still ? (W > VH * 1.12 ? VH * (VH <= 470 ? .6 : .68) : VH - Math.max(sb, 10) - (W > 600 ? 150 : 122)) : edge) - ART.water * k));
  x.drawImage(art.scene, ox, oy, ART.w * k, H); SUN = [ox + ART.sun[0] * k, oy + ART.sun[1] * k, ART.sun[2] * k]; const wy = oy + ART.water * k; WATER = [wy, Math.max(60, (still ? VH : y2) - wy), k, still ? VH : y2 - ledgeOf().top + 5];
  if (still) { const st = $('safe').getBoundingClientRect().top - $('game').getBoundingClientRect().top, low = oy + ART.roof * k, sun = SUN[1] + 62 * k, w = Math.min($('safe').getBoundingClientRect().width * .84, 540, (low - Math.max(st + 12, Math.min(sun, low * .4))) * LOGO_AR), h = w / LOGO_AR, top = Math.max(st + 12, Math.min(sun, low * .4), (low - h) * (sun < 0 ? .5 : .62)); if (W > VH * 1.12) { const box = $('safe').getBoundingClientRect(), sl = box.left - $('game').getBoundingClientRect().left, lw = Math.min((W / 2 - sl) * .84, (VH - st - sb) * .9 * LOGO_AR), v = $('veil').style; v.setProperty('--lw', lw + 'px'); v.setProperty('--lt', st + (VH - st - sb - lw / LOGO_AR) / 2 + 'px'); v.setProperty('--at', wy + (VH <= 470 ? 12 : 26) + 'px'); return c; }
    $('veil').style.setProperty('--at', wy + (W > 600 ? 26 : 14) + 'px'); $('veil').style.setProperty('--lt', top + 'px'); $('veil').style.setProperty('--lw', w + 'px'); return c; }
  box(lin(0, Math.min(120, VH * .2), '#052c3a80', '#052c3a33', '#052c3a00'), 0, 0, W, Math.min(120, VH * .2)); { const g = x.createRadialGradient(0, 0, 0, 0, 0, 210); g.addColorStop(0, '#052c3acc'); g.addColorStop(.5, '#052c3a80'); g.addColorStop(1, '#052c3a00'); x.fillStyle = g; x.fillRect(0, 0, 210, 210); }                                                    // keeps the score readable
  const { top, lip, wood } = ledgeOf(), sw = art.shelf.naturalWidth, z = (top + lip) / 60, sh = 92 * z, cap = 60, mid = sw - cap * 2;
  bases.forEach((y, i) => { const last = i === n - 1, a = y - top, e = y + lip, f = e + wood, Y = a - 4 * z;
    box(lin(a - 20, a + 4, '#0a1a1c00', '#0a1a1c73'), 0, a - 20, W, 24);
    if (last) { const q = Math.max(44, Math.min(64, (VH - f) / 1.9)), x0 = (W / 2) % (q * 2) - q * 2; for (let v = 0; f - 5 + v * q * 2 < VH; v++) for (let h = 0; x0 + h * q * 2 < W; h++) x.drawImage(art.tile, x0 + h * q * 2, f - 5 + v * q * 2, q * 2 + .5, q * 2 + .5); box(lin(f - 6, f + 34, '#021416d9', '#02141666', '#02141600'), 0, f - 6, W, 40); box(lin(f, VH, '#02201f00', '#02201f55'), 0, f, W, VH - f); }
    else { const q = Math.min(96, rh * .3); box(lin(f - 3, f + q, '#120b08b3', '#120b0859', '#120b0826', '#120b080d', '#120b0800'), 0, f - 3, W, q + 3); }
    // the shelf in three pieces: rounded ends as drawn, middle mirrored to any width
    const piece = (sx, w, dx, flip) => { x.save(); if (flip) { x.translate(dx + w * z, 0); x.scale(-1, 1); dx = 0; } x.drawImage(art.shelf, sx, 0, w, 92, dx, Y, w * z + .4, sh); x.restore(); };
    x.save(); x.beginPath(); x.rect(cap * z - .5, Y - 2, W - cap * 2 * z + 1, sh + 4); x.clip(); for (let dx = cap * z, m = 0; dx < W - cap * z; dx += mid * z, m++) piece(cap, mid, dx, m % 2); x.restore();
    piece(0, cap, 0); piece(sw - cap, cap, W - cap * z); });
  return c;
}

// ---------- Time, tweens, effects ----------
let clock = 0, stop = 0, last = 0, tweens = []; const fxs = [];
const ease = { out: u => 1 - (1 - u) ** 3, in: u => u * u, io: u => u < .5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2, back: u => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2, line: u => u };
const tw = (ms, fn, e = 'io') => new Promise(res => tweens.push({ t: 0, ms, fn, e: ease[e], res })), wait = ms => tw(ms, () => 0);
const lerp = (a, b, u) => a + (b - a) * u, rnd = (a, b) => a + Math.random() * (b - a);
const add = (dur, draw, delay = 0) => fxs.push({ t: -delay, dur, draw });
const twos = () => calm ? 1 : Math.floor(clock * 12);                       // effects redraw "on twos", as cel animation did
const rs = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
function star(x, y, r, col = '#fffbe0', dur = .5, delay = 0) { add(dur, u => { const q = r * Math.sin(Math.PI * Math.min(1, u * 1.05)) * (1 + .15 * (twos() % 2)); X.save(); X.translate(x, y); X.rotate(u * .5);
  X.fillStyle = col; X.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, k = i % 2 ? q * .1 : i % 4 ? q * .62 : q; X.lineTo(Math.cos(a) * k, Math.sin(a) * k); } X.fill(); X.globalAlpha = .35; X.beginPath(); X.arc(0, 0, q * .34, 0, 7); X.fill(); X.restore(); }, delay); }
function focus(x, y, col, dur = .45, r0 = 120) { if (calm) return; add(dur, u => { const s = twos(), R = Math.hypot(VW, VH); X.save(); X.translate(x, y); X.fillStyle = col; X.globalAlpha = 1 - u * u; for (let i = 0; i < 64; i++) { const a = (i + rs(i + s * 91)) / 64 * 6.283, w = .006 + rs(i * 3 + s) * .022, r = r0 * (1 + rs(i * 7 + s * 13) * 1.3) * (1 + u); X.beginPath(); X.moveTo(Math.cos(a) * r, Math.sin(a) * r); X.lineTo(Math.cos(a - w) * R, Math.sin(a - w) * R); X.lineTo(Math.cos(a + w) * R, Math.sin(a + w) * R); X.fill(); } X.restore(); }); }
function ring(x, y, r, col, dur = .4, flat = .3) { add(dur, u => { const e = ease.out(u); X.save(); X.translate(x, y); X.scale(1, flat); X.lineWidth = 16 * (1 - u); X.strokeStyle = '#fffbe0'; X.beginPath(); X.arc(0, 0, r * e, 0, 7); X.stroke(); X.lineWidth = 7 * (1 - u); X.strokeStyle = col; X.beginPath(); X.arc(0, 0, r * e * .86, 0, 7); X.stroke(); X.restore(); }); }
const parts = [];
function splash(x, y, c, pow, jar) { // crown of jets, a rebounding centre column and fine mist
  const k = SC / .2, q = Math.sqrt(k), v = (210 + 330 * Math.min(pow, 1.3)) * q, jets = Math.round(3 + pow * 9), R = 90 * SC;
  const p = (dx, vx, vy, r, t = 0, dy = 0) => { if (parts.length < MAXP - 40) parts.push({ x: x + dx, y: y + dy, vx, vy, r: r * k, c, t: -t, k: 1, jar, stuck: 0, hit: 0 }); };
  for (let i = 0; i < jets; i++) { const a = (i + rnd(-.35, .35)) / jets * 6.283, cx = Math.cos(a), up = v * rnd(.62, 1.05) * (1 - .12 * Math.sin(a)), seg = 2 + Math.round(pow * 4), sz = rnd(.9, 1.5) * (.86 + .2 * Math.sin(a)); for (let s = 0; s < seg; s++) { const f = 1 - s * .13 + rnd(-.05, .05); p(cx * R + rnd(-2, 2), cx * v * (jar ? .26 : .5) * f, -up * f, sz * (s ? 1.75 - s * .12 : 2.5), 0, 0); } }
  if (pow > .5) for (let s = 0; s < 7; s++) p(rnd(-1, 1), rnd(-8, 8), -v * (.98 - s * .1), s ? 2.9 : 4.4, .07 + s * .006);
  for (let i = 0; i < pow * 16; i++) p(rnd(-R, R), rnd(-1, 1) * v * .5, -v * rnd(.4, 1.25), rnd(.5, 1.1), rnd(0, .05));
}
function flow(dt) {
  const g = 1350 * (SC / .2);
  for (let i = parts.length; i--;) { const p = parts[i]; p.t += dt; if (p.t < 0) continue; const j = p.jar; let dead = p.t > 2.4;
    if (p.stuck) { p.stuck -= dt; p.vy += (p.slide - p.vy) * Math.min(1, dt * 9); p.y += p.vy * dt; p.k = Math.min(1, p.stuck * 2.2); if (p.stuck <= 0) dead = true; }
    else { const dr = 1 - dt * (.5 + .5 / Math.max(.4, p.r)); p.vx *= dr; p.vy = p.vy * dr + g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    if (j && !dead) { const ly = (p.y - j.y) / SC; if (ly > -520) { const w = inner(Math.min(ly, 500)) * SC - p.r * .4; if (Math.abs(p.x - j.x) > w && Math.abs(p.x - j.x) < w + 40) { p.x = j.x + Math.sign(p.x - j.x) * w; if (!p.stuck) { p.stuck = rnd(.5, 1.5); p.slide = rnd(6, 34) * p.r / 2; p.vx = 0; p.vy *= .15; } } if (p.vy > 0 && p.t > .06 && p.y > j.sfY + 2) { dead = true; j.rip = Math.min(1, j.rip + .05 * p.r); } } else if (p.y > j.hy + BASE * SC) dead = true; }
    else if (!j && p.vy > 0) { const by = bases.find(b => b > p.y - 30 && p.y0 < b) || VH + 40; if (p.y0 === undefined) p.y0 = p.y; if (p.y > by) { if (p.hit++ || p.r < 1.2) dead = true; else { p.y = by; p.vy *= -.22; p.vx *= .5; p.r *= .6; } } }
    if (dead) { parts[i] = parts[parts.length - 1]; parts.pop(); } }
}
function kana(txt, x, y, size, col, dur = .65) { add(dur, u => { const s = twos(), k = u < .12 ? 1.7 - u * 5.8 : 1, w = size * txt.length * .5; X.save(); X.translate(Math.max(w, Math.min(VW - w, x)) + (calm ? 0 : rs(s) * 4 - 2), y + (calm ? 0 : rs(s + 5) * 4 - 2)); X.rotate(-.14); X.scale(k, k); X.globalAlpha = u > .8 ? (1 - u) * 5 : 1; X.font = `${size}px Kana`; X.textAlign = 'center'; X.textBaseline = 'middle'; X.lineJoin = 'round'; X.lineWidth = size * .3; X.strokeStyle = '#0b3140'; X.strokeText(txt, 0, 0); X.lineWidth = size * .15; X.strokeStyle = '#fff8e4'; X.strokeText(txt, 0, 0); X.fillStyle = col; X.fillText(txt, 0, 0); X.restore(); }); }
function label(txt, x, y, col = '#fff3dc', size = 26) { add(1, u => { X.save(); X.font = `${size}px Disp`; X.textAlign = 'center'; const w = X.measureText(txt).width / 2 + 8; X.translate(Math.max(w, Math.min(VW - w, x)), y - 34 * ease.out(u)); X.globalAlpha = u > .7 ? (1 - u) / .3 : 1; X.lineJoin = 'round'; X.lineWidth = 7; X.strokeStyle = '#0b3140'; X.strokeText(txt, 0, 0); X.fillStyle = col; X.fillText(txt, 0, 0); X.restore(); }); }
let shake = 0;
// ---------- Sound (all synthesised) ----------
let ac, out, mus, noise, sound = true;
function audio() { if (ac) { if (ac.state !== 'running') ac.resume().catch(() => 0); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ac = new C(); } catch (e) { return; }
  out = ac.createGain(); out.gain.value = sound ? .8 : 0; const cp = ac.createDynamicsCompressor(); out.connect(cp).connect(ac.destination); mus = ac.createGain(); mus.gain.value = .42; mus.connect(out);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; song(); }
function osc(f, t, d, v, type = 'sine', to = out, f2, cut) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + d); if (cut) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l).connect(g); } else o.connect(g); g.connect(to); o.start(t); o.stop(t + d + .02); }
function hiss(t, d, v, f, q = 1, to = out, f2) { if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.linearRampToValueAtTime(f2, t + d); b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.setValueAtTime(v, t + d * .6); g.gain.linearRampToValueAtTime(0, t + d); s.connect(b).connect(g).connect(to); s.start(t, Math.random() * .5); s.stop(t + d + .02); }
const buzz = style => { try { window.Capacitor?.Plugins?.Haptics?.impact({ style }); } catch (e) { } };   // taps you can feel, in the iOS app only
const N = () => ac ? ac.currentTime : 0, sfx = {
  clink() { buzz('LIGHT'); [2350, 3620, 5210].forEach((f, i) => osc(f * rnd(.98, 1.02), N(), .22 - i * .05, .06)); },
  no() { osc(190, N(), .12, .12, 'square', out, 130, 700); },
  pour(d) { hiss(N(), d, .16, 700, 1.4, out, 1500); for (let i = 0; i < d * 16; i++) osc(rnd(380, 900), N() + i / 16 + rnd(0, .03), .06, .05, 'sine', out, rnd(900, 1500)); },
  plop() { buzz('LIGHT'); osc(420, N(), .13, .2, 'sine', out, 1150); }, lid() { buzz('HEAVY'); hiss(N(), .06, .4, 3800, 2); osc(1396.9, N(), .3, .1, 'triangle'); osc(110, N(), .22, .45, 'sine', out, 45); },
  zoom() { osc(300, N(), .45, .07, 'sawtooth', out, 2600, 3000); }, twinkle() { [0, 4, 7, 12, 16].forEach((k, i) => osc(1396.9 * 2 ** (k / 12), N() + i * .055, .35, .06, 'triangle')); },
  drain(d) { hiss(N(), d, .13, 1100, 1.3, out, 320); for (let i = 0; i < d * 13; i++) osc(rnd(420, 700) * (1 - i / (d * 20)), N() + i / 13 + rnd(0, .03), .09, .07, 'sine', out, rnd(160, 300)); }, over() { [0, -2, -5, -9].forEach((k, i) => osc(440 * 2 ** (k / 12), N() + i * .22, .6, .13, 'triangle')); osc(70, N(), .5, .5, 'sine', out, 35); }
};
// The main song: 90.5 BPM, F major. A one-bar intro plays once, then 16 bars loop for as long as the game is open.
const SONG = 'assets/song.mp3', LOOP = [2.629864, 45.060816];   // the track carries on past the splice, so both points hold the same music
async function song() {
  try { let bytes;
    if (SONG.startsWith('data:')) { const raw = atob(SONG.slice(SONG.indexOf(',') + 1)); const b = new Uint8Array(raw.length); for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i); bytes = b.buffer; }   // single-file build
    else bytes = await (await fetch(SONG)).arrayBuffer();
    const buf = await new Promise((ok, no) => { const p = ac.decodeAudioData(bytes, ok, no); if (p && p.catch) p.catch(no); }), n = ac.createBufferSource(); n.buffer = buf; n.loop = true; n.loopStart = LOOP[0]; n.loopEnd = LOOP[1]; n.connect(mus); n.start(); } catch (e) { }
}

// ---------- Drawing ----------
const streams = [], drops = []; let ghosts = [], armed = false, coach = null;
function drawJar(j) {
  if (j.fade <= 0) return; const L = j.layers.filter(l => l.a > .002), vis = j.rot + j.slosh;
  const q = levels(vis, L.map(l => l.a)), hh = [0, 0, 0, 0, 0], lv = [0, 1, 0, 1, 0, 1, 0, 1, 0, 1], col = new Float32Array(12); hh[0] = -700; lv[1] = 270;
  L.slice(0, 4).forEach((l, i) => { hh[i + 1] = q[i]; const s = span(vis, q[i]); lv[i * 2 + 2] = s[0]; lv[i * 2 + 3] = s[1]; col.set(COL[l.c], i * 3); });
  if (L.length > 4) { const s = span(vis, q[4]); hh[4] = q[4]; lv[8] = s[0]; lv[9] = s[1]; }
  j.q = q; const u = upOf(vis); j.liq = { up: u, hh, col, n: Math.min(4, L.length) };
  quad('jar', [-303, -583, 303, 582], j.x + j.dx, j.y + j.dy - j.lift, SC, j.rot, j.sy, U => { gl.uniform2f(U.up, ...u); gl.uniform1fv(U.hh, hh); gl.uniform2fv(U.lv, lv); gl.uniform3fv(U.col, col); gl.uniform1i(U.n, Math.min(4, L.length)); gl.uniform1f(U.flash, j.flash); gl.uniform1f(U.pick, j.pick); gl.uniform1f(U.fade, j.fade); gl.uniform1f(U.rip, j.rip); });
  if (j.lid !== null) quad('tex', [-262, -612 - j.lid, 262, -424 - j.lid], j.x + j.dx, j.y + j.dy - j.lift, SC, j.rot, j.sy, U => gl.uniform1f(U.flash, j.flash));
}
const glassDrop = (x, y, h, c, halo, sy) => quad('drop', [-.36, -.5, .36, .5], x, y, h / .847, 0, sy, u => { gl.uniform1i(u.img, 9); gl.uniform4f(u.box, -.36, -.5, .36, .5); gl.uniform3f(u.tint, ...COL[c]); gl.uniform1f(u.halo, halo); });
function markers() { // which colour lands where next
  const soon = S.wait <= 1, h = Math.max(26, 179 * SC); ghosts.forEach((g, i) => { const j = jars[g.j], same = ghosts.filter(q => q.j === g.j), k = same.indexOf(g), z = h * (soon && !calm ? 1 + .1 * Math.sin(clock * 9) : 1);
    glassDrop(j.hx + (k - (same.length - 1) / 2) * h * .7, j.hy + (MOUTH - 14) * SC - h * .5 + (calm ? 0 : Math.sin(clock * 3 + i) * 1.5), z, g.c, .75, 1); });
}
function render() {
  gl.disable(gl.BLEND); into(tg.room); // drawn upside down on purpose: every other shader can then read it like a picture
  quad('bg', [0, 0, VW, VH], 0, VH, 1, 0, -1, u => { gl.uniform1i(u.still, 7); gl.uniform1i(u.pool, 8); gl.uniform4f(u.water, WATER[0], WATER[1], WATER[3], WATER[2]); gl.uniform1f(u.frame, calm ? 0 : clock * 9 % 36); });
  into(null); quad('copy', [0, 0, VW, VH], 0, 0, 1, 0, 1); gl.enable(gl.BLEND);
  if (poster()) { if (fancy) shafts(); return; }
  const { lip: ledge, wood } = ledgeOf();
  for (const j of jars) { const foot = j.y + j.dy - j.lift + BASE * SC, by = bases.find(b => b > foot - 6) || bases[bases.length - 1], lift = Math.max(0, Math.min(1, (by - foot) / (VH * .22))), a = j.fade * (1 - Math.max(0, Math.min(1, (by - foot) / (VH * .5)))); if (a <= 0.02) continue;
    const vol = j.layers.reduce((v, l) => v + l.a, 0), b = j.layers[0], dir = Math.max(-1, Math.min(1, (j.x - SUN[0]) / (VW * .45))), last = by === bases[bases.length - 1], ck = 6 * SC;
    quad('shadow', [-760, -90, 760, 420], j.x, by - ck, SC, 0, 1, u => { gl.uniform3f(u.tint, ...(b ? COL[b.c] : [.3, .3, .3])); gl.uniform1f(u.amt, a * Math.min(1, vol)); gl.uniform1f(u.dir, dir); gl.uniform1f(u.lift, lift); gl.uniform1f(u.edgey, (ledge + ck) / SC); gl.uniform1f(u.clipy, last ? 1e4 : (ledge + wood + ck) / SC); }); }
  for (const s of streams) if (s.y1 > s.y0) quad('blob', [-36, 0, 36, (s.y1 - s.y0) / SC], s.x, s.y0, SC, 0, 1, u => { gl.uniform3f(u.tint, ...COL[s.c]); gl.uniform1f(u.mode, 0); gl.uniform1f(u.len, (s.y1 - s.y0) / SC); });
  for (const d of drops) smear(d, d.x, d.y, 0, 190 * SC, () => glassDrop(d.x, d.y, 231 * SC, d.c, 0, d.st || 1));
  const act = j => j.act ? 1 : 0; const order = [...jars].sort((a, b) => act(a) - act(b)), cutAt = order.findIndex(j => j.act); order.forEach((j, i) => { if (i === cutAt) markers(); smear(j, j.x + j.dx, j.y + j.dy - j.lift, j.rot, 690 * SC, () => drawJar(j)); }); if (cutAt < 0) markers();
  drawFluid(); if (fancy) shafts();
}
function overlay(dt) {
  X.setTransform(D2, 0, 0, D2, 0, 0); X.clearRect(0, 0, VW, VH);
  for (let i = fxs.length; i--;) { const f = fxs[i]; f.t += dt; if (f.t >= f.dur) { fxs.splice(i, 1); } }
  for (const f of [...fxs]) if (f.t >= 0) { X.save(); f.draw(f.t / f.dur, f.t); X.restore(); }
}
// Sharpness is only lowered if that really speeds things up. Low Power Mode holds every page to 30 frames a second: there it would not help, so it is left alone.
let times = [], probe = null, settled = false;
function pace(ms) {
  if (settled || document.hidden || clock < 1.5 || ms > 250 || ms <= 0) return; times.push(ms); if (times.length < 60) return;
  const mid = times.sort((a, b) => a - b)[30]; times = [];
  if (probe) { if (mid > probe.mid * .86) { cap = probe.cap; fancy = probe.fancy; settled = true; probe = null; layout(); return; } probe = null; }
  if (mid < 24) return; if (jars.some(j => j.busy || j.act)) return;
  const now = Math.min(cap, devicePixelRatio || 1); if (now > 2) { probe = { mid, cap, fancy }; cap = Math.max(2, now - .5); layout(); } else if (fancy) { probe = { mid, cap, fancy }; fancy = false; } else if (now > 1.5 && mid > 40) { probe = { mid, cap, fancy }; cap = 1.5; layout(); } else settled = true;
}
function frame(ts) {
  requestAnimationFrame(frame); const ms = ts - last || 0; let dt = Math.min(.05, ms / 1000); last = ts; if (!VW) return; pace(ms); const real = dt; if (stop > 0) { stop -= dt; dt = 0; } clock += real; vdt = dt;
  for (const t of [...tweens]) { t.t += dt * 1000; const u = Math.min(1, t.t / t.ms); t.fn(t.e(u), u); if (u >= 1) { tweens.splice(tweens.indexOf(t), 1); t.res(); } }
  for (const j of jars) { j.rip *= 1 - Math.min(1, dt * 2.2); j.sfY = surfaceY(j); j.sv += (-j.slosh * 190 - j.sv * 5.5) * dt; j.slosh += j.sv * dt; const on = sel === j.i || (armed && j.layers.length) || (coach && playing && !lock && j.i === coach[sel < 0 ? 0 : 1] && (sel < 0 || sel === coach[0]) && Math.sin(clock * 7) > -.2); j.pick += ((on ? 1 : 0) - j.pick) * Math.min(1, dt * 14); const lf = sel === j.i && !j.act ? 14 : 0; j.lift += (lf - j.lift) * Math.min(1, dt * 18); }
  flow(dt); shake *= .86; const g = $('game'); if (!calm) { const k = shake > .4 ? shake : 0; cv.style.transform = k ? `translate(${rnd(-k, k)}px,${rnd(-k, k)}px) scale(1.05)` : ''; }
  if (!gl.isContextLost()) render(); overlay(real);
}

// ---------- Game flow ----------
let sel = -1, lock = true, queued = null, best = { 6: 0, 9: 0 }, runs = { 6: null, 9: null }, playing = false, sealedSince = false, wantMenu = false;
const KEY = 'lastdrop.v2', mode = () => S.jars.length, store = () => { if (S.moved) runs[mode()] = S.over ? null : JSON.parse(JSON.stringify(S)); try { localStorage.setItem(KEY, JSON.stringify({ runs, best, sound })); } catch (e) { } };
const surfaceY = j => { const v = j.layers.reduce((a, l) => a + l.a, 0); return j.y - (v > .01 ? levels(0, [v])[0] : -515) * SC; };
function sync() { jars.forEach((j, i) => { const L = []; for (const c of S.jars[i]) { const t = L[L.length - 1]; t && t.c === c ? t.a++ : L.push({ c, a: 1 }); } j.layers = L; }); ghosts = S.next.slice(); hud(); }
const num = n => n.toLocaleString('en-US');
function hud() {
  $('score').textContent = S.score.toLocaleString('en-US'); $('meta').textContent = `Level ${level(S)}, ${S.done} sealed` + (best[mode()] ? `, best ${num(best[mode()])}` : '');
  $('pips').innerHTML = [...Array(gap(S))].map((_, i) => `<i class="${i < S.wait ? 'on' : ''}"></i>`).join(''); $('fall').classList.toggle('soon', S.wait <= 1);
  $('ftxt').textContent = S.wait > 0 ? `Next drops in ${S.wait} ${S.wait === 1 ? 'pour' : 'pours'}` : 'Drops falling';
  const f = S.nova >= 5; $('nova').disabled = !f; $('nova').classList.toggle('full', f && !armed); $('nova').classList.toggle('arm', armed); $('nova').querySelector('.m').style.strokeDasharray = `${S.nova} 5`; $('nova').setAttribute('aria-label', armed ? 'Nova ready, pick a bottle to empty' : f ? 'Nova ready' : `Nova, ${S.nova} of 5 bottles sealed`); if (armed) $('ftxt').textContent = 'Nova: pick a bottle to empty';
  $('tap').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-label', `Bottle ${i + 1}: ` + (S.jars[i].length ? S.jars[i].map(c => NAME[c]).join(', ') + ' from the bottom' : 'empty') + (sel === i ? ', picked' : '')));
}
function put(j, c, a) { const t = j.layers[j.layers.length - 1]; if (t && t.c === c) { const l = t, s = l.a; return u => l.a = s + a * u; } const l = { c, a: 0 }; j.layers.push(l); return u => l.a = a * u; }
async function pour(ai, bi) {
  const a = jars[ai], b = jars[bi], A = S.jars[ai], B = S.jars[bi], c = A[A.length - 1], n = Math.min(run(A), CAP - B.length);
  coach = null; S.moved = true; const v0 = A.length; for (let i = 0; i < n; i++) B.push(A.pop()); S.wait--;
  const dir = b.hx < a.hx - 2 ? -1 : b.hx > a.hx + 2 ? 1 : b.hx < VW / 2 - 2 ? -1 : 1;   // lip leans toward the target
  a.act = true; sel = -1; const x0 = a.x, y0 = a.y - a.lift; a.lift = 0;
  const pose = th => { const r = th * dir, lx = LIP[0] * dir * SC, ly = LIP[1] * SC, co = Math.cos(r), si = Math.sin(r); return [b.hx - dir * 10 * SC - (lx * co - ly * si), b.hy + (MOUTH - 70) * SC - (lx * si + ly * co), r]; };
  const t0 = tiltFor(v0) - .1; await tw(250, u => { const p = pose(t0); a.rot = p[2] * u; const q = pose(t0 * u); a.x = lerp(x0, q[0], u); a.y = lerp(y0, q[1], Math.min(1, u * 1.25)); }, 'io');
  const top = a.layers[a.layers.length - 1], s0 = top.a, grow = put(b, c, n), D = 190 + 125 * n; sfx.pour(D / 1000);
  const st = { x: b.hx, y0: 0, y1: 0, c }; streams.push(st); let sp = 0;
  await tw(D, (u, r) => { top.a = s0 - n * u; const p = pose(tiltFor(v0 - n * u) + .015); a.x = p[0]; a.y = p[1]; a.rot = p[2]; const f = Math.max(0, (r - .12) / .88); grow(f); const sy = surfaceY(b); st.y0 = b.hy + (MOUTH - 66) * SC; st.y1 = lerp(st.y0, sy + 6, Math.min(1, r / .14)); b.sv += rnd(-1, 1) * .22; if (r > .14) { b.rip = Math.max(b.rip, .75); if (++sp % 3 === 0) splash(b.hx, sy, c, sp === 3 ? .35 : .05, b); } }, 'line');
  if (top.a < .01) a.layers.pop(); grow(1); const y1 = surfaceY(b); tw(90, u => st.y0 = lerp(st.y0, y1, u), 'in').then(() => streams.splice(streams.indexOf(st), 1)); star(b.hx + 60 * SC, y1, 14, '#fffbe0', .3);
  const xx = a.x, yy = a.y, rr = a.rot; a.busy = tw(210, u => { a.x = lerp(xx, a.hx, u); a.y = lerp(yy, a.hy, u); a.rot = rr * (1 - u); }, 'io').then(() => { a.act = false; a.busy = null; a.rot = 0; a.sv += dir * 1.6; sfx.clink(); });
}
async function seal(k) {
  if (!sealed(S.jars[k])) return; const j = jars[k], c = S.jars[k][0]; S.jars[k] = []; const lv0 = level(S); S.done++; S.chain++; S.nova = Math.min(5, S.nova + 1); sealedSince = true;
  const pts = 100 * S.chain + 10 * lv0; S.score += pts;
  if (j.busy) await j.busy; j.lid = 500; await tw(170, u => j.lid = 500 * (1 - u), 'in'); j.lid = 0; sfx.lid(); stop = calm ? 0 : .07; j.flash = calm ? .25 : .9; shake = 7; const mx = j.hx, my = j.hy;
  focus(mx, my, '#fff6d8', .42, SC * 640); ring(mx, j.hy + (BASE - 10) * SC, SC * 620, HEX[c]); kana('ドン!!', mx + SC * 160, my - SC * 180, Math.min(54, 270 * SC), HEX[c]);
  for (let i = 0; i < 7; i++) star(mx + rnd(-1, 1) * 330 * SC, my + rnd(-1, 1) * 560 * SC, rnd(12, 30), '#fffbe0', .45, i * .04);
  label((S.chain > 1 ? `×${S.chain}  ` : '') + `+${pts}`, mx, my - 610 * SC, '#f6b73c', S.chain > 1 ? 32 : 26); hud(); if (level(S) > lv0) add(1.1, u => { X.font = `${Math.min(64, VW * .15)}px Disp`; X.textAlign = 'center'; const xx = VW / 2 + (u < .2 ? (1 - ease.out(u / .2)) * VW : u > .8 ? -ease.in((u - .8) / .2) * VW : 0); X.lineWidth = 12; X.lineJoin = 'round'; X.strokeStyle = '#8f3312'; X.strokeText(`Level ${level(S)}`, xx, VH * .47); X.fillStyle = '#fff3dc'; X.fillText(`Level ${level(S)}`, xx, VH * .47); });
  await tw(200, u => j.flash = (1 - u) * (calm ? .25 : .9), 'out'); await tw(90, u => { j.sy = 1 - .08 * u; j.dy = 44 * SC * u; }, 'out');
  j.act = true; sfx.zoom(); j.busy = (async () => { // away into the sky, twinkle, then a clean jar lands
    const ex = VW * (mx < VW / 2 ? .72 : .3), ey = Math.max(46, VH * .1), s0 = 44 * SC;
    add(.34, u => { X.globalAlpha = .75 * (1 - u); X.fillStyle = HEX[c]; for (let i = -2; i < 3; i++) X.fillRect(mx + i * 90 * SC, my - VH * .7 * u, 3, VH * .7 * (1 - u) + 40); });
    await tw(330, u => { j.sy = 1 + .22 * Math.sin(u * 3.14); j.dy = lerp(s0, -(j.hy + 700 * SC), u); }, 'in'); j.fade = 0; j.layers = []; j.lid = null; j.sy = 1; star(ex, ey, 46, '#ffffff', .55); star(ex, ey, 22, HEX[c], .7); kana('キラッ', ex, ey + 40, 24, '#f6b73c', .6); sfx.twinkle();
    j.fade = 1; j.rot = 0; await tw(260, u => j.dy = -(j.hy + 700 * SC) * (1 - u), 'in'); j.dy = 0; sfx.clink(); ring(mx, j.hy + BASE * SC, SC * 420, '#fff3dc', .25); await tw(130, u => j.sy = 1 - .05 * Math.sin(u * 3.14)); j.sy = 1; j.act = false; j.busy = null; })();
}
async function wave() {
  if (!sealedSince) S.chain = 0; sealedSince = false; const list = S.next.slice(); ghosts = []; let hit = [], lost = null;
  const jobs = list.map((n, i) => { const k = landing(S, n); if (k < 0) { if (!lost) lost = n; return 0; } S.jars[k].push(n.c); hit.push(k); return fallIn(jars[k], n.c, i * 130, 1); });
  await Promise.all(jobs); if (lost) { const j = jars[lost.j]; await fallIn(j, lost.c, 0, 0); for (const dx of [-140, 0, 140]) splash(j.hx + dx * SC, j.hy + MOUTH * SC, lost.c, 1.3, null); return over(j, lost.c); }
  for (const k of new Set(hit)) if (sealed(S.jars[k])) await seal(k); planWave(S); ghosts = S.next.slice(); hud();
}
async function fallIn(j, c, delay, fits) {
  await wait(delay + 1); if (j.busy) await j.busy; const d = { x: j.hx, y: -60, c, st: 1.2 }; drops.push(d); const yt = fits ? surfaceY(j) : j.hy + MOUTH * SC;
  await tw(300, u => d.y = lerp(-60, yt, u), 'in'); drops.splice(drops.indexOf(d), 1); sfx.plop(); j.rip = 1; const vol = j.layers.reduce((a, l) => a + l.a, 0); if (fits) wait(60).then(() => splash(j.hx, j.hy - levels(0, [vol + 1])[0] * SC - 3, c, 1, j)); else splash(j.hx, yt, c, 1.1, null); if (fits) { j.sv += rnd(-1, 1) * 3; const g = put(j, c, 1); await tw(95, g, 'out'); g(1); }
}
async function settle() { // after every move
  store(); if (S.wait <= 0 && !S.over) await wave(); let guard = 0; while (!S.over && playing && !moves(S).length && guard++ < 30) { label('No matches, drops incoming', VW / 2, VH * .5, '#fff3dc', Math.min(26, VW * .06)); await wait(450); await wave(); } hud(); store(); lock = false; if (wantMenu && !S.over) { wantMenu = false; return menu(); } if (queued !== null && playing) { const q = queued; queued = null; pick(q); }
}
async function pick(i) {
  if (!playing) return; if (lock || (jars[i].busy && sel >= 0)) { queued = i; if (!lock) { lock = true; await jars[i].busy; lock = false; const q = queued; queued = null; pick(q); } return; }
  if (armed) { if (S.jars[i].length) nova(i); return; }
  if (sel < 0) { if (S.jars[i].length) { sel = i; sfx.clink(); jars[i].sv += 1.2; } hud(); return; }
  if (sel === i) { sel = -1; hud(); return; }
  if (!canPour(S.jars[sel], S.jars[i])) { const j = jars[i]; sfx.no(); if (S.jars[i].length && S.jars[i].length < CAP + 1) { sel = i; hud(); } tw(240, u => j.dx = Math.sin(u * 19) * 5 * (1 - u), 'line'); return; }
  const a = sel; lock = true; if (jars[a].busy) await jars[a].busy; await pour(a, i); hud(); await seal(i); hud(); settle();
}
async function nova(i) { // the bottle simply drains, bottom layer first
  armed = false; lock = true; const j = jars[i], pts = 25 * S.jars[i].length; S.nova = 0; S.jars[i] = []; S.score += pts; hud(); if (j.busy) await j.busy;
  const L = j.layers.map(l => [l, l.a]), all = L.reduce((n, l) => n + l[1], 0), ms = 380 + 170 * all; sfx.drain(ms / 1000); j.sv += rnd(-1, 1) * .8;
  await tw(ms, u => { let out = all * u; j.rip = Math.max(j.rip, .55 * (1 - u)); for (const [l, a] of L) { const q = Math.min(a, out); l.a = a - q; out -= q; } });
  j.layers = []; label(`+${pts}`, j.hx, j.hy - 600 * SC, '#ffd45c'); settle();
}
async function over(j, c) {
  S.over = true; playing = false; sfx.over(); shake = 16; focus(j.hx, j.hy + MOUTH * SC, '#0b3140', 1.1, SC * 700); await wait(900); $('game').classList.add('freeze'); // the "postcard memory" still
  const m = mode(), nb = S.score > best[m]; best[m] = Math.max(best[m], S.score); hud(); store(); await wait(500);
  veil('Over<br>flow', `<div class="big">${num(S.score)}</div><p>${nb ? 'New best' : `Best ${num(best[m])}`}, ${S.done} sealed</p>`, [['go', 'Play again', '', () => start(m, true)], ['re', 'Main menu', '', menu]]);
}
function veil(title, msg, acts) {
  $('ttl').innerHTML = title; $('msg').innerHTML = msg; $('acts').replaceChildren(...acts.map(([cls, text, sub, fn]) => { const b = document.createElement('button'); b.className = cls; b.textContent = text; if (sub) { const s = document.createElement('small'); s.textContent = sub; b.append(s); } b.onclick = () => { audio(); fn(); }; return b; })); $('veil').hidden = false;
}
const LOGO = 'assets/logo.webp';
function menu() {
  playing = false; sel = -1; armed = false; coach = null; parts.length = 0; store(); $('game').classList.remove('freeze'); $('game').classList.add('menu'); if (S.over) load(fresh(mode())); else layout();
  const acts = []; for (const m of [6, 9]) { const g = runs[m]; acts.push([(m > 6 ? 'go b' : 'go') + ' c' + m, `${m} bottles`, g ? `Continue, ${num(g.score)}` : best[m] ? `Best ${num(best[m])}` : '', () => start(m)]); if (g) acts.push(['re c' + m, 'Start over', '', () => start(m, true)]); }
  veil(`<img id="logo" alt="The Last Drop" src="${LOGO}">`, '', acts);
}
function load(s) { S = s; if (jars.length !== s.jars.length) { jars.length = 0; $('tap').replaceChildren(); for (let i = 0; i < s.jars.length; i++) { jars.push(newJar(i)); const b = document.createElement('button'); b.onpointerdown = e => { e.preventDefault(); audio(); pick(i); }; b.onclick = e => { if (!e.detail) pick(i); }; $('tap').append(b); } } sync(); layout(); }
function start(m, anew) {
  if (anew) runs[m] = null; $('game').classList.remove('freeze', 'menu'); $('veil').hidden = true; parts.length = 0; streams.length = 0; drops.length = 0;
  load(runs[m] ? JSON.parse(JSON.stringify(runs[m])) : fresh(m)); jars.forEach(j => Object.assign(j, { rot: 0, act: false, busy: null, lid: null, flash: 0, fade: 1, sy: 1, dx: 0, dy: 0, x: j.hx, y: j.hy }));
  sel = -1; armed = false; queued = null; sealedSince = false; wantMenu = false; playing = true; lock = false; coach = !best[6] && !best[9] && !S.moved ? moves(S)[0] || null : null; hud(); store();
}
$('home').onclick = () => { if (S.over || !playing) return; if (lock || jars.some(j => j.busy)) { wantMenu = true; if (!lock) { lock = true; Promise.all(jars.map(j => j.busy)).then(settle); } } else menu(); };
$('now').onclick = async () => { if (lock || !playing) return; lock = true; coach = null; S.moved = true; sel = -1; armed = false; S.score += 25; label('+25', VW / 2, VH - 100, '#f6b73c'); await wave(); if (!S.over) settle(); };
$('nova').onclick = () => { if (lock || !playing || S.nova < 5) return; armed = !armed; sel = -1; hud(); };
const flags = () => { $('snd').setAttribute('aria-pressed', sound); if (out) out.gain.value = sound ? .8 : 0; };
$('snd').onclick = () => { sound = !sound; audio(); flags(); store(); };
addEventListener('pointerup', audio);
addEventListener('keydown', e => { if (e.key >= '1' && e.key <= String(jars.length)) pick(e.key - 1); if (e.key === 'd') $('now').click(); if (e.key === 'n') $('nova').click(); });
document.addEventListener('visibilitychange', () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => 0); });
const good = s => s && !s.over && Array.isArray(s.jars) && s.wait > 0;
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o) { best = { ...best, ...o.best }; sound = o.sound !== false; for (const m of [6, 9]) if (good(o.runs?.[m])) runs[m] = o.runs[m]; }
  else { const v = JSON.parse(localStorage.getItem('lastdrop.v1')); if (v) { best[6] = v.best || 0; sound = v.sound !== false; if (good(v.s) && v.s.score) { runs[6] = v.s; runs[6].moved = true; } } } } catch (e) { }
if (gl) { const im = new Image(); im.onload = () => { const boot = () => { initGL(); upload('atlas', im, true); upload('tex', lidCanvas(), true); upload('pool', art.pool); upload('drop', art.drop, true); if (S) layout(); }; fill(); boot(); load(fresh(6)); menu(); flags(); requestAnimationFrame(frame); let rt; const re = () => { clearTimeout(rt); rt = setTimeout(() => { fill(); layout(); }, 60); }; for (const e of ['resize', 'orientationchange', 'pageshow']) addEventListener(e, () => { fill(); re(); setTimeout(re, 400); }); addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); new ResizeObserver(re).observe($('game')); cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', boot); document.fonts.load('20px Kana', 'ドン'); document.fonts.load('20px Disp'); }; { const src = { scene: 'assets/scene.webp', shelf: 'assets/shelf.webp', tile: 'assets/tile.webp', pool: 'assets/pool.webp', drop: 'assets/drop.webp' }; Promise.all(Object.keys(src).map(k => new Promise((ok, no) => { art[k].onload = ok; art[k].onerror = no; art[k].src = src[k]; }))).then(() => im.src = 'assets/atlas.webp'); } }
}
