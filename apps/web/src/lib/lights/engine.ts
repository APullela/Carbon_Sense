import { clamp, stillPlease } from '../env';
import { REST } from '../page';
import { ball } from './ball';
import { FEW, N } from './data';
import { eyeAt, LOOK, sight, square, thick as thickAt, under, type Pose } from './floor';
import { glider } from '../glide';
import { lean, onRoad, PATH, paver, SLANT, type Paved, type Way, type Wipe } from './road';
import { leaned, remeasure, view, type Shape, type View } from './shapes';
import { drawnCell, perCell, stage, type Eye, type Scene } from './stage';
import { tiler, type Lifted, type Tile } from './tiles';
/** How many seconds a wipe over a board takes. */
const WIPE = 0.8;
/** And how many seconds the lights take that fly along the road to the next board. */
const FLIGHT = 1.7;
/** How many boxes of words the lights know about, and at how many places the stream can bend. */
const WORDS = 14,
  BENDS = 17,
  /** Half the width of the stream, as a part of half the window. */
  BAND = 0.12,
  /** Each strand of the stream is made of so many threads. */
  THREADS = 7,
  /** The last light of a stream leaves this much later than the first, and lands this much later, as parts of the whole trip. */
  LEAVE = '0.24',
  ARRIVE = '0.36',
  /** How far a light curls off its old picture and onto the new one, in radians. */
  CURL = '0.9',
  /** Circles that can swirl at once, how fast around the mouse, and how much more their middles are wound up. */
  STIRS = 3,
  QUICK = '3.2',
  WIND = '1.7',
  /** How many seconds a light needs that lands at its own moment. */
  FALL = '0.85';
