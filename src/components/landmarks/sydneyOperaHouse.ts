import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import { bar, box, bunch, footprint, gridSurface, pbrMat, rotate, stone, type Plan, type Point } from './architecturalGeometry';

const METERS_PER_UNIT = 22;
const TILE_MODEL_SIZE = .12 / METERS_PER_UNIT;
export const SYDNEY_SHELL_SPHERE_RADIUS = 75 / METERS_PER_UNIT;
const SHELL_THICKNESS = .035;
const PODIUM_TOP = .475;
const STAIRS_WIDTH = 100 / METERS_PER_UNIT;
const MAIN_RIB_ANGLE = THREE.MathUtils.degToRad(3.65);
const PLAN_SCALE = STAIRS_WIDTH / 176;
const WEST_AXIS = .203;
const EAST_AXIS = -.218;

type ShellGroup = 'concert-hall' | 'joan-sutherland-theatre' | 'bennelong';

interface ShellDefinition {
  id: string;
  group: ShellGroup;
  tip: Plan;
  spring: number;
  tail: number;
  width: number;
  rise: number;
  tailRise: number;
  pitch: number;
  facade: 'foyer' | 'louvre' | 'entry';
}

function plan(px: number, py: number): Plan {
  return [(1252 - px) * PLAN_SCALE, (370 - py) * PLAN_SCALE];
}

const CONCERT_HIGH_TIP = plan(1193,298);
const CONCERT_HIGH_RISE = 54.6 / METERS_PER_UNIT;
const CONCERT_HIGH_SPAN = 1.09;
const CONCERT_LONGEST_RIB = 64 / METERS_PER_UNIT;
const concertRibChord = 2 * SYDNEY_SHELL_SPHERE_RADIUS *
  Math.sin(CONCERT_LONGEST_RIB / (2 * SYDNEY_SHELL_SPHERE_RADIUS));
const concertHighSpring = CONCERT_HIGH_TIP[1] -
  Math.sqrt(concertRibChord ** 2 - CONCERT_HIGH_RISE ** 2 - CONCERT_HIGH_SPAN ** 2);

// CMP Figure 1.2 locates the ridges in plan. Lewis Figure 3 separates the
// lower west feet from the upper ridge junctions in elevation.
export const SYDNEY_SHELLS: readonly ShellDefinition[] = [
  { id: 'concert-north-foyer', group: 'concert-hall', tip: plan(1175,216), spring: 3.13, tail: 2.58, width: 1.34, rise: 1.38, tailRise: .99, pitch: WEST_AXIS, facade: 'foyer' },
  { id: 'concert-middle', group: 'concert-hall', tip: plan(1186,268), spring: 2.12, tail: 1.51, width: 1.32, rise: 1.84, tailRise: 1.24, pitch: WEST_AXIS, facade: 'louvre' },
  { id: 'concert-high', group: 'concert-hall', tip: CONCERT_HIGH_TIP, spring: concertHighSpring, tail: -.13, width: CONCERT_HIGH_SPAN, rise: CONCERT_HIGH_RISE, tailRise: .93, pitch: WEST_AXIS, facade: 'louvre' },
  { id: 'concert-south-foyer', group: 'concert-hall', tip: plan(1226,464), spring: -1.61, tail: -.13, width: .96, rise: 1.19, tailRise: .93, pitch: WEST_AXIS, facade: 'entry' },
  { id: 'theatre-north-foyer', group: 'joan-sutherland-theatre', tip: plan(1319,230), spring: 2.93, tail: 2.48, width: 1.08, rise: 1.12, tailRise: .74, pitch: EAST_AXIS, facade: 'foyer' },
  { id: 'theatre-middle', group: 'joan-sutherland-theatre', tip: plan(1310,271), spring: 2.15, tail: 1.63, width: 1.04, rise: 1.53, tailRise: 1.03, pitch: EAST_AXIS, facade: 'louvre' },
  { id: 'theatre-high', group: 'joan-sutherland-theatre', tip: plan(1303,299), spring: 1.27, tail: .28, width: .88, rise: 1.99, tailRise: .73, pitch: EAST_AXIS, facade: 'louvre' },
  { id: 'theatre-south-foyer', group: 'joan-sutherland-theatre', tip: plan(1282,427), spring: -.68, tail: .28, width: .84, rise: 1.10, tailRise: .73, pitch: EAST_AXIS, facade: 'entry' },
  { id: 'bennelong-north', group: 'bennelong', tip: plan(1181,449), spring: -2.84, tail: -3.25, width: .66, rise: .63, tailRise: .36, pitch: 0, facade: 'foyer' },
  { id: 'bennelong-south', group: 'bennelong', tip: plan(1181,538), spring: -3.77, tail: -3.25, width: .66, rise: .70, tailRise: .36, pitch: 0, facade: 'entry' },
];

