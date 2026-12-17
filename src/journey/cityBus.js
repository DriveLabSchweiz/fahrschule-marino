import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NAMES } from './palette.js';

// Citaro standard, dimensions in metres. Local +Z is forward, so the kerb
// and all three passenger doors are on -X in this right-handed coordinate system.
const nose = 12.135 / 2, side = 2.55 / 2;
const front = nose - 2.805, rear = front - 5.9;
export const tyreRadius = .481;
const white = 0xe9eef4, blue = 0x115abb, black = 0x0b1019, steel = 0xa3b1bd;
const amber = 0xffb24b, tail = 0xff351e, pane = 0x172536;

// Batch all fixed parts together. Only the doors and four wheels need pivots.
function bodywork(parent, material) {
  const parts = [];
  function part(geometry, colour, x, y, z) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    const colourAttr = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3);
    const c = new THREE.Color(colour);
    for (let i = 0; i < colourAttr.count; i++) {
      const k = material.isMeshBasicMaterial && g.attributes.position.getY(i) < -.32 ? .23 : 1;
      colourAttr.setXYZ(i, c.r*k, c.g*k, c.b*k);
    }
    g.setAttribute('color', colourAttr);
    parts.push(g.translate(x, y, z));
  }
  function box(colour, x, y, z, w, h, l, radius = 0) {
    part(radius ? new RoundedBoxGeometry(w, h, l, 1, radius) : new THREE.BoxGeometry(w, h, l),
      colour, x, y, z);
  }
  function finish() {
    parent.add(new THREE.Mesh(mergeGeometries(parts), material));
  }
  return { box, part, finish };
}

function destination(bus) {
  const panel = document.createElement('canvas');
  panel.width = 512;
  panel.height = 72;
  const ctx = panel.getContext('2d');
  ctx.fillStyle = '#090e15';
  ctx.fillRect(0, 0, 512, 72);
  ctx.font = 'bold 55px Arial, sans-serif';
  ctx.fillStyle = '#ffb342';
  ctx.textAlign = 'center';
  ctx.fillText('FÜHRERSCHEIN', 256, 57, 484);
  const map = new THREE.CanvasTexture(panel);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  material.addEventListener('dispose', () => map.dispose());
  for (const dir of [-1, 1]) {
    const display = new THREE.Mesh(new THREE.PlaneGeometry(1.91, .27), material);
    display.rotation.y = dir === 1 ? 0 : Math.PI;
    display.position.set(0, 2.58, dir * (nose + .008));
    bus.add(display);
  }
}

// Soft pools on the tarmac follow the vehicle without any extra shadow maps.
function lightsOnRoad(bus) {
  const pools = [];
  for (const x of [-.91, .91]) {
    for (const forward of [true, false]) {
      const length = forward ? 10 : 3.2;
      const g = new THREE.PlaneGeometry(1, length, 10, 12).rotateX(-Math.PI/2);
      const pos = g.attributes.position;
      const c = new THREE.Color(forward ? 0xfff4d4 : 0xff2012);
      const colour = new THREE.BufferAttribute(new Float32Array(pos.count*3), 3);
      for (let i=0; i<pos.count; i++) {
        const v = pos.getZ(i)/length+.5, u = pos.getX(i);
        const falloff = (1-v)**2 * (1-4*u*u)**3 * (forward ? .26 : .46);
        colour.setXYZ(i, c.r*falloff, c.g*falloff, c.b*falloff);
        pos.setX(i, u*(forward ? 1.4+4*v : .9+1.8*v)+x);
        pos.setZ(i, (nose + v*length)*(forward ? 1 : -1));
      }
      g.setAttribute('color', colour);
      pools.push(g);
    }
  }
  const lights = new THREE.Mesh(mergeGeometries(pools), new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.DoubleSide, transparent: true,
    depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
  }));
  lights.position.y = .12;
  bus.add(lights);
}

