const TAU = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const POINT_LIMIT = 1250;
const LINE_LIMIT = 3200;

const pointVertex = `
  attribute vec3 sparkColor;
  attribute float strength;
  attribute float size;
  attribute float flame;
  uniform float viewHeight;
  varying vec3 vColor;
  varying float vStrength;
  varying float vFlame;

  void main() {
    vec4 positionInView = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * positionInView;
    gl_PointSize = clamp(size * projectionMatrix[1][1] * viewHeight / max(1.0, -2.0 * positionInView.z), 1.4, 96.0);
    vColor = sparkColor;
    vStrength = strength;
    vFlame = flame;
  }
`;

const pointFragment = `
  varying vec3 vColor;
  varying float vStrength;
  varying float vFlame;

  void main() {
    vec2 p = abs(2.0 * gl_PointCoord - 1.0);
    float radius = length(p);
    if (radius > 1.0) discard;
    float softEdge = 1.0 - smoothstep(0.36, 1.0, radius);
    float core = 1.0 - smoothstep(0.10, 0.65, radius);
    float flare = (1.0 - smoothstep(0.01, 0.16, min(p.x, p.y))) * (1.0 - radius) * vFlame;
    float alpha = min(1.0, (softEdge * 0.38 + core * 0.84 + flare * 0.85) * vStrength);
    vec3 light = mix(vColor * 1.12, vec3(1.0, 0.96, 0.89), 0.68 * core * core);
    gl_FragColor = vec4(light, alpha);
    #include <colorspace_fragment>
  }
`;

const lineVertex = `
  attribute vec3 sparkColor;
  attribute float strength;
  varying vec3 vColor;
  varying float vStrength;

  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vColor = sparkColor;
    vStrength = strength;
  }
`;

const lineFragment = `
  varying vec3 vColor;
  varying float vStrength;

  void main() {
    gl_FragColor = vec4(vColor, clamp(vStrength, 0.0, 0.9));
    #include <colorspace_fragment>
  }
`;