interface ShellHalf {
  center: THREE.Vector3;
  ridgeCenter: THREE.Vector3;
  ridgeRadius: number;
  spring: THREE.Vector3;
  apex: THREE.Vector3;
  tail: THREE.Vector3;
  sweep: number;
}

function arc(a: THREE.Vector3, b: THREE.Vector3, t: number) {
  const angle = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1));
  if (angle < 1e-6) return a.clone();
  const sin = Math.sin(angle);
  return a.clone().multiplyScalar(Math.sin((1 - t) * angle) / sin)
    .addScaledVector(b, Math.sin(t * angle) / sin);
}

function fitHalf(def: ShellDefinition, side: -1 | 1): ShellHalf {
  const spring = new THREE.Vector3(side * def.width, 0, def.spring - def.tip[1]);
  const apex = new THREE.Vector3(0, def.rise, 0);
  const tail = new THREE.Vector3(0, def.tailRise, def.tail - def.tip[1]);
  const u = apex.clone().sub(spring);
  const v = tail.clone().sub(spring);
  const normal = u.clone().cross(v);
  const denominator = 2 * normal.lengthSq();
  const circumcenter = spring.clone().add(v.clone().cross(normal).multiplyScalar(u.lengthSq())
    .add(normal.clone().cross(u).multiplyScalar(v.lengthSq())).divideScalar(denominator));
  const radius = SYDNEY_SHELL_SPHERE_RADIUS;
  const offset = Math.sqrt(Math.max(0, radius ** 2 - circumcenter.distanceToSquared(spring)));
  const plane = normal.normalize();
  const c0 = circumcenter.clone().addScaledVector(plane, offset);
  const c1 = circumcenter.clone().addScaledVector(plane, -offset);
  // Choose the sphere centre on the inner side of the bounding plane.
  const center = c0.x * side < c1.x * side ? c0 : c1;
  const ridgeCenter = new THREE.Vector3(0, center.y, center.z);
  const ridgeRadius = apex.distanceTo(ridgeCenter);
  const springDir = spring.clone().sub(center).normalize();
  const leadingDir = apex.clone().sub(center).normalize();
  const tailDir = tail.clone().sub(center).normalize();
  const tangent = (direction: THREE.Vector3) => direction.clone()
    .addScaledVector(springDir, -springDir.dot(direction)).normalize();
  const sweep = tangent(leadingDir).angleTo(tangent(tailDir));
  return { center, ridgeCenter, ridgeRadius, spring, apex, tail, sweep };
}

export function sydneyShellPoint(
  def: ShellDefinition, side: -1 | 1, radial: number, ridge: number, offset = 0,
) {
  return pointOnHalf(def, fitHalf(def, side), radial, ridge, offset);
}

function pointOnHalf(
  def: ShellDefinition, half: ShellHalf, radial: number, ridge: number, offset = 0,
) {
  const center = half.center;
  const edge = arc(
    half.apex.clone().sub(half.ridgeCenter).divideScalar(half.ridgeRadius),
    half.tail.clone().sub(half.ridgeCenter).divideScalar(half.ridgeRadius),
    ridge,
  ).multiplyScalar(half.ridgeRadius).add(half.ridgeCenter);
  const direction = arc(half.spring.clone().sub(center).normalize(),
    edge.sub(center).normalize(), radial);
  const local = direction.multiplyScalar(SYDNEY_SHELL_SPHERE_RADIUS + offset).add(center);
  return toWorld(def, local);
}

function toWorld(def: ShellDefinition, p: THREE.Vector3) {
  const [x, z] = rotate([p.x, p.z], Math.atan(def.pitch));
  return p.set(def.tip[0] + x, PODIUM_TOP + p.y, def.tip[1] + z);
}

function coordinates(v: THREE.Vector3): Point {
  return [v.x, v.y, v.z];
}

function surface(
  nu: number, nv: number, point: (u: number, v: number) => THREE.Vector3,
  uv?: (u: number, v: number) => [number, number],
) {
  return gridSurface(nu, nv, (u,v) => coordinates(point(u,v)), uv);
}

function faceToward(geometry: THREE.BufferGeometry, direction: THREE.Vector3) {
  const normals=geometry.getAttribute('normal');
  const center=Math.floor(normals.count/2);
  if(new THREE.Vector3().fromBufferAttribute(normals,center).dot(direction)<0){
    const index=geometry.getIndex()!;
    for(let i=0;i<index.count;i+=3){
      const second=index.getX(i+1);
      index.setX(i+1,index.getX(i+2));
      index.setX(i+2,second);
    }
    geometry.computeVertexNormals();
  }
  return geometry;
}

