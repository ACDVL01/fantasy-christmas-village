import * as THREE from 'three';
import { giftWish } from './gift-wishes.js';

export function seededRandom(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function radialTexture(stops) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const canvasContext = canvas.getContext('2d');
  const gradient = canvasContext.createRadialGradient(64, 64, 0, 64, 64, 63);
  stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
  canvasContext.fillStyle = gradient;
  canvasContext.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createKit(scene, ride) {
  const rng = seededRandom(9121126);
  const geometries = new Map();
  const materials = new Map();
  const emissive = new Map();
  const halos = [];
  const lampSamples = [];
  const snowLayers = new Set();
  const obstacles = [];
  const interactions = new Map();
  const animatedGifts = new Set();
  let wishIndex = 0;
  const glowMap = radialTexture([
    [0, 'rgba(255,255,255,0.85)'], [.1, 'rgba(255,255,255,.49)'],
    [.25, 'rgba(255,255,255,.18)'], [.48, 'rgba(255,255,255,.045)'],
    [1, 'rgba(255,255,255,0)'],
  ]);

  function geo(key, create) {
    if (!geometries.has(key)) geometries.set(key, create());
    return geometries.get(key);
  }

  function mat(color, options = {}) {
    const key = JSON.stringify([color, options]);
    if (!materials.has(key)) {
      materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: .82, ...options }));
    }
    return materials.get(key);
  }

  function glow(color, strength = 1) {
    const material = mat(new THREE.Color(color).multiplyScalar(.28), {
      emissive: color, emissiveIntensity: strength, roughness: .65, fog: false,
    });
    if (!emissive.has(material)) emissive.set(material, strength);
    return material;
  }

  function group(parent, x = 0, y = 0, z = 0) {
    const object = new THREE.Group();
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }

  function mesh(parent, geometry, material, x, y, z) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }

  function box(parent, w, h, d, x, y, z, material) {
    const object = mesh(parent, geo('box', () => new THREE.BoxGeometry()), material, x, y, z);
    object.scale.set(w, h, d);
    return object;
  }

  function sphere(parent, radius, x, y, z, material, sx = 1, sy = 1, sz = 1) {
    const object = mesh(parent, geo('sphere', () => new THREE.SphereGeometry(1, 12, 9)), material, x, y, z);
    object.scale.set(radius * sx, radius * sy, radius * sz);
    return object;
  }

  function cylinder(parent, top, bottom, h, x, y, z, material, segments = 12) {
    const base = Math.max(top, bottom, .001);
    const topRatio = Math.round(top / base * 100) / 100;
    const bottomRatio = Math.round(bottom / base * 100) / 100;
    const geometry = geo('cone:' + [topRatio, bottomRatio, segments].join(','),
      () => new THREE.CylinderGeometry(topRatio, bottomRatio, 1, segments));
    const object = mesh(parent, geometry, material, x, y, z);
    object.scale.set(base, h, base);
    return object;
  }

  function markSnow(object) {
    snowLayers.add(object);
    return object;
  }

  function interactive(object, label, callback) {
    interactions.set(object, { object, label, callback });
    return object;
  }

  function obstacle(x, z, width, depth, rotation = 0) {
    obstacles.push({ x, z, width, depth, rotation });
  }

  function halo(parent, x, y, z, color, size = 1, opacity = .55) {
    const material = new THREE.SpriteMaterial({
      color, map: glowMap, opacity, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false, fog: false,
    });
    const object = new THREE.Sprite(material);
    object.position.set(x, y, z);
    object.scale.set(size, size, 1);
    parent.add(object);
    halos.push({ object, opacity });
    return object;
  }

  function light(x, y, z, color, intensity = 1, distance = 5) {
    const lamp = group(scene, x, y, z);
    const opacity = THREE.MathUtils.clamp(intensity / 12, .22, .7);
    const size = THREE.MathUtils.clamp(distance * .42, 1.1, 3.8);
    halo(lamp, 0, 0, 0, color, size, opacity * .65);
    lampSamples.push({ lamp, color, intensity: opacity, size });
    return lamp;
  }

  function wreath(parent, x, y, z, r) {
    const ring = group(parent, x, y, z);
    const green = mat('#314231');
    const leaves = mat('#59613a');
    const red = mat('#9b3931', { roughness: .54 });
    const gold = mat('#cba26a', { metalness: .45 });
    mesh(ring, geo('wreath', () => new THREE.TorusGeometry(1, .22, 7, 24)), green, 0, 0, 0).scale.setScalar(r);
    for (let i = 0; i < 12; i += 1) {
      const a = i * Math.PI / 6;
      const foliage = sphere(ring, .29 * r, r * Math.cos(a), r * Math.sin(a), .08 * r, i % 2 ? green : leaves, 1, .7, 1);
      foliage.rotation.z = a + .5;
      if (i % 2 === 0) sphere(ring, .10 * r, r * Math.cos(a), r * Math.sin(a), .31 * r, i % 4 ? red : gold);
    }
    sphere(ring, .22 * r, -.18 * r, -.92 * r, .22 * r, red, 1.28, .65, .54).rotation.z = -.42;
    sphere(ring, .22 * r, .18 * r, -.92 * r, .22 * r, red, 1.28, .65, .54).rotation.z = .42;
    return ring;
  }

  function pine(parent, x, z, scale = 1) {
    const tree = group(parent, x, 0, z);
    tree.scale.setScalar(scale);
    cylinder(tree, .13, .22, 1.1, 0, .54, 0, mat('#624838'), 8);
    for (let n = 0; n < 5; n += 1) {
      const radius = .95 - n * .15;
      const y = .95 + n * .5;
      const foliage = cylinder(tree, .02, radius, 1.35, 0, y, 0, mat(n % 2 ? '#284a3e' : '#39574b'), 9);
      foliage.rotation.y = n * .36;
      const cap = markSnow(cylinder(tree, .015, radius * .88, 1.12, 0, y + .20, 0, mat(n % 2 ? '#dfddd0' : '#eae2d1'), 9));
      cap.rotation.y = foliage.rotation.y;
    }
    return tree;
  }

  function specialGiftEffects(parcel) {
    const sheen = new THREE.Sprite(new THREE.SpriteMaterial({
      color: '#ffbf51', map: glowMap, opacity: .55, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false,
    }));
    sheen.position.set(0, .62, 0);
    sheen.scale.set(2.8, 2.8, 1);
    sheen.raycast = () => {};
    parcel.add(sheen);
    const ring = mesh(parcel, geo('gift-halo-ring', () => new THREE.RingGeometry(.66, .68, 40)),
      new THREE.MeshBasicMaterial({
        color: '#ffd67d', transparent: true, opacity: .7, depthWrite: false,
        side: THREE.DoubleSide, toneMapped: false, fog: false,
      }), 0, .028, 0);
    ring.rotation.x = -Math.PI / 2;
    ring.raycast = () => {};
    const count = 21;
    const geometry = new THREE.BufferGeometry();
    const positions = new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3);
    positions.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', positions);
    const dust = new THREE.Points(geometry, new THREE.PointsMaterial({
      color: '#ffd173', map: glowMap, size: .20, transparent: true,
      opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false,
      toneMapped: false, fog: false,
    }));
    dust.raycast = () => {};
    dust.frustumCulled = false;
    parcel.add(dust);
    return { sheen, ring, dust, positions, count, flash: 0 };
  }

  function gift(parent, x, y, z, scale = 1, color = '#a74539', options = true) {
    const { special = false, onOpen } = typeof options === 'object' && options ? options : {};
    const parcel = group(parent, x, y, z);
    parcel.scale.setScalar(scale);
    parcel.userData.open = false;
    const paper = special ? mat('#e3aa54', { metalness: .29, roughness: .39 }) : mat(color);
    const ribbon = special ? mat('#a72938', { metalness: .17, roughness: .46, emissive: '#451420' })
      : mat('#d6b16b', { metalness: .34, roughness: .46 });
    const lid = group(parcel, 0, .63, -.33);
    const lower = group(parcel, 0, .30, 0);
    box(lower, .75, .58, .69, 0, 0, 0, paper);
    const ribbonWidth = special ? .17 : .13;
    box(lower, ribbonWidth, .593, .705, 0, 0, 0, ribbon);
    box(lower, .765, .593, ribbonWidth - .01, 0, 0, 0, ribbon);
    box(lid, .80, .13, .73, 0, 0, .33, paper);
    box(lid, ribbonWidth, .141, .741, 0, 0, .33, ribbon);
    box(lid, .811, .141, ribbonWidth - .01, 0, 0, .33, ribbon);
    for (const sign of [-1, 1]) {
      const offset = special ? .119 : .09;
      const loop = mesh(lid, geo('bow', () => new THREE.TorusGeometry(.12, .029, 6, 12)),
        ribbon, sign * offset, special ? .158 : .115, .33);
      loop.rotation.z = sign * .46;
      loop.scale.set(special ? 1.45 : 1, special ? .78 : .55, .76);
    }
    if (special) {
      const foil = mat('#ffdc8d', { metalness: .42, roughness: .36 });
      const piping = box(lid, .793, .026, .744, 0, -.061, .33, foil);
      piping.raycast = () => {};
      mesh(lid, geo('gift-knot', () => new THREE.OctahedronGeometry(.068)), foil, 0, .125, .36);
    }
    if (options === false) return parcel;

    const inner = mat(special ? '#fff1ab' : '#ffd18a', {
      emissive: '#f6b862', emissiveIntensity: special ? 2.1 : .83, roughness: .48,
    });
    const surprise = mesh(parcel, geo('gift-surprise', () => new THREE.OctahedronGeometry(1)), inner, 0, .57, 0);
    surprise.visible = false;
    surprise.raycast = () => {};
    const state = { parcel, lid, surprise, progress: 0, effects: special ? specialGiftEffects(parcel) : null };
    if (special) animatedGifts.add(state);
    const message = special ? '星愿礼盒开启了，抬头看烟花！' : giftWish(wishIndex++);
    interactive(parcel, special ? '打开星愿礼盒' : '圣诞礼物', () => {
      parcel.userData.open = !parcel.userData.open;
      animatedGifts.add(state);
      if (!parcel.userData.open) return '礼盒已合上';
      if (state.effects) state.effects.flash = 1;
      return onOpen?.(parcel.getWorldPosition(new THREE.Vector3())) ?? message;
    });
    return parcel;
  }

  function updateGifts(dt, t) {
    const blend = 1 - Math.exp(-10 * dt);
    for (const state of animatedGifts) {
      const { parcel, lid, surprise, effects } = state;
      const opening = parcel.userData.open;
      const target = opening ? 1 : 0;
      state.progress = THREE.MathUtils.lerp(state.progress, target, blend);
      if (Math.abs(state.progress - target) < .003) state.progress = target;
      const progress = state.progress;
      lid.rotation.x = -1.4 * progress;
      surprise.visible = progress > .16;
      if (surprise.visible) {
        const size = (effects ? .16 : .105) * progress;
        surprise.scale.set(size * .78, size * 1.27, size * .78);
        surprise.position.y = .55 + progress * .41 + progress * .045 * Math.sin(t * 3.4);
        surprise.rotation.set(.19, t * 1.7, .17);
      }
      if (!effects) {
        if (!opening && progress === 0) animatedGifts.delete(state);
        continue;
      }
      effects.flash = Math.max(0, effects.flash - dt * .9);
      const pulse = .5 + Math.sin(t * 2.6) * .5;
      const flash = effects.flash;
      const size = 2.8 + .40 * pulse + 1.4 * flash;
      effects.sheen.scale.set(size, size, 1);
      effects.sheen.material.opacity = .36 + .17 * pulse + .42 * flash;
      effects.ring.material.opacity = .49 + .21 * pulse;
      effects.dust.material.opacity = .75 + .24 * flash;
      for (let i = 0; i < effects.count; i++) {
        const age = (t * (.59 + (i % 4) * .08) + i / effects.count) % 1;
        const angle = i * 2.399963 + t * .81;
        const radius = .53 + (i % 3) * .091 + .20 * age + .47 * flash;
        effects.positions.setXYZ(i, Math.sin(angle) * radius, .14 + age * (1.11 + flash * .69),
          Math.cos(angle) * radius);
      }
      effects.positions.needsUpdate = true;
    }
  }

  function updateLights(settings, t) {
    let i = 0;
    const amount = settings.day ? .67 : 1;
    for (const [material, strength] of emissive) {
      material.emissiveIntensity = settings.lights ? strength * amount * (.89 + .11 * Math.sin(t * 1.6 + i * 1.27)) : .0;
      i += 1;
    }
    halos.forEach(({ object, opacity }, index) => {
      object.material.opacity = settings.lights ? opacity * amount * (.80 + .20 * Math.sin(t * 1.65 + index * .53)) : 0;
    });
  }

  function setSnowCover(enabled) {
    for (const object of snowLayers) object.visible = enabled;
  }

  return {
    THREE, scene, rng, mat, glow, group, mesh, geo, box, sphere, cylinder, markSnow, interactive, obstacle,
    obstacles, interactions, snowLayers, light, halo, lampSamples, wreath, pine, gift, ride,
    updateLights, updateGifts, setSnowCover,
  };
}
