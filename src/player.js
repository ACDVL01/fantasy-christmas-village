export function buildPlayer(ctx) {
  const { THREE, scene, group, sphere, cylinder, box, mat, halo } = ctx;
  const player = group(scene, .34, 0, 8.55);
  player.rotation.y = Math.PI + .10;
  const figure = group(player);
  const coat = mat('#a64c3a');
  const coatDark = mat('#743429');
  const knit = mat('#ebdebc');
  const mitt = mat('#435047');
  const charcoal = mat('#393433');
  const face = mat('#e6a981');
  const brass = mat('#b78b4e', { metalness: .3 });

  cylinder(figure, .26, .34, .67, 0, .92, 0, coat, 11);
  cylinder(figure, .344, .357, .09, 0, .626, 0, coatDark, 11);
  sphere(figure, .22, 0, 1.42, .029, face, 1.015, 1.14, 1);
  sphere(figure, .24, 0, 1.566, .01, coatDark, 1.03, .78, 1.032);
  cylinder(figure, .235, .248, .10, 0, 1.51, .015, knit, 13);
  sphere(figure, .076, -.035, 1.75, .008, knit);
  cylinder(figure, .243, .269, .095, 0, 1.22, 0, knit, 12);
  box(figure, .111, .30, .056, .116, 1.085, .249, knit).rotation.z = .23;
  box(figure, .375, .45, .25, 0, .985, -.228, mitt);
  box(figure, .34, .095, .275, 0, 1.18, -.235, charcoal);
  box(figure, .12, .06, .02, 0, 1.03, -.366, brass);
  for (const side of [-1, 1]) {
    sphere(figure, .025, side * .080, 1.441, .226, charcoal, .74, 1, .42);
    sphere(figure, .043, side * .127, 1.38, .192, coat, 1, .45, .31);
  }

  const arms = [];
  const legs = [];
  for (const side of [-1, 1]) {
    const arm = group(figure, side * .26, 1.14, 0);
    arm.rotation.z = side * .23;
    cylinder(arm, .118, .091, .38, 0, -.156, 0, coat, 9);
    cylinder(arm, .091, .089, .069, 0, -.331, 0, knit, 9);
    sphere(arm, .09, 0, -.405, 0, mitt, .9, 1.1, 1);
    arms.push(arm);
    const leg = group(figure, side * .136, .63, 0);
    cylinder(leg, .109, .094, .42, 0, -.205, 0, charcoal, 8);
    sphere(leg, .133, 0, -.518, .062, coatDark, .83, .75, 1.28);
    legs.push(leg);
  }
  const grounding = halo(player, 0, .07, 0, '#a77845', 1.35, .21);
  grounding.visible = false;
  let stride = 0;

  function update(dt, running, mounted) {
    const amplitude = mounted ? .24 : running ? .55 : 0;
    if (running) stride += dt * 10.8;
    const swing = Math.sin(stride) * amplitude;
    for (let i = 0; i < 2; i += 1) {
      const sign = i ? 1 : -1;
      arms[i].rotation.x = THREE.MathUtils.damp(arms[i].rotation.x, mounted ? -.48 : swing * sign, 16, dt);
      legs[i].rotation.x = THREE.MathUtils.damp(legs[i].rotation.x, mounted ? -.62 + .18 * sign : -swing * sign, 16, dt);
    }
    figure.position.y = THREE.MathUtils.damp(figure.position.y, running ? Math.abs(Math.sin(stride)) * .047 : 0, 18, dt);
  }

  return { player, update };
}
