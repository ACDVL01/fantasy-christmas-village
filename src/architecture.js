import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function buildArchitecture(ctx) {
  const {
    THREE, scene, group, box, sphere, cylinder, mat, glow, interactive,
    obstacle, wreath, pine, gift, light, rng,
  } = ctx;

  const plaster = mat(0xd2a779);
  const stucco = mat(0xf2d9ad);
  const espresso = mat(0x3a2425);
  const timber = mat(0x634039);
  const cedar = mat(0x95634b);
  const darkRed = mat(0x7b3832);
  const garnet = mat(0x9c5140);
  const fir = mat(0x2e4e42);
  const olive = mat(0x4e6350);
  const bronze = mat(0xb78854, { metalness: 0.52, roughness: 0.42 });
  const gilded = mat(0xd6ac68, { metalness: 0.48, roughness: 0.44 });
  const slates = [mat(0x4f4447), mat(0x575052), mat(0x5d504d)];
  const snow = mat(0xf3e6d2);
  const snowShadow = mat(0xe5d4c6);
  const baseStone = mat(0x534948);
  const amber = glow(0xf4ad67, 1.05);
  const honey = glow(0xffd191, 1.18);
  const caramel = glow(0xd98350, 0.42);
  const blueGlass = new THREE.MeshPhysicalMaterial({
    color: 0xb8d7e8, transparent: true, opacity: 0.22, roughness: 0.23,
    metalness: 0.22, depthWrite: false, clearcoat: 0.85,
  });
  const staticRoots = [];
  const animatedDoors = [];
  const movableBatches = [];
  const drawers = [];
  const protectedGroups = new Set();
  let gate;
  let record;
  let playing = true;

  function mesh(parent, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    part.castShadow = shadow;
    part.receiveShadow = true;
    parent.add(part);
    return part;
  }

  function snowPart(part) {
    snowBound.add(part);
    ctx.markSnow?.(part);
    return part;
  }

  function beam(parent, a, b, width, depth, material) {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const middle = start.clone().lerp(end, 0.5);
    const segment = box(parent, width, start.distanceTo(end), depth,
      middle.x, middle.y, middle.z, material);
    segment.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
      end.sub(start).normalize());
    return segment;
  }

  function roundShape(width, height, radius) {
    const x = -width / 2;
    const y = -height / 2;
    const shape = new THREE.Shape();
    shape.moveTo(x + radius, y);
    shape.lineTo(x + width - radius, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + radius);
    shape.lineTo(x + width, y + height - radius);
    shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    shape.lineTo(x + radius, y + height);
    shape.quadraticCurveTo(x, y + height, x, y + height - radius);
    shape.lineTo(x, y + radius);
    shape.quadraticCurveTo(x, y, x + radius, y);
    return shape;
  }

  function rounded(parent, w, h, r, depth, x, y, z, material) {
    const geometry = new THREE.ExtrudeGeometry(roundShape(w, h, r), {
      depth, bevelEnabled: false, curveSegments: 5,
    });
    return mesh(parent, geometry, material, x, y, z);
  }

  function ring(parent, width, height, border, depth, x, y, z, material) {
    const frame = roundShape(width, height, Math.min(0.32, height / 4));
    const opening = roundShape(width - border * 2, height - border * 2,
      Math.min(0.22, (height - border * 2) / 4));
    frame.holes.push(new THREE.Path(opening.getPoints(8).reverse()));
    return mesh(parent, new THREE.ExtrudeGeometry(frame, {
      depth, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018,
      bevelSegments: 1, curveSegments: 6,
    }), material, x, y, z);
  }

  function worldLight(parent, x, y, z, color, intensity, distance) {
    parent.updateWorldMatrix(true, false);
    const point = parent.localToWorld(new THREE.Vector3(x, y, z));
    return light(point.x, point.y, point.z, color, intensity, distance);
  }

  function snowCap(parent, w, d, x, y, z) {
    snowPart(box(parent, w, 0.064, d, x, y, z, snow));
    snowPart(sphere(parent, 0.5, x - w * 0.22, y + 0.023, z + d * 0.04,
      snow, w * 0.54, 0.13, d * 0.91));
    snowPart(sphere(parent, 0.5, x + w * 0.23, y + 0.012, z + d * 0.02,
      snow, w * 0.58, 0.11, d * 0.95));
  }

  function plaque(parent, text, x, y, z, width, english, color = 0x452d28) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#f4dec0';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = 'bold 44px "Microsoft YaHei", sans-serif';
    pen.fillText(text, 256, 45);
    pen.font = '17px Georgia, serif';
    pen.fillStyle = '#d9ae73';
    pen.fillText(english, 256, 92);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    rounded(parent, width + 0.12, width * 0.26, 0.1, 0.07, x, y, z, bronze);
    rounded(parent, width, width * 0.215, 0.07, 0.043, x, y, z + 0.044, mat(color));
    mesh(parent, new THREE.PlaneGeometry(width * 0.94, width * 0.235),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
      x, y, z + 0.11, false);
  }

  function window(parent, x, y, z, w, h, accent = timber, crossed = true) {
    rounded(parent, w + 0.14, h + 0.17, 0.15, 0.079, x, y, z, espresso);
    rounded(parent, w, h, 0.105, 0.039, x, y, z + 0.073, caramel);
    const columns = crossed ? 2 : 1;
    const rows = crossed ? 2 : 1;
    const paneW = (w - 0.16) / columns;
    const paneH = (h - 0.16) / rows;
    for (let col = 0; col < columns; col++) {
      for (let row = 0; row < rows; row++) {
        const paneX = x - w / 2 + 0.08 + paneW * (col + 0.5);
        const paneY = y - h / 2 + 0.08 + paneH * (row + 0.5);
        box(parent, paneW - 0.042, paneH - 0.042, 0.035, paneX, paneY, z + 0.12,
          (col + row) % 3 === 0 ? honey : amber);
      }
    }
    ring(parent, w + 0.04, h + 0.07, 0.105, 0.058, x, y, z + 0.11, accent);
    if (crossed) {
      box(parent, 0.078, h - 0.067, 0.09, x, y, z + 0.168, accent);
      box(parent, w - 0.06, 0.073, 0.09, x, y, z + 0.168, accent);
    }
    box(parent, w + 0.25, 0.115, 0.30, x, y - h / 2 - 0.06, z + 0.16, accent);
    snowCap(parent, w + 0.19, 0.25, x, y - h / 2 + 0.027, z + 0.20);
  }

  function lantern(parent, x, y, z, realLight = false) {
    beam(parent, [x, y + 0.29, z - 0.11], [x, y + 0.29, z + 0.13], 0.033, 0.03, bronze);
    const cap = cylinder(parent, 0.09, 0.22, 0.15, x, y + 0.16, z, bronze, 4);
    cap.rotation.y = Math.PI / 4;
    box(parent, 0.21, 0.26, 0.21, x, y - 0.039, z, honey);
    box(parent, 0.27, 0.043, 0.27, x, y - 0.19, z, bronze);
    for (const u of [-1, 1]) {
      for (const v of [-1, 1]) {
        box(parent, 0.027, 0.28, 0.027, x + u * 0.105, y - 0.045, z + v * 0.105, espresso);
      }
    }
    if (realLight) worldLight(parent, x, y - 0.03, z + 0.26, 0xf4aa68, 1.8, 3.8);
  }

  function eaveBulbs(parent, z, span, eave, pitch, count) {
    let previous;
    for (let i = 0; i <= count; i++) {
      const x = span * (i / count - 0.5);
      const y = eave + pitch * (1 - Math.abs(x) / (span / 2)) - 0.13;
      const knot = [x, y, z];
      if (previous) beam(parent, previous, knot, 0.026, 0.026, fir);
      if (i % 2 === 0) {
        sphere(parent, 0.047, x, y - 0.075, z + 0.026, i % 4 === 0 ? honey : amber,
          0.9, 1.38, 0.9);
      }
      previous = knot;
    }
  }

  function tiledRoof(parent, w, d, wallH, rise, showCloth = false) {
    const half = w * 0.5 + 0.36;
    const slopeLength = Math.hypot(half, rise);
    const zSpan = d + 0.8;
    const roofAngle = Math.atan2(rise, half);
    for (const side of [-1, 1]) {
      const slope = group(parent, side * half / 2, wallH + rise / 2, 0);
      slope.rotation.z = -side * roofAngle;
      box(slope, slopeLength + 0.089, 0.175, zSpan, 0, 0, 0, espresso);

      for (let row = 0; row < 7; row++) {
        const rowX = (row / 6 - 0.5) * slopeLength;
        const segments = 9;
        for (let column = 0; column < segments; column++) {
          const tileZ = (column / (segments - 1) - 0.5) * (zSpan - 0.35)
            + ((row % 2) - 0.5) * 0.11;
          box(slope, slopeLength / 6.5, 0.075, zSpan / 9.3, rowX, 0.102, tileZ,
            slates[(row + column * 2) % slates.length]);
        }
      }

      const across = 16;
      const along = 34;
      const positions = [];
      const colors = [];
      const indices = [];
      const ivory = new THREE.Color(0xf3e6d2);
      const cool = new THREE.Color(0xd9dfeb);
      const tint = new THREE.Color();
      for (let i = 0; i <= across; i++) {
        for (let j = 0; j <= along; j++) {
          const u = i / across;
          const v = j / along;
          const edge = Math.sin(v * 30 + side) * 0.057 + Math.cos(v * 48) * 0.031;
          const x = (u - 0.5) * (slopeLength - 0.235) + side * edge * Math.pow(Math.abs(u - 0.5) * 2, 3);
          const z = (v - 0.5) * (zSpan - 0.15) + 0.047 * Math.sin(u * 19) * Math.pow(Math.abs(v - 0.5) * 2, 3);
          const folds = showCloth ? 0.072 * Math.sin(v * 55 + 2 * u) : 0.039 * Math.sin(v * 29 + 3 * u);
          const y = 0.17 + 0.118 * Math.sin(Math.PI * u) + folds +
            0.032 * Math.sin(u * 13 - v * 21) - 0.048 * Math.pow(Math.abs(u - 0.5) * 2, 8);
          positions.push(x, y, z);
          tint.copy(ivory).lerp(cool, 0.06 + 0.14 * (1 - Math.sin(Math.PI * u)) + 0.13 * (0.5 + folds / 0.15));
          colors.push(tint.r, tint.g, tint.b);
          if (i < across && j < along) {
            const a = i * (along + 1) + j;
            const b = a + along + 1;
            indices.push(a, a + 1, b, b, a + 1, b + 1);
          }
        }
      }
      const snowGeometry = new THREE.BufferGeometry();
      snowGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      snowGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      snowGeometry.setIndex(indices);
      snowGeometry.computeVertexNormals();
      snowPart(mesh(slope, snowGeometry,
        blueRidgeSnow));
      const lengthwise = group(parent, side * half, wallH + 0.12, 0);
      for (let k = 0; k < 12; k++) {
        const splatScale = 0.63 + rng() * 0.62;
        const z = (k / 11 - 0.5) * (zSpan - 0.27);
        snowPart(sphere(lengthwise, 0.18, side * (0.036 + rng() * 0.085), -0.045, z,
          k % 5 === 0 ? snowShadow : snow, splatScale, 0.63 + rng() * 0.61, 1.13 + rng() * 0.49));
      }
    }
    const ridge = cylinder(parent, 0.14, 0.14, zSpan + 0.07, 0, wallH + rise + 0.16, 0, snow, 10);
    ridge.rotation.x = Math.PI / 2;
    snowPart(ridge);
    for (const direction of [-1, 1]) {
      const end = direction * zSpan / 2;
      for (const side of [-1, 1]) {
        beam(parent, [side * (half + 0.03), wallH - 0.015, end],
          [0, wallH + rise + 0.005, end], 0.19, 0.16, timber);
      }
      eaveBulbs(parent, end + direction * 0.10, half * 1.92, wallH + 0.07, rise, 22);
    }
  }

  function gable(parent, z, width, height, rise, trim) {
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2, height - 0.03);
    shape.lineTo(width / 2, height - 0.03);
    shape.lineTo(0, height + rise - 0.09);
    shape.closePath();
    mesh(parent, new THREE.ExtrudeGeometry(shape, {
      depth: 0.075, bevelEnabled: false,
    }), trim === garnet ? garnet : plaster, 0, 0, z - 0.042);
    for (let i = -5; i <= 5; i++) {
      const x = i * width / 12;
      const top = rise * (1 - Math.abs(x) / (width / 2)) - 0.16;
      box(parent, 0.036, top, 0.034, x, height + top / 2, z + 0.049, timber);
    }
    box(parent, width + 0.11, 0.15, 0.12, 0, height + 0.007, z + 0.081, timber);
    beam(parent, [-width * 0.32, height + 0.059, z + 0.10], [0, height + rise - 0.13, z + 0.10], 0.105, 0.075, trim);
    beam(parent, [width * 0.32, height + 0.059, z + 0.10], [0, height + rise - 0.13, z + 0.10], 0.105, 0.075, trim);
  }

  function chimney(parent, x, y, z, tall = 1.2) {
    box(parent, 0.58, tall, 0.62, x, y + tall / 2, z, darkRed);
    for (let n = 0; n < 5; n++) {
      const top = y + tall * (n + 0.65) / 5;
      box(parent, 0.59, 0.023, 0.63, x, top, z, plaster);
      box(parent, 0.022, tall / 5, 0.632, x + (n % 2 === 0 ? 0.132 : -0.12),
        top - tall / 10, z, cedar);
    }
    box(parent, 0.71, 0.14, 0.76, x, y + tall + 0.04, z, baseStone);
    snowCap(parent, 0.69, 0.74, x, y + tall + 0.13, z);
    box(parent, 0.29, 0.019, 0.26, x, y + tall + 0.175, z, espresso);
  }

  function hingedDoor(parent, x, z, h, w, label, trim) {
    rounded(parent, w + 0.31, h + 0.19, 0.23, 0.145, x, h / 2 + 0.08, z, espresso);
    ring(parent, w + 0.27, h + 0.14, 0.095, 0.11, x, h / 2 + 0.08, z + 0.082, trim);
    const pivot = group(parent, x - w / 2, 0, z + 0.216);
    protectedGroups.add(pivot);
    movableBatches.push(pivot);
    rounded(pivot, w, h, 0.177, 0.087, w / 2, h / 2 + 0.093, -0.085, trim);
    for (let j = 1; j < 6; j++) {
      box(pivot, 0.023, h - 0.29, 0.025, w * j / 6, h / 2 + 0.08, 0.009, timber);
    }
    for (let j = 0; j < 2; j++) {
      box(pivot, w - 0.11, 0.076, 0.036, w / 2,
        0.35 + j * (h - 0.64), 0.029, cedar);
    }
    sphere(pivot, 0.055, w * 0.81, h * 0.52, 0.081, gilded);
    wreath(pivot, w / 2, h * 0.71, 0.095, Math.min(w * 0.3, 0.28));
    const data = { pivot, amount: 0, target: 0 };
    const toggle = () => {
      data.target = data.target === 0 ? -1.28 : 0;
      return data.target < 0 ? label + '的门打开了' : label + '的门关上了';
    };
    interactive(pivot, label + '木门', toggle);
    animatedDoors.push(data);
    return toggle;
  }

  function body(parent, w, d, h, walls, trim, openings = false) {
    box(parent, w + 0.23, 0.25, d + 0.24, 0, 0.13, 0, baseStone);
    if (openings) {
      for (const sign of [-1, 1]) {
        box(parent, w, 0.95, 0.21, 0, 0.67, sign * d / 2, walls);
        box(parent, w, 0.45, 0.21, 0, h - 0.22, sign * d / 2, walls);
        for (const side of [-1, 1]) {
          box(parent, 0.82, h - 0.24, 0.23, side * (w / 2 - 0.38), h / 2 + 0.11,
            sign * d / 2, walls);
        }
      }
      for (const side of [-1, 1]) {
        box(parent, 0.20, h - 0.22, d, side * w / 2, h / 2 + 0.11, 0, walls);
      }
    } else {
      box(parent, w, h - 0.23, d, 0, h / 2 + 0.114, 0, walls);
    }
    const boards = Math.floor((h - 0.3) / 0.199);
    for (let b = 1; b <= boards; b++) {
      const height = 0.225 + b * 0.199;
      const boardMat = b % 7 === 0 ? cedar : b % 2 === 0 ? walls : trim;
      for (const sign of [-1, 1]) {
        box(parent, 0.047, 0.028, d + 0.025, sign * (w / 2 + 0.014), height, 0, boardMat);
        if (!openings || height < 1.08 || height > h - 0.37) {
          box(parent, w + 0.021, 0.027, 0.054, 0, height, sign * (d / 2 + 0.025), boardMat);
        }
      }
    }
    for (const u of [-1, 1]) {
      for (const v of [-1, 1]) {
        box(parent, 0.167, h - 0.13, 0.172, u * w / 2, h / 2 + 0.12, v * d / 2, trim);
      }
    }
  }

  function steps(parent, x, z, width) {
    box(parent, width + 0.19, 0.145, 0.44, x, 0.078, z + 0.22, baseStone);
    box(parent, width, 0.17, 0.42, x, 0.16, z + 0.03, cedar);
    snowCap(parent, width + 0.2, 0.16, x, 0.161, z + 0.37);
  }

  function smallTree(parent, x, z, scale = 0.58) {
    cylinder(parent, 0.23 * scale / 0.58, 0.17 * scale / 0.58,
      0.29, x, 0.145, z, darkRed, 10);
    const potted = group(parent, 0, 0.23, 0);
    pine(potted, x, z, scale);
  }

  function cottage(config) {
    const { x, z, name, en, w, d, h, rise, wall, trim, type } = config;
    const parent = group(scene, x, 0, z);
    parent.rotation.y = config.angle ?? Math.atan2(-x, -z);
    const front = d / 2 + 0.07;
    staticRoots.push(parent);
    obstacle(x, z, w + 0.32, d + 0.42, parent.rotation.y);
    body(parent, w, d, h, wall, trim);
    tiledRoof(parent, w, d, h, rise, type === 'fabric');
    gable(parent, front - 0.011, w, h, rise, trim);
    const backwards = group(parent);
    backwards.rotation.y = Math.PI;
    gable(backwards, front - 0.011, w, h, rise, trim);
    chimney(parent, w * (config.chimneyRight ? 0.267 : -0.267), h + 0.22, -d * 0.2, 1.4);
    const doorX = type === 'carved' ? -0.36 * w : 0;
    const doorW = w >= 4.9 && type !== 'carved' ? 1.05 : 0.8;
    const toggle = hingedDoor(parent, doorX, front, h * 0.64, doorW, name, trim);
    interactive(parent, name, toggle);
    steps(parent, doorX, front + 0.13, doorW + 0.15);
    for (const side of [-1, 1]) {
      if (type !== 'carved' || side === 1) {
        const windowX = side * w * (type === 'carved' ? 0.336 : 0.293);
        window(parent, windowX, h * 0.505, front, w * 0.214, 1.13, trim);
      }
      const wallSide = group(parent, side * w / 2 + side * 0.05, 0, 0);
      wallSide.rotation.y = side * Math.PI / 2;
      window(wallSide, -d * 0.178, h * 0.52, 0, 0.93, 1.14, trim);
      window(wallSide, d * 0.202, h * 0.52, 0, 0.91, 1.09, trim);
      window(backwards, side * w * 0.244, h * 0.51, front, 0.91, 1.05, trim);
      lantern(parent, doorX + side * (doorW / 2 + 0.22), 1.62, front + 0.31, side === 1);
    }
    if (type === 'fabric') {
      awning(parent, w, h, front);
      plaque(parent, name, 0, h + 0.46, front + 0.09, Math.min(2.28, w * 0.49), en);
    } else {
      plaque(parent, name, 0, h - 0.35, front + 0.085, Math.min(2.24, w * 0.44), en);
      window(parent, 0, h + rise * 0.48, front - 0.023, 0.53, 0.51, trim);
    }
    if (type === 'carved') carvedPanel(parent, 0.31, h * 0.51, front + 0.082, h);
    return parent;
  }

  function awning(parent, width, height, front) {
    const positions = [];
    const indices = [];
    const uSteps = 50;
    const vSteps = 10;
    const span = width + 0.29;
    for (let u = 0; u <= uSteps; u++) {
      for (let v = 0; v <= vSteps; v++) {
        const horizontal = u / uSteps;
        const drop = v / vSteps;
        const pleat = 2 * Math.PI * horizontal * 7;
        const fold = Math.sin(pleat + drop * 0.51) * (0.019 + 0.056 * drop);
        positions.push(
          span * (horizontal - 0.5) + 0.020 * drop * Math.sin(2 * pleat),
          height + 0.027 - 0.70 * drop - 0.068 * Math.sin(Math.PI * drop) + fold,
          front + 0.052 + 0.81 * drop + 0.08 * Math.cos(pleat) * Math.pow(drop, 5),
        );
        if (u < uSteps && v < vSteps) {
          const a = u * (vSteps + 1) + v;
          const b = a + vSteps + 1;
          indices.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
    const cloth = new THREE.BufferGeometry();
    cloth.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    cloth.setIndex(indices);
    cloth.computeVertexNormals();
    mesh(parent, cloth, mat(0xf6e3c9, { side: THREE.DoubleSide }));
    const h = height - 0.72;
    const z = front + 0.87;
    let last;
    for (let i = 0; i <= 32; i++) {
      const x = span * (i / 32 - 0.5);
      const y = h - 0.15 * Math.cos(2 * Math.PI * x / span) ** 2;
      const next = [x, y, z + 0.018];
      if (last) beam(parent, last, next, 0.091, 0.064, fir);
      for (let j = 0; j < 4; j++) {
        const fringe = sphere(parent, 0.09, x + (rng() - 0.5) * 0.11,
          y - 0.02 - rng() * 0.09, z + rng() * 0.15, j % 2 ? olive : fir,
          1.1, 0.51, 0.8);
        fringe.rotation.z = rng() - 0.5;
      }
      if (i % 4 === 0) {
        sphere(parent, 0.042, x + 0.029, y - 0.05, z + 0.15, garnet);
        snowPart(sphere(parent, 0.16, x, y + 0.073, z + 0.066, snow, 1.2, 0.28, 0.53));
        sphere(parent, 0.047, x - 0.016, y - 0.106, z + 0.06, amber);
      }
      last = next;
    }
    const stockingColors = [0xaa4239, 0x466250, 0xa2493e];
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * width * 0.224 + 0.19;
      stocking(parent, x, h - 0.18 - (i % 2) * 0.10, z + 0.11, stockingColors[i], (i - 1) * 0.18);
    }
  }

  function stocking(parent, x, y, z, color, tilt) {
    const holder = group(parent, x, y, z);
    holder.rotation.z = tilt;
    const shape = new THREE.Shape();
    shape.moveTo(-0.155, 0.03);
    shape.lineTo(0.145, 0.03);
    shape.lineTo(0.13, -0.33);
    shape.bezierCurveTo(0.16, -0.39, 0.31, -0.37, 0.33, -0.47);
    shape.bezierCurveTo(0.34, -0.575, 0.18, -0.61, 0.014, -0.57);
    shape.bezierCurveTo(-0.12, -0.54, -0.17, -0.47, -0.163, -0.36);
    shape.closePath();
    mesh(holder, new THREE.ExtrudeGeometry(shape, {
      depth: 0.077, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.019,
      curveSegments: 8,
    }), mat(color, { roughness: 0.98 }));
    rounded(holder, 0.36, 0.113, 0.035, 0.082, 0, -0.008, 0.021, stucco);
    const thread = mat(new THREE.Color(color).lerp(new THREE.Color(0xf0ccac), 0.29));
    for (let row = 0; row < 7; row++) {
      for (let stitch = -3; stitch <= 3; stitch++) {
        const x = stitch * 0.035;
        const y = -0.086 - row * 0.047;
        beam(holder, [x - 0.008, y, 0.094], [x + 0.004, y - 0.012, 0.094], 0.006, 0.006, thread);
        beam(holder, [x + 0.004, y - 0.012, 0.094], [x + 0.015, y, 0.094], 0.006, 0.006, thread);
      }
    }
    for (let j = -4; j <= 4; j++) {
      box(holder, 0.012, 0.068, 0.011, j * 0.034, -0.005, 0.111, snowShadow);
    }
    const snowflake = group(holder, 0.011, -0.255, 0.111);
    starRelief(snowflake, 0.092, stucco, 0.009);
    sphere(holder, 0.057, 0.262, -0.489, 0.104, stucco, 1.05, 0.73, 0.31);
  }

  function starRelief(parent, radius, material, line) {
    for (let i = 0; i < 6; i++) {
      const twig = group(parent);
      twig.rotation.z = i * Math.PI / 3;
      beam(twig, [0, 0, 0], [0, radius, 0], line, line, material);
      for (const sign of [-1, 1]) {
        beam(twig, [0, radius * 0.54, 0], [sign * radius * 0.24, radius * 0.76, 0],
          line * 0.82, line * 0.88, material);
      }
    }
  }

  function carvedPanel(parent, x, y, z, height) {
    const panel = group(parent, x, y, z);
    rounded(panel, 1.82, height * 0.66, 0.19, 0.083, 0.04, 0.03, 0, espresso);
    rounded(panel, 1.63, height * 0.60, 0.13, 0.082, 0.04, 0.03, 0.041, cedar);
    ring(panel, 1.70, height * 0.62, 0.055, 0.035, 0.04, 0.03, 0.123, gilded);
    const side = height * 0.51;
    for (let r = 0; r <= 8; r++) {
      for (let c = 0; c <= 6; c++) {
        const x = (c - 3) * 0.212;
        const y = (r / 8 - 0.5) * side;
        const tile = group(panel, x + 0.04, y + 0.036, 0.151);
        if ((r + c) % 2 === 0) {
          const petal = rounded(tile, 0.117, 0.117, 0.022, 0.023, 0, 0, 0,
            (r * 3 + c) % 4 === 0 ? olive : darkRed);
          petal.rotation.z = Math.PI / 4;
          sphere(tile, 0.021, 0, 0, 0.03, amber, 1, 1, 0.43);
        } else {
          starRelief(tile, 0.072, (r * 3 + c) % 5 === 0 ? honey : gilded, 0.009);
        }
      }
    }
    worldLight(panel, 0.04, 0.17, 0.38, 0xf5a861, 1.15, 3.7);
  }

  function counters(parent, width, front, trim) {
    const rack = group(parent, 0, 0, front + 0.22);
    const woodW = width * 0.76;
    box(rack, woodW, 0.59, 0.442, 0, 0.56, 0, garnet);
    box(rack, woodW + 0.16, 0.104, 0.61, 0, 0.902, 0.009, trim);
    box(rack, woodW + 0.12, 0.07, 0.57, 0, 0.242, 0.008, bronze);
    box(rack, woodW * 0.94, 0.03, 0.021, 0, 0.864, 0.231, amber);
    for (let j = 0; j < 12; j++) {
      const x = (j / 11 - 0.5) * woodW * 0.91;
      box(rack, woodW * 0.061, 0.376, 0.047, x, 0.57, 0.232, j % 3 === 0 ? cedar : timber);
    }
    const pastry = mat(0xc98a53);
    const sugar = mat(0xf9d7a7);
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const x = sign * (0.4 + j * 0.3);
        const z = (j % 2 === 0 ? 0.07 : -0.09);
        cylinder(rack, 0.152, 0.146, 0.026, x, 0.97, z, sign < 0 ? fir : gilded, 12);
        sphere(rack, 0.1, x, 1.005, z, pastry, 1.14, 0.56, 0.82);
        sphere(rack, 0.075, x + 0.01, 1.04, z, sugar, 0.91, 0.29, 0.73);
      }
      lantern(rack, sign * width * 0.40, 1.28, 0.12);
      smallTree(parent, sign * width * 0.475, front + 0.7, 0.36);
    }
  }

  function panoramaShop() {
    const x = 9.7;
    const z = 16.0;
    const parent = group(scene, x, 0, z);
    parent.rotation.y = Math.atan2(-x, -z) + 0.17;
    staticRoots.push(parent);
    const w = 6.5;
    const d = 3.48;
    const h = 2.99;
    const rise = 1.43;
    const faceZ = d / 2 + 0.08;
    obstacle(x, z, w + 0.58, d + 0.78, parent.rotation.y);
    body(parent, w, d, h, darkRed, cedar, true);
    tiledRoof(parent, w, d, h, rise);
    chimney(parent, 1.6, h + 0.49, -0.39, 0.79);
    for (const side of [-1, 1]) {
      const face = group(parent);
      face.rotation.y = side < 0 ? Math.PI : 0;
      gable(face, faceZ, w, h, rise, garnet);
      const glassW = w * 0.83;
      const glassH = 1.50;
      rounded(face, glassW - 0.09, glassH - 0.09, 0.2, 0.015, 0, 1.84, faceZ + 0.016, blueGlass);
      ring(face, glassW, glassH, 0.168, 0.13, 0, 1.84, faceZ + 0.039, bronze);
      ring(face, glassW + 0.17, glassH + 0.12, 0.058, 0.12, 0, 1.84, faceZ + 0.038, timber);
      box(face, 0.077, glassH - 0.217, 0.089, 0, 1.835, faceZ + 0.105, gilded);
      for (const s of [-1, 1]) {
        box(face, 0.045, glassH - 0.225, 0.078, s * glassW * 0.32, 1.83, faceZ + 0.11, bronze);
        box(face, 0.58, 0.061, 0.114, s * glassW * 0.291, 2.215, faceZ + 0.14, amber);
      }
      counters(face, w, faceZ, cedar);
      plaque(face, '星光烘焙坊', 0, h + 0.38, faceZ + 0.087, 2.94, 'STARLIGHT BAKERY', 0x48382c);
      worldLight(face, 0, 1.25, faceZ + 0.7, 0xf6a35d, 2.2, 5.9);
    }
    box(parent, w, 0.089, d - 0.21, 0, 0.27, 0, timber);
    box(parent, w - 0.2, 0.072, d - 0.21, 0, h - 0.23, 0, cedar);
    for (const side of [-1, 1]) {
      box(parent, 1.14, 0.055, 2.51, side * (w / 2 - 0.49), 1.15, 0, cedar);
      box(parent, 1.14, 0.055, 2.51, side * (w / 2 - 0.49), 1.79, 0, cedar);
      for (let j = 0; j < 6; j++) {
        const z = (j - 2.5) * 0.37;
        const x = side * (w / 2 - 0.47);
        cylinder(parent, 0.082, 0.073, 0.23, x, 1.94, z, j % 2 === 0 ? stucco : fir, 8);
        cylinder(parent, 0.087, 0.085, 0.035, x, 2.068, z, bronze, 8);
      }
    }
    const sideDoor = group(parent, w / 2, 0, 0);
    sideDoor.rotation.y = Math.PI / 2;
    const toggle = hingedDoor(sideDoor, 0, 0.036, 2.16, 0.85, '星光烘焙坊', fir);
    steps(sideDoor, 0, 0.33, 1.05);
    interactive(parent, '星光烘焙坊', toggle);
  }

  function writingDesk() {
    const x = 13.56;
    const z = 0.68;
    const desk = group(scene, x, 0, z);
    desk.rotation.y = -1.08;
    staticRoots.push(desk);
    obstacle(x, z, 2.63, 1.37, desk.rotation.y);
    const topY = 1.11;
    box(desk, 2.31, 0.147, 1.10, 0, topY, 0, cedar);
    box(desk, 2.25, 0.047, 1.08, 0, topY + 0.088, 0, timber);
    rounded(desk, 2.08, 0.16, 0.075, 0.09, 0, topY - 0.13, 0.51, darkRed);
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        cylinder(desk, 0.079, 0.101, 0.94, a * 0.99, 0.52, b * 0.38, cedar, 8);
      }
    }
    box(desk, 0.80, 0.79, 0.85, 0.604, 0.58, -0.056, espresso);
    for (let i = 0; i < 3; i++) {
      const y = 0.329 + i * 0.239;
      const sliding = group(desk, 0.602, y, 0.434);
      protectedGroups.add(sliding);
      movableBatches.push(sliding);
      rounded(sliding, 0.735, 0.198, 0.042, 0.059, 0, 0, -0.039, i % 2 === 0 ? garnet : cedar);
      box(sliding, 0.684, 0.045, 0.52, 0, -0.07, -0.31, timber);
      for (const side of [-1, 1]) {
        box(sliding, 0.042, 0.109, 0.52, side * 0.32, -0.01, -0.3, cedar);
      }
      rounded(sliding, 0.277, 0.053, 0.026, 0.028, 0, 0, 0.023, bronze);
      sphere(sliding, 0.038, 0, -0.006, 0.061, gilded, 1.7, 0.78, 0.72);
      box(sliding, 0.23, 0.044, 0.21, 0.08, -0.021, -0.137, i === 1 ? fir : stucco);
      const data = { part: sliding, base: sliding.position.z, amount: 0, target: 0 };
      const labels = ['下层', '中层', '上层'];
      drawers.push(data);
      interactive(sliding, labels[i] + '抽屉', () => {
        data.target = data.target ? 0 : 0.42;
        return labels[i] + (data.target ? '抽屉拉开了' : '抽屉合上了');
      });
    }
    const cupX = -0.67;
    const cupZ = 0.175;
    const saucerY = topY + 0.15;
    cylinder(desk, 0.187, 0.139, 0.032, cupX, saucerY, cupZ, stucco, 20);
    cylinder(desk, 0.135, 0.097, 0.223, cupX, topY + 0.275, cupZ, garnet, 20);
    cylinder(desk, 0.106, 0.105, 0.019, cupX, topY + 0.386, cupZ, espresso, 16);
    mesh(desk, new THREE.TorusGeometry(0.074, 0.024, 8, 15), garnet, cupX + 0.115, topY + 0.283, cupZ);
    for (let i = 0; i < 3; i++) {
      box(desk, 0.051, 0.03, 0.052, cupX - 0.052 + i * 0.041, topY + 0.40, cupZ + (i % 2) * 0.039, stucco);
    }
    for (let i = 0; i < 2; i++) {
      const steam = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cupX + i * 0.041, topY + 0.43, cupZ),
        new THREE.Vector3(cupX + 0.05 + i * 0.041, topY + 0.54, cupZ),
        new THREE.Vector3(cupX + i * 0.07, topY + 0.64, cupZ - 0.015),
        new THREE.Vector3(cupX + 0.06 + i * 0.044, topY + 0.77, cupZ - 0.037),
      ]);
      mesh(desk, new THREE.TubeGeometry(steam, 12, 0.009, 5, false),
        new THREE.MeshBasicMaterial({ color: 0xfff0cf, transparent: true, opacity: 0.38 }), 0, 0, 0, false);
    }
    const clock = group(desk, 0.594, topY + 0.35, -0.18);
    const clockBody = cylinder(clock, 0.235, 0.235, 0.126, 0, 0, 0, bronze, 24);
    const dial = cylinder(clock, 0.197, 0.197, 0.047, 0, 0, 0.075, stucco, 24);
    clockBody.rotation.x = dial.rotation.x = Math.PI / 2;
    mesh(clock, new THREE.TorusGeometry(0.204, 0.023, 8, 24), gilded, 0, 0, 0.096);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const point = box(clock, 0.014, 0.033, 0.015, Math.sin(a) * 0.163,
        Math.cos(a) * 0.163, 0.109, espresso);
      point.rotation.z = -a;
    }
    beam(clock, [0, 0, 0.115], [-0.079, 0.074, 0.115], 0.017, 0.017, espresso);
    beam(clock, [0, 0, 0.115], [0.09, 0.105, 0.115], 0.011, 0.011, darkRed);
    sphere(clock, 0.022, 0, 0, 0.124, gilded);
    for (const side of [-1, 1]) {
      sphere(clock, 0.091, side * 0.14, 0.196, 0.004, bronze, 1, 0.53, 0.89);
      box(clock, 0.083, 0.08, 0.084, side * 0.14, -0.186, 0.005, bronze);
    }
    worldLight(desk, -0.41, 1.92, 0.35, 0xffb66e, 1.15, 2.65);
    lantern(desk, -0.32, 1.87, -0.27);
  }

  function backCourt() {
    const courtyard = group(scene, 4.0, 0, -16.25);
    courtyard.rotation.y = -0.205;
    staticRoots.push(courtyard);
    const gateX = 0.03;
    const gateZ = -0.48;
    const door = group(courtyard, gateX, 0, gateZ);
    const actual = group(door, -1.396, 0, 0.15);
    const doorHeight = 2.74;
    const doorWidth = 2.79;
    protectedGroups.add(actual);
    movableBatches.push(actual);
    const panel = actual;
    rounded(panel, doorWidth, doorHeight, 0.43, 0.217, doorWidth / 2, 1.45, -0.28, cedar);
    ring(panel, doorWidth - 0.11, doorHeight - 0.13, 0.088, 0.061,
      doorWidth / 2, 1.45, -0.066, timber);
    for (let i = 1; i < 15; i++) {
      const x = doorWidth * i / 15;
      const boardHeight = 2.50 - 0.36 * Math.pow(Math.abs(i / 15 - 0.5) * 2, 4);
      box(panel, 0.020, boardHeight, 0.076, x, 1.45, -0.069, darkRed);
      box(panel, 0.031, boardHeight - 0.13, 0.018, x + 0.047, 1.418, -0.038, cedar);
    }
    for (const y of [0.48, 2.13]) {
      rounded(panel, 2.59, 0.149, 0.067, 0.049, doorWidth / 2, y, -0.035, timber);
      for (let n = 0; n < 8; n++) {
        sphere(panel, 0.038, 0.25 + n * 0.328, y, 0.029, bronze, 1, 1, 0.47);
      }
    }
    beam(panel, [0.28, 0.55, -0.010], [2.47, 2.05, -0.010], 0.171, 0.055, timber);
    wreath(panel, doorWidth / 2 - 0.10, 1.95, 0.079, 0.43);
    const wheelPlate = cylinder(panel, 0.137, 0.137, 0.057, 2.18, 1.23, 0.047, espresso, 16);
    wheelPlate.rotation.x = Math.PI / 2;
    const wheel = group(panel, 2.18, 1.23, 0.14);
    protectedGroups.add(wheel);
    movableBatches.push(wheel);
    mesh(wheel, new THREE.TorusGeometry(0.206, 0.044, 10, 24), bronze);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      beam(wheel, [0, 0, 0], [Math.sin(a) * 0.192, Math.cos(a) * 0.192, 0], 0.036, 0.035, gilded);
    }
    sphere(wheel, 0.062, 0, 0, 0.045, bronze);
    gate = { pivot: actual, wheel, target: 0, amount: 0, turn: 0 };
    const toggle = () => {
      gate.target = gate.target ? 0 : -1.38;
      gate.turn += Math.PI * (gate.target ? 2 : -2);
      return gate.target ? '手轮转动，院门慢慢打开' : '院门已关上';
    };
    interactive(wheel, '院门手轮', toggle);
    interactive(actual, '冬青庭院木门', toggle);
    for (const side of [-1, 1]) {
      const post = side * 1.73;
      box(door, 0.54, 3.21, 0.60, post, 1.605, 0, timber);
      box(door, 0.66, 0.24, 0.71, post, 0.14, 0, baseStone);
      box(door, 0.66, 0.18, 0.71, post, 3.18, 0, cedar);
      snowCap(door, 0.69, 0.74, post, 3.31, 0);
      lantern(door, post, 2.61, 0.38, side === 1);
      const lateral = side * 2.53;
      box(door, 1.57, 0.17, 0.13, lateral, 0.55, 0, timber);
      box(door, 1.57, 0.14, 0.13, lateral, 1.04, 0, timber);
      for (let j = 0; j < 7; j++) {
        const x = side * (1.9 + j * 0.218);
        box(door, 0.105, 1.34, 0.16, x, 0.71, 0, cedar);
        if (j % 2 === 0) snowCap(door, 0.133, 0.19, x, 1.40, 0);
      }
    }
    plaque(door, '冬青庭院', 0, 3.19, 0.21, 1.87, 'HOLLY COURTYARD');
    beam(door, [-1.94, 2.9, -0.064], [1.94, 2.9, -0.064], 0.16, 0.22, timber);
    const gateCenter = door.getWorldPosition(new THREE.Vector3());
    obstacle(gateCenter.x, gateCenter.z, 6.55, 0.56, courtyard.rotation.y);
    rearRestArea(courtyard);
    storageSheds(courtyard);
  }

  function rearRestArea(courtyard) {
    const bench = group(courtyard, -2.17, 0, 2.04);
    bench.rotation.y = 0.23;
    const seatY = 0.47;
    for (const side of [-1, 1]) {
      box(bench, 0.121, 0.80, 0.138, side * 0.84, 0.399, -0.295, espresso);
      box(bench, 0.121, 0.51, 0.135, side * 0.84, 0.255, 0.292, espresso);
      box(bench, 0.125, 0.102, 0.67, side * 0.84, 0.681, 0.015, cedar);
    }
    for (let k = 0; k < 5; k++) {
      box(bench, 1.92, 0.082, 0.11, 0, seatY, (k - 2) * 0.125, k % 2 === 0 ? cedar : timber);
    }
    for (let k = 0; k < 3; k++) {
      box(bench, 1.92, 0.133, 0.085, 0, 0.69 + k * 0.15, -0.293 - k * 0.023, cedar);
    }
    rounded(bench, 0.55, 0.25, 0.076, 0.13, 0.42, 0.67, -0.27, garnet);
    rounded(bench, 0.49, 0.22, 0.057, 0.117, -0.35, 0.67, -0.25, fir);

    const table = group(courtyard, -0.18, 0, 1.85);
    cylinder(table, 0.52, 0.50, 0.112, 0, 0.74, 0, cedar, 16);
    cylinder(table, 0.06, 0.09, 0.66, 0, 0.38, 0, bronze, 10);
    cylinder(table, 0.34, 0.37, 0.105, 0, 0.073, 0, espresso, 12);
    const gramophone = group(table, 0, 0.81, 0);
    protectedGroups.add(gramophone);
    movableBatches.push(gramophone);
    rounded(gramophone, 0.75, 0.199, 0.073, 0.58, 0, 0.118, -0.30, darkRed);
    box(gramophone, 0.704, 0.049, 0.566, 0, 0.229, 0, timber);
    rounded(gramophone, 0.34, 0.09, 0.027, 0.03, 0, 0.117, 0.292, bronze);
    const disc = group(gramophone, -0.09, 0.258, -0.023);
    record = disc;
    protectedGroups.add(disc);
    movableBatches.push(disc);
    cylinder(disc, 0.238, 0.239, 0.021, 0, 0, 0, espresso, 28);
    cylinder(disc, 0.068, 0.068, 0.006, 0, 0.015, 0, garnet, 18);
    box(disc, 0.025, 0.006, 0.079, 0, 0.014, 0.106, gilded);
    sphere(disc, 0.013, 0, 0.019, 0, bronze);
    for (let i = 1; i < 4; i++) {
      const groove = mesh(disc, new THREE.TorusGeometry(0.103 + i * 0.036, 0.002, 4, 24),
        i % 2 ? cedar : baseStone, 0, 0.013, 0);
      groove.rotation.x = Math.PI / 2;
    }
    cylinder(gramophone, 0.04, 0.061, 0.20, 0.26, 0.338, -0.16, bronze, 12);
    beam(gramophone, [0.26, 0.43, -0.16], [0.12, 0.43, -0.18], 0.035, 0.037, bronze);
    beam(gramophone, [0.12, 0.43, -0.18], [0.07, 0.31, -0.090], 0.031, 0.03, bronze);
    interactive(gramophone, '黑胶唱机', () => {
      playing = !playing;
      return playing ? '黑胶唱片开始旋转' : '黑胶唱片已暂停';
    });
    const lamp = group(courtyard, -3.64, 0, 1.77);
    cylinder(lamp, 0.204, 0.305, 0.12, 0, 0.075, 0, espresso, 12);
    cylinder(lamp, 0.052, 0.073, 1.95, 0, 1.03, 0, bronze, 10);
    cylinder(lamp, 0.234, 0.395, 0.35, 0, 2.04, 0, stucco, 14);
    cylinder(lamp, 0.352, 0.35, 0.028, 0, 1.874, 0, amber, 16);
    const lightSource = worldLight(lamp, 0, 1.84, 0.035, 0xf3ad75, 1.55, 4.5);
    interactive(lamp, '庭院落地灯', () => {
      lightSource.visible = !lightSource.visible;
      return lightSource.visible ? '落地灯亮了' : '落地灯熄灭了';
    });
    protectedGroups.add(lamp);
    movableBatches.push(lamp);
    const benchCenter = bench.getWorldPosition(new THREE.Vector3());
    obstacle(benchCenter.x, benchCenter.z, 1.98, 0.74, bench.rotation.y + courtyard.rotation.y);
    const tableCenter = table.getWorldPosition(new THREE.Vector3());
    obstacle(tableCenter.x, tableCenter.z, 0.53);
  }

  function storageSheds(courtyard) {
    const shelves = group(courtyard, 0.64, 0, -4.5);
    const w = 5.14;
    const h = 1.99;
    const d = 1.33;
    const wCell = w / 3;
    body(shelves, w, d, h, darkRed, timber);
    const roof = box(shelves, w + 0.37, 0.12, d + 0.48, 0, h + 0.093, -0.04, cedar);
    roof.rotation.x = -0.126;
    const cover = snowPart(box(shelves, w + 0.2, 0.13, d + 0.36, 0, h + 0.186, -0.04, snow));
    cover.rotation.x = roof.rotation.x;
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * wCell;
      const trim = [fir, cedar, garnet][i];
      hingedDoor(shelves, x, d * 0.49, 1.56, 1.16, ['松枝储物间', '礼物储物间', '橇具储物间'][i], trim);
      steps(shelves, x, d * 0.72, 1.18);
      smallTree(shelves, x + 0.68, d * 0.95, 0.24);
      snowPart(sphere(shelves, 0.27, x, 0.045, d + 0.25, snow, 1.5, 0.2, 1.1));
    }
    const parcels = group(shelves, -1.95, 0, 1.82);
    protectedGroups.add(parcels);
    gift(parcels, 0, 0, 0, 0.54, '#a34239');
    gift(parcels, -0.39, 0, 0.07, 0.39, '#456650');
    gift(parcels, 0.32, 0, -0.04, 0.36, '#bb744a');
    const center = shelves.getWorldPosition(new THREE.Vector3());
    obstacle(center.x, center.z, w + 0.10, d + 0.23, courtyard.rotation.y);
  }

  function batchStatic(root) {
    root.updateWorldMatrix(true, true);
    const inverseRoot = root.matrixWorld.clone().invert();
    const buckets = new Map();

    function collect(object) {
      if (object !== root && protectedGroups.has(object)) return;
      if (object.isMesh && object.visible && !object.material.transparent && !Array.isArray(object.material)) {
        const isSnow = snowBound.has(object) || ctx.snowLayers?.has(object);
        const attributeKey = Object.keys(object.geometry.attributes).sort().join(',');
        const key = [
          object.material.uuid, !!object.geometry.index, attributeKey, !!isSnow,
        ].join(':');
        if (!buckets.has(key)) buckets.set(key, { isSnow, parts: [] });
        buckets.get(key).parts.push(object);
      }
      for (const child of object.children) collect(child);
    }
    collect(root);

    for (const { isSnow, parts } of buckets.values()) {
      if (parts.length < 2) continue;
      const geometry = parts.map(part => {
        const transform = new THREE.Matrix4().multiplyMatrices(inverseRoot, part.matrixWorld);
        return part.geometry.clone().applyMatrix4(transform);
      });
      const merged = mergeGeometries(geometry);
      geometry.forEach(part => part.dispose());
      if (!merged) continue;
      const collection = mesh(root, merged, parts[0].material, 0, 0, 0, false);
      if (isSnow) snowPart(collection);
      for (const part of parts) {
        part.removeFromParent();
        snowBound.delete(part);
        ctx.snowLayers?.delete(part);
      }
    }
  }

  const snowBound = new Set();
  const blueRidgeSnow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 });
  panoramaShop();
  const cottages = [
    { x: -16.35, z: -7.96, w: 4.86, d: 4.40, h: 3.55, rise: 1.86,
      name: '麦芽旅店', en: 'THE MALT INN', wall: darkRed, trim: cedar },
    { x: -10.85, z: -15.06, w: 5.85, d: 4.75, h: 4.05, rise: 2.05,
      name: '冬日邮局', en: 'WINTER POST', wall: garnet, trim: fir, chimneyRight: true },
    { x: -3.65, z: -18.84, w: 5.68, d: 4.66, h: 4.0, rise: 2.47,
      name: '驯鹿旅舍', en: 'REINDEER LODGE', wall: darkRed, trim: garnet },
    { x: 11.35, z: -15.18, w: 5.59, d: 4.82, h: 3.75, rise: 2.05,
      name: '圣诞杂货铺', en: 'HOLIDAY GOODS', wall: cedar, trim: garnet },
    { x: 16.10, z: -8.25, w: 4.91, d: 4.48, h: 3.43, rise: 1.69,
      name: '松林织物坊', en: 'PINE & WOOL', wall: garnet, trim: olive, chimneyRight: true },
    { x: -17.74, z: 1.46, w: 5.7, d: 4.65, h: 3.38, rise: 1.97,
      name: '绒雪工坊', en: 'WINTER KNITS', wall: darkRed, trim: garnet, type: 'fabric' },
    { x: 17.82, z: 2.87, w: 5.78, d: 4.62, h: 3.59, rise: 1.81,
      name: '钟匠木屋', en: 'CLOCKMAKER', wall: cedar, trim: timber, type: 'carved' },
    { x: -5.04, z: 18.0, w: 5.31, d: 3.92, h: 2.84, rise: 1.39,
      name: '圣诞甜品铺', en: 'NOËL SWEETS', wall: garnet, trim: cedar, chimneyRight: true },
  ];
  for (const config of cottages) cottage(config);
  writingDesk();
  backCourt();
  for (const root of [...staticRoots, ...movableBatches]) batchStatic(root);

  function update(dt) {
    const fraction = 1 - Math.exp(-dt * 5.4);
    for (const door of animatedDoors) {
      door.amount += (door.target - door.amount) * fraction;
      door.pivot.rotation.y = door.amount;
    }
    for (const drawer of drawers) {
      drawer.amount += (drawer.target - drawer.amount) * fraction;
      drawer.part.position.z = drawer.base + drawer.amount;
    }
    gate.amount += (gate.target - gate.amount) * fraction;
    gate.pivot.rotation.y = gate.amount;
    gate.wheel.rotation.z += (gate.turn - gate.wheel.rotation.z) * fraction;
    if (playing) record.rotation.y += dt * 1.32;
  }

  return { update };
}
