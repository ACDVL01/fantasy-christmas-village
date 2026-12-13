import * as THREE from 'three';
import { buildArchitecture } from './architecture.js';
import { buildLandmarks } from './landmarks.js';
import { buildEnvironment } from './environment.js';
import { buildFireworks } from './fireworks.js';
import { buildPlayer } from './player.js';
import { createNavigation } from './navigation.js';
import { createKit } from './scene-kit.js';
import { createUI } from './ui.js';
import { buildWishWall } from './wish-wall.js';
import { mountWishGuestbook } from './wish-guestbook.js';

const canvas = document.querySelector('#world');
const settings = { day: false, snowCover: true, snow: true, lights: true, carousel: true, follow: true };
const ZOOM_MIN = 18;
const ZOOM_MAX = 71;
const FOLLOW_SCALE = .54;

function start() {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!context) {
    createUI({ settings }).unavailable('当前浏览器无法启用 WebGL2。请在支持硬件加速的浏览器中打开小镇。');
    return;
  }

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.17;
  const scene = new THREE.Scene();
  const nightFog = new THREE.Color('#192b34');
  const dayFog = new THREE.Color('#9bb6c7');
  scene.fog = new THREE.FogExp2(nightFog.clone(), .017);
  const camera = new THREE.PerspectiveCamera(40, 1, .18, 230);
  const hemisphere = new THREE.HemisphereLight('#b3c8eb', '#675043', 1.80);
  const moon = new THREE.DirectionalLight('#c8d7f4', 2.22);
  moon.position.set(-14, 29, 17);
  const rim = new THREE.DirectionalLight('#eda66b', .59);
  rim.position.set(15, 10, -14);
  const warm = new THREE.PointLight('#ffb174', 185, 24, 2);
  warm.position.set(0, 6.2, .8);
  const fair = new THREE.PointLight('#ffb381', 82, 15, 2);
  fair.position.set(-10.8, 3.4, 7);
  const shop = new THREE.PointLight('#ffb078', 73, 13, 2);
  shop.position.set(9, 3.4, 12.6);
  const porchLights = [[-9, 3.6, -10], [5.5, 3.6, -12], [12, 3.4, -3]].map(([x, y, z]) => {
    const light = new THREE.PointLight('#ffad69', 64, 12, 2);
    light.position.set(x, y, z);
    return light;
  });
  scene.add(hemisphere, moon, rim, warm, fair, shop, ...porchLights);

  const mobile = matchMedia('(max-width: 700px)');
  const coarse = matchMedia('(pointer: coarse)').matches;
  const orbitDefaults = { angle: .24, polar: 1.26, distance: ZOOM_MIN };
  const orbit = { ...orbitDefaults };
  const orbitTarget = { ...orbitDefaults };
  const overview = new THREE.Vector3(0, 1.85, 0);
  const pivot = overview.clone();
  const desiredPivot = new THREE.Vector3();
  const spherical = new THREE.Spherical();
  const offset = new THREE.Vector3();
  const look = new THREE.Vector3();
  const showCamera = new THREE.Vector3();
  const showLook = new THREE.Vector3();
  const giftScreenPosition = new THREE.Vector3();
  const movement = new THREE.Vector3();
  const right = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const groundHit = new THREE.Vector3();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const keys = new Set();
  const fingers = new Map();
  const moveCodes = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);
  let landmarks;
  let itinerary = [];
  let mounted = null;
  let lastTick = 0;
  let nextHintAt = 0;
  let markerLife = 0;
  let pinch = 0;
  let dragging = false;
  let daylight = 0;
  let shown = false;
  let profileStart = 0;
  let profileFrames = 0;
  let quality = 0;
  let viewportWidth = 1;
  let viewportHeight = 1;
  let lensOffsetX = 0;
  let lensOffsetY = 0;
  let showCameraBlend = 0;
  let watchFireworks = false;
  let watchWishWall = false;
  let wishCameraBlend = 0;
  let isContextLost = false;

  function moveKey(code, pressed) {
    if (pressed) {
      keys.add(code);
      watchWishWall = false;
      itinerary = [];
    } else {
      keys.delete(code);
    }
  }

  const ui = createUI({
    settings,
    onSetting(key, value) {
      settings[key] = value;
      if (key === 'snowCover') ctx.setSnowCover(value);
      if (key === 'follow') {
        watchFireworks = false;
        watchWishWall = false;
      }
    },
    onReset: resetCamera,
    onZoom: zoom,
    onMove: moveKey,
    onFireworkGift() {
      interact(ctx.interactions.get(fireworkGift), fireworkGift.position);
    },
    onBoard() {
      if (mounted) ride(mounted);
      else landmarks.board?.();
    },
  });
  const ctx = createKit(scene, ride);
  const fireworks = buildFireworks(ctx);
  const fireworkGift = ctx.gift(scene, 1.38, .02, 5.24, 1.42, undefined, {
    special: true,
    onOpen(origin) {
      itinerary = [];
      fireworks.launch(origin);
      watchWishWall = false;
      watchFireworks = true;
      return '烟花升空了，抬头看！';
    },
  });
  fireworkGift.rotation.y = -.17;
  ctx.obstacle(fireworkGift.position.x, fireworkGift.position.z, .69);
  const architecture = buildArchitecture(ctx);
  landmarks = buildLandmarks(ctx);
  const avatar = buildPlayer(ctx);
  const { player } = avatar;
  const wishWall = buildWishWall(ctx, player.position, () => guestbook.open());
  const guestbook = mountWishGuestbook({
    onFeed: wishWall.display,
    onView() {
      itinerary = [];
      watchFireworks = false;
      watchWishWall = true;
    },
  });
  const environment = buildEnvironment(ctx, renderer);
  const navigation = createNavigation(THREE, ctx.obstacles);
  const carouselLocation = landmarks.carouselLocation ?? new THREE.Vector3(-11, 0, 7);
  const interactables = [...ctx.interactions.keys()].filter(object => {
    for (let parent = object.parent; parent; parent = parent.parent) {
      if (ctx.interactions.has(parent)) return false;
    }
    return true;
  });

  const marker = new THREE.Mesh(new THREE.RingGeometry(.30, .36, 28), new THREE.MeshBasicMaterial({
    color: '#ffd19a', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
  }));
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  scene.add(marker);

  const shadow = ctx.sphere(scene, .40, player.position.x, -.063, player.position.z,
    new THREE.MeshBasicMaterial({ color: '#47382f', transparent: true, opacity: .29, depthWrite: false }), 1, .013, .70);
  const celebration = new THREE.Mesh(new THREE.RingGeometry(.38, .43, 32), new THREE.MeshBasicMaterial({
    color: '#ffd097', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
  }));
  celebration.rotation.x = -Math.PI / 2;
  celebration.visible = false;
  scene.add(celebration);
  let celebrationLife = 0;

  function ride(anchor) {
    if (!anchor) return Boolean(mounted);
    watchWishWall = false;
    if (mounted) {
      mounted = null;
      player.position.set(carouselLocation.x + 2.9, 0, carouselLocation.z + 2.8);
      player.rotation.y = 1.05;
      ui.setRide(false);
      ui.hint('已走下旋转木马');
      return false;
    }
    mounted = anchor;
    itinerary = [];
    keys.clear();
    ui.setRide(true);
    ui.hint('已乘上旋转木马 · 再点一次即可下马');
    return true;
  }

  function resize() {
    const width = canvas.clientWidth || innerWidth;
    const height = canvas.clientHeight || innerHeight;
    viewportWidth = width;
    viewportHeight = height;
    const pixelRatio = Math.min(devicePixelRatio || 1, coarse ? 1.25 : 1.55);
    renderer.setPixelRatio(Math.max(.65, pixelRatio - quality * .22));
    renderer.setSize(width, height, false);
    updateLens(settings.follow && orbitTarget.distance === ZOOM_MIN ? 1 : 0, showCameraBlend, true);
  }

  function updateLens(closeup, show, force = false) {
    const portrait = viewportWidth < viewportHeight * .75;
    const normalFov = mobile.matches ? (portrait ? 64 : 51) : 40 + closeup * 14;
    const fov = Math.round(10 * THREE.MathUtils.lerp(normalFov, portrait ? 65 : 44, show)) / 10;
    const shiftX = -Math.round(viewportWidth * (mobile.matches ? .052 : .092) * (1 - show));
    const shiftY = -Math.round(viewportHeight * (mobile.matches ? .026 : .018) * (1 - show));
    if (!force && camera.fov === fov && lensOffsetX === shiftX && lensOffsetY === shiftY) return;
    lensOffsetX = shiftX;
    lensOffsetY = shiftY;
    camera.fov = fov;
    camera.setViewOffset(viewportWidth, viewportHeight, shiftX, shiftY, viewportWidth, viewportHeight);
  }

  function resetCamera() {
    Object.assign(orbitTarget, orbitDefaults);
    watchFireworks = false;
    watchWishWall = false;
    settings.follow = true;
    ui.sync();
    ui.hint('已恢复近距离人物跟随');
  }

  function zoom(amount) {
    watchFireworks = false;
    watchWishWall = false;
    orbitTarget.distance = THREE.MathUtils.clamp(orbitTarget.distance * Math.exp(amount * .15), ZOOM_MIN, ZOOM_MAX);
  }

  function followPlacement(dt) {
    desiredPivot.copy(overview);
    if (settings.follow) desiredPivot.set(player.position.x, player.position.y + 1.36, player.position.z);
    pivot.lerp(desiredPivot, 1 - Math.exp(-dt * 5.0));
    orbit.angle = THREE.MathUtils.damp(orbit.angle, orbitTarget.angle, 14, dt);
    orbit.polar = THREE.MathUtils.damp(orbit.polar, orbitTarget.polar, 13, dt);
    const targetDistance = (mobile.matches ? orbitTarget.distance * 1.14 : orbitTarget.distance) *
      (settings.follow ? FOLLOW_SCALE : 1);
    orbit.distance = THREE.MathUtils.damp(orbit.distance, targetDistance, 9, dt);
    spherical.set(orbit.distance, orbit.polar, orbit.angle);
    offset.setFromSpherical(spherical);
    camera.position.copy(pivot).add(offset);

    const closeup = 1 - THREE.MathUtils.smoothstep(orbit.distance, 11.5, 22);
    look.copy(pivot);
    look.y += 2.55 * closeup;
    look.x -= Math.sin(orbit.angle) * 1.15 * closeup;
    look.z -= Math.cos(orbit.angle) * 1.15 * closeup;

    const { active, age, target } = fireworks.shot;
    const watching = active && watchFireworks;
    showCameraBlend = THREE.MathUtils.damp(showCameraBlend, Number(watching), watching ? 4.3 : 4.0, dt);
    if (showCameraBlend > .001) {
      const portrait = viewportWidth < viewportHeight * .75;
      const ascent = active ? 1 - THREE.MathUtils.smoothstep(age, .15, 1.4) : 0;
      showCamera.set(4.5, 9.6, portrait ? 31.5 : 26.5);
      showLook.copy(target);
      showLook.y -= ascent * 4.0;
      showLook.z += ascent * 2.4;
      camera.position.lerp(showCamera, showCameraBlend);
      look.lerp(showLook, showCameraBlend);
    }
    wishCameraBlend = THREE.MathUtils.damp(wishCameraBlend, Number(watchWishWall), 4.4, dt);
    if (wishCameraBlend > .001) {
      wishWall.frame(viewportWidth / viewportHeight, showCamera, showLook);
      camera.position.lerp(showCamera, wishCameraBlend);
      look.lerp(showLook, wishCameraBlend);
    }
    updateLens(closeup, Math.max(showCameraBlend, wishCameraBlend));
    ui.setCloseup?.(closeup > .55 || watching || watchWishWall);
    canvas.parentElement.classList.toggle('is-reading-wishes', wishCameraBlend > .35);
    camera.lookAt(look);
    camera.updateMatrixWorld();
  }

  function updateGiftMarker() {
    if (fireworkGift.userData.open || fireworks.shot.active || showCameraBlend > .25 || wishCameraBlend > .25) {
      ui.setGiftMarker?.(null);
      return;
    }
    giftScreenPosition.set(0, 1.18, 0);
    fireworkGift.localToWorld(giftScreenPosition).project(camera);
    const { x, y, z } = giftScreenPosition;
    const visible = z >= -1 && z <= 1 && Math.abs(x) < .86 && Math.abs(y) < .80;
    ui.setGiftMarker?.(visible ? { x: (x + 1) * viewportWidth / 2, y: (1 - y) * viewportHeight / 2 } : null);
  }

  function turnTo(direction, dt) {
    const nextAngle = Math.atan2(direction.x, direction.z);
    const difference = Math.atan2(Math.sin(nextAngle - player.rotation.y), Math.cos(nextAngle - player.rotation.y));
    player.rotation.y += difference * (1 - Math.exp(-dt * 16));
  }

  function advancePlayer(dt) {
    if (mounted) {
      mounted.getWorldPosition(player.position);
      player.position.y -= .50;
      mounted.getWorldDirection(movement);
      turnTo(movement, dt);
      shadow.visible = false;
      avatar.update(dt, false, true);
      return;
    }
    movement.set(0, 0, 0);
    forward.set(-Math.sin(orbit.angle), 0, -Math.cos(orbit.angle));
    right.set(Math.cos(orbit.angle), 0, -Math.sin(orbit.angle));
    if (keys.has('KeyW') || keys.has('ArrowUp')) movement.add(forward);
    if (keys.has('KeyS') || keys.has('ArrowDown')) movement.sub(forward);
    if (keys.has('KeyD') || keys.has('ArrowRight')) movement.add(right);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) movement.sub(right);

    if (itinerary.length && movement.lengthSq() === 0) {
      while (itinerary.length && player.position.distanceTo(itinerary[0]) < .13) itinerary.shift();
      if (itinerary.length) movement.subVectors(itinerary[0], player.position);
    }
    let running = false;
    if (movement.lengthSq() > .001) {
      movement.normalize();
      turnTo(movement, dt);
      const nx = player.position.x + movement.x * dt * 3.75;
      const nz = player.position.z + movement.z * dt * 3.75;
      if (navigation.canWalk(nx, nz)) {
        player.position.x = nx;
        player.position.z = nz;
        running = true;
      } else if (keys.size) {
        if (navigation.canWalk(nx, player.position.z)) player.position.x = nx;
        if (navigation.canWalk(player.position.x, nz)) player.position.z = nz;
        running = true;
      } else {
        itinerary = [];
      }
    }
    shadow.position.set(player.position.x, -.064, player.position.z);
    shadow.visible = true;
    avatar.update(dt, running, false);
    ui.setBoardAvailable?.(player.position.distanceTo(carouselLocation) < 6.3);
  }

  function location(clientX, clientY) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set(2 * (clientX - bounds.left) / bounds.width - 1, 1 - 2 * (clientY - bounds.top) / bounds.height);
    ray.setFromCamera(pointer, camera);
  }

  function hovered() {
    const hits = ray.intersectObjects(interactables, true);
    for (const hit of hits) {
      if (hit.object.isSprite) continue;
      let action;
      let visible = true;
      for (let part = hit.object; part; part = part.parent) {
        if (!part.visible) {
          visible = false;
          break;
        }
        if (!action) action = ctx.interactions.get(part);
      }
      if (visible && action) return { ...action, point: hit.point };
    }
    return null;
  }

  function interact(hit, point) {
    if (!hit) return;
    const result = hit.callback?.();
    ui.hint(typeof result === 'string' ? result : hit.label, 3600);
    celebration.position.set(point.x, .045, point.z);
    celebrationLife = .66;
    celebration.visible = true;
  }

  function activate(event) {
    location(event.clientX, event.clientY);
    const hit = hovered();
    if (hit) {
      interact(hit, hit.point);
      return;
    }
    if (mounted || !ray.ray.intersectPlane(ground, groundHit) ||
      Math.max(Math.abs(groundHit.x), Math.abs(groundHit.z)) > 22.8) return;
    watchWishWall = false;
    itinerary = navigation.findPath(player.position, groundHit);
    if (itinerary.length) {
      const destination = itinerary.at(-1);
      marker.position.set(destination.x, .045, destination.z);
      markerLife = 1.25;
      marker.visible = true;
    }
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    if (fingers.size === 0) dragging = false;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY });
    canvas.setPointerCapture(event.pointerId);
    if (fingers.size > 1) dragging = true;
  });

  canvas.addEventListener('pointermove', event => {
    const finger = fingers.get(event.pointerId);
    if (!finger) {
      if (event.pointerType !== 'mouse' || event.timeStamp < nextHintAt) return;
      nextHintAt = event.timeStamp + 100;
      location(event.clientX, event.clientY);
      const hit = hovered();
      canvas.style.cursor = hit ? 'pointer' : '';
      ui.focus(hit?.label);
      return;
    }
    const dx = event.clientX - finger.x;
    const dy = event.clientY - finger.y;
    finger.x = event.clientX;
    finger.y = event.clientY;

    if (fingers.size > 1) {
      const [a, b] = fingers.values();
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch && distance > 4) zoom(6 * Math.log(pinch / distance));
      pinch = distance;
    } else if (dragging || Math.hypot(finger.x - finger.startX, finger.y - finger.startY) > 5) {
      dragging = true;
      canvas.style.cursor = 'grabbing';
      watchFireworks = false;
      watchWishWall = false;
      ui.focus();
      const rate = 3.4 / Math.max(350, viewportHeight);
      orbitTarget.angle -= dx * rate;
      orbitTarget.polar = THREE.MathUtils.clamp(orbitTarget.polar - dy * rate, .36, 1.41);
    }
  });

  function endPointer(event) {
    if (!fingers.delete(event.pointerId)) return;
    pinch = 0;
    if (event.type === 'pointerup' && !dragging && !fingers.size) activate(event);
    if (!fingers.size) canvas.style.cursor = '';
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('lostpointercapture', endPointer);
  canvas.addEventListener('pointerleave', () => ui.focus());
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    zoom(THREE.MathUtils.clamp(event.deltaY, -145, 145) * .008);
  }, { passive: false });

  window.addEventListener('keydown', event => {
    if (!moveCodes.has(event.code) || event.altKey || event.ctrlKey || event.metaKey ||
      event.target.closest?.('input, select, textarea, [contenteditable]')) return;
    event.preventDefault();
    moveKey(event.code, true);
  });
  window.addEventListener('keyup', event => {
    if (moveCodes.has(event.code)) moveKey(event.code, false);
  });
  window.addEventListener('blur', () => keys.clear());
  document.addEventListener('visibilitychange', () => { lastTick = profileStart = 0; profileFrames = 0; });
  window.addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    isContextLost = true;
    ui.unavailable('浏览器暂停了 3D 渲染。等待图形设备恢复…');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    isContextLost = false;
    lastTick = 0;
    ui.ready();
  });

  const nightMoon = new THREE.Color('#b6cbef');
  const dayMoon = new THREE.Color('#fff0da');
  const nightSky = new THREE.Color('#a7b8d1');
  const daySky = new THREE.Color('#c0dff2');

  function animate(ms) {
    if (isContextLost) return;
    if (!profileStart) profileStart = ms;
    profileFrames += 1;
    if (ms - profileStart > 3500 && quality < 3) {
      if (profileFrames / (ms - profileStart) * 1000 < 28) {
        quality += 1;
        resize();
      }
      profileStart = ms;
      profileFrames = 0;
    }
    const dt = lastTick ? Math.min(.050, (ms - lastTick) / 1000) : 1 / 50;
    const t = ms / 1000;
    lastTick = ms;
    daylight = THREE.MathUtils.damp(daylight, Number(settings.day), 2.85, dt);
    scene.fog.color.copy(nightFog).lerp(dayFog, daylight);
    scene.fog.density = .0108 - .0045 * daylight;
    hemisphere.color.copy(nightSky).lerp(daySky, daylight);
    hemisphere.intensity = 1.68 + daylight * .96;
    moon.color.copy(nightMoon).lerp(dayMoon, daylight);
    moon.intensity = 2.05 + daylight * 1.18;
    rim.intensity = .47 + .12 * daylight;
    const lamplight = settings.lights ? (1 - .67 * daylight) * (.94 + .06 * Math.sin(t * 1.55)) : 0;
    warm.intensity = 224 * lamplight;
    fair.intensity = 126 * lamplight;
    shop.intensity = 125 * lamplight;
    porchLights.forEach(light => { light.intensity = 74 * lamplight; });
    ctx.updateLights(settings, t);
    ctx.updateGifts(dt, t);
    fireworks.update(dt);
    environment.update(dt, t, settings, daylight);
    if (typeof architecture === 'function') architecture(dt, t, settings);
    else architecture?.update?.(dt, t, settings);
    landmarks.update(dt, t, settings);
    advancePlayer(dt);
    followPlacement(dt);
    updateGiftMarker();
    if (markerLife > 0) {
      markerLife = Math.max(0, markerLife - dt);
      marker.scale.setScalar(1.60 - markerLife * .55);
      marker.material.opacity = .76 * markerLife / 1.25;
      marker.visible = markerLife > 0;
    }
    if (celebrationLife > 0) {
      celebrationLife = Math.max(0, celebrationLife - dt);
      celebration.scale.setScalar(2 - celebrationLife * 2);
      celebration.material.opacity = celebrationLife * .88;
      celebration.visible = celebrationLife > 0;
    }
    renderer.render(scene, camera);
    if (!shown) {
      shown = true;
      ui.ready();
    }
  }

  pivot.set(player.position.x, player.position.y + 1.36, player.position.z);
  orbit.distance = ZOOM_MIN * FOLLOW_SCALE * (mobile.matches ? 1.14 : 1);
  resize();
  renderer.setAnimationLoop(animate);
}

try {
  start();
} catch (error) {
  console.error(error);
  createUI({ settings }).unavailable('小镇未能完成加载。请刷新页面后重试。');
}