function mount(ctx: ArchitectureBuilderContext, name: string, material: THREE.Material,
  geos: THREE.BufferGeometry[], layer: 'foundation' | 'structure' | 'facade' | 'crown',
  movement: Point, role: 'stone' | 'glazing' | 'recess' = 'stone') {
  const mesh = bunch(ctx, material, geos, layer, movement, role);
  if (mesh) mesh.name = name;
  return mesh;
}

function buildPodium(ctx: ArchitectureBuilderContext) {
  const lift: Point = [0, -.18, 0];
  const granite = pbrMat(ctx, { color: 0xa18473, roughness: .82, surface: 'masonry', scale: 2.8 });
  const fascia = pbrMat(ctx, { color: 0x93705b, roughness: .87, surface: 'sandstone', scale: 6 });
  const water = pbrMat(ctx, { color: 0x183d4c, roughness: .71, surface: 'water', envMapIntensity: .12, specializeSurface: true });
  const dark = stone(ctx, 0x49403a, .90, 0, 'sandstone');
  const bronze = stone(ctx, 0x655043, .42, .65, 'bronze');
  const seawall = [[1071,605],[1072,485],[1096,492],[1096,205],[1107,193],[1130,193],
    [1154,178],[1184,164],[1220,152],[1251,148],[1280,151],[1304,160],[1328,182],
    [1358,228],[1367,229],[1367,293],[1350,336],[1350,528],[1357,529],[1392,608],
    [1392,618],[1071,618]].map(([x,z]) => plan(x,z));
  const deck = [[1122,494],[1122,229],[1146,215],[1178,205],[1204,204],[1252,218],[1308,221],
    [1338,227],[1356,244],[1356,287],[1342,332],[1342,528],[1322,528],
    [1322,536],[1146,536],[1146,502]].map(([x,z]) => plan(x,z));

  mount(ctx, 'harbour:water-plane', water, [footprint(
    [[-4.72,-6.37],[4.90,-6.37],[4.90,4.32],[4.33,5.39],[3.18,5.88],[1.02,6.12],
      [-1.86,6.10],[-3.95,5.59],[-4.72,4.50]], -.07, .046,
  )], 'foundation', lift);
  mount(ctx, 'podium:seawall-and-broadwalks', granite,
    [footprint(seawall, -.027,.132)], 'foundation', lift);
  mount(ctx, 'podium:upper-deck', granite, [footprint(deck,.421,.054)], 'structure', [0,.175,0]);
  mount(ctx, 'podium:wall-core', fascia, [
    footprint(deck.map(([x,z]): Plan => [x*.925,z*.982]),.104,.317),
  ], 'structure', [0,.175,0]);

  const cladding: THREE.BufferGeometry[] = [];
  const jointParts: THREE.BufferGeometry[] = [];
  // The narrow recessed belts are part of the rock-like base, beneath the foyer terraces.
  for (let i=0; i<deck.length; i++) {
    const [x0,z0] = deck[i];
    const [x1,z1] = deck[(i+1)%deck.length];
    const length = Math.hypot(x1-x0,z1-z0);
    const cuts = Math.ceil(length/.116);
    const belt = i<=11;
    for (let j=0; j<cuts; j++) {
      const x = THREE.MathUtils.lerp(x0,x1,(j+.5)/cuts);
      const z = THREE.MathUtils.lerp(z0,z1,(j+.5)/cuts);
      const rotation = Math.atan2(z0-z1,x1-x0);
      const block = (lo:number, hi:number) =>
        box(length/cuts-.0027, hi-lo,.075,0,0,0).rotateY(rotation).translate(x,(lo+hi)/2,z);
      const westGallery = i===0 && j>19 && j<50 && j%4!==0;
      if (westGallery) {
        cladding.push(block(.105,.135),block(.200,.278));
        jointParts.push(box(length/cuts-.0027,.065,.028,0,0,0)
          .rotateY(rotation).translate(x-.018,.1675,z));
      } else {
        cladding.push(block(.105,belt ? .278 : .43));
      }
      if (belt) cladding.push(block(.316,.43));
    }
    if (belt) {
      const dx=(x1-x0)/length, dz=(z1-z0)/length;
      const x=(x0+x1)/2+.082*dz, z=(z0+z1)/2-.082*dx;
      jointParts.push(box(length,.039,.033,0,0,0).rotateY(Math.atan2(-dz,dx)).translate(x,.297,z));
    }
  }
  mount(ctx,'podium:granite-panels',fascia,cladding,'facade',[0,.175,0]);
  mount(ctx,'podium:recessed-window-belts',dark,jointParts,'facade',[0,.175,0],'recess');

  const northTerraces: THREE.BufferGeometry[]=[];
  const northGlazing: THREE.BufferGeometry[]=[];
  const northFoyers: Plan[][]=[
    [[.65,3.25],[.67,3.94],[1.19,4.25],[2.48,4.32],[3.37,3.72],[3.35,3.20]],
    [[-2.62,3.18],[-2.65,3.39],[-2.14,3.88],[-.90,3.98],[-.32,3.62],[-.30,3.15]],
  ];
  for (const outline of northFoyers) {
    const center=outline.reduce((sum,[x,z])=>sum.add(new THREE.Vector2(x,z)),new THREE.Vector2())
      .divideScalar(outline.length);
    const outlineAt = (factor:number) => outline.map(([x,z]):Plan=>[
      THREE.MathUtils.lerp(center.x,x,factor),THREE.MathUtils.lerp(center.y,z,factor),
    ]);
    northTerraces.push(footprint(outlineAt(1.08),.111,.054),footprint(outlineAt(1.01),.233,.056),
      footprint(outline,.404,.071));
    northGlazing.push(footprint(outlineAt(.97),.167,.065),footprint(outlineAt(.95),.292,.111));
  }
  mount(ctx,'podium:north-foyer-terraces',fascia,northTerraces,'structure',[0,.175,0]);
  mount(ctx,'podium:north-foyer-shadow-belts',dark,northGlazing,'facade',[0,.175,0],'recess');

  const [axis, stairHead] = plan(1234,534);
  const baseY=.106;
  const count=49;
  const run=1.55;
  const landingAfter=22;
  const landingDepth=.43;
  const going=(run-landingDepth)/count;
  const rise=(PODIUM_TOP-baseY)/count;
  const passageWidth=1.94;
  const passageCrown=.244;
  const flankWidth=(STAIRS_WIDTH-passageWidth)/2;
  const steps: THREE.BufferGeometry[]=[];
  for(let i=0;i<count;i++){
    const topY=PODIUM_TOP-i*rise;
    const z=stairHead-(i+.5)*going-(i>=landingAfter?landingDepth:0);
    for(const side of [-1,1]){
      steps.push(box(flankWidth,topY-baseY,going+.001,axis+side*(passageWidth+flankWidth)/2,(topY+baseY)/2,z));
    }
    if(topY>passageCrown) {
      steps.push(box(passageWidth,Math.min(.045,topY-passageCrown),going+.001,axis,
        topY-Math.min(.045,topY-passageCrown)/2,z));
    }
  }
  const landingY=PODIUM_TOP-(landingAfter-1)*rise;
  const landingZ=stairHead-landingAfter*going-landingDepth/2;
  steps.push(box(STAIRS_WIDTH,.050,landingDepth+.002,axis,landingY-.025,landingZ));
  const soffit: THREE.BufferGeometry[]=[];
  const beamSpacing=1.83/METERS_PER_UNIT;
  const beamCount=Math.floor(passageWidth/beamSpacing);
  const beamStart=stairHead-.32;
  const beamStartY=PODIUM_TOP-.32/going*rise-.073;
  const beamEnd=stairHead-landingAfter*going-landingDepth;
  for(let i=0;i<beamCount;i++){
    const x=axis+(i-(beamCount-1)/2)*beamSpacing;
    soffit.push(bar([x,landingY-.069,beamEnd],[x,beamStartY,beamStart],.041,.044));
  }
  mount(ctx,'podium:concourse-soffit',fascia,soffit,'foundation',[0,-.18,-.28]);
  mount(ctx,'podium:monumental-stair-treads',granite,steps,'foundation',[0,-.18,-.28]);

  const rails: THREE.BufferGeometry[]=[];
  const upperZ=stairHead-landingAfter*going;
  const lowerZ=upperZ-landingDepth;
  for(const x of [axis-STAIRS_WIDTH/2+.055, axis+STAIRS_WIDTH/2-.055]) {
    for (const height of [.025,.052]) {
      rails.push(bar([x,PODIUM_TOP+height,stairHead],[x,landingY+height,upperZ],.007,.009),
        bar([x,landingY+height,upperZ],[x,landingY+height,lowerZ],.007,.009),
        bar([x,landingY+height,lowerZ],[x,baseY+height,stairHead-run],.007,.009));
    }
    for (const [startZ,endZ,startY,endY] of [
      [stairHead,upperZ,PODIUM_TOP,landingY],[upperZ,lowerZ,landingY,landingY],
      [lowerZ,stairHead-run,landingY,baseY],
    ]){
      for(let i=0;i<5;i++){
        const t=i/5;
        rails.push(box(.010,.061,.010,x,THREE.MathUtils.lerp(startY,endY,t)+.027,THREE.MathUtils.lerp(startZ,endZ,t)));
      }
    }
  }
  mount(ctx,'podium:bronze-edge-rails',bronze,rails,'foundation',[0,-.18,-.28]);
}

