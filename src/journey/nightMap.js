import * as THREE from 'three';

// All buildings share geometry and a single material. Street lighting and windows
// are calculated in local metres, so the spacing survives non-uniform scaling.
function district() {
  const blocks = [];
  let seed = 907;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let row = -9; row < 41; row++) {
    for (let col = -14; col <= 14; col++) {
      const x = col * 16, z = row * 16;
      const reserved = z < 250 ? 24 : z < 410 ? 29 : 17;
      if (Math.abs(x) < reserved && z > -28 && z <= 428) continue;
      if (random() < .08) continue;
      const w = 9 + random() * 5, d = 9 + random() * 5;
      const h = 3.2 * Math.floor(2 + random() ** 1.4 * (Math.abs(x) > 55 ? 11 : 3));
      blocks.push([x, h / 2, z, w, h, d]);
      if (random() < .74) blocks.push([x - w * .16, h + 1, z - 1, w * .45, 2, d * .4]);
    }
  }
  const material = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vSize, vP, vNormalFace;
      varying float vDepth, vSeed;
      void main(){
        vSize = vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
        vP = (position + .5) * vSize;
        vNormalFace = normal;
        vSeed = float(gl_InstanceID);
        vec4 eye = modelViewMatrix * instanceMatrix * vec4(position,1.);
        vDepth = -eye.z;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec3 vSize, vP, vNormalFace;
      varying float vDepth, vSeed;
      float rand(vec2 p){
        vec3 v = fract(p.xyx * .1031);
        v += dot(v, v.yzx + 33.33);
        return fract((v.x+v.y)*v.z);
      }
      void main() {
        vec3 edge = min(vP, vSize-vP);
        vec3 ink = vec3(.011,.027,.051);
        float r = rand(vec2(vSeed, .3));
        vec3 c;
        if(vNormalFace.y > .5){
          float ledge = min(edge.x,edge.z);
          c = ink * (.61 + .75*r + .45*(1.-smoothstep(.04,.16,ledge)));
          vec2 split = abs(fract(vP.xz/3.) - .5);
          c *= .86 + .14 * (1.-smoothstep(.46,.5,max(split.x,split.y)));
        }else{
          vec2 floorPos = vec2(abs(vNormalFace.x) > .5 ? vP.z : vP.x, vP.y);
          vec2 cell = floorPos / vec2(1.75,3.2);
          vec2 f = abs(fract(cell)-.5);
          float b = rand(floor(cell) + vec2(vSeed,47.));
          float pane = 1.-smoothstep(.2,.29,max(f.x, f.y*1.15));
          float shade = .18 + (vP.y/vSize.y) * .32;
          c = ink * shade;
          vec3 lamplight = mix(vec3(1.,.46,.13),vec3(.42,.75,1.),step(.83,r));
          c += lamplight * (pane*1.2+.02) * pow(b,7.) * (r+.14);
          c += vec3(.075,.027,.006)*exp(-vP.y*.52);
        }
        c = mix(c,vec3(.007,.017,.034),smoothstep(95.,290.,vDepth));
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, blocks.length);
  const m = new THREE.Matrix4();
  blocks.forEach(([x,y,z,w,h,d],i) => mesh.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,y,z)));
  return mesh;
}

function base() {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(1700,1700), new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 street;
      void main() {
        street = (modelMatrix * vec4(position,1.)).xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 street;
      void main(){
        vec2 edges = abs(mod(street,16.) - 8.);
        float x = min(edges.x,edges.y);
        float track = smoothstep(12.,28.,abs(street.x));
        float streetlight = exp(-.7*x) * (.75+.25*cos(street.x+street.y));
        vec3 c = vec3(.006,.011,.021) + track * (vec3(.14,.048,.012)*streetlight + .07*exp(-14.*x));
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  p.rotation.x = -Math.PI / 2;
  p.position.set(0,-.03,210);
  return p;
}

// A ribbon following the actual street spline, with a bright moving leading edge.
function ribbon(curve, t0, t1, uniforms, branch) {
  const position = [], uv = [], triangles = [];
  const count = Math.ceil(curve.getLength());
  for (let i=0; i<=count; ++i) {
    const u = i/count, p = curve.getPointAt(u), d = curve.getTangentAt(u);
    for(const side of [-1,1]) {
      position.push(p.x + side*d.z*6, .11, p.z - side*d.x*6);
      uv.push(side,t0+(t1-t0)*u);
    }
    const j = i*2;
    if(i<count) triangles.push(j,j+1,j+2,j+1,j+2,j+3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(triangles);
  return new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    transparent:true,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms: {...uniforms, branch:{value:branch}},
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float progress, time, route, branch;
      varying vec2 v;
      void main(){
        float distance = v.y-progress;
        float x = abs(v.x);
        float running = exp(-abs(distance)*32.);
        float trail = smoothstep(-.002,.002,-distance);
        float emphasis = branch * route < 0. ? .12 : 1.;
        float beam = 1.-smoothstep(.032,.068,x);
        float pulse = pow(.5+.5*cos(v.y*53.-time*2.),8.);
        vec3 white = vec3(.94,.67,.4);
        vec3 red = vec3(1.,.026,.007);
        vec3 colour = mix(white*(.45+.65*pulse),red*3.,trail);
        colour *= beam + .28*exp(-6.*x) + .18*exp(-44.*abs(x-.48));
        colour += red * running*(1.-x)*.72;
        gl_FragColor = vec4(colour*emphasis*smoothstep(-.06,0.,v.y),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

export function addMap(scene, main, branches, approach) {
  const uniforms = {progress:{value:0},time:{value:0},route:{value:1}};
  const connector = new THREE.LineCurve3(main.getPointAt(1),branches.car.getPointAt(0));
  scene.add(base(),district(),ribbon(approach,-.065,0,uniforms,0),ribbon(main,0,.6,uniforms,0),ribbon(connector,.6,.62,uniforms,0),
    ribbon(branches.car,.62,1,uniforms,1),ribbon(branches.moto,.62,1,uniforms,-1));
  const glow = new THREE.PointLight(0xff3814,48,16,2);
  const tangent = new THREE.Vector3();
  scene.add(glow);
  return (t, branch, elapsed, pos) => {
    uniforms.progress.value = t;
    uniforms.time.value = elapsed;
    uniforms.route.value = branch === 'moto' ? -1 : 1;
    // Keep the red reflection on the asphalt, below the bus's window line.
    if (t <= .6) {
      main.getTangentAt(t/.6, tangent);
      glow.intensity = 2.5;
      glow.position.copy(pos).addScaledVector(tangent, -7.65);
      glow.position.y = .45;
    } else {
      glow.intensity = 48;
      glow.position.set(pos.x, 4, pos.z-3);
    }
  };
}