const VERT = `#version 300 es
precision highp float;
/* One small square for each light. While it travels it stretches along the way it has just come. */
in vec4 pa; in vec4 ca; in vec4 pb; in vec4 cb;
/* The disc it turns with: middle, how fast, and how far out it is. */
in vec4 wa; in vec4 wb;
/* The clock of the discs. */
uniform float whirl;
/* The floor: how far it tilts, how high the camera is, and how far away the eye. Half the window. How far this section lies below the middle. */
uniform vec4 tilt; uniform vec2 pane; uniform float off, side, dim;
/* The tiles somebody points at stand a little higher, and so do their lights. */
uniform vec4 upBox[2]; uniform vec2 upZ;
/* In Explore a light can be high over the floor: is that so in the old picture, and in the new one? */
uniform vec2 puff;
/* Balls and galaxies that lean towards you, in the old picture and in the new one: how far, and whether you can't see through them. */
uniform vec4 lean;
uniform float sway, t, was, time, fly, gate, gateOn, pull, few, open, mouseOn, asp, wide, flow, drip, pace;
/* From where to where the old picture reaches, and how wide that is. */
uniform vec3 front;
uniform vec2 win, scale, middleA, middleB, mouse, lift, spin;
/* Waves, and streaming. */
uniform vec2 moveA, moveB;
/* The road of the first page: is each picture on it? Half the width of the picture. Its light size. How much larger the old picture's numbers are. */
uniform vec2 lies; uniform float belt, seat, fit;
/* The edge that wipes over a board and leaves its lights behind it: where it is, and the middle that it slants around. */
uniform vec2 wipe;
/* Discs under the mouse: their middles, how far the mouse is from there, how strongly they swirl, and how far they have turned. */
uniform vec4 stir[${STIRS}]; uniform vec2 stirs[${STIRS}];
/* The words: where no light may be, and around what the travelling lights part. */
uniform vec4 calm[${WORDS}], part[${WORDS}];
/* How high the stream runs, at places from the left edge to the right. */
uniform float river[${BENDS}];
out float heat, mint, bright, run, sharp; out vec2 at, here;
const float HALO=3.4;
/* 1 while we ask where a light was a moment ago. */
float ago=0.;
/* How small the road makes this light. */
float zoom=1., clear=1.;${PATH}
/* Leaves softly, and takes its time to settle. */
float land(float k){ k=k*k*(3.-2.*k); return 1.-pow(1.-k,1.7); }
vec2 turn(vec2 p,float a){ float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
/* A disc turns by itself. Where lights come or go it is wound up, the heart more than the edge, like a galaxy. */
vec3 disc(vec3 p, vec4 w, float n, float coil, vec2 l, out float lit){
  lit=1.; if(w.z==0.) return p;
  float more=0.; vec2 to=vec2(0.);
  /* Around the mouse, not around its own middle. The rim stays where it is, so nothing leaves its circle. */
  for(int j=0;j<${STIRS};j++) if(stirs[j].x>0.&&distance(w.xy,stir[j].xy)<.02){ more=sign(w.z)*(stirs[j].y+stirs[j].x*(${WIND}*(1.-w.w)-ago*${QUICK}*.05)); to=stir[j].zw*(1.-pow(w.w,1.5)); }
  vec2 q=turn(p.xy-w.xy,w.z*n+sign(w.z)*coil*(1.25-w.w)*4.2+more)+to;
  if(l.x==0.) return vec3(q+w.xy,p.z);
  float C=cos(l.x), S=sin(l.x); vec3 m=vec3(q.x,q.y*C+p.z*S,p.z*C-q.y*S), d=m/max(length(m),1e-4);
  if(l.y>0.) lit=smoothstep(-.1,.2,d.z)*(.34+.76*max(0.,dot(d,vec3(-.4,.6,.69))));
  return vec3(w.xy+m.xy,0.);
}
float arms(vec2 p, vec4 w, float n){
  if(w.z==0.) return 1.; p-=w.xy; float on=0.;
  /* Under the mouse the arms are clearer, so you see them swirl. */
  for(int j=0;j<${STIRS};j++) if(distance(w.xy,stir[j].xy)<.02) on=max(on,stirs[j].x);
  return .86-.12*on+(.3+.3*on)*cos(2.*(atan(p.y,p.x)+w.z*n)+sign(w.z)*w.w*5.); }
vec3 alive(vec3 p, float late, vec2 m, vec2 mid, float turned, float n, float d, out float crest){
  crest=1.;
  /* This light waits beside the window, and flies in so that it lands at its own moment. */
  if(late>=2.){
    float k=land(clamp((d-late+2.)/(${FALL}*pace)+1.,0.,1.)), odd=fract(late*6.18);
    p=mix(vec3(wide*1.12,p.y+(odd-.5)*.8,0.),p,k)+vec3(0.,0.,sin(3.14159*k)*1.2);
  }
  if(m.x!=0.){
    /* Wind: what stands higher sways further, and the foot stays where it is. */
    p.x+=m.x*max(0.,p.y-mid.y)*(sin(n*1.1+p.y*.5)+.5*sin(n*2.3+p.x*1.7));
  }
  if(m.y!=0.){ p.x=mod(p.x+belt+m.y*n,2.*belt)-belt; if(belt<wide*.99) crest=1.-smoothstep(belt*.93,belt*.99,abs(p.x)); }
  p.xy=turn(p.xy-mid,turned)+mid;
  return p;
}
float high(float x){
  float u=clamp(x*.5+.5,0.,1.)*${BENDS - 1}., j=clamp(floor(u+.5),1.,${BENDS - 2}.), f=clamp(u-j,-.5,.5); int i=int(j);
  return river[i-1]*.5*(.5-f)*(.5-f)+river[i]*(.75-f*f)+river[i+1]*.5*(.5+f)*(.5+f);
}
/* How far this light is on its way, from 0 to 1. In a stream, those at the front leave first. */
float gone(float T){
  float late=cb.w>=2.?fract(cb.w*6.18):cb.w;
  if(flow!=0.){ float from=${LEAVE}*clamp(flow>0.?(front.y-pa.x)/front.z:(pa.x-front.x)/front.z,0.,1.), till=1.-${ARRIVE}*(1.-late); return clamp((T-from)/(till-from),0.,1.); }
  return clamp(T*1.55-late*.55,0.,1.);
}
vec3 spot(float T, float n, float n2, float d, out float shade, out float past, out float air){
  float k=gone(T), ha, hb, la, lb, L, glow=1.; vec2 hold;
  vec3 a=alive(disc(pa.xyz,wa,n2,k,lean.xy,la),ca.w,moveA,middleA,spin.x,n,d,ha), b=alive(disc(pb.xyz,wb,n2,1.-k,lean.zw,lb),cb.w,moveB,middleB,spin.y,n,d,hb), p;
  a.xy*=fit; a.z*=1.-puff.x; b.z*=1.-puff.y;
  if(flow==0.){
    k=land(k);
    /* What was here comes past the camera, and what is next comes from far away. */
    a.z+=fly*T*T; b.z-=fly*1.4*(1.-T)*(1.-T);
    p=mix(a,b,k);
    /* Not in a straight line: neighbours fly in one wide curve, a little towards us. */
    float arc=sin(3.14159*k); vec2 way=b.xy-a.xy;
    /* One that stays where it is keeps still. */
    float trip=length(way); p.z+=arc*(1.1*smoothstep(0.,.6,trip)+min(1.6,trip*.22)); p.xy+=vec2(-way.y,way.x)*arc*.17;
    L=mix(lift.x,lift.y,k); air=0.; hold=vec2(1.-k,k);
  } else {
    /* The old picture unwinds into three strands, each of a few fine threads. They turn around each other like a rope with the repeats as its core, and wind up into the new picture. */
    k=mix(k,k*k*(3.-2.*k),.5);
    float up=smoothstep(0.,.34,k), down=smoothstep(.6,1.,k),
      x=mix(mix(a.x,-flow*wide,.3),mix(b.x,flow*wide,.6),k)/wide,
      lane=(floor(fract(float(gl_InstanceID)*.61803398875)*${THREADS}.)*2.+1.)/${THREADS}.-1.,
      hot=mix(ca.x,cb.x,smoothstep(.3,.8,k)), thick=mix(1.,.34,hot),
      twist=x*7.+flow*T*3.+mix(float(gl_InstanceID%3)*2.0943951+lane*.42,lane*3.14159,hot);
    float z=1.1+sin(twist)*thick*1.7, far=(10.-z)/10.;
    vec3 r=vec3(x*wide*far,(high(x)+cos(twist)*thick*${BAND})*far*10./scale.y,z), d3=r-(down>0.?b:a);
    /* In a curve, so it curls off the one and onto the other. */
    d3.xy=turn(d3.xy,flow*${CURL}*(down>0.?down:up-1.));
    p=down>0.?b+d3*(1.-down):a+d3*up;
    hold=vec2(1.-up,down);
    /* The strands in front are lighter, and a light shines up for a moment as it lands. */
    glow=mix(1.,.62+.38*sin(twist)+.25*hot,up*(1.-down))+.5*smoothstep(.7,.92,down)*(1.-smoothstep(.92,1.,down));
    L=mix(lift.x*(1.-up),lift.y,down);
    air=smoothstep(0.,.3,up)*(1.-smoothstep(.7,1.,down)); k=smoothstep(.3,.8,k);
  }
  /* Two soft arms of light turn with each disc, or you would hardly see it move. */
  ha*=lean.x>0.?la:mix(arms(pa.xy,wa,n2),1.,puff.x); hb*=lean.z>0.?lb:mix(arms(pb.xy,wb,n2),1.,puff.y);
  shade=mix(ha,hb,k)*glow;
  /* On the road a slow wave runs over every board, so no picture stands still: its lights rise and shine one after another. */
  if(sway>0.){
    float w=sin(p.x*1.15+p.y*.8-n*1.9), top=max(0.,w); top*=top*sway*(flow==0.?1.-sin(3.14159*k):0.);
    shade*=1.-.2*sway+.62*top; p.z+=.34*top*(1.-max(lean.y,lean.w)); p.y+=.03*w*sway*(1.-max(lean.y,lean.w));
  }
  past=0.;
  if(gateOn>0.){
    float d=p.x-gate, on=gateOn*(1.-air);
    past=-d/.5;
    /* The lanes squeeze together to get through, and open again behind. A fast pull drags them along. */
    float mid=middleB.y+middleA.y, near=exp(-d*d*.55);
    p.y=mix(p.y,mid+(p.y-mid)*(1.-.5*near*(1.-open)),on);
    p.x+=on*pull*(1.-open)*exp(-d*d*1.4)*.5;
  }
  float far=10.-p.z;
  vec2 s=p.xy*scale/max(far,.3);
  s.y+=2.*L;
  /* The road takes it along, for as long as it belongs to its picture. */
  zoom=1.; clear=1.;
  if(cam.w>0.){
    vec2 q=s*pane, Q=q; float z, c;
    clear=step(q.x-${SLANT}*(q.y-wipe.y),wipe.x);
    /* The middles of the circles it leaves and comes to. */
    vec2 A0=vec2((wa.y*fit*scale.y*.1+2.*lift.x)*pane.y,lean.y), B0=vec2((wb.y*scale.y*.1+2.*lift.y)*pane.y,lean.w);
    if(hold.x>0.){ vec2 A=path(q,lies.x,A0,z,c); Q+=(A-q)*hold.x; zoom+=(z-1.)*hold.x; clear*=1.+(c-1.)*hold.x; }
    if(hold.y>0.){ vec2 B=path(q,lies.y,B0,z,c); Q+=(B-q)*hold.y; zoom+=(z-1.)*hold.y; clear*=1.+(c-1.)*hold.y; }
    s=Q/pane;
  }
  /* On its way a light goes around the words. */
  if(air>0.) for(int i=0;i<${WORDS};i++) if(part[i].z>0.){
    vec2 q=s-part[i].xy; float room=part[i].w+.45, y;
    /* All of them pass on the side where the stream runs. */
    float side=high(part[i].x)<part[i].y?-1.:1.; y=q.y*side;
    if(y<room&&y>-part[i].w) s.y+=air*(1.-smoothstep(part[i].z,part[i].z+.3,abs(q.x)))*smoothstep(-1.,-.2,y/part[i].w)*side*part[i].w*(1.-max(y,-part[i].w)/room);
  }
  if(mouseOn>0.){
    vec2 d=(s-mouse)*vec2(asp,1.); float q=length(d)/.3;
    if(q<1.&&q>1e-3) s+=mouseOn*(d/length(d))/vec2(asp,1.)*.075*sin(3.14159*sqrt(q))*(1.-q);
  }
  /* It stays away from the dock, also where it goes around words or the mouse. */
  if(cam.w>0.) clear*=1.-smoothstep(bend.z*.94,bend.z,s.y*pane.y+cam.w*.5);
  return vec3(s,far);
}
void main(){
  float shade, past, air, a0, a1, a2;
  vec3 s, old;
  s=spot(t,time,whirl,drip,shade,past,air); float small=zoom*seat, seen=clear; ago=1.; old=spot(was,time-.05,whirl,drip-.06*pace,a0,a1,a2);
  float k=gone(t); k=flow==0.?land(k):smoothstep(.3,.85,k);
  vec4 c=mix(ca,cb,k);
  heat=c.x; bright=c.y; mint=c.z;
  float size=mix(mix(pa.w*fit,pb.w,k),.43+heat*.3,air*.8), far=s.z;
  bool words=false;
  for(int i=0;i<${WORDS};i++) if(calm[i].z>0.){ vec2 q=abs(s.xy-calm[i].xy); if(q.x<calm[i].z&&q.y<calm[i].w) words=true; }
  if(words||far<.3||bright<.004){ gl_Position=vec4(2.,2.,2.,1.); return; }
  bright*=mix(shade,1.,heat*.85*(1.-mix(lean.y,lean.w,k)))*seen;
  /* Where the floor is seen: small and far, or near. */
  vec2 there=s.xy*pane; float up=0.;
  for(int j=0;j<2;j++) if(upZ[j]>0.){ vec2 q=abs(there-upBox[j].xy); if(q.x<upBox[j].z&&q.y<upBox[j].w){ up=upZ[j]; there-=upBox[j].xy*up*tilt.x*tilt.x*tilt.x/tilt.w; } }
  up+=mix(pa.z*puff.x,pb.z*puff.y,k)*pane.x*scale.x*.1;
  there-=vec2(side,off); float deep=tilt.z+(there.y*tilt.y-up*tilt.x)/tilt.w;
  if(deep<.12){ gl_Position=vec4(2.,2.,2.,1.); return; }
  if(gateOn>0.&&heat>.5&&past>0.){ float left=max(0.,1.-past), on=gateOn*(1.-air); bright*=mix(1.,left*left,on); size*=1.+on*.9*left; }
  float r=win.y*.029*size*few*small/far, least=.85*deep, real=max(r,least);
  bright*=min(1.,r/least)*smoothstep(.3,2.2,far)*smoothstep(46.,20.,far)*smoothstep(${LOOK.fog.toFixed(2)},${(LOOK.fog - 0.65).toFixed(2)},deep)*dim;
  /* A stream ends where its tile ends. */
  if(moveB.y!=0.) bright*=mix(1.,smoothstep(1.05,1.02,abs(s.x)),smoothstep(0.,.1,tilt.y));
  /* The next page's words are there at once. Lights of the old one that still wait to leave step back, so those can be read. */
  if(flow!=0.) bright*=mix(mix(1.,.16,smoothstep(0.,.07,t)),1.,smoothstep(0.,.2,gone(t)));
  /* One that hasn't left yet waits in the dark. */
  if(cb.w>=2.&&drip<cb.w-2.-${FALL}*pace) bright=0.;
  vec2 tail=(old.xy-s.xy)*win*.5;
  float quick=length(tail), most=mix(min(win.y*.045,real*5.),min(win.y*.085,real*20.),air);
  tail*=old.z<.3?0.:min(1.,most/max(quick,1e-3));
  /* Long tails only within the rope. Where the lights leave and land they stay small and clear. */
  if(flow!=0.) tail*=mix(.42,1.,air);
  float len=length(tail);
  if(len<real*.6){ tail=vec2(0.,1e-3); len=1e-3; }
  bright*=mix(1.,.55,smoothstep(1.,12.,len/real));
  vec2 dir=tail/len, side=vec2(-dir.y,dir.x);
  float e=float(gl_VertexID>>1), w=float(gl_VertexID&1)*2.-1., room=max(mix(1.,HALO,step(.02,heat)),1.+.95*smoothstep(.24,.12,deep/real))+deep/real;
  run=len/real; sharp=deep/real;
  at=vec2(mix(-room,run+room,e),w*room); here=dir*at.x+side*at.y;
  /* A light lies flat on its tile too. */
  there+=(dir*at.x+side*at.y)*real*pane/(win*.5);
  gl_Position=vec4(there.x/pane.x,(there.y*tilt.x+up*tilt.y)/pane.y,0.,tilt.z+(there.y*tilt.y-up*tilt.x)/tilt.w);
}`,
  FRAG = `#version 300 es
precision highp float;
in float heat, mint, bright, run, sharp; in vec2 at, here;
out vec4 o;
void main(){
  /* One that is large enough is a small ball: light from the upper left, a dark side, and a soft shadow behind it. In flight it draws a thin tail. */
  float big=smoothstep(.24,.12,sharp), along=clamp(at.x,0.,run), left=run>.01?along/run:0., line=length(vec2(at.x-along,at.y))/(1.-.6*left*big),
    front=length(at), moves=smoothstep(.1,.8,run), r=mix(line,front,big);
  float disc=1.-smoothstep(1.-sharp*.75,1.+sharp*.75,front), tail=(1.-smoothstep(1.-sharp*.75,1.+sharp*.75,line))*(1.-left*.9*smoothstep(.5,3.,run));
  float body=mix(tail,max(disc,tail*.4*moves*(1.-left)),big), ball=big*disc;
  float lit=max(0.,dot(vec3(here,sqrt(max(0.,1.-front*front))),vec3(-.42,.56,.71)));
  vec3 cool=mix(vec3(.80,.87,.90),vec3(.24,.80,.64),mint);
  /* A repeat: a light heart, a clear orange disc, and one soft glow around it. */
  vec3 fire=mix(vec3(1.,.80,.60),vec3(1.,.42,.17),smoothstep(.0,.85,r));
  fire=mix(fire,mix(vec3(.80,.24,.05),mix(vec3(1.,.44,.18),vec3(1.,.80,.60),smoothstep(.74,1.,lit)),smoothstep(-.05,.72,lit)),ball);
  cool=mix(cool,cool*(.36+.80*lit)+.20*smoothstep(.84,1.,lit),ball);
  float glow=heat*.36*exp(-r*r*.42)*smoothstep(3.4,1.6,r)*mix(1.-left*.9*smoothstep(.5,3.,run),1.,big);
  vec3 col=mix(cool,fire,heat)*body+vec3(1.,.36,.12)*glow*(1.-body);
  float under_=big*(1.-moves)*(1.-heat)*.5*smoothstep(1.45,.55,length(here-vec2(.26,-.42)));
  float a=body+max(glow*.25,under_)*(1.-body);
  if(a<.003) discard;
  o=vec4(col*bright,a*bright);
}`;
/** On a change of page the lights fly around the new page's words, also where nobody marked them. At rest none of these has a light behind it. */
const WORD = ':is(h1, h2, h3, p, label, .dial)',
  TEXT = `[data-lights] ${WORD}`;
