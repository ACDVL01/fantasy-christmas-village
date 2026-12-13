import { PackedSplats, SparkRenderer, SplatMesh } from '@sparkjsdev/spark';
import { radialTexture, seededRandom } from './scene-kit.js';

export function buildEnvironment(ctx, renderer) {
  const { THREE, scene, group, box, sphere, cylinder, mat, glow, halo, light, obstacle,
    interactive, markSnow, gift, mesh, geo } = ctx;
  const random = seededRandom(5132026);
  const tau = Math.PI * 2;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  function batch(geometry, material, samples) {
    const objects = new THREE.InstancedMesh(geometry, material, samples.length);
    samples.forEach(([x, y, z, sx, sy, sz, angle, tint], index) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(sx, sy, sz);
      dummy.rotation.set(0, angle, 0);
      dummy.updateMatrix();
      objects.setMatrixAt(index, dummy.matrix);
      if (tint) objects.setColorAt(index, color.set(tint));
    });
    objects.computeBoundingSphere();
    scene.add(objects);
    return objects;
  }

  function terrainTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const paint = canvas.getContext('2d');
    paint.fillStyle = '#e7ddd0';
    paint.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 1800; i += 1) {
      const x = random() * 1024;
      const y = random() * 1024;
      const radius = 1 + random() ** 3 * 46;
      const gradient = paint.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, i % 3 === 0 ? 'rgba(124,128,146,.14)' : 'rgba(255,249,227,.32)');
      gradient.addColorStop(1, 'rgba(196,190,173,0)');
      paint.fillStyle = gradient;
      paint.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    for (let i = 0; i < 26000; i += 1) {
      paint.fillStyle = i % 4 === 0 ? 'rgba(135,119,109,.18)' : 'rgba(255,254,240,.30)';
      paint.fillRect(random() * 1024, random() * 1024, .3 + random() * 1.7, .4 + random() * 1.1);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return texture;
  }

  function floor(geometry, material, y) {
    const surface = mesh(scene, geometry, material, 0, y, 0);
    surface.rotation.x = -Math.PI / 2;
    return surface;
  }

  const texture = terrainTexture();
  const snow = new THREE.MeshStandardMaterial({ color: '#f3e6d2', map: texture, roughness: .94 });
  const bare = new THREE.MeshStandardMaterial({ color: '#938067', map: texture, roughness: .95 });
  const land = floor(new THREE.PlaneGeometry(184, 184), snow, -.135);
  const farBase = floor(new THREE.CircleGeometry(68, 72), mat('#181f1c'), -.16);
  const circle = floor(new THREE.CircleGeometry(10.55, 96), mat('#6c6155'), -.120);
  const walking = floor(new THREE.CircleGeometry(10.38, 96), mat('#938478'), -.114);
  farBase.receiveShadow = land.receiveShadow = circle.receiveShadow = walking.receiveShadow = true;

  const pavement = [];
  const slates = ['#7b746e', '#908477', '#746f6b', '#948a7f', '#a69a8a', '#8d8177', '#827a72'];
  for (let row = -17; row <= 17; row += 1) {
    for (let col = -17; col <= 17; col += 1) {
      const x = col * .65 + (row % 2) * .32;
      const z = row * .65 + (random() - .5) * .12;
      if (Math.hypot(x, z) > 10.37) continue;
      pavement.push([x, -.103 + random() * .012, z, .53 + random() * .075, .034, .47 + random() * .105,
        (random() - .5) * .12, slates[Math.floor(random() * slates.length)]]);
    }
  }
  const flagstones = batch(new THREE.BoxGeometry(), mat('#e4d7c6'), pavement);
  flagstones.receiveShadow = true;

  const banks = [];
  const pillows = ['#f4ebdb', '#e9e2d5', '#e5d9cb', '#f4e8d5', '#e3dacc'];
  for (let i = 0; i < 380; i += 1) {
    const a = random() * tau;
    const r = i < 48 ? 3.9 + random() ** 2 * 6.6 : i < 192 ? 9.5 + random() * 4.8 : 14 + random() * 13;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(x) < 2.8 && z > 3 && z < 16) continue;
    if (Math.abs(z) < 2.7 && r > 9 && r < 16) continue;
    banks.push([x, -.09, z, .23 + random() * 1.28, .02 + random() * .19, .13 + random() * .67, a,
      pillows[Math.floor(random() * pillows.length)]]);
  }
  const drifts = markSnow(batch(new THREE.SphereGeometry(1, 9, 5), mat('#e5dacb'), banks));
  drifts.receiveShadow = true;

  const trim = mat('#594637');
  const cream = mat('#f5e8d5');
  const brass = mat('#9d6d42', { metalness: .43, roughness: .46 });
  const darkIron = mat('#312e29', { metalness: .46, roughness: .59 });
  const bulbs = ['#efab61', '#fbd18e', '#ffe4ae'].map((entry, i) => glow(entry, 1.9 + .21 * i));
  const red = mat('#a64532', { roughness: .58 });
  const lampPoints = [];
  const groundGlow = radialTexture([[0, 'rgba(255,255,255,.38)'], [.34, 'rgba(255,255,255,.16)'], [1, 'rgba(255,255,255,0)']]);
  const shadowMap = radialTexture([[0, 'rgba(255,255,255,.68)'], [.45, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]);

  function decal(x, z, width, depth, c, map, opacity, y = -.074) {
    const material = new THREE.MeshBasicMaterial({
      map, color: c, transparent: true, opacity, depthWrite: false, polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const shape = mesh(scene, geo('plane', () => new THREE.PlaneGeometry()), material, x, y, z);
    shape.rotation.x = -Math.PI / 2;
    shape.scale.set(width, depth, 1);
    return shape;
  }

  function pointLamp(x, z, name = '古铜路灯') {
    const lamp = group(scene, x, 0, z);
    const glass = group(lamp, 0, 2.48, 0);
    cylinder(lamp, .20, .27, .18, 0, .06, 0, darkIron, 9);
    cylinder(lamp, .10, .15, .39, 0, .28, 0, brass, 9);
    cylinder(lamp, .05, .083, 2.03, 0, 1.31, 0, darkIron, 9);
    cylinder(lamp, .135, .07, .14, 0, 2.23, 0, brass, 9);
    cylinder(glass, .13, .118, .42, 0, 0, 0, bulbs[2], 7);
    cylinder(lamp, .042, .25, .23, 0, 2.79, 0, darkIron, 7);
    sphere(lamp, .09, 0, 2.92, 0, brass, .9, 1.35, .9);
    markSnow(cylinder(lamp, .07, .22, .11, 0, 2.86, 0, cream, 7));
    for (let i = 0; i < 6; i += 1) {
      const a = i * tau / 6;
      cylinder(lamp, .017, .02, .48, Math.cos(a) * .15, 2.49, Math.sin(a) * .15, darkIron, 5);
    }
    const radiance = halo(lamp, 0, 2.50, 0, '#ffb365', 2.65, .69);
    const pool = decal(x, z, 4.8, 4.8, '#eaa252', groundGlow, .51, -.065);
    lampPoints.push({ glass, pool });
    obstacle(x, z, .26);
    interactive(lamp, name, () => {
      glass.visible = !glass.visible;
      radiance.visible = glass.visible;
      return glass.visible ? '路灯亮了起来' : '路灯已经熄灭';
    });
    return lamp;
  }

  const fencePoints = [];
  for (let j = 0; j < 36; j += 1) {
    const a = (j + .5) * tau / 36;
    if (j % 9 === 0 || j % 9 === 8) continue;
    const x = Math.cos(a) * 10.8;
    const z = Math.sin(a) * 10.8;
    const post = group(scene, x, 0, z);
    cylinder(post, .073, .088, .72, 0, .35, 0, trim, 6);
    cylinder(post, .106, .086, .072, 0, .69, 0, brass, 8);
    markSnow(sphere(post, .10, 0, .735, 0, cream, 1, .36, 1));
    fencePoints[j] = new THREE.Vector3(x, .55, z);
  }
  for (let j = 0; j < 36; j += 1) {
    const start = fencePoints[j];
    const end = fencePoints[(j + 1) % 36];
    if (!start || !end) continue;
    const rail = box(scene, start.distanceTo(end), .095, .080, (start.x + end.x) / 2, .38,
      (start.z + end.z) / 2, trim);
    rail.rotation.y = -Math.atan2(end.z - start.z, end.x - start.x);
    obstacle(rail.position.x, rail.position.z, start.distanceTo(end) + .06, .13, rail.rotation.y);
    for (let i = 1; i <= 5; i += 1) {
      const t = i / 6;
      sphere(scene, .058, THREE.MathUtils.lerp(start.x, end.x, t), .54 - .12 * Math.sin(Math.PI * t),
        THREE.MathUtils.lerp(start.z, end.z, t), bulbs[i % 3], 1, .8, 1);
    }
  }

  [[-4.3, 10.2], [4.3, 10.2], [-9.85, -3.5], [10.15, -4.3], [-2.3, -11.9], [3.4, -12.5], [14, 7.8], [-13, 11.4]]
    .forEach(([x, z]) => pointLamp(x, z));
  for (const [a, b] of [[[4.3, 10.2], [14, 7.8]], [[-4.3, 10.2], [-13, 11.4]], [[-9.85, -3.5], [-2.3, -11.9]], [[3.4, -12.5], [10.15, -4.3]]]) {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a[0], 2.80, a[1]),
      new THREE.Vector3((a[0] + b[0]) / 2, .86, (a[1] + b[1]) / 2), new THREE.Vector3(b[0], 2.80, b[1]));
    mesh(scene, new THREE.TubeGeometry(curve, 22, .019, 5, false), darkIron, 0, 0, 0);
    for (let i = 1; i < 19; i += 1) {
      const p = curve.getPoint(i / 19);
      sphere(scene, .083, p.x, p.y - .075, p.z, bulbs[i % 3], .84, 1.28, .84);
      if (i % 5 === 0) halo(scene, p.x, p.y - .075, p.z, '#ffc77a', .82, .36);
    }
  }

  function scarfLine(parent, coordinates, radius, material) {
    const curve = new THREE.CatmullRomCurve3(coordinates.map(point => new THREE.Vector3(...point)));
    return mesh(parent, new THREE.TubeGeometry(curve, 16, radius, 6), material, 0, 0, 0);
  }

  function snowman(x, z, scale, rotation) {
    const figure = group(scene, x, 0, z);
    figure.scale.setScalar(scale);
    figure.rotation.y = rotation;
    const head = group(figure, 0, 1.58, 0);
    sphere(figure, .62, 0, .49, 0, cream, 1, .91, .98);
    sphere(figure, .48, 0, 1.13, 0, cream, 1, 1, .92);
    sphere(head, .37, 0, .08, 0, cream);
    for (const side of [-1, 1]) {
      sphere(head, .046, side * .127, .15, .335, darkIron);
      const arm = cylinder(figure, .028, .053, .68, side * .58, 1.18, 0, trim, 6);
      arm.rotation.z = -side * .67;
    }
    cylinder(head, .21, .22, .26, 0, .555, 0, darkIron, 10);
    cylinder(head, .31, .31, .052, 0, .426, 0, darkIron, 14);
    cylinder(head, .213, .217, .065, 0, .478, 0, red, 12);
    cylinder(head, 0, .075, .24, 0, .07, .438, mat('#cf743a'), 8).rotation.x = Math.PI / 2;
    cylinder(figure, .38, .403, .13, 0, 1.4, 0, red, 14);
    box(figure, .15, .4, .065, .23, 1.22, .43, red).rotation.z = .31;
    [ .82, 1.02, 1.21 ].forEach((y, i) => sphere(figure, .051, 0, y, .43 + i * .017, darkIron));
    let spin = 0;
    interactive(figure, '围红围巾的雪人', () => {
      spin += tau;
      return '雪人朝你转了一圈';
    });
    obstacle(x, z, scale * .54);
    return dt => { head.rotation.y = THREE.MathUtils.damp(head.rotation.y, spin, 4, dt); };
  }
  const animateSnowman = [snowman(5.2, 6.4, .95, .32), snowman(-8.9, -5.8, .72, .9)];

  for (let i = 0; i < 27; i += 1) {
    const a = (i + .4 * random()) * tau / 27;
    const r = i < 16 ? 4.1 + random() * 1.8 : 10.7 + random() * 2.5;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    gift(scene, x, .014, z, .39 + random() * .65, ['#ab5140', '#667347', '#ae7c42', '#6b504f'][i % 4]).rotation.y = a;
  }

  const prints = [];
  for (let i = 0; i < 64; i += 1) {
    const x = Math.sin(i * .22) * .86 + (i % 2 ? .15 : -.15);
    const z = 14 - i * .15;
    prints.push([x, -.076, z, .082, .009, .172, Math.sin(i) * .23, '#747b7e']);
  }
  markSnow(batch(new THREE.SphereGeometry(1, 7, 4), mat('#b2a68d'), prints));

  for (let i = 0; i < 16; i += 1) {
    const f = i * 2.39996;
    const r = 5 + (i % 5) * .91;
    const x = Math.cos(f) * r;
    const z = Math.sin(f) * r;
    const coil = [];
    for (let j = 0; j < 13; j += 1) {
      const t = j * .55;
      coil.push([x + j * .038, .065 + Math.sin(t) * .057, z + Math.cos(t) * .11]);
    }
    scarfLine(scene, coil, .025, i % 2 ? red : brass);
    const nut = sphere(scene, .12, x + .32, .085, z + .41, trim, .74, .63, 1.15);
    nut.rotation.y = f;
    for (let s = 0; s < 4; s += 1) {
      sphere(scene, .044, x + .27 + (s % 2) * .098, .137, z + .35 + Math.floor(s / 2) * .092, brass, 1, .53, .77);
    }
  }

  for (const [x, z, a] of [[-6,8,-.25],[6.1,8.3,.23],[-11,-1.4,-.37],[11.1,-7.3,.44]]) {
    const staff = group(scene, x, 0, z);
    staff.rotation.y = a * 4;
    staff.rotation.z = a;
    const line = [[0, .02, 0], [0, .55, 0], [0, 1.08, 0], [.08, 1.31, 0], [.30, 1.36, 0], [.45, 1.24, 0], [.45, 1.10, 0]];
    const curve = new THREE.CatmullRomCurve3(line.map(p => new THREE.Vector3(...p)));
    const strides = 28;
    for (let s = 0; s < strides; s += 1) {
      const p = curve.getPointAt((s + .5) / strides);
      const v = curve.getTangentAt((s + .5) / strides).normalize();
      const ring = cylinder(staff, .071, .071, .067, p.x, p.y, p.z, Math.floor(s / 2) % 3 === 0 ? red : cream, 9);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
    }
  }

  const railSleeper = [];
  const railsCurve = new THREE.CatmullRomCurve3([
    [-18, -11], [-19, -2], [-17.6, 6.5], [-15.15, 11.2], [-11.5, 14.8], [-7, 17.2], [-1.9, 17.0], [4.3, 15.7],
  ].map(([x, z]) => new THREE.Vector3(x, .005, z)));
  for (let i = 0; i <= 49; i += 1) {
    const p = railsCurve.getPointAt(i / 49);
    const tangent = railsCurve.getTangentAt(i / 49);
    railSleeper.push([p.x, .020, p.z, .86, .07, .155, Math.atan2(tangent.x, tangent.z), i % 2 ? '#6a4b3b' : '#56423a']);
  }
  batch(new THREE.BoxGeometry(), mat('#b4a79b'), railSleeper);
  for (const side of [-1, 1]) {
    const rail = [];
    for (let i = 0; i <= 55; i += 1) {
      const p = railsCurve.getPointAt(i / 55);
      const tangent = railsCurve.getTangentAt(i / 55);
      rail.push(new THREE.Vector3(p.x + side * .27 * tangent.z, .085, p.z - side * .27 * tangent.x));
    }
    mesh(scene, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), 72, .030, 6, false), brass, 0, 0, 0);
  }

  const cars = [group(scene), group(scene), group(scene)];
  const boiler = mat('#903d32', { roughness: .53 });
  const olive = mat('#416150');
  cars.forEach((car, index) => {
    box(car, .58, .10, .86, 0, .29, 0, trim);
    for (const z of [-.29, .29]) {
      cylinder(car, .033, .033, .64, 0, .20, z, darkIron, 8).rotation.z = Math.PI / 2;
      for (const sign of [-1, 1]) {
        cylinder(car, .145, .145, .065, sign * .30, .20, z, darkIron, 12).rotation.z = Math.PI / 2;
        cylinder(car, .074, .074, .071, sign * .326, .20, z, brass, 10).rotation.z = Math.PI / 2;
      }
    }
    if (index === 0) {
      cylinder(car, .176, .176, .55, 0, .55, .06, boiler, 12).rotation.x = Math.PI / 2;
      cylinder(car, .14, .14, .035, 0, .55, .35, brass, 12).rotation.x = Math.PI / 2;
      cylinder(car, .066, .052, .21, 0, .77, .19, darkIron, 10);
      box(car, .45, .41, .35, 0, .55, -.265, boiler);
      box(car, .53, .072, .44, 0, .79, -.27, olive);
      sphere(car, .065, 0, .60, .39, bulbs[1]);
      halo(car, 0, .60, .43, '#ffb968', .81, .54);
      for (const side of [-1, 1]) box(car, .015, .14, .135, side * .23, .63, -.265, bulbs[0]);
    } else {
      box(car, .53, .20, .68, 0, .4, 0, index === 1 ? olive : boiler);
      for (const sign of [-1, 1]) box(car, .038, .043, .63, sign * .258, .509, 0, brass);
      gift(car, -.112, .49, -.10, .26, index === 1 ? '#a34b39' : '#667344');
      gift(car, .083, .49, .105, .27, index === 1 ? '#c09255' : '#955142');
    }
  });
  let trainRunning = true;
  let trainProgress = .59;
  let trainDirection = 1;
  const railLength = railsCurve.getLength();
  interactive(cars[0], '节日小火车', () => {
    trainRunning = !trainRunning;
    return trainRunning ? '节日小火车出发了' : '节日小火车停了下来';
  });
  function moveTrain(dt) {
    if (trainRunning) trainProgress += .76 / railLength * dt * trainDirection;
    if (trainProgress > .925 || trainProgress < .075) trainDirection = -trainDirection;
    trainProgress = THREE.MathUtils.clamp(trainProgress, .075, .925);
    cars.forEach((car, index) => {
      const u = THREE.MathUtils.clamp(trainProgress - index * .89 / railLength, 0, 1);
      railsCurve.getPointAt(u, car.position);
      const tangent = railsCurve.getTangentAt(u);
      car.rotation.y = Math.atan2(tangent.x, tangent.z);
    });
  }
  moveTrain(0);

  const trees = [];
  for (let i = 0; i < 730; i += 1) {
    const a = random() * tau;
    const r = i < 245 ? 23.4 + random() ** .75 * 12.5 : 31 + random() * 48;
    const x = Math.cos(a) * r + (random() - .5) * 1.8;
    const z = Math.sin(a) * r + (random() - .5) * 1.8;
    if (Math.abs(x) < 3 && z > 16 && z < 30) continue;
    trees.push([x, z, .68 + random() * (i < 245 ? 1.26 : 2.7), a]);
  }
  [[-19,11,1.05,-.4], [19,10,.88,0], [-20,6,1.1,.5], [13,12,.74,.1], [-7,14,.75,1], [20,-8,.97,.3]]
    .forEach(tree => trees.push(tree));

  const trunks = [];
  const branches = [];
  const snowcaps = [];
  const evergreen = ['#17352e', '#26453c', '#223b33', '#2f4b41', '#233a3b'];
  const treeSnow = ['#c8d0ca', '#cbd3d3', '#b0c1c4', '#e0e3d7', '#d0d5ce'];
  for (const [x, z, size, a] of trees) {
    trunks.push([x, .37 * size, z, .18 * size, size, .18 * size, a, '#735444']);
    for (let i = 0; i < 6; i += 1) {
      const radius = (1.09 - i * .146) * size;
      const y = (.85 + i * .50) * size;
      const angle = a + i * .43;
      branches.push([x, y, z, radius, (1.30 - i * .045) * size, radius, angle, evergreen[(i + Math.round(a)) % 5]]);
      snowcaps.push([x, y + .16 * size, z, radius * (.80 + random() * .12), (1.08 - i * .04) * size,
        radius * (.78 + random() * .14), angle, treeSnow[(i + Math.round(a)) % 5]]);
    }
  }
  batch(new THREE.CylinderGeometry(.74, 1, 1, 7), mat('#695b50'), trunks);
  function boughGeometry(isSnow) {
    const shape = new THREE.CylinderGeometry(.025, 1, 1, 13, 3);
    const attribute = shape.attributes.position;
    for (let i = 0; i < attribute.count; i += 1) {
      const x = attribute.getX(i);
      const y = attribute.getY(i);
      const z = attribute.getZ(i);
      const radius = Math.hypot(x, z);
      const angle = Math.atan2(z, x);
      const drape = Math.sin(angle * 4.0) * .12 + Math.sin(angle * 7.0 + .8) * .07;
      attribute.setXYZ(i, x * (1 + drape * radius), y + drape * radius * (isSnow ? .78 : .57), z * (1 + drape * radius));
    }
    shape.computeVertexNormals();
    return shape;
  }
  batch(boughGeometry(false), mat('#869f93'), branches);
  markSnow(batch(boughGeometry(true), mat('#bdc9cd'), snowcaps));

  const sky = mesh(scene, new THREE.SphereGeometry(155, 28, 16), new THREE.ShaderMaterial({
    uniforms: {
      horizon: { value: new THREE.Color() }, zenith: { value: new THREE.Color() },
    },
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 direction; void main(){ direction = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 direction; uniform vec3 horizon; uniform vec3 zenith; void main(){ float k = smoothstep(-.18,.64,normalize(direction).y); gl_FragColor = vec4(mix(horizon,zenith,k),1.); #include <colorspace_fragment> }'.replace('#include', '\n#include').replace('fragment> }','fragment>\n}'),
  }), 0, 0, 0);
  sky.renderOrder = -10;

  const snowCount = matchMedia('(pointer:coarse)').matches ? 580 : 1180;
  const flakes = new Float32Array(snowCount * 3);
  const speeds = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i += 1) {
    flakes[i * 3] = (random() - .5) * 65;
    flakes[i * 3 + 1] = random() * 32;
    flakes[i * 3 + 2] = (random() - .5) * 65;
    speeds[i] = .56 + random() * .84;
  }
  const snowTexture = radialTexture([[0, 'rgba(255,255,255,.95)'], [.28, 'rgba(255,255,255,.7)'], [1, 'rgba(255,255,255,0)']]);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(flakes, 3).setUsage(THREE.DynamicDrawUsage));
  const flurry = new THREE.Points(snowGeo, new THREE.PointsMaterial({
    size: .18, map: snowTexture, color: '#fff3db', transparent: true, opacity: .85, depthWrite: false,
    blending: THREE.NormalBlending, sizeAttenuation: true, toneMapped: false,
  }));
  flurry.frustumCulled = false;
  scene.add(flurry);

  const splats = new PackedSplats();
  const center = new THREE.Vector3();
  const scales = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  for (let i = 0; i < 126; i += 1) {
    const a = i * 2.39996;
    const r = 25 + random() * 49;
    center.set(Math.cos(a) * r, .37 + random() * 4.8, Math.sin(a) * r);
    scales.set(2.1 + random() * 5.1, .38 + random() * 1.4, 1.4 + random() * 4.1);
    splats.pushSplat(center, scales, quaternion, .08 + random() * .065, color.set(i % 2 ? '#5e7f91' : '#668489'));
  }
  for (const entry of ctx.lampSamples) {
    const p = entry.lamp.position;
    center.copy(p);
    scales.set(.38 + entry.size * .24, .32 + entry.size * .14, .38 + entry.size * .24);
    splats.pushSplat(center, scales, quaternion, .07, color.set(entry.color));
  }
  const spark = new SparkRenderer({ renderer, maxStdDev: 2.25 });
  scene.add(spark);
  const valleyMist = new SplatMesh({ packedSplats: splats, raycastable: false });
  scene.add(valleyMist);
  const dayHorizon = new THREE.Color('#a9cbe5');
  const dayZenith = new THREE.Color('#5088b1');
  const nightHorizon = new THREE.Color('#29373e');
  const nightZenith = new THREE.Color('#0a181f');

  const objectShadows = [];
  for (const entry of ctx.obstacles) {
    const w = entry.depth === undefined ? entry.width * 2 : entry.width;
    const d = entry.depth ?? w;
    if (w < 1.5 || d < .4) continue;
    const footprint = decal(entry.x, entry.z, w + 3.6, d + 2.7, '#302b2a', shadowMap, .67, -.070);
    footprint.rotation.z = -(entry.rotation || 0);
    objectShadows.push(footprint);
  }
  const ownGlow = decal(0, 0, 15.5, 15.5, '#ebac5d', groundGlow, .44, -.065);

  return {
    update(dt, t, settings, daylight) {
      sky.material.uniforms.horizon.value.copy(nightHorizon).lerp(dayHorizon, daylight);
      sky.material.uniforms.zenith.value.copy(nightZenith).lerp(dayZenith, daylight);
      land.material = settings.snowCover ? snow : bare;
      flurry.visible = settings.snow;
      valleyMist.opacity = .78 - daylight * .37;
      if (settings.snow) {
        for (let i = 0; i < snowCount; i += 1) {
          const k = i * 3;
          flakes[k] += dt * (.21 + Math.sin(t * .44 + i) * .24);
          if (flakes[k] > 33) flakes[k] -= 65;
          flakes[k + 1] -= dt * speeds[i];
          if (flakes[k + 1] < -.16) flakes[k + 1] += 32;
        }
        snowGeo.attributes.position.needsUpdate = true;
      }
      lampPoints.forEach(({ glass, pool }) => {
        pool.visible = settings.lights && glass.visible;
        pool.material.opacity = .56 - daylight * .35;
      });
      ownGlow.visible = settings.lights;
      ownGlow.material.opacity = .48 - daylight * .32;
      objectShadows.forEach(object => { object.material.opacity = .66 + daylight * .13; });
      animateSnowman.forEach(advance => advance(dt));
      moveTrain(dt);
    },
  };
}
