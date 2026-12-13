import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;

export function buildLandmarks(ctx) {
  const { THREE, scene, group, mesh, box, sphere, cylinder, mat, glow, rng, gift, halo,
    markSnow, interactive, obstacle, ride } = ctx;
  const brass = mat('#b78a48', { metalness: .57, roughness: .35 });
  const paleGold = mat('#efc888', { metalness: .35, roughness: .38 });
  const bronze = mat('#614027', { metalness: .40 });
  const burgundy = mat('#7e2c28', { roughness: .57 });
  const velvet = mat('#a83d32', { roughness: .91 });
  const thyme = mat('#365750');
  const ivory = mat('#f1dec0');
  const warmSnow = mat('#f4ead6');
  const darkWood = mat('#523226');
  const warmBulb = glow('#ffd28c', 2.25);
  const hotBulb = glow('#ffd97d', 3.4);
  const copperBulb = glow('#ff934f', 1.65);
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const ornamentBall = new THREE.SphereGeometry(1, 12, 9);
  const globe = new THREE.IcosahedronGeometry(1, 0);
  const pinGeometry = new THREE.CylinderGeometry(1, 1, 1, 5);
  const marker = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const axis = new THREE.Vector3();
  const mixers = [];
  const coloredMesh = mat('#ffffff', { roughness: .42, metalness: .37 });

  function batch(parent, geometry, material, entries) {
    const object = new THREE.InstancedMesh(geometry, material, entries.length);
    for (let i = 0; i < entries.length; i += 1) {
      const [x, y, z, sx, sy, sz, yaw = 0, pitch = 0, roll = 0, color] = entries[i];
      marker.position.set(x, y, z);
      marker.rotation.set(pitch, yaw, roll, 'YXZ');
      marker.scale.set(sx, sy, sz);
      marker.updateMatrix();
      object.setMatrixAt(i, marker.matrix);
      if (color) object.setColorAt(i, color);
    }
    object.instanceMatrix.needsUpdate = true;
    if (object.instanceColor) object.instanceColor.needsUpdate = true;
    parent.add(object);
    return object;
  }

  function rod(parent, start, end, width, material) {
    axis.set(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
    const object = cylinder(parent, width, width, axis.length(), (start[0] + end[0]) / 2,
      (start[1] + end[1]) / 2, (start[2] + end[2]) / 2, material, 7);
    object.quaternion.setFromUnitVectors(up, axis.normalize());
    return object;
  }

  function makeSprig() {
    const positions = [];
    const indices = [];
    const profile = [[.0, .13, .08, .00], [.23, .33, .16, .025], [.53, .27, .12, -.025],
      [.77, .15, .066, -.085], [1.05, .025, .02, -.182], [1.16, 0, 0, -.21]];
    const resolution = 6;
    for (const [z, width, height, middle] of profile) {
      for (let i = 0; i < resolution; i += 1) {
        const a = i * TAU / resolution;
        positions.push(Math.cos(a) * width, middle + Math.sin(a) * height, z);
      }
    }
    for (let ring = 0; ring < profile.length - 1; ring += 1) {
      for (let i = 0; i < resolution; i += 1) {
        const p = ring * resolution + i;
        const q = ring * resolution + (i + 1) % resolution;
        indices.push(p, q, p + resolution, q, q + resolution, p + resolution);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  function facetedStar(parent, y, size) {
    const faces = [[], []];
    const geometry = new THREE.BufferGeometry();
    for (const side of [1, -1]) {
      for (let i = 0; i < 10; i += 1) {
        const a = Math.PI / 2 + i * TAU / 10;
        const b = a + TAU / 10;
        const radiusA = size * (i % 2 ? .43 : 1);
        const radiusB = size * (i % 2 ? 1 : .43);
        const edgeA = [Math.cos(a) * radiusA, Math.sin(a) * radiusA, 0];
        const edgeB = [Math.cos(b) * radiusB, Math.sin(b) * radiusB, 0];
        faces[i % 2].push(0, 0, side * size * .29, ...(side > 0 ? edgeA : edgeB), ...(side > 0 ? edgeB : edgeA));
      }
    }
    const firstCount = faces[0].length / 3;
    geometry.addGroup(0, firstCount, 0);
    geometry.addGroup(firstCount, faces[1].length / 3, 1);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(faces.flat(), 3));
    geometry.computeVertexNormals();
    const topper = group(parent, 0, y, 0);
    mesh(topper, geometry, [hotBulb, warmBulb], 0, 0, 0);
    mesh(topper, geometry, [hotBulb, warmBulb], 0, 0, 0).rotation.y = Math.PI / 2;
    halo(topper, 0, .04, size * .27, '#ffc16d', size * 4.8, .74);
    halo(topper, 0, .04, -size * .27, '#f9b757', size * 3.1, .45);
    return topper;
  }

  const sprig = makeSprig();
  const firMats = ['#1b3729', '#234735', '#30543a', '#426246', '#4b6749', '#567454'].map(value => new THREE.Color(value));
  const jewelColors = ['#bd3b30', '#982a24', '#f3b866', '#dfbd7f', '#efe3cb', '#578b82', '#a77b2c']
    .map(value => new THREE.Color(value));
  const firSurface = mat('#ffffff', { flatShading: true, roughness: .97 });

  function buildTree(x, z, scale, main) {
    const home = group(scene, x, .03, z);
    home.scale.setScalar(scale);
    const fir = group(home);
    const boughs = [];
    const drifts = [];
    const baubles = [];
    const hangers = [];
    const bulbs = [[], []];
    const flakes = [];
    const envelope = y => 3.73 * Math.pow(Math.max(.005, (10.22 - y) / 9.22), .89);
    cylinder(fir, .19, .36, 2.8, 0, 1.4, 0, darkWood, 10);

    for (let tier = 0; tier < 18; tier += 1) {
      const height = 1.15 + tier * .49;
      const radius = envelope(height);
      const count = Math.max(4, Math.round(radius * 2.4 + 4));
      const fill = cylinder(fir, radius * .10, radius * .67, 1.47, 0, height + .47, 0,
        tier % 2 ? mat('#284a36') : mat('#213c2a'), 11);
      fill.rotation.y = tier * .52;
      for (let i = 0; i < count; i += 1) {
        const a = i / count * TAU + tier * .79 + (rng() - .5) * .22;
        const sin = Math.sin(a);
        const cos = Math.cos(a);
        const y = height + (rng() - .5) * .28;
        const start = radius * (.09 + rng() * .14);
        const length = radius * (.69 + rng() * .22);
        const width = radius * (.72 + rng() * .25);
        const leaf = radius * (.85 + rng() * .45);
        boughs.push([sin * start, y, cos * start, width, leaf, length, a, -.08, 0, firMats[(i + tier) % firMats.length]]);

        for (const side of [-1, 1]) {
          const reach = start + length * (.26 + rng() * .10);
          const fork = a + side * (.34 + rng() * .35);
          const branchX = sin * reach + side * cos * width * .10;
          const branchZ = cos * reach - side * sin * width * .10;
          boughs.push([branchX, y + .04, branchZ, width * .47, leaf * .65, length * (.60 + rng() * .12),
            fork, -.03 + rng() * .1, 0, firMats[(i + tier + 2 + side) % firMats.length]]);
          const branchY = y + .12;
          if (rng() > .62 && tier > 0) {
            drifts.push([branchX, branchY, branchZ, width * .26, leaf * .22, length * .57, fork, -.03, 0]);
          }
        }

        const tip = start + length * (1.04 + rng() * .13);
        const tipY = y - Math.min(.3, leaf * .17);
        const yOffset = (rng() - .5) * .17;
        if ((i + tier) % 3 === 1) {
          const color = jewelColors[(i * 5 + tier * 3) % jewelColors.length];
          const rad = .093 + rng() * .096;
          baubles.push([sin * tip, tipY - rad * .5, cos * tip, rad, rad * (rng() > .72 ? 1.28 : 1), rad, a, 0, 0, color]);
          hangers.push([sin * tip, tipY + rad * .52, cos * tip, rad * .31, rad * .55, rad * .31, 0, 0, 0]);
        }
        if ((i + tier * 2) % 9 === 0) {
          flakes.push([sin * (tip + .06), tipY + yOffset, cos * (tip + .06), a, .21 + rng() * .09]);
        }
        const hue = (i + tier) % 4 === 0 ? 1 : 0;
        const bulbSize = .047 + rng() * .026;
        bulbs[hue].push([sin * tip, tipY + yOffset, cos * tip, bulbSize, bulbSize, bulbSize]);
        if (main && (i + tier * 2) % 8 === 0) {
          halo(fir, sin * (tip + .07), tipY + yOffset, cos * (tip + .07), hue ? '#ffa45c' : '#ffc479', .70, .58);
        }
      }
    }
    batch(fir, sprig, firSurface, boughs);
    markSnow(batch(fir, sprig, warmSnow, drifts));
    batch(fir, ornamentBall, coloredMesh, baubles);
    batch(fir, pinGeometry, brass, hangers);
    batch(fir, globe, warmBulb, bulbs[0]);
    batch(fir, globe, copperBulb, bulbs[1]);

    const flakeShape = new THREE.Group();
    const snowflakeMat = mat('#f2d79e', { metalness: .29, roughness: .42 });
    for (let i = 0; i < 6; i += 1) {
      const a = i * TAU / 6;
      const sin = Math.sin(a);
      const cos = Math.cos(a);
      rod(flakeShape, [0, 0, 0], [sin, cos, 0], .075, snowflakeMat);
      for (const side of [-1, 1]) {
        const forkA = a + Math.PI / 2.25 * side;
        rod(flakeShape, [sin * .46, cos * .46, 0], [sin * .46 + Math.sin(forkA) * .38,
          cos * .46 + Math.cos(forkA) * .38, 0], .067, snowflakeMat);
      }
    }
    flakeShape.updateMatrixWorld(true);
    const flakeParts = flakeShape.children.map(part => part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone());
    const flakePositions = [];
    flakeParts.forEach((part, i) => {
      part.applyMatrix4(flakeShape.children[i].matrixWorld);
      for (const value of part.attributes.position.array) flakePositions.push(value);
      part.dispose();
    });
    const flakeGeometry = new THREE.BufferGeometry();
    flakeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(flakePositions, 3));
    flakeGeometry.computeVertexNormals();
    batch(fir, flakeGeometry, snowflakeMat, flakes.map(([a,b,c,d,s]) => [a,b,c,s,s,s,d]));

    const swags = [];
    for (let i = 0; i <= 96; i += 1) {
      const fraction = i / 96;
      const angle = fraction * TAU * 4.35;
      const y = 1.44 + 8.06 * fraction + Math.sin(angle * 2) * .12;
      const radius = envelope(y) + .01;
      swags.push(new THREE.Vector3(Math.sin(angle) * radius, y, Math.cos(angle) * radius));
    }
    const ribbonLine = new THREE.CatmullRomCurve3(swags);
    mesh(fir, new THREE.TubeGeometry(ribbonLine, 208, .026, 5, false), brass, 0, 0, 0);
    const twinkles = [];
    for (let i = 0; i < 100; i += 1) {
      const point = ribbonLine.getPoint(i / 99);
      const span = .045 + rng() * .034;
      twinkles.push([point.x, point.y, point.z, span, span, span]);
      if (main && i % 8 === 0) halo(fir, point.x, point.y, point.z, '#ffb56c', .54, .47);
    }
    batch(fir, globe, hotBulb, twinkles);
    cylinder(fir, .076, .105, .43, 0, 10.06, 0, brass, 8);
    const topper = facetedStar(fir, 10.61, .81);

    cylinder(home, 3.55, 3.75, .18, 0, .11, 0, bronze, 48);
    cylinder(home, 3.48, 3.56, .07, 0, .227, 0, paleGold, 48);
    const skirtVertices = [];
    const repeats = 60;
    for (let i = 0; i <= repeats; i += 1) {
      const angle = i / repeats * TAU;
      const gathering = Math.cos(angle * 20);
      const radii = [.27, 1.35, 2.15, 3.1 + gathering * .11, 3.34 + gathering * .145];
      const heights = [.74, .54 + gathering * .08, .39 - gathering * .035, .33 + gathering * .045,
        .285 + gathering * .019];
      for (let j = 0; j < radii.length; j += 1) {
        skirtVertices.push(Math.sin(angle) * radii[j], heights[j], Math.cos(angle) * radii[j]);
      }
    }
    const skirtGeometry = new THREE.BufferGeometry();
    const skirtIndex = [];
    for (let i = 0; i < repeats; i += 1) {
      for (let j = 0; j < 4; j += 1) {
        const k = i * 5 + j;
        const offset = skirtIndex.length;
        skirtIndex.push(k, k + 1, k + 5, k + 1, k + 6, k + 5);
        skirtGeometry.addGroup(offset, 6, j === 3 ? 1 : 0);
      }
    }
    skirtGeometry.setIndex(skirtIndex);
    skirtGeometry.setAttribute('position', new THREE.Float32BufferAttribute(skirtVertices, 3));
    skirtGeometry.computeVertexNormals();
    const gatheredSkirt = skirtGeometry.toNonIndexed();
    const allPositions = gatheredSkirt.getAttribute('position');
    const gatheredColors = [];
    const redFabric = new THREE.Color('#a13728');
    const goldTrim = new THREE.Color('#d2ab68');
    for (const section of gatheredSkirt.groups) {
      const color = section.materialIndex ? goldTrim : redFabric;
      for (let i = 0; i < section.count; i += 1) gatheredColors.push(color.r, color.g, color.b);
    }
    gatheredSkirt.setAttribute('color', new THREE.Float32BufferAttribute(gatheredColors, 3));
    gatheredSkirt.clearGroups();
    mesh(home, gatheredSkirt, mat('#ffffff', { vertexColors: true, side: THREE.DoubleSide }), 0, 0, 0);
    skirtGeometry.dispose();

    const wrapping = ['#9b4033', '#3d6662', '#a66d48', '#eee1bd', '#a34b40', '#6a252c'];
    for (let i = 0; i < (main ? 21 : 7); i += 1) {
      const a = (i + rng() * .85) * 2.39996;
      const r = 2.65 + rng() * 1.16;
      const parcel = gift(home, Math.sin(a) * r, r > 3.4 ? 0 : .29, Math.cos(a) * r,
        (.67 + rng() * .64), wrapping[i % wrapping.length]);
      parcel.rotation.y = a + rng() * 1.15;
    }

    const starDust = group(fir);
    starDust.visible = false;
    const sparkles = [];
    for (let i = 0; i < 46; i += 1) {
      const a = i * 2.39996;
      const y = 1.0 + i * .185;
      const orb = mesh(starDust, globe, i % 3 ? warmBulb : hotBulb, 0, y, 0);
      sparkles.push({ a, y, orb, size: .030 + rng() * .04 });
    }
    let burst = 0;
    const treeLabel = main ? '中心圣诞树' : '星芒圣诞树';
    const wakeTree = () => {
      burst = 1.78;
      return main ? '中心圣诞树 · 金色星芒亮起来了' : '星芒圣诞树 · 冬夜星光';
    };
    const bodyOutline = [[2.60, .35], [3.54, .80], [3.73, 1.42], [3.09, 3.03], [2.36, 5.12],
      [1.49, 7.41], [.73, 9.11], [.16, 10.13]].map(([radius, y]) => new THREE.Vector2(radius, y));
    const bodyHit = mesh(fir, new THREE.LatheGeometry(bodyOutline, 14), hitMaterial, 0, 0, 0);
    const starHit = mesh(fir, globe, hitMaterial, 0, 10.66, 0);
    starHit.scale.setScalar(.76);
    interactive(bodyHit, treeLabel, wakeTree);
    interactive(starHit, treeLabel, wakeTree);
    obstacle(x, z, 3.52 * scale);
    mixers.push((dt, time) => {
      topper.rotation.y = .22 + time * .24;
      burst = Math.max(0, burst - dt);
      starDust.visible = burst > 0;
      if (starDust.visible) {
        const progress = 1 - burst / 1.78;
        for (const { a, y, orb, size } of sparkles) {
          const radius = envelope(y) + Math.sin(progress * Math.PI) * (1.1 + .21 * Math.sin(a));
          const angle = a + progress * 1.2;
          orb.position.set(Math.sin(angle) * radius, y + progress * 1.06, Math.cos(angle) * radius);
          orb.scale.setScalar(size * (.52 + .70 * Math.sin(progress * Math.PI)));
        }
      }
    });
  }

  buildTree(0, 0, 1, true);
  buildTree(10.7, -.35, .51, false);

  const carouselLocation = new THREE.Vector3(-11, 0, 7);
  const pavilion = group(scene, carouselLocation.x, 0, carouselLocation.z);
  obstacle(carouselLocation.x, carouselLocation.z, 3.35);
  const carvedEdge = mat('#8b533b');
  const honeyWood = mat('#8a5a3b');
  const canopyCream = mat('#eed6aa', { side: THREE.DoubleSide });
  const canopyBurgundy = mat('#98392e', { side: THREE.DoubleSide });
  const canopyGold = mat('#d2a367', { side: THREE.DoubleSide });
  cylinder(pavilion, 3.12, 3.29, .18, 0, .115, 0, darkWood, 48);
  cylinder(pavilion, 3.18, 3.18, .08, 0, .241, 0, brass, 48);
  cylinder(pavilion, 3.06, 3.13, .19, 0, .343, 0, carvedEdge, 48);
  const rotor = group(pavilion);
  const platform = cylinder(rotor, 3.03, 3.03, .10, 0, .49, 0, honeyWood, 48);
  cylinder(rotor, 3.07, 3.07, .035, 0, .54, 0, paleGold, 48);
  cylinder(rotor, 2.99, 2.99, .038, 0, .559, 0, honeyWood, 48);
  for (const sign of [-1, 1]) {
    const stair = group(pavilion, 0, .03, sign * 3.08);
    stair.rotation.y = sign < 0 ? Math.PI : 0;
    box(stair, 1.31, .14, .48, 0, .07, .25, darkWood);
    box(stair, 1.22, .11, .38, 0, .196, .1, carvedEdge);
    box(stair, 1.1, .08, .31, 0, .301, -.009, honeyWood);
  }

  function torus(parent, radius, thickness, material, y, horizontal = true, x = 0, z = 0) {
    const ring = mesh(parent, new THREE.TorusGeometry(radius, thickness, 7, 60), material, x, y, z);
    if (horizontal) ring.rotation.x = -Math.PI / 2;
    return ring;
  }

  torus(rotor, 2.89, .023, paleGold, .582);
  torus(rotor, 1.48, .017, bronze, .584);
  const woodInlays = [];
  const goldInlays = [];
  for (let i = 0; i < 40; i += 1) {
    const a = i * TAU / 40;
    woodInlays.push([Math.sin(a) * 1.73, .582, Math.cos(a) * 1.73, .56, .010, .010, a - Math.PI / 2]);
    if (i % 2 === 0) {
      goldInlays.push([Math.sin(a) * 2.71, .584, Math.cos(a) * 2.71, .13, .011, .022, a - Math.PI / 2]);
      goldInlays.push([Math.sin(a) * 2.71, .585, Math.cos(a) * 2.71, .024, .010, .071, a - Math.PI / 2]);
    }
  }
  const cube = new THREE.BoxGeometry();
  batch(rotor, cube, darkWood, woodInlays);
  batch(rotor, cube, brass, goldInlays);
  cylinder(pavilion, .25, .34, 2.77, 0, 1.93, 0, darkWood, 18);
  cylinder(pavilion, .31, .49, .37, 0, .81, 0, thyme, 18);
  for (const y of [.67, .98, 1.52, 2.19, 2.87, 3.20]) torus(pavilion, y < .8 ? .44 : .31, .044, paleGold, y);
  for (let i = 0; i < 10; i += 1) {
    const a = i * TAU / 10;
    const glazing = group(pavilion, Math.sin(a) * .27, 1.85, Math.cos(a) * .27);
    glazing.rotation.y = a;
    box(glazing, .09, 1.30, .033, 0, 0, 0, paleGold);
    box(glazing, .049, .92, .032, 0, 0, .024, burgundy);
  }

  const canopyProfile = [[0, 4.42], [.43, 4.40], [.93, 4.29], [1.54, 4.10], [2.09, 3.89],
    [2.59, 3.63], [2.97, 3.42], [3.04, 3.34], [3.00, 3.26]];
  function canopyPanel(start, end, pattern, snow = false) {
    const vertices = [];
    const indices = [];
    const steps = snow ? 6 : 5;
    const profile = snow ? canopyProfile.slice(2, -2) : canopyProfile;
    for (let i = 0; i <= steps; i += 1) {
      const fraction = i / steps;
      const angle = start + fraction * (end - start);
      const creases = Math.sin(fraction * Math.PI) * .052;
      for (let j = 0; j < profile.length; j += 1) {
        const [r, height] = profile[j];
        const drift = snow ? .048 + Math.sin(angle * 9 + j * 2) * .022 : 0;
        const radius = snow && j === 0 ? r + .11 * Math.sin(fraction * Math.PI) : r;
        vertices.push(Math.sin(angle) * radius, height + creases + drift, Math.cos(angle) * radius);
        if (i < steps && j < profile.length - 1) {
          const q = i * profile.length + j;
          indices.push(q, q + 1, q + profile.length, q + 1, q + profile.length + 1, q + profile.length);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return mesh(pavilion, geometry, pattern, 0, 0, 0);
  }

  const deckLamps = [];
  const rings = [canopyBurgundy, canopyCream, canopyBurgundy, canopyGold];
  const hemSnow = mat('#fff0d9', { side: THREE.DoubleSide });
  for (let i = 0; i < 16; i += 1) {
    const a = i * TAU / 16;
    const b = a + TAU / 16;
    canopyPanel(a, b, rings[i % rings.length]);
    if (i % 4 === 1) markSnow(canopyPanel(a + .03, b - .15, hemSnow, true));
    const seam = canopyProfile.map(([radius, y]) => new THREE.Vector3(Math.sin(a) * radius, y + .025, Math.cos(a) * radius));
    mesh(pavilion, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam), 16, .028, 5), paleGold, 0, 0, 0);
    const outer = group(pavilion, Math.sin(a + TAU / 32) * 2.99, 3.32, Math.cos(a + TAU / 32) * 2.99);
    outer.rotation.y = a + TAU / 32;
    const plaque = sphere(outer, .32, 0, -.06, .035, paleGold, 1.78, .75, .23);
    plaque.rotation.z = .025;
    sphere(outer, .31, 0, -.059, .088, i % 2 ? thyme : burgundy, 1.62, .63, .13);
    sphere(outer, .062, 0, -.048, .166, i % 2 ? warmBulb : copperBulb, 1, 1.17, .70);
    if (i % 4 === 1) halo(outer, 0, -.15, .27, '#ffd195', 1.02, .45);
    for (let j = 0; j < 4; j += 1) {
      const t = a + j * TAU / 64;
      deckLamps.push([Math.sin(t) * 3.066, 3.159 - .065 * Math.sin(j / 4 * Math.PI), Math.cos(t) * 3.066, .054, .056, .054]);
      deckLamps.push([Math.sin(t) * 3.11, .26 + .020 * Math.cos(j), Math.cos(t) * 3.11, .045, .047, .045]);
    }
  }
  batch(pavilion, globe, warmBulb, deckLamps);
  torus(pavilion, 3.022, .046, paleGold, 3.304);
  torus(pavilion, 2.88, .043, bronze, 3.137);
  torus(pavilion, 1.04, .026, brass, 4.31);
  sphere(pavilion, .28, 0, 4.44, 0, paleGold, 1, .62, 1);
  cylinder(pavilion, .046, .068, .49, 0, 4.67, 0, brass, 8);
  sphere(pavilion, .091, 0, 4.97, 0, hotBulb);
  halo(pavilion, 0, 4.98, 0, '#ffc078', .85, .56);
  const pennantGeometry = new THREE.BufferGeometry();
  pennantGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0, .25, -.04, .045, 0, -.29, 0, .25, -.04, .045, .74, -.10, -.04, 0, -.29, 0,
  ], 3));
  pennantGeometry.computeVertexNormals();
  const pennant = mesh(pavilion, pennantGeometry, canopyBurgundy, 0, 4.87, 0);

  function combineMeshMaterials(parent) {
    const materials = new Map();
    for (const child of parent.children) {
      if (!child.isMesh) continue;
      if (!materials.has(child.material)) materials.set(child.material, []);
      materials.get(child.material).push(child);
    }
    for (const [material, models] of materials) {
      if (models.length < 2) continue;
      const shapes = models.map(model => {
        model.updateMatrix();
        return model.geometry.clone().applyMatrix4(model.matrix);
      });
      const combined = mergeGeometries(shapes);
      for (const shape of shapes) shape.dispose();
      if (!combined) continue;
      parent.remove(...models);
      mesh(parent, combined, material, 0, 0, 0);
    }
  }

  function sculptHorse(parent, coat, mane, saddle) {
    const horse = group(parent);
    const hoof = mat('#463127');
    const eye = mat('#251e1c', { roughness: .27 });
    const muzzle = mat('#e1b998');
    sphere(horse, .42, -.08, .015, 0, coat, 1.54, .83, .67);
    sphere(horse, .30, .32, .08, 0, coat, 1.10, 1.11, .93).rotation.z = -.32;
    sphere(horse, .30, -.47, .005, 0, coat, 1.01, 1.05, .91);
    sphere(horse, .25, .40, .35, 0, coat, .82, 1.70, .79).rotation.z = -.47;
    sphere(horse, .26, .62, .625, 0, coat, 1.01, .86, .71).rotation.z = -.54;
    sphere(horse, .178, .78, .532, 0, coat, 1.1, .76, .85).rotation.z = -.56;
    sphere(horse, .099, .866, .497, 0, muzzle, 1, .67, 1.13).rotation.z = -.40;
    for (const side of [-1, 1]) {
      sphere(horse, .04, .689, .654, side * .160, eye, 1.1, .91, .48);
      sphere(horse, .019, .701, .666, side * .174, ivory);
      sphere(horse, .023, .907, .522, side * .079, hoof, 1, .55, .56);
      sphere(horse, .08, .551, .823, side * .091, coat, .48, 1.52, .43).rotation.z = side * .16 - .34;
      sphere(horse, .045, .565, .849, side * .114, mane, .45, 1.61, .32).rotation.z = -.32;
      const noseband = sphere(horse, .032, .814, .567, side * .106, paleGold, .73, 1.57, .46);
      noseband.rotation.z = -.72;
      rod(horse, [.516, .674, side * .123], [.818, .532, side * .114], .020, saddle);
      rod(horse, [.801, .529, side * .128], [.14, .340, side * .28], .014, brass);
      const frontStart = [.36, -.14, side * .149];
      const frontKnee = [side > 0 ? .58 : .76, side > 0 ? -.41 : -.25, side * .169];
      const frontHoof = [side > 0 ? .85 : .84, side > 0 ? -.35 : -.08, side * .184];
      const rearStart = [-.46, -.14, side * .15];
      const rearKnee = [side > 0 ? -.75 : -.65, side > 0 ? -.40 : -.45, side * .170];
      const rearHoof = [side > 0 ? -.93 : -.41, side > 0 ? -.46 : -.61, side * .18];
      for (const [a, b, c] of [[frontStart, frontKnee, frontHoof], [rearStart, rearKnee, rearHoof]]) {
        rod(horse, a, b, .092, coat);
        sphere(horse, .078, ...b, coat);
        rod(horse, b, c, .060, coat);
        sphere(horse, .077, ...c, hoof, 1.12, .70, .94);
      }
      const blanket = sphere(horse, .24, -.068, .206, side * .177, paleGold, 1.41, .55, .74);
      blanket.rotation.x = side * .50;
      const fabric = sphere(horse, .236, -.068, .218, side * .181, saddle, 1.35, .48, .71);
      fabric.rotation.x = side * .50;
      box(horse, .040, .17, .039, -.054, .08, side * .281, bronze);
      const stirrup = torus(horse, .055, .011, paleGold, -.017, false, -.053, side * .288);
      stirrup.scale.y = 1.32;
    }
    sphere(horse, .23, -.065, .304, 0, saddle, 1.53, .38, .96);
    sphere(horse, .115, .151, .347, 0, paleGold, 1.02, .61, 1.20);
    for (let i = 0; i < 6; i += 1) {
      sphere(horse, .127 - i * .006, .51 - i * .050, .75 - i * .097, 0, mane, .79, 1.35, 1.16).rotation.z = -.47;
    }
    for (let i = 0; i < 5; i += 1) {
      sphere(horse, .134 - i * .009, -.69 - i * .082, .061 - i * .079, 0, mane, 1.44, .93, .92).rotation.z = .45 + .12 * i;
    }
    combineMeshMaterials(horse);
    return horse;
  }

  const horseColors = ['#e5c8a6', '#a85e41', '#dcb995', '#87634e', '#ead9b8', '#b37759'];
  const saddleColors = [burgundy, thyme, velvet, thyme, burgundy, thyme];
  const mounts = [];
  for (let i = 0; i < horseColors.length; i += 1) {
    const a = i * TAU / horseColors.length + .17;
    const radial = group(rotor, Math.cos(a) * 2.24, 0, Math.sin(a) * 2.24);
    radial.rotation.y = -a - Math.PI / 2;
    cylinder(radial, .036, .036, 2.67, -.04, 1.91, 0, brass, 9);
    cylinder(radial, .081, .081, .10, -.04, 3.17, 0, paleGold, 12);
    cylinder(radial, .081, .081, .10, -.04, .62, 0, paleGold, 12);
    const horse = sculptHorse(radial, mat(horseColors[i], { roughness: .48 }),
      mat(i % 2 ? '#48322a' : '#795640', { roughness: .61 }), saddleColors[i]);
    horse.position.y = 1.65;
    const seat = group(horse, -.08, .38, 0);
    seat.rotation.y = Math.PI / 2;
    const onRide = () => ride(seat) ? '旋转木马 · 已乘坐' : '旋转木马 · 已下马';
    const horseHit = box(horse, 1.92, .96, .65, -.06, -.08, 0, hitMaterial);
    const headHit = box(horse, .69, .67, .46, .57, .59, 0, hitMaterial);
    interactive(horseHit, '乘坐旋转木马', onRide);
    interactive(headHit, '乘坐旋转木马', onRide);
    mounts.push({ horse, seat, a });
  }
  const board = () => ride(mounts[0].seat) ? '旋转木马 · 已乘坐' : '旋转木马 · 已下马';
  interactive(platform, '乘坐旋转木马', board);
  const canopyHit = cylinder(pavilion, .40, 3.05, 1.16, 0, 3.84, 0, hitMaterial, 16);
  interactive(canopyHit, '乘坐旋转木马', board);
  let carouselAngle = 0;
  let carouselSpeed = 0;
  mixers.push((dt, time, settings) => {
    const targetSpeed = settings.carousel ? .34 : 0;
    carouselSpeed += (targetSpeed - carouselSpeed) * Math.min(1, dt * 2.4);
    carouselAngle += dt * carouselSpeed;
    rotor.rotation.y = carouselAngle;
    for (const { horse, a } of mounts) {
      const phase = carouselAngle * 6 + a;
      horse.position.y = 1.60 + Math.sin(phase) * .21;
      horse.rotation.z = Math.cos(phase) * .037;
    }
    pennant.rotation.y = Math.sin(time * 1.37) * .16;
  });

  const sleigh = group(scene, 7.0, .055, 9.1);
  sleigh.rotation.y = -.48;
  obstacle(sleigh.position.x, sleigh.position.z, 1.32, 2.42, sleigh.rotation.y);
  const seatChest = group(sleigh, 0, .77, -.66);
  const runners = [[0, -.18, -1.19], [0, -.206, -.8], [0, -.211, .28], [0, -.196, .91],
    [0, -.075, 1.23], [0, .16, 1.34], [0, .34, 1.23], [0, .339, 1.08]];
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3(runners.map(([ , y, z]) => new THREE.Vector3(side * .51, y + .30, z)));
    mesh(sleigh, new THREE.TubeGeometry(curve, 29, .05, 8), brass, 0, .0, 0);
    for (const z of [-.75, .55]) rod(sleigh, [side * .50, .11, z], [side * .45, .46, z - .15], .065, bronze);
    const lip = new THREE.Shape();
    lip.moveTo(-1.11, 0);
    lip.quadraticCurveTo(-1.29, .29, -1.29, .86);
    lip.quadraticCurveTo(-.89, .97, -.63, .51);
    lip.quadraticCurveTo(.18, .26, .62, .45);
    lip.quadraticCurveTo(.90, .50, 1.08, .72);
    lip.quadraticCurveTo(1.22, .46, .92, .20);
    lip.quadraticCurveTo(.79, 0, .64, 0);
    lip.closePath();
    const panel = mesh(sleigh, new THREE.ExtrudeGeometry(lip, { depth: .07, bevelEnabled: true, bevelSegments: 2,
      bevelThickness: .025, bevelSize: .034, curveSegments: 7 }), velvet, side * .47, .40, 0);
    panel.rotation.y = -Math.PI / 2;
    const trimPts = lip.getPoints(17).map(point => new THREE.Vector3(side * .55, .40 + point.y, point.x));
    mesh(sleigh, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPts), 65, .026, 6), paleGold, 0, 0, 0);
    const emblem = facetedStar(sleigh, .76, .12);
    emblem.position.x = side * .56;
    emblem.rotation.y = Math.PI / 2;
  }
  box(sleigh, .97, .19, 1.91, 0, .45, -.1, darkWood);
  box(sleigh, .96, .21, .77, 0, .65, -.68, burgundy);
  box(sleigh, .96, .11, .74, 0, .563, .37, paleGold);
  box(seatChest, .91, .12, .66, 0, 0, .265, burgundy);
  for (let i = 0; i < 4; i += 1) {
    const wrappings = ['#8a352b', '#ecce97', '#4b6661', '#b77749'];
    gift(sleigh, i % 2 ? .22 : -.22, i > 1 ? .83 : .58, .48 - i * .19, .53 + (i % 2) * .12, wrappings[i]);
  }
  let opened = false;
  interactive(sleigh, '礼物雪橇', () => {
    opened = !opened;
    return opened ? '雪橇 · 翻开坐垫下的储物箱' : '雪橇 · 储物箱已合上';
  });
  mixers.push((dt, time) => {
    seatChest.rotation.x += ((opened ? -1.28 : 0) - seatChest.rotation.x) * Math.min(1, dt * 6);
    sleigh.rotation.z = Math.sin(time * 4.2) * (opened ? .019 : .003);
  });

  return {
    board,
    carouselLocation,
    rideAnchors: mounts.map(mount => mount.seat),
    update(dt, time, settings) {
      for (const update of mixers) update(dt, time, settings);
    },
  };
}