export function createBus() {
  const bus = new THREE.Group();
  bus.name = NAMES.bus;
  const paint = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .39, metalness: .18, emissive: 0x040912,
  });
  const light = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const hull = bodywork(bus, paint);
  const lamps = bodywork(bus, light);
  const { box, part } = hull;

  // Glazed upper body, low floor, blue skirt and white waist band. Leave an
  // actual opening in the near wall from the step up to the door header.
  const door = 4.91, leaf = .625;
  const backOfDoor = door - leaf;
  const frontOfDoor = door + leaf;
  function shell(colour, y, h, radius) {
    box(colour, 0, y, (backOfDoor - nose) / 2, 2 * side, h, nose + backOfDoor, radius);
    box(colour, 0, y, (frontOfDoor + nose) / 2, 2 * side, h, nose - frontOfDoor, radius);
    box(colour, .58, y, door, 1.38, h, 2 * leaf + .32);
  }
  shell(blue, .47, .49, .08);
  shell(white, .88, .39, .055);
  shell(black, 1.94, 1.77, .12);
  box(black, 0, 2.64, 0, 2.54, .4, 12.1, .12);
  box(white, 0, 2.866, 0, 2.55, .225, 12.13, .108);
  box(blue, 0, .265, door, 2.47, .11, 1.48);
  lamps.box(amber, -.96, .324, door, .64, .015, 1.24);
  lamps.box(0xffe7c0, -.78, 2.437, door, .8, .035, .44);
  for (const end of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.name = end > 0 ? NAMES.busDoor : 'bus-door-rear-leaf';
    hinge.position.set(-side, 1.38, door + end * leaf);
    const glassDoor = bodywork(hinge, paint);
    glassDoor.box(black, .028, 0, -end * leaf / 2, .05, 2.11, leaf);
    glassDoor.box(pane, -.002, .1, -end * leaf / 2, .019, 1.77, .526);
    glassDoor.box(amber, .085, .08, -end * .51, .036, 1.44, .036);
    glassDoor.finish();
    bus.add(hinge);
  }

  for (const x of [-1, 1]) {
    const wall = x * side;
    // Individual tinted panes, warm light strips, seat backs and window bars.
    const spans = x < 0 ? [[-5.89,-5.61], [-4.23,-.98], [.39,4.23]] : [[-5.89,4.12],[4.16,5.86]];
    for (const [a,b] of spans) {
      const n = Math.ceil((b-a)/1.58), width = (b-a)/n;
      for (let i=0; i<n; i++) {
        const z = a + width * (i + .5);
        lamps.box(i%2 ? 0x8c7049 : 0x70583b, wall, 1.82, z, .012, 1.31, width-.055);
        lamps.box(0xe3b575, wall*1.006, 2.32, z, .012, .032, width*.77);
        if (width > .8 && z < 4.2) {
          for (const offset of [-.24, .24]) box(pane, wall*1.006, 1.358, z+width*offset, .012, .393, width*.36);
        }
        box(black, wall*1.01, 2.14, z, .015, .042, width);
        box(steel, wall*1.012, 1.8, z+.14, .012, 1.25, .016);
      }
    }
    for (const z of [front, rear]) {
      const wheel = new THREE.Group();
      wheel.name = 'wheel';
      wheel.userData.isWheel = true;
      wheel.position.set(x * 1.125, tyreRadius, z);
      const rim = bodywork(wheel, paint);
      const disc = (r, depth) => new THREE.CylinderGeometry(r, r, depth, 24).rotateZ(Math.PI/2);
      part(disc(.56, .031), black, wall, tyreRadius, z);
      rim.part(disc(tyreRadius, .32), 0x0c0d10, 0, 0, 0);
      rim.part(disc(.312, .03), steel, x*.169, 0, 0);
      rim.part(disc(.183, .04), 0x344051, x*.19, 0, 0);
      for (let i=0;i<8;i++) {
        const a = i*Math.PI/4;
        rim.box(black, x*.19, Math.sin(a)*.241, Math.cos(a)*.241, .012,.049,.049);
      }
      rim.finish();
      bus.add(wheel);
    }
    // Marker lights, front mirrors and tall rear light clusters.
    for (const z of [-5.75,-1.86,2.46,3.98]) lamps.box(amber, wall, .51, z, .032,.067,.123);
    box(black, x*1.343, 2.55, 5.88, .32,.077,.095);
    box(black, x*1.475, 2.345, 5.93, .12,.47,.21,.058);
    lamps.box(0xfff4cd, x*.923, .795, nose, .41,.105,.035,.015);
    lamps.box(tail, x*1.109, .96, -nose, .124,.59,.06,.03);
    lamps.box(0xffb188, x*1.109, 1.06, -nose-.033, .121,.064,.012);
    lamps.box(tail, x*1.02, 2.74, -nose, .21,.056,.035);
    lamps.box(amber, x*1.018, 2.74, nose, .21,.056,.035);
    box(steel, x*1.015, 2.98, 0, .031,.03,11.36);
  }
  for (const z of [-4.92, -.29]) {
    box(black, -side, 1.42, z, .052,2.26,1.36);
    for (const edge of [-1,1]) {
      lamps.box(0x332d28, -1.304, 1.47, z+edge*.32, .01,1.97,.558);
      box(steel, -1.314,1.42,z+edge*.061,.017,1.91,.018);
    }
  }
  box(pane, 0, 1.745, nose, 2.26,1.22,.022);
  box(pane, 0, 1.89, -nose, 2.15,1.03,.024);
  lamps.box(0x594739, 0, 1.96, -nose-.015, 2.04,.76,.01);
  for (let i=-2; i<=2; i++) box(black, i*.39, 1.68, -nose-.025, .34,.34,.012);
  lamps.box(0xb7966a, 0, 2.205, -nose-.024, 1.65,.033,.012);
  lamps.box(tail, 0, 2.79,-nose,.69,.046,.022);
  box(white, 0, .506, -nose, .48,.119,.026);
  for (let i=0;i<6;i++) box(black, 0, .775+i*.05, -nose, 1.84,.025,.025);

  // The roof is prominent in the overhead shot. Recessed hatches and a
  // low-profile ventilation pod break up the silhouette without extra lights.
  for (const z of [-4.13, 3.91]) {
    box(0x627284, 0, 2.99, z, 1.05,.05,.92,.022);
    box(pane, 0, 3.02, z, .96,.027,.81);
  }
  box(steel, 0, 3.015, .34, 1.83,.118,4.05,.054);
  box(white, 0, 3.069, .34, 1.73,.052,3.92,.025);
  for (const z of [-.87,.39,1.65]) {
    part(new THREE.CylinderGeometry(.49,.49,.02,24), 0x435063, 0,3.1,z);
    for(let i=-4;i<=4;i++) {
      const width = 2*Math.sqrt(.24-.01*i*i);
      box(0x8b9aab, 0,3.115,z+i*.1, width,.016,.036);
    }
  }
  hull.finish();
  lamps.finish();
  destination(bus);
  lightsOnRoad(bus);
  return bus;
}