export function buildFireworks({ THREE, scene, rng = Math.random }) {
  const shot = { active: false, target: new THREE.Vector3(0, 15, -3), age: 0, duration: 6.8 };
  const comet = new THREE.Vector3(0, 0, 8);
  const fallbackOrigin = new THREE.Vector3(.45, .16, 7.7);
  const from = fallbackOrigin.clone();
  const brightness = new THREE.Vector2();
  const flameHead = new THREE.Vector3();
  const flameTail = new THREE.Vector3();
  const flamePrevious = new THREE.Vector3();
  const plumeHead = new THREE.Vector3();
  const plumeTail = new THREE.Vector3();
  const palette = {
    champagne: new THREE.Color('#ffdb9c'),
    gold: new THREE.Color('#ffc66f'),
    ruby: new THREE.Color('#ff4a61'),
    rose: new THREE.Color('#ff6bc2'),
    peach: new THREE.Color('#ff9360'),
    ice: new THREE.Color('#68f3f3'),
    pool: new THREE.Color('#59aaff'),
    iris: new THREE.Color('#b29aff'),
  };
  const shells = [
    { start: 0, lift: 1.17, center: [.1, 15.9, -2.8], colors: ['gold', 'peach', 'champagne'], count: 85, speed: 5.0, curve: -.95 },
    { start: .81, lift: .96, center: [-4.2, 14.5, -3.8], colors: ['ice', 'pool', 'gold'], count: 67, speed: 4.65, curve: 1.1 },
    { start: 1.09, lift: .97, center: [4.42, 15.3, -3.1], colors: ['iris', 'rose', 'ice'], count: 69, speed: 4.80, curve: -1.08 },
    { start: 1.94, lift: .91, center: [-2.62, 17.5, -4.8], colors: ['ruby', 'rose', 'gold'], count: 70, speed: 4.49, curve: .65 },
    { start: 2.20, lift: .99, center: [2.67, 17.05, -4.0], colors: ['rose', 'iris', 'peach'], count: 75, speed: 4.56, curve: -.67 },
    { start: 3.16, lift: 1.12, center: [0, 18.4, -4.1], colors: ['gold', 'champagne', 'ice'], count: 150, speed: 6.10, curve: .72, finale: true },
  ].map(shell => ({ ...shell, center: new THREE.Vector3(...shell.center), particles: [] }));

  function makeGeometry(count, includePointSize) {
    const geometry = new THREE.BufferGeometry();
    const attributes = {
      position: new THREE.BufferAttribute(new Float32Array(count * 3), 3),
      sparkColor: new THREE.BufferAttribute(new Float32Array(count * 3), 3),
      strength: new THREE.BufferAttribute(new Float32Array(count), 1),
    };
    if (includePointSize) {
      attributes.size = new THREE.BufferAttribute(new Float32Array(count), 1);
      attributes.flame = new THREE.BufferAttribute(new Float32Array(count), 1);
    }
    for (const [name, attribute] of Object.entries(attributes)) {
      geometry.setAttribute(name, attribute.setUsage(THREE.DynamicDrawUsage));
    }
    geometry.setDrawRange(0, 0);
    return { geometry, attributes };
  }

  const spark = makeGeometry(POINT_LIMIT, true);
  const line = makeGeometry(LINE_LIMIT, false);
  const particles = new THREE.Points(spark.geometry, new THREE.ShaderMaterial({
    vertexShader: pointVertex,
    fragmentShader: pointFragment,
    uniforms: { viewHeight: { value: 900 } },
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  }));
  particles.onBeforeRender = renderer => {
    renderer.getDrawingBufferSize(brightness);
    particles.material.uniforms.viewHeight.value = brightness.y;
  };

  const trails = new THREE.LineSegments(line.geometry, new THREE.ShaderMaterial({
    vertexShader: lineVertex,
    fragmentShader: lineFragment,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  }));
  for (const object of [particles, trails]) {
    object.frustumCulled = false;
    object.visible = false;
    scene.add(object);
  }
  trails.renderOrder = 12;
  particles.renderOrder = 13;
  let pointCount = 0;
  let lineCount = 0;

  function addPoint(location, color, alpha, diameter, flare = 0) {
    if (pointCount >= POINT_LIMIT || alpha < .015) return;
    const data = spark.attributes;
    data.position.setXYZ(pointCount, location.x, location.y, location.z);
    data.sparkColor.setXYZ(pointCount, color.r, color.g, color.b);
    data.strength.setX(pointCount, alpha);
    data.size.setX(pointCount, diameter);
    data.flame.setX(pointCount, flare);
    pointCount += 1;
  }

  function addSegment(head, tail, color, headAlpha, tailAlpha) {
    if (lineCount > LINE_LIMIT - 2 || headAlpha < .015) return;
    const data = line.attributes;
    data.position.setXYZ(lineCount, head.x, head.y, head.z);
    data.position.setXYZ(lineCount + 1, tail.x, tail.y, tail.z);
    data.sparkColor.setXYZ(lineCount, color.r, color.g, color.b);
    data.sparkColor.setXYZ(lineCount + 1, color.r, color.g, color.b);
    data.strength.setX(lineCount, headAlpha);
    data.strength.setX(lineCount + 1, tailAlpha);
    lineCount += 2;
  }

  function updateAttributes(buffer, count) {
    buffer.geometry.setDrawRange(0, count);
    for (const attribute of Object.values(buffer.attributes)) {
      attribute.clearUpdateRanges();
      if (count > 0) attribute.addUpdateRange(0, count * attribute.itemSize);
      attribute.needsUpdate = count > 0;
    }
  }

  function fillShell(shell) {
    const offsets = shell.particles;
    offsets.length = 0;
    const phase = rng() * TAU;
    const ringCount = shell.finale ? 30 : 16;
    const [outer, inner, highlight] = shell.colors.map(key => palette[key]);
    for (let i = 0; i < shell.count; i += 1) {
      const sphereY = 1 - 2 * (i + .5) / shell.count;
      const edge = Math.sqrt(1 - sphereY * sphereY);
      const angle = i * GOLDEN_ANGLE + phase + (rng() - .5) * .17;
      const speed = shell.speed * (.60 + rng() * .53);
      const willow = i % (shell.finale ? 3 : 6) === 0;
      offsets.push({
        x: Math.cos(angle) * edge * speed,
        y: sphereY * speed * .90,
        z: Math.sin(angle) * edge * speed * .75,
        life: 1.48 + rng() * (shell.finale ? 1.18 : .93),
        drag: willow ? 1.27 : 1.49 + rng() * .30,
        gravity: willow ? 1.33 : .84 + rng() * .52,
        color: i % 9 === 0 ? highlight : (i % 4 === 0 ? inner : outer),
        phase: rng() * TAU,
        delay: rng() * .077,
        size: .065 + rng() * .10,
        glitter: i % 5 === 0,
        trail: willow ? .38 : (i % 3 ? .17 : .28),
      });
    }
    for (let i = 0; i < ringCount; i += 1) {
      const angle = i / ringCount * TAU + phase;
      const speed = shell.speed * (.45 + .06 * rng());
      offsets.push({
        x: Math.cos(angle) * speed,
        y: Math.sin(angle) * speed * .89,
        z: Math.sin(angle * .95 + .65) * speed * .40,
        life: 1.2 + rng() * .86,
        drag: 1.08 + rng() * .47,
        gravity: .69,
        color: i % 3 ? inner : highlight,
        phase: rng() * TAU,
        delay: .065 + rng() * .05,
        size: .074 + rng() * .08,
        glitter: true,
        trail: .24,
      });
    }
  }

  function rocketAt(shell, progress, location) {
    const height = 1 - Math.pow(1 - progress, 1.32);
    const journey = progress * progress * (3 - 2 * progress);
    location.set(
      THREE.MathUtils.lerp(from.x, shell.center.x, journey) + Math.sin(progress * Math.PI) * shell.curve,
      THREE.MathUtils.lerp(from.y, shell.center.y, height),
      THREE.MathUtils.lerp(from.z, shell.center.z, progress) + Math.sin(progress * Math.PI) * .38,
    );
  }

  function drawRocket(shell, elapsed) {
    const progress = THREE.MathUtils.clamp(elapsed / shell.lift, 0, 1);
    rocketAt(shell, progress, flameHead);
    if (shell === shells[0]) comet.copy(flameHead);
    const color = palette[shell.colors[0]];
    addPoint(flameHead, palette.champagne, 1.95, .27, .85);
    addPoint(flameHead, color, .34, .82, .65);
    flamePrevious.copy(flameHead);
    for (let i = 1; i <= 13; i += 1) {
      const lag = i * .014;
      const p = Math.max(0, progress - lag);
      rocketAt(shell, p, flameTail);
      const fade = (1 - i / 14) * Math.min(1.0, progress * 19.0);
      addSegment(flamePrevious, flameTail, palette.champagne, fade * .79, fade * .60);
      flamePrevious.copy(flameTail);
      for (let j = 0; j < 2; j += 1) {
        const seed = i * 5.351 + j * GOLDEN_ANGLE;
        const wave = progress * 14 + seed;
        plumeHead.copy(flameTail);
        plumeHead.x += Math.sin(wave) * lag * (1.25 + .42 * j);
        plumeHead.y -= lag * lag * 6.6;
        plumeHead.z += Math.cos(wave) * lag * .88;
        addPoint(plumeHead, j === 0 ? color : palette.gold, fade * (.94 + .19 * Math.sin(wave)), .055 + .043 * (1 - lag), .21);
      }
    }
  }

  function sparkAt(shell, sparkParticle, age, damping, position) {
    position.set(
      shell.center.x + sparkParticle.x * damping * 1.14 + age * age * .048,
      shell.center.y + sparkParticle.y * damping * 1.10 - .5 * sparkParticle.gravity * age * age,
      shell.center.z + sparkParticle.z * damping * 1.14,
    );
  }

  function drawBurst(shell, elapsed) {
    if (elapsed > 2.68) return;
    if (elapsed < .28) {
      const flash = 1 - elapsed / .28;
      addPoint(shell.center, palette[shell.colors[0]], flash * .65, .7 + elapsed * 3.10, 1);
      addPoint(shell.center, palette.champagne, flash * 1.97, .40 + elapsed, 1);
    }
    for (const particle of shell.particles) {
      const age = elapsed - particle.delay;
      if (age < 0 || age > particle.life) continue;
      const lived = age / particle.life;
      const lingering = Math.pow(1 - lived, .73);
      const flicker = .77 + .23 * Math.sin(particle.phase + age * (particle.glitter ? 31 : 19));
      const strength = lingering * flicker * 1.73;
      const damping = (1 - Math.exp(-particle.drag * age)) / particle.drag;
      sparkAt(shell, particle, age, damping, plumeHead);
      addPoint(plumeHead, particle.color, strength, particle.size * (1.58 - lived * .45), particle.glitter ? .58 : .09);
      if (particle.glitter && lived < .62) addPoint(plumeHead, particle.color, strength * .36, particle.size * 2.9);
      flamePrevious.copy(plumeHead);
      for (let i = 1; i <= 2; i += 1) {
        const trailAge = Math.max(0, age - particle.trail * .60 * i);
        const trailDamping = (1 - Math.exp(-particle.drag * trailAge)) / particle.drag;
        sparkAt(shell, particle, trailAge, trailDamping, plumeTail);
        const alpha = strength * (i === 1 ? .59 : .25);
        addSegment(flamePrevious, plumeTail, particle.color, alpha, i === 1 ? alpha * .41 : 0);
        flamePrevious.copy(plumeTail);
        if (particle.glitter && i === 2 && lived < .93) {
          plumeTail.y -= .065 * Math.sin(particle.phase + age * 12.4);
          addPoint(plumeTail, palette.champagne, alpha * (.62 + .54 * Math.sin(particle.phase + age * 36)), .074, .54);
        }
      }
    }
  }

  function cancel() {
    shot.active = false;
    particles.visible = false;
    trails.visible = false;
    spark.geometry.setDrawRange(0, 0);
    line.geometry.setDrawRange(0, 0);
  }

  function launch(origin = fallbackOrigin) {
    from.copy(origin);
    from.y = Math.max(.16, from.y + .08);
    comet.copy(from);
    for (const shell of shells) fillShell(shell);
    shot.age = 0;
    shot.active = true;
    update(0);
    return shot;
  }

  function update(dt) {
    if (!shot.active) return;
    shot.age = Math.min(shot.duration, shot.age + Math.max(0, dt));
    if (shot.age >= shot.duration) {
      cancel();
      return;
    }
    pointCount = 0;
    lineCount = 0;
    for (const shell of shells) {
      const elapsed = shot.age - shell.start;
      if (elapsed < 0) continue;
      if (elapsed < shell.lift) drawRocket(shell, elapsed);
      else drawBurst(shell, elapsed - shell.lift);
    }
    particles.visible = pointCount > 0;
    trails.visible = lineCount > 0;
    updateAttributes(spark, pointCount);
    updateAttributes(line, lineCount);
  }

  return { launch, update, cancel, shot, comet };
}