function makePanelRoof(ctx: ArchitectureBuilderContext, ceramic: THREE.Material, concrete: THREE.Material,
  tiles: THREE.Material, def: ShellDefinition, halves: ShellHalf[], movement: Point) {
  const positive = halves[1];
  const tilePanels = halves.map((half,index) => {
    // Arc-distance UV along each generating rib and across the local roof.
    const start = half.spring.clone().sub(half.center).normalize();
    const distanceTo = (v: number) => {
      const crest = arc(half.apex.clone().sub(half.ridgeCenter).normalize(),
        half.tail.clone().sub(half.ridgeCenter).normalize(),v)
        .multiplyScalar(half.ridgeRadius).add(half.ridgeCenter);
      return start.angleTo(crest.sub(half.center).normalize()) * SYDNEY_SHELL_SPHERE_RADIUS;
    };
    const panel=surface(36,32,(u,v)=>pointOnHalf(def,half,.0005+.9995*u,v), (u,v)=>{
      const distance=u*distanceTo(v);
      const width=Math.sin(distance/SYDNEY_SHELL_SPHERE_RADIUS)*half.sweep*SYDNEY_SHELL_SPHERE_RADIUS;
      return [distance/TILE_MODEL_SIZE,v*width/TILE_MODEL_SIZE];
    });
    const uv=panel.getAttribute('uv');
    for(let i=0;i<uv.count;i++){
      const along=uv.getX(i), across=uv.getY(i)*(index ? -1 : 1);
      uv.setXY(i,(along-across)*Math.SQRT1_2,(along+across)*Math.SQRT1_2);
    }
    return faceToward(panel,pointOnHalf(def,half,.5,.5).sub(toWorld(def,half.center.clone())));
  });
  mount(ctx,`${def.id}:tiles`,ceramic,tilePanels,'crown',movement);
  const inner = halves.map((half)=>faceToward(
    surface(14,18,(u,v)=>pointOnHalf(def,half,u,v,-SHELL_THICKNESS)),
    toWorld(def,half.center.clone()).sub(pointOnHalf(def,half,.5,.5)),
  ));
  const soffit=mount(ctx,`${def.id}:soffit`,concrete,inner,'structure',movement);
  if (soffit) soffit.castShadow=false;

  const edges=halves.flatMap((half)=>[0,1].map((v)=>
    surface(26,1,(u,t)=>pointOnHalf(def,half,u,v,-SHELL_THICKNESS*t))));
  mount(ctx,`${def.id}:edge-band`,concrete,edges,'structure',movement);
  // The ridge is shared by the two mirrored halves.
  const caps=[];
  for(let i=0;i<30;i++){
    caps.push(bar(coordinates(pointOnHalf(def,positive,1,i/30,.002)),
      coordinates(pointOnHalf(def,positive,1,(i+1)/30,.002)),.012,.014));
  }
  mount(ctx,`${def.id}:ridge-closure`,tiles,caps,'crown',movement);
}