const FLAT = { tilt: 0, high: 1 };
const U =
  'sway t was time fly gate gateOn pull few open mouseOn asp wide flow drip pace win scale middleA middleB mouse lift spin moveA moveB calm part river front whirl tilt pane off side dim upBox upZ puff lean lies belt seat fit wipe cam bend stir stirs'.split(
    ' ',
  );
type Now = {
  a: Shape;
  b: Shape;
  t: number;
  was: number;
  fly: number;
  gate: number;
  open: number;
  spin: [number, number];
  lift: [number, number];
  /** The road of the first page, and how both pictures are on it. */
  road: Paved | null;
  ways: [Way, Way];
  /** The part of the window the new picture has, and how much larger the numbers of the old one are. */ of: View;
  fit: number;
  time: number;
  /** Half the width of the window and of the picture, and half the height of the window, in the numbers of the new picture. */ wide: number;
  belt: number;
  tall: number;
  /** The clock of the turning discs, in seconds. */ whirl: number;
  /** Which way the stream runs: 1 to the right, -1 to the left, 0 when the lights fly straight to their places. */ flow: number;
  /** How high the stream runs. */ river: Float32Array;
  front: Front;
  drip: number;
  /** The tilted map of Explore. */ floor?: Floor;
  /** The edge that wipes its lights in. */ wipe?: Wipe;
};
type Place = {
  scene: Scene;
  shape: Shape;
  /** How far below the middle of the window, in pixels. */ down: number;
};
/** `map`: the lines on the floor, for its own places. */
type Floor = Pose & { at: number; side: number; mine: Place; map?: Shape['grid'] };
type Front = [left: number, right: number, wide: number];
/** From where to where the lights of a picture reach that can be seen. */
const reach = ({ p, c }: Shape): Front => {
  let a = 1e9,
    b = -1e9;
  for (let i = 0; i < N * 4; i += 4)
    if (c[i + 1]! > 0.05) {
      a = Math.min(a, p[i]!);
      b = Math.max(b, p[i]!);
    }
  return b > a ? [a, b, b - a] : [-1, 1, 2];
};
const smooth = (x: number) => x * x * (3 - 2 * x),
  step = (a: number, b: number, x: number) => smooth(clamp((x - a) / (b - a))),
  mix = (a: number, b: number, k: number) => a + (b - a) * k,
  part = (x: number) => x - Math.floor(x),
  land = (x: number) => 1 - (1 - smooth(x)) ** 1.7;
const high = (river: Float32Array, x: number) => {
  const u = clamp(x * 0.5 + 0.5) * (BENDS - 1),
    j = clamp(Math.floor(u + 0.5), 1, BENDS - 2),
    f = clamp(u - j, -0.5, 0.5);
  return river[j - 1]! * 0.5 * (0.5 - f) ** 2 + river[j]! * (0.75 - f * f) + river[j + 1]! * 0.5 * (0.5 + f) ** 2;
};
/** The way of one light in a stream: how far it is, and how much of its place comes from the old picture, the stream and the new one. */
const way = (flow: number, front: Front, t: number, late: number, ax: number) => {
  const from = +LEAVE * clamp((flow > 0 ? front[1] - ax : ax - front[0]) / front[2]),
    raw = clamp((t - from) / (1 - +ARRIVE * (1 - late) - from)),
    k = mix(raw, smooth(raw), 0.5);
  return { raw, k, up: step(0, 0.34, k), down: step(0.6, 1, k) };
};
/** The way from a place to the rope is a curve. `x` and `y`: how far it is, up is more. */
const curl = (x: number, y: number, flow: number, w: { up: number; down: number }): [number, number] => {
  const a = flow * +CURL * (w.down > 0 ? w.down : w.up - 1),
    C = Math.cos(a),
    S = Math.sin(a);
  return [C * x - S * y, S * x + C * y];
};
/** The discs the mouse is on, or was on a moment ago. */
type Disc = { x: number; y: number; k: number; turn: number; to: [number, number]; r: number };
let discs: Disc[] = [];
/** Where every light is right now, so it can leave from there. The same sums as in the shader. It hangs on the part of the page that `b` belongs to. */
function freeze({
  a,
  b,
  t,
  fly,
  spin,
  lift,
  road,
  ways,
  of,
  fit,
  time,
  whirl,
  wide,
  belt,
  tall,
  flow,
  river,
  front,
  drip,
  floor,
}: Now): Shape {
  const p = new Float32Array(N * 4),
    c = new Float32Array(N * 4),
    LATE = 0.55,
    // Asked once: the browser answers this one slowly.
    vh = innerHeight,
    // This runs once for every light when a flight starts in the middle of another one, so nothing in it makes lists it can do without.
    swirls = discs.filter((d) => d.k > 0),
    turn = (u: number, w: number, r: number): [number, number] => {
      const C = Math.cos(r),
        S = Math.sin(r);
      return [C * u - S * w, S * u + C * w];
    },
    alive = (s: Shape, i: number, turned: number, coil: number): [number, number, number, number] => {
      let lit = 1;
      let x = s.p[i]!,
        y = s.p[i + 1]!,
        z = s.p[i + 2]!;
      const late = s.c[i + 3]!,
        wave = s.move[0],
        stream = s.move[1],
        mx = s.middle?.[0] ?? 0,
        my = s.middle?.[1] ?? 0;
      if (s.whirl?.[i + 2]) {
        const cx = s.whirl[i]!,
          cy = s.whirl[i + 1]!,
          quick = s.whirl[i + 2]!,
          out = s.whirl[i + 3]!,
          d = swirls.length ? swirls.find((d) => Math.hypot(d.x - cx, d.y - cy) < 0.02) : undefined,
          more = d ? Math.sign(quick) * (d.turn + d.k * +WIND * (1 - out)) : 0,
          [u, w] = turn(x - cx, y - cy, quick * whirl + Math.sign(quick) * coil * (1.25 - out) * 4.2 + more);
        x = u + cx + (d ? d.to[0] * (1 - out) : 0);
        y = w + cy + (d ? d.to[1] * (1 - out) : 0);
        if (s.lean) {
          const q = leaned(s.lean, u, w, z);
          y = q.y + cy;
          z = 0;
          lit = q.lit;
        }
      }
      if (late >= 2) {
        const k = land(clamp((drip - late + 2) / (+FALL * stage.pace) + 1)),
          odd = part(late * 6.18),
          arc = Math.sin(Math.PI * k);
        x = mix(wide * 1.12, x, k);
        y = mix(y + (odd - 0.5) * 0.8, y, k);
        z = z * k + arc * 1.2;
      }
      if (wave)
        x += wave * Math.max(0, y - my) * (Math.sin(time * 1.1 + y * 0.5) + 0.5 * Math.sin(time * 2.3 + x * 1.7));
      if (stream) {
        const m = x + belt + stream * time;
        x = m - 2 * belt * Math.floor(m / (2 * belt)) - belt;
      }
      if (turned) {
        [x, y] = turn(x - mx, y - my, turned);
        x += mx;
        y += my;
      }
      return [x, y, z, lit];
    };
  for (let i = 0; i < N * 4; i += 4) {
    const own = b.c[i + 3]!,
      late = own >= 2 ? part(own * 6.18) : own,
      w = flow ? way(flow, front, t, late, a.p[i]!) : null,
      far0 = w ? w.raw : clamp(t * (1 + LATE) - late * LATE),
      [a0, a1, z0, la] = alive(a, i, spin[0], far0),
      ax = a0 * fit,
      ay = a1 * fit,
      [bx, by, z1, lb] = alive(b, i, spin[1], 1 - far0);
    let x, y, z, L, k, hold: [number, number];
    if (w) {
      const X = mix(mix(ax, -flow * wide, 0.3), mix(bx, flow * wide, 0.6), w.k) / wide,
        lane = (Math.floor(part((i / 4) * 0.61803398875) * THREADS) * 2 + 1) / THREADS - 1,
        hot = mix(a.c[i]!, b.c[i]!, step(0.3, 0.8, w.k)),
        thick = mix(1, 0.34, hot),
        twist = X * 7 + flow * t * 3 + mix(((i / 4) % 3) * 2.0943951 + lane * 0.42, lane * Math.PI, hot),
        rz = 1.1 + Math.sin(twist) * thick * 1.7,
        far = (10 - rz) / 10,
        lands = w.down > 0,
        [ox, oy, oz] = lands ? [bx, by, z1] : [ax, ay, z0],
        left = lands ? 1 - w.down : w.up,
        [dx, dy] = curl(
          X * wide * far - ox,
          (high(river, X) + Math.cos(twist) * thick * BAND) * far * tall - oy,
          flow,
          w,
        );
      x = ox + dx * left;
      y = oy + dy * left;
      z = oz + (rz - oz) * left;
      hold = [1 - w.up, w.down];
      L = mix(lift[0] * (1 - w.up), lift[1], w.down);
      k = step(0.3, 0.85, w.raw);
    } else {
      k = land(far0);
      const az = z0 + fly * t * t,
        bz = z1 - fly * 1.4 * (1 - t) * (1 - t),
        arc = Math.sin(Math.PI * k),
        wx = bx - ax,
        wy = by - ay;
      z =
        mix(az, bz, k) +
        arc * (1.1 * smooth(clamp(Math.hypot(wx, wy) / 0.6)) + Math.min(1.6, Math.hypot(wx, wy) * 0.22));
      x = ax + wx * k - wy * arc * 0.17;
      y = ay + wy * k + wx * arc * 0.17;
      L = mix(lift[0], lift[1], k);
      hold = [1 - k, k];
    }
    // It leaves from where the window shows it.
    const px = of.H / 2 / of.h,
      near = 10 / Math.max(0.3, 10 - z);
    let X = x * near * px,
      Y = y * near * px + L * vh,
      small = 1,
      shine = 1;
    if (road) {
      const mid = -road.road.vh / 2,
        X0 = X,
        Y0 = Y - mid;
      for (let j = 0; j < 2; j++) {
        const held = hold[j]!;
        if (!held) continue;
        // The middle of the circle it leaves or comes to.
        const disc = (j ? b : a).whirl,
          high =
            disc?.[i + 2] && (j ? b : a).lean?.ball ? disc[i + 1]! * (j ? 1 : fit) * px + lift[j]! * vh - mid : null,
          on = onRoad(road.road, ways[j]!, X0, Y0, high);
        X += (on[0] - X0) * held;
        Y += (on[1] - Y0) * held;
        small += (on[2] - 1) * held;
        shine += (on[3] - 1) * held;
      }
    }
    p[i] = X / near / px;
    p[i + 1] = (Y - lift[1] * vh) / near / px;
    p[i + 2] = z;
    p[i + 3] = mix(a.p[i + 3]! * fit, b.p[i + 3]!, k) * small;
    for (let j = 0; j < 3; j++) c[i + j] = mix(a.c[i + j]!, b.c[i + j]!, k);
    if (a.lean || b.lean) c[i + 1] = mix(a.c[i + 1]! * la, b.c[i + 1]! * lb, k);
    c[i + 1] = c[i + 1]! * shine;
    c[i + 3] = late;
    if (floor) {
      // It lay on the tilted floor. Now it leaves from where the window shows it.
      const q = sight(floor, x * near * px - floor.side, y * near * px - floor.mine.down, 0, vh),
        r = q.far > 0.12 ? 1 : 0;
      p[i] = q.x / px;
      p[i + 1] = q.y / px - 2 * lift[1] * tall;
      p[i + 2] = 0;
      p[i + 3] = (p[i + 3]! * near) / Math.max(0.3, q.far);
      c[i + 1] = c[i + 1]! * r;
    }
  }
  return { p, c, move: [0, 0] };
}
/** Before the first picture: every light far away and dark, so it can fly in. */
function distant(b: Shape): Shape {
  const p = b.p.slice(),
    c = b.c.slice();
  for (let i = 0; i < N * 4; i += 4) {
    p[i] = p[i]! * 1.9;
    p[i + 1] = p[i + 1]! * 1.5 + 1.5;
    p[i + 2] = b.lean ? p[i + 2]! * 1.5 : p[i + 2]! - 24;
    c[i + 1] = 0;
  }
  return { p, c, move: b.move, middle: b.middle, whirl: b.whirl, lean: b.lean };
}
/** The discs turn and the rope of the gate runs for `REST` after somebody last did something. */
const NAP = 125;
/** A stream takes this long, in seconds, and lights that land on the first page this long. */
const LONG = 1.55,
  SOON = 1.5;