function makeRibs(ctx: ArchitectureBuilderContext, material: THREE.Material, def: ShellDefinition,
  halves: ShellHalf[], movement: Point) {
  const ribs: THREE.BufferGeometry[]=[];
  for (const half of halves) {
    const pole=pointOnHalf(def,half,0,0);
    const center=toWorld(def,half.center.clone());
    const normal=pole.clone().sub(center).normalize();
    const directionAt = (v: number) => {
      const direction=pointOnHalf(def,half,1,v).sub(pole);
      return direction.addScaledVector(normal,-direction.dot(normal)).normalize();
    };
    const first=directionAt(0);
    const count=Math.floor(half.sweep/MAIN_RIB_ANGLE);
    for (let rib=0;rib<=count;rib++) {
      const angle=rib*MAIN_RIB_ANGLE;
      let lo=0, hi=1;
      for(let i=0;i<14;i++){
        const mid=(lo+hi)/2;
        if(first.angleTo(directionAt(mid))<angle) lo=mid;
        else hi=mid;
      }
      const v=(lo+hi)/2;
      const tangent=directionAt(v);
      const across=normal.clone().cross(tangent).normalize();
      const segments=def.rise>1.5 ? 16 : 12;
      const sections=Array.from({length:segments+1},(_,i)=>{
        const u=.027+.973*i/segments;
        const p=pointOnHalf(def,half,u,v,-.029);
        const out=p.clone().sub(center).normalize();
        const flange=.015+.033*u;
        const web=.012+.004*u;
        const depth=.047+.021*u;
        // The web narrows from a joined T into a fork towards the top of the rib.
        const profile=[[-flange,0],[0,depth*.48*THREE.MathUtils.smoothstep(u,.37,1)],[flange,0],
          [flange,depth*.24],[web,depth*.72],[web,depth],[-web,depth],
          [-web,depth*.72],[-flange,depth*.24]];
        return profile.map(([side,d])=>p.clone().addScaledVector(across,side).addScaledVector(out,-d));
      });
      const corners=sections[0].length;
      for(let edge=0;edge<corners;edge++){
        ribs.push(surface(segments,1,(u,v)=>{
          const row=sections[Math.round(u*segments)];
          return row[v===0 ? edge : (edge+1)%corners];
        }));
      }
    }
  }
  const mesh=mount(ctx,`${def.id}:ribs`,material,ribs,'structure',movement);
  if(mesh) mesh.castShadow=false;
}

function louvreProfile(def: ShellDefinition, half: ShellHalf, u: number) {
  const top=pointOnHalf(def,half,u,0,-.040);
  top.z-=.064;
  const baseY=Math.min(top.y-.001,PODIUM_TOP+.015);
  const bottom=new THREE.Vector3(top.x,THREE.MathUtils.lerp(top.y,baseY,.33),top.z-.16);
  return {top,bottom};
}

function makeSideShells(ctx: ArchitectureBuilderContext, ceramic: THREE.Material, concrete: THREE.Material,
  fore: ShellDefinition, aft: ShellDefinition, movement: Point, backToBack: boolean) {
  const cladding: THREE.BufferGeometry[]=[];
  const seams: THREE.BufferGeometry[]=[];
  for(const side of [-1,1] as const){
    const lower=fitHalf(fore,side);
    const upper=fitHalf(aft,side);
    // Interpolate the connecting edge traces. The surveyed D/G panel boundaries
    // are unavailable, so this is a continuous exterior envelope through the valley.
    const bounds=(u:number)=>[
      pointOnHalf(fore,lower,.04+.96*u,1,-.003),
      backToBack ? pointOnHalf(aft,upper,.04+.96*u,1,-.028) :
        louvreProfile(aft,upper,.12+.81*u).bottom.add(new THREE.Vector3(0,-.009,-.015)),
    ] as const;
    cladding.push(faceToward(surface(26,9,(u,v)=>{
      const [a,b]=bounds(u);
      return a.lerp(b,v).add(new THREE.Vector3(0,-Math.sin(Math.PI*v)*.070*u,0));
    },(u,v)=>{
      const [a,b]=bounds(u);
      return [a.distanceTo(bounds(0)[0])/TILE_MODEL_SIZE,
        v*a.distanceTo(b)/TILE_MODEL_SIZE];
    }),new THREE.Vector3(0,1,0)));
    for(const v of [0,1]){
      for(let i=0;i<18;i++){
        seams.push(bar(coordinates(bounds(i/18)[v]),coordinates(bounds((i+1)/18)[v]),.021,.026));
      }
    }
  }
  mount(ctx,`${aft.id}:side-shells`,ceramic,cladding,'crown',movement);
  mount(ctx,`${aft.id}:side-shell-edges`,concrete,seams,'structure',movement);
}

function makeSillEnclosures(ctx: ArchitectureBuilderContext, dark: THREE.Material,
  def: ShellDefinition, halves: ShellHalf[], movement: Point) {
  const backing=halves.map((half)=>surface(26,1,(u,v)=>{
    const p=pointOnHalf(def,half,u,1,-.052);
    p.x=THREE.MathUtils.lerp(p.x,def.tip[0],.09);
    p.y=THREE.MathUtils.lerp(Math.max(p.y,PODIUM_TOP),PODIUM_TOP,v);
    return p;
  }));
  mount(ctx,`${def.id}:sill-enclosures`,dark,backing,'facade',movement,'recess');
}