type Trip = {
  a: Shape;
  /** `a` was made for this trip only. */ mine: boolean;
  to: Scene;
  /** The scene before it. */ last: Scene | null;
  flow: number;
  front: Front;
  /** How far it is, from 0 to 1, and which way it goes: 1, or -1 when somebody turns round halfway. */ k: number;
  way: 1 | -1;
  secs: number;
  /** The scene of `a`, if it is on the road, and is the new one on it? How high the pictures are, in pixels. */ of: Scene | null;
  on: boolean;
  ha: number;
  /** Where on the page the two pictures hang, in pixels from its top. */ from: number;
  top: number;
  /** What the first picture had: the gate, an open sky, and a turned ring. */ gate: number;
  open: number;
  turned: boolean;
};
export function start(canvas: HTMLCanvasElement) {
  let gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      powerPreference: 'high-performance',
    }),
    pen: CanvasRenderingContext2D | null = null,
    prog: WebGLProgram,
    at: Record<string, WebGLUniformLocation | null> = {},
    spots: number[] = [],
    buffers = new WeakMap<Shape, WebGLBuffer[]>(),
    bound: [Shape | null, Shape | null] = [null, null],
    lay3: ReturnType<typeof tiler> | null = null,
    pave3: ReturnType<typeof paver> | null = null,
    /** The places of the lights' own numbers. */
    set: WebGLVertexArrayObject | null = null;
  /** Shapes nobody needs any more. Their memory is given back once something else is drawn. */
  const stale = new Set<Shape>();
  const still = stillPlease() || !gl;
  if (!gl) {
    pen = canvas.getContext('2d');
    // The pen draws a quarter of the lights, so the shapes and the words have to know.
    perCell.set(FEW);
    // And there is no road without one.
    document.documentElement.dataset.flat = '';
  }
  const ready = () => {
    if (!gl) return;
    const make = (type: number, text: string) => {
      const s = gl!.createShader(type)!;
      gl!.shaderSource(s, text);
      gl!.compileShader(s);
      if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS) && !gl!.isContextLost())
        throw new Error(gl!.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    prog = gl.createProgram()!;
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(gl.getProgramInfoLog(prog) ?? 'program');
    gl.useProgram(prog);
    at = Object.fromEntries(U.map((u) => [u, gl!.getUniformLocation(prog, u)]));
    lay3 = tiler(gl);
    pave3 = paver(gl);
    set = gl.createVertexArray();
    gl.bindVertexArray(set);
    gl.useProgram(prog);
    spots = ['pa', 'ca', 'wa', 'pb', 'cb', 'wb'].map((n) => gl!.getAttribLocation(prog, n));
    spots.forEach((x) => {
      gl!.enableVertexAttribArray(x);
      gl!.vertexAttribDivisor(x, 1);
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    buffers = new WeakMap();
    bound = [null, null];
  };
  ready();
  const held = (s: Shape) => {
      let b = buffers.get(s);
      if (!b) {
        const all = [s.p, s.c, ...(s.whirl ? [s.whirl] : [])];
        b = all.map(() => gl!.createBuffer()!);
        all.forEach((d, i) => {
          gl!.bindBuffer(gl!.ARRAY_BUFFER, b![i]!);
          gl!.bufferData(gl!.ARRAY_BUFFER, d, gl!.STATIC_DRAW);
        });
        buffers.set(s, b);
      }
      return b;
    },
    tidy = () => {
      for (const s of stale) {
        if (bound.includes(s)) continue;
        buffers.get(s)?.forEach((x) => gl!.deleteBuffer(x));
        buffers.delete(s);
        stale.delete(s);
      }
    },
    bind = (side: 0 | 1, s: Shape) => {
      if (bound[side] === s) return;
      held(s).forEach((b, i) => {
        gl!.bindBuffer(gl!.ARRAY_BUFFER, b);
        gl!.vertexAttribPointer(spots[side * 3 + i]!, 4, gl!.FLOAT, false, 0, 0);
      });
      const w = spots[side * 3 + 2]!;
      if (s.whirl) gl!.enableVertexAttribArray(w);
      else {
        gl!.disableVertexAttribArray(w);
        gl!.vertexAttrib4f(w, 0, 0, 0, 0);
      }
      bound[side] = s;
    };
  let v: View = view(innerWidth, innerHeight, perCell.get() > 1),
    sharp = 1,
    /** How many dots the picture may have. A slow computer gets half. */
    most = 5_400_000,
    shapes = new WeakMap<Scene, Shape>(),
    /** The same for the road of the first page, where a picture has less than the whole window. */
    ground: View = v,
    lain = new WeakMap<Scene, Shape>(),
    paved: Paved | null = null,
    /** How far the road has come up out of the dark, and how far the page had scrolled on it. */
    lit = 0,
    last3: Paved | null = null,
    along0 = 0,
    raf = 0,
    time = 0,
    /** The clock of the turning discs, and how fast it goes. Nobody there for a while: they come to rest, and nothing is drawn. */
    whirl = 0,
    brisk = 1,
    touched = performance.now(),
    /** The clock that wakes a resting picture. */
    nap: ReturnType<typeof setTimeout> | 0 = 0,
    napped = false,
    last = 0,
    turn = -1,
    /** The timed travel of the pages after the first. */
    trip: Trip | null = null,
    now: Now | null = null,
    /** Where the camera of Explore has come, and how long it has been on its way. */
    cam: (Eye & { t: number }) | null = null,
    mouseOn = 0,
    mx = 0,
    my = 0,
    gateAt = 0,
    /** How hard the gate is being pulled. */
    pull = 0,
    /** The page of the last trip. */
    page = location.pathname,
    /** The travel a moment ago, for the tails. */
    behind = { a: null as Shape | null, b: null as Shape | null, t: 0 },
    slow = 0,
    /** How long one picture takes here when there is nothing to draw. Saving power, Safari shows 30 a second and not 60. */
    usual = 16.7,
    /** Pictures left in which nothing is drawn, to find that out. Only once. */
    idly = -1,
    count = 0,
    /** How far the page moves from one picture to the next. */
    drift = 0,
    lastY = scrollY,
    /** Seconds since the last picture. */
    gapNow = 0,
    /** The real time since the last picture, so a flight takes as long on a slow computer. */
    passed = 0,
    key = '',
    /** The shape on a still picture. */
    shown: Shape | null = null,
    seen = true,
    /** What the picture in the window was made of. */
    drawn = { of: [] as unknown[], sum: [] as number[] },
    /** Was the last one drawn, or was there nothing new? */
    busy = true,
    /** The tiles that stand higher, because somebody points at them or did a moment ago. */
    raised: { box: Tile; k: number }[] = [],
    /** How far the wipe over each board is, from 0 to 1. Then where its edge is now: for each scene, and for each board. */
    edges: Wipe[] = [];
  const glide = glider(() => !still && !!paved && paved.road.low < 1.57 && !stage.eye);
  const swept = new Map<Scene, number>(),
    /** How far the lights are on their flight to each board, from 0 to 1. */
    flown = new Map<Scene, number>(),
    wipes = new Map<Scene, Wipe>(),
    unseen = new Set<Scene>();
  const shapeOf = (s: Scene, on = !!trip?.on) => {
      const all = on ? lain : shapes;
      let x = all.get(s);
      if (!x) all.set(s, (x = s.shape(on ? ground : v)));
      return x;
    },
    /** Is a scene on the road right now? */
    wayOf = (s: Scene | null): Way => (paved && s ? 'lies' : null),
    /** The first page has a road, or another one. */
    pave = (few = false) => {
      paved = stage.story ? stage.road : null;
      if (!paved) return;
      lean(paved.road, scrollY + (still ? 0 : drift));
      const { w, h } = paved.road,
        n = view(w, h, perCell.get() > 1, v.tall),
        other =
          few ||
          n.tall !== ground.tall ||
          n.few !== ground.few ||
          Math.abs(n.w - ground.w) > 0.2 ||
          Math.abs(n.H / ground.H - 1) > 0.12;
      if (!other && n.W === ground.W && n.H === ground.H) return;
      ground = n;
      if (!other) return;
      lain = new WeakMap();
      ahead();
      if (trip?.on) settle();
    },
    /** Each board that comes into the window is wiped clean, once, from left to right. Then its lights are there. */
    sweep = (dt: number) => {
      wipes.clear();
      unseen.clear();
      edges = [];
      if (!paved) {
        flown.clear();
        return void swept.clear();
      }
      const { road: r, boards } = paved;
      for (const { scene, top, end } of stage.all) {
        const mine = boards.filter((b) => b[1] >= top - 1 && b[1] < end),
          high = Math.min(end, ...mine.map((b) => b[1])),
          low = Math.max(high, ...mine.map((b) => b[1] + b[3])),
          left = Math.min(r.vw, ...mine.map((b) => b[0])) - r.vw / 2,
          right = Math.max(left, ...mine.map((b) => b[0] + b[2] - r.vw / 2)),
          reach = (SLANT * (low - high)) / 2 + 12;
        let k = swept.get(scene) ?? (along0 >= top - 1 ? 1 : 0);
        // Whoever jumps past a board finds it wiped, and so does whoever has a wipe over the whole window.
        let f = flown.get(scene) ?? k;
        if (still || !mine.length || (trip?.to === scene && trip.k < 1) || low - along0 < r.vh * 0.3) k = f = 1;
        else if (stage.cut && along0 + r.vh > high) k = f = 1;
        else if (along0 + r.vh < high) k = f = 0;
        else if (along0 + r.vh * 0.94 > high) k = clamp(k + dt / WIPE);
        swept.set(scene, k);
        // The lights leave as soon as the line begins to run.
        flown.set(scene, (f = k ? clamp(f + dt / FLIGHT) : 0));
        // A board that nobody can see isn't drawn, also when the rest of its part is in the window.
        if (mine.length && (along0 + r.vh < high - r.vh * 0.1 || r.vh - low + along0 > r.out)) unseen.add(scene);
        // Usually it is ready long before.
        if (k && r.vh - end + along0 < r.out) shapeOf(scene, true);
        const e = k * k * (3 - 2 * k),
          to: Wipe = [k === 1 ? 1e6 : left - reach + (right - left + 2 * reach) * e, r.vh - (high + low) / 2 + along0];
        wipes.set(scene, to);
        for (const b of mine) edges[boards.indexOf(b)] = to;
      }
      for (let i = 0; i < boards.length; i++) edges[i] ??= [1e6, 0];
    },
    /** The old picture belongs to another window size. */
    settle = () => {
      if (!trip) return;
      trip.a = shapeOf(trip.to);
      trip.of = trip.on ? trip.to : null;
      trip.ha = trip.on ? ground.H : innerHeight;
      trip.mine = false;
      trip.k = 1;
      trip.way = 1;
    },
    /** One coming scene at a time, whenever the browser has nothing else to do. */
    idle = globalThis.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 60)),
    ahead = () => {
      const on = !!paved,
        next = stage.soon.find((x) => !(on ? lain : shapes).has(x));
      if (!next) return;
      idle(() => {
        const x = shapeOf(next, on);
        if (gl && !gl.isContextLost()) held(x);
        ahead();
      });
    },
    size = () => {
      remeasure();
      const w = innerWidth,
        h = innerHeight,
        // Never more dots than this, however large the window is.
        best = Math.min(devicePixelRatio || 1, 2, Math.sqrt(most / (w * h)));
      sharp = perCell.get() > 1 && w >= 700 ? Math.min(1, best) : best;
      const W = Math.round(w * sharp),
        H = Math.round(h * sharp);
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      const n = view(w, h, perCell.get() > 1);
      // On a phone the address bar comes and goes. That alone must not throw the lights about.
      if (Math.abs(n.w / v.w - 1) > 0.12 || n.tall !== v.tall || n.few !== v.few || Math.abs(n.w - v.w) > 0.4) {
        v = n;
        shapes = new WeakMap();
        ahead();
        settle();
        pave(true);
        key = '';
      }
      wake();
    },
    /** The words, as boxes from -1 to 1: where no light may be, and, a little larger and joined, what the lights fly around. */
    words = (flows = false, all = false) => {
      const calm = new Float32Array(WORDS * 4),
        apart = new Float32Array(WORDS * 4);
      let boxes: number[][] = [],
        n = 0;
      // In Explore the page's own words are away.
      if (!stage.eye)
        for (const el of document.querySelectorAll<HTMLElement>(flows ? `[data-calm], ${TEXT}` : '[data-calm]')) {
          const q = el.getBoundingClientRect();
          // On the road every picture has a board of its own, and no words lie on that but its own.
          // Only lights in flight cross the others, and they go below them.
          if (stage.road && !all && !el.closest('.board')) continue;
          if (!q.width || q.bottom < 0 || q.top > innerHeight || n === WORDS) continue;
          const at = (room: number) => [
            ((q.left - room) / innerWidth) * 2 - 1,
            1 - ((q.bottom + room) / innerHeight) * 2,
            ((q.right + room) / innerWidth) * 2 - 1,
            1 - ((q.top - room) / innerHeight) * 2,
          ];
          calm.set(middle(at(el.dataset.calm === undefined ? 2 : 7)), n++ * 4);
          boxes.push(at(24));
        }
      // Boxes that touch are one thing to fly around.
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!,
            b = boxes[j]!;
          if (a[0]! > b[2]! || b[0]! > a[2]! || a[1]! > b[3]! || b[1]! > a[3]!) continue;
          boxes[i] = [Math.min(a[0]!, b[0]!), Math.min(a[1]!, b[1]!), Math.max(a[2]!, b[2]!), Math.max(a[3]!, b[3]!)];
          boxes = boxes.filter((_, k) => k !== j);
          j = i;
        }
      boxes.forEach((b, i) => apart.set(middle(b), i * 4));
      return { calm, apart, boxes };
    },
    middle = ([a, b, c, d]: number[]) => [(a! + c!) / 2, (b! + d!) / 2, (c! - a!) / 2, (d! - b!) / 2],
    river = new Float32Array(BENDS),
    /** The stream runs across the middle, and bends to where the words leave room. */
    bend = (boxes: number[][], dt: number) => {
      const room = BAND + 0.05,
        want = Array.from({ length: BENDS }, (_, i) => {
          const x = (i / (BENDS - 1)) * 2 - 1,
            y = 0.09 * Math.sin(x * 2.4 + 0.6),
            shut = boxes.filter((b) => b[0]! < x + 0.14 && b[2]! > x - 0.14),
            free = (q: number) =>
              q < 0.72 && q > -0.76 && shut.every((b) => q + room <= b[1]! + 1e-6 || q - room >= b[3]! - 1e-6);
          if (free(y)) return y;
          const best = shut
            .flatMap((b) => [b[1]! - room, b[3]! + room])
            .filter(free)
            .sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0];
          return best ?? y;
        }),
        soft = want.map((y, i) => (want[Math.max(0, i - 1)]! + y * 2 + want[Math.min(BENDS - 1, i + 1)]!) / 4),
        k = dt ? 1 - Math.exp(-dt * 5) : 1;
      soft.forEach((y, i) => (river[i]! += (y - river[i]!) * k));
    },
    /** Which two shapes we are between, on every page where the lights fly in their own time. */
    read = (): Omit<Now, 'was'> | null => {
      const spot = stage.story?.(),
        want = spot ? spot.scene : stage.scene,
        top = spot ? spot.top : stage.eye ? scrollY : 0;
      pave();
      if (!want) return null;
      const on = !!paved,
        drift0 = drift,
        // Where the middle of a picture is, that begins at `y` and is `h` high. The browser shows it together with the page of the next moment.
        lift = (y: number, h: number) => (scrollY + (still ? 0 : drift0) - y - h / 2) / innerHeight + 0.5;
      // The same picture, and the page has just got a road or lost it.
      if (trip && trip.on !== on && trip.to === want && turn === stage.turn) {
        trip.on = on;
        settle();
      }
      // On the road every part has its own lights on its own board, and `flying` brings the ones of a new board.
      if (trip?.on && on && spot && trip.to !== want && turn === stage.turn) {
        if (trip.mine) stale.add(trip.a);
        trip = {
          ...trip,
          ...{ a: shapeOf(want, on), of: want, ha: ground.H, mine: false, to: want, last: null, flow: 0, k: 1, way: 1 },
          ...{ from: top, top, gate: want.gate ? 1 : 0, open: want.open ? 1 : 0, turned: !!want.turns },
        };
      }
      // Turning round halfway plays the same trip backwards, so nothing starts again.
      if (trip && spot && turn === stage.turn && trip.last && !trip.mine && trip.k < 1) {
        if (trip.way > 0 && want === trip.last && trip.to !== want) trip.way = -1;
        else if (trip.way < 0 && want === trip.to) trip.way = 1;
      }
      const back = !!trip && trip.way < 0 && want === trip.last;
      if (back && trip!.k <= 0) {
        const s = trip!;
        trip = {
          ...s,
          a: s.a,
          of: on ? want : null,
          to: want,
          last: null,
          flow: 0,
          k: 1,
          way: 1,
          top: s.from,
          gate: 0,
          open: 0,
          turned: !!want.turns,
        };
      } else if (!trip || (trip.to !== want && !back) || turn !== stage.turn) {
        const b = shapeOf(want, on),
          cut = still || stage.cut,
          // Another page, or the map of Explore: what lay on the road, or didn't, leaves from where it is in the window.
          leaves = !!now && (!!now.road !== on || page !== location.pathname),
          there = !now || (now.t === 1 && !now.floor?.map && !(leaves && now.road)),
          // A shape that has arrived can leave as it is, so nothing jumps.
          a = !now ? (still ? b : distant(b)) : there ? now.b : now.t === 0 && !leaves ? now.a : freeze(now),
          old = trip;
        if (old) {
          if (old.mine && old.a !== a) stale.add(old.a);
          if (old.to.once && old.to !== want && shapes.has(old.to) && shapeOf(old.to, false) !== a)
            stale.add(shapeOf(old.to, false));
        }
        const flow =
          cut || !now ? 0 : spot ? (top < (old?.top ?? 0) ? -1 : 1) : page !== location.pathname ? 1 : stage.flow;
        page = location.pathname;
        const first = !!now && a === now.a && a !== now.b,
          ha = !old ? (on ? ground.H : innerHeight) : first ? old.ha : now!.of.H;
        trip = {
          a,
          of: !on || leaves ? null : !old ? want : a === now?.b ? old.to : first ? old.of : null,
          on,
          ha,
          mine: !now || !there || !!old?.to.once,
          to: want,
          last: old?.to ?? null,
          flow,
          front: flow ? reach(a) : [-1, 1, 2],
          k: cut ? 1 : 0,
          way: 1,
          secs: !now ? SOON : flow ? Math.max(LONG, stage.scene === want ? stage.secs : 0) : stage.secs,
          from: !old
            ? top
            : leaves
              ? scrollY + drift - ha / 2 - (now!.lift[1] - 0.5) * innerHeight
              : first
                ? old.from
                : old.top,
          top,
          gate: now?.gate ?? 0,
          open: now?.open ?? (want.open ? 1 : 0),
          turned: !!old?.to.turns && there,
        };
        if (flow) bend(words(true).boxes, 0);
        turn = stage.turn;
      }
      if (trip.way < 0) trip.from = top;
      else trip.top = top;
      trip.k = clamp(trip.k + (trip.way * passed) / trip.secs);
      const k = trip.k,
        to = (a: number, on?: boolean) => a + ((on ? 1 : 0) - a) * k,
        of = on ? ground : v;
      return {
        a: trip.a,
        b: shapeOf(trip.to, on),
        t: k,
        fly: trip.flow ? 0 : (trip.to.fly ?? 0),
        gate: to(trip.gate, trip.to.gate),
        open: to(trip.open, trip.to.open),
        spin: [trip.turned ? stage.spin : 0, trip.to.turns ? stage.spin : 0],
        lift: [lift(trip.from, trip.ha), lift(trip.top, of.H)],
        road: paved,
        ways: [wayOf(trip.of), wayOf(on ? trip.to : null)],
        of,
        fit: trip.ha / of.H,
        time,
        whirl,
        wide: (of.w * 1.04 * innerWidth) / of.W,
        belt: trip.a.belt ?? shapeOf(trip.to, on).belt ?? of.w * 1.04,
        tall: (of.h * innerHeight) / of.H,
        flow: trip.flow,
        river,
        front: trip.front,
        drip: still ? 1e4 : stage.drip,
      };
    },
    /** Explore: the lights land on their map, then the floor tilts back and the camera goes where the visitor sends it. */
    roam = (dt: number): Omit<Now, 'was'> | null => {
      const want = stage.eye;
      if (!want || !now || !trip || trip.k < 1 || turn !== stage.turn || trip.to !== stage.scene) {
        stage.pose = cam = null;
        return null;
      }
      const shape = shapeOf(trip.to),
        c = (cam ??= { x: 0, y: 0, high: 1, tilt: 0, t: 0 });
      c.t += dt;
      // It starts softly, and after that it follows the hand.
      const ease = 1 - Math.exp(-dt * 9 * clamp(c.t / 0.9));
      for (const k of ['x', 'y', 'high', 'tilt'] as const) c[k] += (want[k] - c[k]) * ease;
      stage.pose = c;
      trip.top = scrollY;
      const mine: Place = { scene: trip.to, shape, down: c.y };
      return {
        ...now,
        a: shape,
        b: shape,
        t: 1,
        fly: 0,
        gate: 0,
        open: 0,
        spin: [0, 0],
        lift: [0, 0],
        road: null,
        ways: [null, null],
        fit: 1,
        time,
        whirl,
        flow: 0,
        front: [-1, 1, 2],
        floor: { tilt: c.tilt, high: c.high, at: c.y, side: c.x, mine, map: shape.grid },
      };
    },
    /** The tile under the pointer rises a little, and the one before it goes back. */
    point = (dt: number) => {
      const f = now?.floor;
      let hit: Tile | undefined;
      if (f && stage.mouse.on) {
        const px = innerHeight / 2 / v.h,
          q = under(f, (stage.mouse.x * innerWidth) / 2, (stage.mouse.y * innerHeight) / 2, innerHeight),
          x = (q.x + f.side) / px,
          y = (q.y + f.mine.down) / px;
        hit = f.mine.shape.tiles?.find(
          ([a, b, w, h, , hole]) =>
            w < v.w && Math.abs(x - a) < w && Math.abs(y - b) < h && Math.hypot(x - a, y - b) >= hole,
        );
      }
      if (hit && !raised.some((r) => r.box === hit)) raised = [{ box: hit, k: 0 }, ...raised].slice(0, 2);
      for (const r of raised) r.k += ((r.box === hit ? 1 : 0) - r.k) * (1 - Math.exp(-dt * 12));
      raised = raised.filter((r) => r.k > 0.004);
    },
    /** The lights of the circle under the mouse swirl around the mouse. When it leaves, they finish their turn, and lie as they lay before. */
    swirl = (dt: number) => {
      const s = still || stage.eye ? null : stage.stir,
        of = now?.of ?? v,
        px = of.H / 2 / of.h,
        [x, y] = s ? [(s.x - of.W / 2) / px, (of.H / 2 - s.y) / px] : [1e9, 1e9];
      let on = discs.find((d) => Math.hypot(d.x - x, d.y - y) < 0.02);
      if (s && !on) {
        // Never more than the chip has places for: the one that has almost stopped goes.
        discs = discs.sort((a, b) => b.k - a.k).slice(0, STIRS - 1);
        discs.push((on = { x, y, k: 0, turn: 0, to: [0, 0], r: s.r / px }));
      }
      for (const d of discs) {
        const here = d === on;
        d.k += ((here ? 1 : 0) - d.k) * (1 - Math.exp(-dt * (here ? 5 : 3.5)));
        if (here) d.turn += dt * brisk * +QUICK * d.k;
        else d.turn += (Math.ceil(d.turn / 6.2831853 - 0.02) * 6.2831853 - d.turn) * (1 - Math.exp(-dt * 3.5));
        for (const i of [0, 1] as const)
          d.to[i] += ((here ? s!.at[i] * d.r * 0.8 : 0) - d.to[i]) * (1 - Math.exp(-dt * (here ? 9 : 4)));
      }
      discs = discs.filter((d) => d === on || d.k > 0.004);
    },
    /**
     * Things on the page that travel with the lights of a scene. For a place in its part of the page, in pixels: how far it is from where it lies,
     * and how large, from 0 to 1. Then where it is in the window, from the middle, and how small and how clear the road makes it.
     */
    along = (scene: Scene, top: number) => {
      const n = now,
        road = n?.road?.road,
        came = trip?.to === scene,
        left = trip?.last === scene && !came;
      if (n && road && (n.t === 1 || !came)) {
        // On the road nothing travels. A thing is there as soon as the wipe has passed it.
        const wipe = wipes.get(scene),
          ball = lain.get(scene)?.lean?.ball;
        if (!wipe || !lain.has(scene)) return null;
        return (x: number, y: number): [number, number, number, number, number, number, number] => {
          const x0 = x - n.of.W / 2,
            u = road.vh - (y + top) + along0,
            [X, Y, size, clear] = onRoad(road, 'lies', x0, u, ball ? u : null);
          return [
            ...([0, 0, clamp((wipe[0] - x0 + SLANT * (u - wipe[1])) / 50)] as const),
            ...([X, Y - road.vh / 2, size, clear] as const),
          ];
        };
      }
      if (!n || (!came && !left)) return null;
      const of = n.of,
        r = n.road?.road,
        mid = r ? -r.vh / 2 : 0,
        path = n.ways[came ? 1 : 0],
        laid = (x: number, y: number, disc: number) => {
          if (!r) return [x, y, 1, 1] as const;
          const [X, u, size, clear] = onRoad(r, path, x, y - mid, (came ? n.b : n.a).lean?.ball ? disc - mid : null);
          return [X, u + mid, size, clear] as const;
        };
      return (x: number, y: number, late: number): [number, number, number, number, number, number, number] => {
        const x0 = x - of.W / 2,
          y0 = innerHeight / 2 - (y + top - scrollY - (still ? 0 : drift)),
          [X, Y, size, clear] = laid(x0, y0, y0),
          is = (dx: number, dy: number, k: number) =>
            [dx, dy, k, X, Y, size, clear] as [number, number, number, number, number, number, number];
        if (n.t === 1) return is(0, 0, came ? 1 : 0);
        if (!n.flow) {
          const k = land(clamp(n.t * 1.55 - late * 0.55));
          return is(0, 0, came ? k : 1 - k);
        }
        // The lights of one circle come from everywhere, so it goes with the middle of them.
        const at = (x0 * 2) / innerWidth,
          w = came
            ? way(n.flow, n.front, n.t, late, 0)
            : way(n.flow, n.front, n.t, late, (x0 * 2 * of.h) / of.H / (n.fit || 1)),
          sx = came ? mix(-n.flow, mix(at, n.flow, 0.6), w.k) : mix(mix(at, -n.flow, 0.3), n.flow, w.k),
          far = came ? 1 - w.down : w.up,
          [dx, dy] = curl((sx * innerWidth) / 2 - x0, (high(river, sx) * innerHeight) / 2 - y0, n.flow, w),
          qx = x0 + dx * far,
          qy = y0 + dy * far,
          [mx, my] = laid(qx, qy, y0);
        // On its way it leaves the road just as its lights do.
        return is(qx + (mx - qx) * (1 - far) - X, Y - qy - (my - qy) * (1 - far), 1 - far);
      };
    },
    carry = () => {
      const n = now;
      if (!still && gl && !stage.eye) stage.tip?.(scrollY + drift);
      if (n && trip && !still) for (const r of stage.rides) r.go(along(r.scene, r.top()));
      for (const g of stage.tags) {
        const go = n && along(g.scene, g.top()),
          s = n && (trip!.to === g.scene ? n.b : n.road ? lain.get(g.scene) : n.a);
        if (!go || !s?.tags || stage.eye) {
          g.go([]);
          continue;
        }
        g.go(
          s.tags.map(([x, y, z, r, own = r]) => {
            const q = project(x, y, z, n.of),
              px = (q.near * n.of.H) / v.h / 2,
              up = r * px + 20,
              [dx, dy, k, X, Y, size, clear] = go(q.x, q.y + up, 0.7),
              // Its thing lies further up the road than the name.
              [, , , thingX, thingY, thingSize] = go(q.x, q.y, 0.7),
              // Words fill a narrow window from side to side, so there a name shrinks where it stands and never crosses them.
              by = still || v.tall ? 0 : 1;
            return {
              x: X + n.of.W / 2 + dx * by,
              y: innerHeight / 2 - Y + scrollY + (still ? 0 : drift) - g.top() + dy * by,
              size: (still ? 1 : k) * size * clear,
              up: thingY - Y,
              aside: thingX - X,
              r: own * px * thingSize,
              lies: { x: q.x, y: q.y },
            };
          }),
        );
      }
    },
    project = (x: number, y: number, z: number, of = v) => {
      const far = 10 - z;
      return {
        x: ((((x / of.w) * 10) / far + 1) / 2) * of.W,
        y: ((1 - ((y / of.h) * 10) / far) / 2) * of.H,
        near: far < 0.3 ? 0 : 10 / far,
      };
    };
  /** The road without a graphics chip: flat bands and boards. */
  const ribbon = (x: CanvasRenderingContext2D, { road, tops, paint, boards }: Paved) => {
    const y = (page: number) => (page - along0) * sharp;
    x.globalAlpha = 1;
    paint.forEach((c, i) => {
      const top = i ? y(tops[i]!) : 0;
      x.fillStyle = `rgb(${c.map((q) => Math.round(q * 255)).join()})`;
      x.fillRect(0, top, road.vw * sharp, y(tops[i + 1]!) - top);
    });
    x.fillStyle = '#0e1417';
    x.fillRect(0, y(tops.at(-1)!), road.vw * sharp, canvas.height);
    for (const [left, top, w, h, round] of boards) {
      x.beginPath();
      x.roundRect?.(left * sharp, y(top), w * sharp, h * sharp, round * sharp);
      x.fill();
    }
  };
  /** Without a graphics chip: the same lights, once, with a pen. */
  const byPen = () => {
    const n = now!,
      x = pen!,
      s = n.t < 0.5 ? n.a : n.b,
      W = canvas.width,
      step = FEW;
    x.clearRect(0, 0, W, canvas.height);
    if (last3 && lit) ribbon(x, last3);
    const holes = words().calm,
      lift = n.lift[n.t < 0.5 ? 0 : 1];
    for (let i = 0; i < N / step; i++) {
      const j = i * 4,
        w = s.lean && s.whirl![j + 2] ? s.whirl! : null,
        // It leans towards you, as the graphics chip would show it.
        m = w && leaned(s.lean!, s.p[j]! - w[j]!, s.p[j + 1]! - w[j + 1]!, s.p[j + 2]!),
        q = m ? project(m.x + w![j]!, m.y + w![j + 1]!, 0) : project(s.p[j]!, s.p[j + 1]!, s.p[j + 2]!);
      if (!q.near || q.near > 6) continue;
      const heat = s.c[j]!,
        X = (q.x / innerWidth) * 2 - 1,
        Y = 1 - (q.y / innerHeight) * 2 + 2 * lift;
      let bright = s.c[j + 1]! * (m ? m.lit : 1);
      for (let k = 0; k < WORDS; k++)
        if (Math.abs(X - holes[k * 4]!) < holes[k * 4 + 2]! && Math.abs(Y - holes[k * 4 + 1]!) < holes[k * 4 + 3]!)
          bright = 0;
      if (n.gate && heat > 0.5 && s.p[j]! < gateAt) bright = 0;
      const mint = s.c[j + 2]! > 0.5,
        r = Math.max(0.8, s.p[j + 3]! * q.near * 0.0042 * innerHeight * sharp),
        left = q.x * sharp,
        top = (q.y - lift * innerHeight) * sharp;
      x.globalAlpha = clamp(bright);
      if (r > 5) {
        ball(x, heat > 0.5 ? 'hot' : mint ? 'mint' : 'gray', left, top, r);
        continue;
      }
      x.fillStyle = heat > 0.5 ? '#FF6B2B' : mint ? '#3DCCA3' : '#CCDEE6';
      x.beginPath();
      x.arc(left, top, r, 0, 7);
      x.fill();
    }
  };
  /** Under the lights of every other page lie the same low tiles, seen from straight above. They come when the lights land, and go when they leave. */
  const slabs = (n: Now) => {
    // The road is ground enough.
    if (n.road || (lit > 0.02 && n.a !== n.b)) return;
    const a = n.a === n.b ? undefined : n.a.tiles,
      b = n.b.tiles,
      px = innerHeight / 2 / v.h,
      lay = (list: Tile[], dim: number, lift: number, moves = false) => {
        if (list.length && dim > 0.004)
          lay3!.tiles(
            list,
            FLAT,
            -lift * innerHeight,
            dim,
            [px, px],
            [],
            thickAt(innerWidth, innerHeight),
            false,
            moves,
          );
      };
    if (!a && !b) return;
    gl!.enable(gl!.BLEND);
    if (a && b && !n.flow && a.length === b.length && n.t < 1) {
      // Another answer to the same question: the tiles only change their size.
      const t = Math.min(1, n.t * 1.35),
        k = t * t * (3 - 2 * t);
      return lay(
        a.map((x, i) => x.map((q, j) => (j < 6 ? q + (b[i]![j]! - q) * k : k < 0.5 ? q : b[i]![j]!)) as Tile),
        1,
        n.lift[0] + (n.lift[1] - n.lift[0]) * k,
        true,
      );
    }
    if (a) lay(a, clamp(1 - n.t / (n.flow ? 0.07 : 0.22)), n.lift[0]);
    if (b) lay(b, n.a === n.b ? 1 : clamp((n.t - 0.72) / 0.28), n.lift[1]);
  };
  /** Everything the picture is made of. As long as none of it changes, the picture in the window is right, and drawing it again would be a repeat. */
  const same = () => {
    const n = now!,
      f = n.floor,
      all = [n.a, n.b, ...others().map((x) => lain.get(x.scene)!)],
      moves = (n.t < 1 && !f) || !!n.road || all.some((x) => x.move.some(Boolean)),
      of: unknown[] = [...all, last3, ...raised.map((x) => x.box)],
      round = (x: number) => Math.round(x * 5000),
      sum = [
        ...[
          n.t,
          n.was,
          n.fly,
          n.gate,
          n.open,
          ...n.spin,
          ...n.lift,
          ...n.ways.map((w) => (w ? 1 : 0)),
          lit,
          lit > 0.002 ? along0 : 0,
          n.road?.road.tilt ?? 0,
          n.fit,
          n.wide,
          n.tall,
          n.flow,
          n.drip,
          stage.pace,
        ],
        all.some((x) => x.whirl) ? whirl : 0,
        ...edges.map((x) => x[0]),
        ...flown.values(),
        ...[gateAt, pull, mouseOn, mouseOn < 1e-3 ? 0 : mx, mouseOn < 1e-3 ? 0 : my, moves ? time : 0],
        ...[canvas.width, canvas.height, innerWidth, innerHeight, perCell.get()],
        ...(f ? [f.tilt, f.high, f.at, f.side, f.mine.down] : []),
        ...raised.map((x) => x.k),
        ...discs.flatMap((d) => [d.k, d.turn, ...d.to]),
      ].map(round);
    // Words can move without anything else changing, for example when an answer arrives.
    sum.push(...Array.from(words().calm, round));
    const still =
      of.length === drawn.of.length &&
      sum.length === drawn.sum.length &&
      of.every((x, i) => x === drawn.of[i]) &&
      sum.every((x, i) => x === drawn.sum[i]);
    drawn = { of, sum };
    return still;
  };
  const draw = () => {
    const n = now!;
    if (pen) return byPen();
    if (!gl || gl.isContextLost()) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const floor = n.floor;
    if (last3 && lit > 0.002) {
      gl.disable(gl.BLEND);
      pave3!(last3, along0, lit, edges, still ? -1 : time);
      gl.enable(gl.BLEND);
    }
    if (!floor) {
      slabs(n);
      prints(n);
      return lights({ ...n, ...(n.road && n.t === 1 && trip ? flying(trip.to) : null) }, null);
    }
    const px = innerHeight / 2 / v.h,
      // Thin ones, so the galaxies on them don't hide the names behind.
      thick = thickAt(innerWidth, innerHeight) * (floor.map ? 0.35 : 1),
      few = perCell.get() > 1,
      p = floor.mine;
    gl.enable(gl.BLEND);
    if (floor.tilt > 0.004) {
      const g = square(innerWidth),
        m = floor.map;
      if (m) lay3!.floor(floor, [floor.side - m[0] * px, floor.at - m[1] * px], [m[2] * px, m[3] * px], 1, thick);
      else lay3!.floor(floor, [0, floor.at + innerHeight / 2], [g, g], 1, thick);
    }
    // Seen from straight above, height is hard to see, so it comes up further there.
    const up: Lifted[] = raised.map((r) => ({
      box: r.box,
      up: r.k * (LOOK.top - LOOK.low) * (1 + 2 * clamp(1 - floor.tilt * 3)),
    }));
    if (p.shape.tiles) lay3!.tiles(p.shape.tiles, floor, p.down, 1, [px, px], up, thick, few, false, floor.side);
    lights({ ...n, a: p.shape, b: p.shape, gate: 0, spin: [0, 0], lift: [0, 0] }, p, up);
  };
  /** The parts in the window beside the one that somebody reads. All of them are lit, each on its own board. */
  const others = () => {
    const r = now?.road?.road;
    if (!r || !trip) return [];
    const up = (y: number) => r.vh - y + along0;
    return stage.all.filter(
      ({ scene, top, end }) =>
        scene !== trip!.to && up(top) > 0 && up(end) < r.out && lain.has(scene) && !unseen.has(scene),
    );
  };
  /** The lights of a board that has just come into the window: they fly there along the road, from the board before it. */
  const flying = (scene: Scene): Partial<Now> | null => {
    const t = flown.get(scene) ?? 1,
      i = stage.all.findIndex((x) => x.scene === scene),
      from = stage.all[i - 1];
    if (t >= 1 || !from || !lain.has(from.scene) || !lain.has(scene)) return null;
    const a = lain.get(from.scene)!,
      b = lain.get(scene)!,
      at = (top: number) => (along0 - top - ground.H / 2) / innerHeight + 0.5;
    return {
      ...{ a, b, t, was: Math.max(0, t - 0.035), fly: 0, flow: 0, fit: 1, open: 0, of: ground },
      wipe: undefined,
      gate: scene.gate ? t * t : 0,
      spin: [from.scene.turns ? stage.spin : 0, scene.turns ? stage.spin : 0],
      lift: [at(from.top), at(stage.all[i]!.top)],
      ways: ['lies', 'lies'],
      belt: (a.move[1] ? a.belt : b.belt) ?? ground.w * 1.04,
    };
  };
  const prints = (n: Now) => {
    for (const { scene, top } of others()) {
      const a = lain.get(scene)!,
        spin = scene.turns ? stage.spin : 0,
        lift = (along0 - top - ground.H / 2) / innerHeight + 0.5;
      lights(
        {
          ...n,
          ...{ a, b: a, t: 1, was: 1, fly: 0, flow: 0, fit: 1, open: 0, of: ground },
          wipe: wipes.get(scene),
          gate: +!!scene.gate,
          spin: [spin, spin],
          lift: [lift, lift],
          ways: ['lies', 'lies'],
          belt: a.belt ?? ground.w * 1.04,
          ...flying(scene),
        },
        null,
      );
    }
  };
  const lights = (n: Now, p: Place | null, up: Lifted[] = []) => {
    if (!gl) return;
    gl.bindVertexArray(set);
    gl.useProgram(prog);
    bind(0, n.a);
    bind(1, n.b);
    tidy();
    const f = (k: string, ...a: number[]) =>
      a.length === 1
        ? gl!.uniform1f(at[k]!, a[0]!)
        : a.length === 2
          ? gl!.uniform2f(at[k]!, a[0]!, a[1]!)
          : a.length === 3
            ? gl!.uniform3f(at[k]!, a[0]!, a[1]!, a[2]!)
            : gl!.uniform4f(at[k]!, a[0]!, a[1]!, a[2]!, a[3]!);
    f('t', n.t);
    f('sway', n.road && !p && !still ? 1 : 0);
    f('time', still ? 20 : time);
    f('whirl', still ? 0 : whirl);
    // A tail shows where a light was a moment ago, also when it was the scrolling that moved it.
    f('was', still ? n.t : n.was);
    f('fly', n.fly);
    f('pull', pull);
    f('gate', gateAt);
    f('gateOn', n.gate);
    f('win', canvas.width, canvas.height);
    f('wide', n.wide);
    f('belt', n.belt);
    f('seat', n.of.H / innerHeight);
    f('fit', n.fit);
    f('few', perCell.get() > 1 ? 1.5 : 1);
    f('lift', ...n.lift);
    f('open', n.open);
    f('scale', 10.4 / n.wide, 10 / n.tall);
    f('moveA', ...n.a.move);
    f('moveB', ...n.b.move);
    f('spin', ...n.spin);
    f('middleA', ...((p ? null : n.a.middle) ?? [0, 0]));
    f('middleB', ...(n.b.middle ?? [0, 0]));
    // Lights part for the pointer only while you look straight down on them. A tile rises instead, and keeps its picture whole.
    f('mouse', mx, my + (p ? (2 * p.down) / innerHeight : 0));
    f(
      'mouseOn',
      mouseOn *
        (1 - Math.max(0, ...discs.map((d) => d.k))) *
        (p ? (p.shape.tiles?.some((x) => x[2] < v.w) ? 0 : clamp(1 - n.floor!.tilt * 8)) : 1),
    );
    f('asp', v.w / v.h);
    f('flow', n.flow);
    f('front', ...n.front);
    f('drip', n.drip);
    f('pace', stage.pace);
    const q = p && n.floor!,
      thick = thickAt(innerWidth, innerHeight),
      px = innerHeight / 2 / v.h;
    gl.uniform4f(
      at.tilt!,
      ...((q ? [Math.cos(q.tilt), Math.sin(q.tilt), q.high] : [1, 0, 1]) as [number, number, number]),
      eyeAt(innerHeight),
    );
    f('pane', innerWidth / 2, innerHeight / 2);
    f('off', p?.down ?? 0);
    f('side', (p && n.floor?.side) || 0);
    f('dim', 1);
    const wipe = n.wipe ?? (n.t === 1 && trip ? wipes.get(trip.to) : null);
    f('wipe', wipe?.[0] ?? 1e6, wipe ? wipe[1] - innerHeight / 2 : 0);
    const r = p ? undefined : n.road?.road;
    f('lies', n.ways[0] ? 1 : 0, n.ways[1] ? 1 : 0);
    gl.uniform4f(at.cam!, r?.S ?? 1, r?.C ?? 0, r?.eye ?? 1, r?.vh ?? 0);
    f('bend', r?.far ?? 0, r?.bend ?? 1, r?.end ?? 0, r?.out ?? 1);
    const slot = Array.from({ length: STIRS }, (_, i) => discs[i]);
    gl.uniform4fv(
      at.stir!,
      slot.flatMap((d) => (d ? [d.x, d.y, ...d.to] : [0, 0, 0, 0])),
    );
    gl.uniform2fv(
      at.stirs!,
      slot.flatMap((d) => (d ? [d.k, d.turn] : [0, 0])),
    );
    gl.uniform4fv(
      at.upBox!,
      [0, 1].flatMap((k) => up[k]?.box.slice(0, 4).map((x) => x * px) ?? [0, 0, 0, 0]),
    );
    gl.uniform4f(
      at.lean!,
      ...([n.a, n.b].flatMap((q) => [q.lean?.by ?? 0, +!!q.lean?.ball]) as [number, number, number, number]),
    );
    f('puff', n.a.grid ? 1 : 0, n.b.grid ? 1 : 0);
    f('upZ', (up[0]?.up ?? 0) * thick, (up[1]?.up ?? 0) * thick);
    const w = words(!!n.flow && n.t < 1, !!n.road && !n.flow && n.t < 1);
    if (n.flow && n.t < 1) bend(w.boxes, gapNow);
    gl.uniform4fv(at.calm!, w.calm);
    gl.uniform4fv(at.part!, w.apart);
    gl.uniform1fv(at.river!, river);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(N / perCell.get()));
  };
  const frame = (t: number) => {
    raf = 0;
    // Asked for first, so one picture that goes wrong doesn't stop all the ones after it.
    // When everything rests, eight looks a second are enough to see if something has changed.
    if (brisk <= 0.003 && (still || !busy) && idly <= 0 && (!now || now.t === 1)) nap ||= setTimeout(rise, NAP);
    else wake();
    // After a rest, the first movement isn't one long picture.
    const gap = Math.min(t - last, nap || napped ? 17 : Infinity),
      /** The gap before this picture says how long the last one took, if there was one. */
      work = busy;
    last = t;
    napped = !!nap;
    // The first picture can be dated a little before the clock was started.
    const dt = clamp(gap / 1000 || 0.016, 0.001, 0.05),
      glides = glide.step(dt);
    const went = scrollY - lastY;
    // Nobody scrolls half a window in one picture. That was a jump, and it is over.
    drift = gap < 40 && !glides && Math.abs(went) < innerHeight / 2 ? clamp(went, -90, 90) : 0;
    lastY = scrollY;
    brisk += ((t - touched < REST ? 1 : 0) - brisk) * (1 - Math.exp(-dt * 1.6));
    // The discs and the rope of the gate have one clock, so they come to rest together.
    if (brisk > 0.003) {
      time += dt * brisk;
      whirl += dt * brisk;
    }
    gapNow = dt;
    passed = Math.min(1, gap / 1000 || 0.016);
    mouseOn += ((stage.eye ? 0 : stage.mouse.on) - mouseOn) * (1 - Math.exp(-dt * 5));
    mx += (stage.mouse.x - mx) * (1 - Math.exp(-dt * 14));
    my += (stage.mouse.y - my) * (1 - Math.exp(-dt * 14));
    // The gate stands on its own rope, whichever part somebody reads.
    const rope = stage.all.find((x) => x.scene.gate && lain.has(x.scene)),
      belt = (rope && lain.get(rope.scene)!.belt) ?? now?.belt ?? v.w * 1.04,
      there = (stage.gate * 2 - 1) * belt,
      had = gateAt;
    gateAt = still ? there : had + (there - had) * (1 - Math.exp(-dt * 24));
    pull += (clamp((gateAt - had) / dt / 14, -1, 1) - pull) * (1 - Math.exp(-dt * 7));
    const next = roam(dt) ?? read();
    now = next && { ...next, was: next.t };
    // A jump brings another board, and without movement this is the only picture of it.
    if (still) gateAt = there;
    if (now) {
      if (behind.a !== now.a || behind.b !== now.b) behind = { a: now.a, b: now.b, t: now.t };
      behind.t += (now.t - behind.t) * (1 - Math.exp(-dt * 13));
      now.was = behind.t;
    }
    if (paved) {
      document.documentElement.dataset.lit = '';
      last3 = paved;
      along0 = scrollY + (still ? 0 : drift);
    }
    sweep(dt);
    lit += ((paved ? 1 : 0) - lit) * (still || stage.cut ? 1 : 1 - Math.exp(-dt * 6));
    if (Math.abs(lit - (paved ? 1 : 0)) < 0.004) lit = paved ? 1 : 0;
    point(dt);
    swirl(dt);
    carry();
    if (now) {
      if (still) {
        // Only when there is something else to show. A new scene fades in.
        const k = `${turn} ${paved ? along0 : 0} ${now.t} ${now.lift} ${stage.gate} ${stage.spin.toFixed(2)} ${canvas.width} ${canvas.height}`,
          other = now.b !== shown;
        // Two sections can start at the same place in the window, so the numbers alone don't say it.
        if (k !== key || other) {
          // The road is on the same canvas, so there it can't fade.
          if (other && key && !paved) {
            canvas.style.transition = 'none';
            canvas.style.opacity = '0';
          }
          key = k;
          shown = now.b;
          draw();
          requestAnimationFrame(() => {
            canvas.style.transition = 'opacity .5s';
            canvas.style.opacity = '1';
          });
        }
      } else if (idly <= 0) {
        busy = !same();
        if (busy) draw();
      }
    }
    // Too many slow pictures, and this computer gets a softer one. If that isn't enough, or it is very slow, it gets fewer lights.
    if (!still && gap > 0 && gap < 400) {
      if (idly > 0) {
        if (idly < 6) usual = Math.min(usual, gap);
        if (!--idly) usual = usual > 28 && usual < 40 ? usual : 16.7;
      } else if (work) slow = Math.max(0, slow + (gap > usual * 1.44 ? Math.min(6, gap / 24) : -1.5));
      count += gap / 16.7;
      if (count > 60 && slow > 40 && perCell.get() === 1 && idly < 0) {
        // Is it the lights, or does this browser always take so long?
        idly = 8;
        usual = 99;
        slow = 0;
      } else if (count > 60 && slow > 40 && perCell.get() === 1) {
        const full = Math.min(devicePixelRatio || 1, 2) ** 2 * innerWidth * innerHeight;
        if (most > 2_600_000 && full > 2_600_000 && gap < 60) most = 2_600_000;
        else perCell.set(FEW);
        slow = 0;
        size();
      }
    }
  };
  const rise = () => {
    clearTimeout(nap);
    nap = 0;
    wake();
  };
  const wake = () => {
    if (!raf && seen && !document.hidden) raf = requestAnimationFrame(frame);
  };
  stage.forget = (s) => {
    for (const all of [shapes, lain]) {
      const old = all.get(s);
      if (old) stale.add(old);
      all.delete(s);
    }
    key = '';
    wake();
  };
  if (innerWidth < 700 || matchMedia('(pointer: coarse)').matches) perCell.set(FEW);
  size();
  const lost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      raf = 0;
    },
    back = () => {
      gl = canvas.getContext('webgl2');
      drawn.of = [];
      ready();
      ahead();
      wake();
    },
    here = () => {
      touched = performance.now();
      if (nap) rise();
    },
    hidden = () => {
      drawn.of = [];
      last = performance.now();
      wake();
    },
    // The canvas rests while no part of the page shows it.
    eyes = new IntersectionObserver((es) => {
      // A part of the page was swapped for another one, as the slides of the demo are.
      if (es.some((e) => !e.target.isConnected)) return look();
      for (const e of es) windows.set(e.target, e.isIntersecting);
      seen = !windows.size || [...windows.values()].some(Boolean);
      drawn.of = [];
      last = performance.now();
      wake();
    }),
    windows = new Map<Element, boolean>(),
    look = () => {
      eyes.disconnect();
      windows.clear();
      document.querySelectorAll('[data-lights]').forEach((e) => eyes.observe(e));
      seen = true;
      ahead();
      wake();
    };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', back);
  document.addEventListener('visibilitychange', hidden);
  addEventListener('resize', size);
  for (const e of ['pointermove', 'pointerdown', 'wheel', 'touchstart', 'scroll', 'keydown', 'focus'])
    addEventListener(e, here, { passive: true });
  look();
  ahead();
  drawnCell.set(still ? 'still' : 'live');
  return { look };
}