// The profile is shared by the glazing, its steel mullions and sill rails.
function makeOpening(
  ctx: ArchitectureBuilderContext, def: ShellDefinition, halves: ShellHalf[],
  glass: THREE.Material, bronze: THREE.Material, dark: THREE.Material, concrete: THREE.Material,
) {
  const movement: Point = [def.tip[0]*.07,.28,def.facade==='entry' ? -.34 : .32];
  const isLouvre = def.facade==='louvre';
  const face = def.facade==='entry' ? -1 : 1;
  const profiles=halves.map((half)=>{
    const at=(u:number,t:number)=>{
      if(isLouvre) {
        const {top,bottom}=louvreProfile(def,half,u);
        return top.lerp(bottom,t);
      }
      const top=pointOnHalf(def,half,u,0,-.040);
      top.z-=.093*face;
      const baseY=Math.min(top.y-.001,PODIUM_TOP+.015);
      const height=Math.max(0,top.y-baseY);
      const upperKnee=top.clone().add(new THREE.Vector3(0,-height/3,0));
      const lowerKnee=upperKnee.clone().add(new THREE.Vector3((top.x-def.tip[0])*.09,-height/3,face*.16*u));
      const bottom=new THREE.Vector3(lowerKnee.x,baseY,top.z+face*(.07+.29*u));
      if(t<=1/3) return top.lerp(upperKnee,t*3);
      if(t<=2/3) return upperKnee.lerp(lowerKnee,t*3-1);
      return lowerKnee.lerp(bottom,t*3-2);
    };
    return at;
  });
  const subdivisions = isLouvre?32:20;
  const glassParts=profiles.map((p)=>faceToward(surface(subdivisions,isLouvre ? 1 : 3,(u,v)=>
    p(u,v).add(new THREE.Vector3(0,0,isLouvre ? -.036*face : 0))),
    new THREE.Vector3(0,0,face)));
  const frame: THREE.BufferGeometry[]=[];
  const steel: THREE.BufferGeometry[]=[];
  const corbels: THREE.BufferGeometry[]=[];
  const knots=[0,1/3,2/3,1];
  for(const at of profiles){
    for(let i=1;i<=subdivisions;i++){
      const u=i/subdivisions;
      if(isLouvre) frame.push(bar(coordinates(at(u,0)),coordinates(at(u,1)),.011,.043));
      else {
        for(let tier=0;tier<3;tier++){
          const a=at(u,knots[tier]), b=at(u,knots[tier+1]);
          frame.push(bar(coordinates(a),coordinates(b),.007,.008));
          const rear = new THREE.Vector3(0,0,-face*.018);
          steel.push(bar(coordinates(a.add(rear)),coordinates(b.add(rear)),.005,.026));
        }
        if(i%3===0){
          const a=at(u,0);
          const b=a.clone().add(new THREE.Vector3(0,-.032,-face*.105));
          corbels.push(bar(coordinates(a),coordinates(b),.043,.046));
        }
      }
    }
    for(const t of isLouvre ? [0,1] : knots){
      const width=t===0 || t===1 ? .017 : .004;
      for(let i=0;i<subdivisions;i++){
        frame.push(bar(coordinates(at(i/subdivisions,t)),coordinates(at((i+1)/subdivisions,t)),width,width));
      }
    }
  }
  const mesh=mount(ctx,`${def.id}:${isLouvre?'recessed-louvre':'glass'}`,
    isLouvre?dark:glass,glassParts,'facade',movement,isLouvre?'recess':'glazing');
  if(mesh){mesh.castShadow=false;mesh.receiveShadow=isLouvre;}
  const trim=mount(ctx,`${def.id}:${isLouvre?'louvre-fins':'mullions'}`,bronze,frame,'facade',movement);
  if(trim)trim.castShadow=false;
  const mullions=mount(ctx,`${def.id}:internal-steel-mullions`,dark,steel,'facade',movement);
  if(mullions)mullions.castShadow=false;
  mount(ctx,`${def.id}:glazing-corbels`,concrete,corbels,'facade',movement);
}

function makeSydneyTileTextures(ctx: ArchitectureBuilderContext) {
  const size = 256;
  const tileCount = 8;
  const cellSize = size / tileCount;
  const colorData = new Uint8Array(size * size * 4);
  const normalData = new Uint8Array(size * size * 4);
  const roughnessData = new Uint8Array(size * size * 4);
  const seam = 0.045;
  const bevel = 0.12;
  const tileVariation = (x: number, y: number) => {
    const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return value - Math.floor(value);
  };

  for (let y = 0; y < size; y += 1) {
    const tileY = Math.floor(y / cellSize);
    const v = (y % cellSize) / (cellSize - 1);
    for (let x = 0; x < size; x += 1) {
      const tileX = Math.floor(x / cellSize);
      const u = (x % cellSize) / (cellSize - 1);
      const edge = Math.min(u, 1 - u, v, 1 - v);
      const bevelT = THREE.MathUtils.clamp(edge / bevel, 0, 1);
      const seamT = 1 - THREE.MathUtils.smoothstep(edge, seam * 0.35, seam);
      const variation = tileVariation(tileX, tileY);
      const glossy = tileY !== 0 && tileY !== tileCount - 1;
      const body = 232 + variation * 14 + bevelT * 10;
      const tone = Math.round(
        THREE.MathUtils.clamp(body - seamT * 62, 0, 255),
      );
      const index = (y * size + x) * 4;
      colorData[index] = tone;
      colorData[index + 1] = tone;
      colorData[index + 2] = Math.max(0, tone - 2);
      colorData[index + 3] = 255;

      let nx = 0;
      let ny = 0;
      if (u < bevel) nx = -(1 - u / bevel);
      if (u > 1 - bevel) nx = (u - (1 - bevel)) / bevel;
      if (v < bevel) ny = -(1 - v / bevel);
      if (v > 1 - bevel) ny = (v - (1 - bevel)) / bevel;
      const nxScaled=nx*.58, nyScaled=ny*.58;
      const inverseLength=1/Math.hypot(nxScaled,nyScaled,1);
      normalData[index] = Math.round((nxScaled * inverseLength * 0.5 + 0.5) * 255);
      normalData[index + 1] = Math.round((nyScaled * inverseLength * 0.5 + 0.5) * 255);
      normalData[index + 2] = Math.round((inverseLength * 0.5 + 0.5) * 255);
      normalData[index + 3] = 255;
      const roughness = Math.round(
        255 * THREE.MathUtils.clamp((glossy ? 0.56 : 0.94) + seamT * 0.06, 0, 1),
      );
      roughnessData[index] = roughness;
      roughnessData[index + 1] = roughness;
      roughnessData[index + 2] = roughness;
      roughnessData[index + 3] = 255;
    }
  }

  const color = ctx.texture(
    new THREE.DataTexture(colorData, size, size, THREE.RGBAFormat),
  );
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(1 / tileCount, 1 / tileCount);
  color.minFilter = THREE.LinearMipmapLinearFilter;
  color.magFilter = THREE.LinearFilter;
  color.generateMipmaps = true;
  color.anisotropy = 8;
  color.needsUpdate = true;

  const normalMap = ctx.texture(
    new THREE.DataTexture(normalData, size, size, THREE.RGBAFormat),
  );
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(1 / tileCount, 1 / tileCount);
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.magFilter = THREE.LinearFilter;
  normalMap.generateMipmaps = true;
  normalMap.anisotropy = 8;
  normalMap.needsUpdate = true;

  const roughnessMap = ctx.texture(
    new THREE.DataTexture(roughnessData, size, size, THREE.RGBAFormat),
  );
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1 / tileCount, 1 / tileCount);
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.generateMipmaps = true;
  roughnessMap.anisotropy = 8;
  roughnessMap.needsUpdate = true;
  return { color, normalMap, roughnessMap };
}


export function buildSydneyOperaHouse(ctx: ArchitectureBuilderContext) {
  const tileTextures = makeSydneyTileTextures(ctx);
  const ceramic = pbrMat(ctx, { color: 0xf4eee2, roughness: .25, surface: 'sydneyCeramic',
    side: THREE.DoubleSide, specializeSurface: true });
  ceramic.map = tileTextures.color;
  ceramic.normalMap = tileTextures.normalMap;
  ceramic.roughnessMap = tileTextures.roughnessMap;
  ceramic.normalScale.set(.34,.34);
  const concrete = stone(ctx, 0xc6baaa, .75, 0, 'sandstone');
  concrete.side = THREE.DoubleSide;
  const trim = stone(ctx, 0xc9c1b3, .61, .11, 'masonry');
  const bronze = stone(ctx, 0x57483b, .32, .55, 'bronze');
  const dark = stone(ctx, 0x2b2825, .88, 0, 'sandstone');
  dark.side = THREE.DoubleSide;
  const glass = ctx.registerNightGlow(pbrMat(ctx,{
    color:0x33483d, roughness:.19, metalness:.13, clearcoat:.66, clearcoatRoughness:.15,
    side:THREE.DoubleSide, transparent:true, opacity:.90, surface:'architecturalGlass',
    specializeSurface:true,
  }),0xffc376,.58,0);
  glass.depthWrite=false;

  buildPodium(ctx);
  const prepared = SYDNEY_SHELLS.map((def)=>({
    def, halves:[fitHalf(def,-1),fitHalf(def,1)],
  }));
  for(const [index,{def,halves}] of prepared.entries()) {
    const movement: Point = [def.tip[0]*.18,.64+.043*index,(def.tip[1]-def.spring)*.17];
    makePanelRoof(ctx,ceramic,concrete,trim,def,halves,movement);
    makeRibs(ctx,concrete,def,halves,movement);
    makeOpening(ctx,def,halves,glass,bronze,dark,concrete);
    makeSillEnclosures(ctx,dark,def,halves,movement);
    if (def.facade!=='foyer') {
      makeSideShells(ctx,ceramic,concrete,prepared[index-1].def,def,movement,def.facade==='entry');
    }
    const feet=halves.flatMap((half)=>{
      const base=toWorld(def,half.spring.clone());
      return [box(.24,.12,.33,base.x,PODIUM_TOP+.022,base.z),box(.32,.052,.43,base.x,PODIUM_TOP-.018,base.z)];
    });
    mount(ctx,`${def.id}:pedestals`,concrete,feet,'structure',[0,.14,0]);
  }
}
