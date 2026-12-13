
const TEXT_FONT = '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif';

export function buildWishWall(ctx, spawn, openComposer) {
  const { THREE, scene, group, box, sphere, mesh, mat, glow, halo, wreath, markSnow, interactive, obstacle } = ctx;
  const root = group(scene, spawn.x - 2.9, 0, spawn.z + 4.0);
  root.rotation.y = Math.atan2(spawn.x - root.position.x, spawn.z - root.position.z);

  const oak = mat('#744132');
  const warmWood = mat('#a56545');
  const darkWood = mat('#4c302a');
  const brass = mat('#be9252', { metalness: .48, roughness: .48 });
  const snow = mat('#f3ebd8');
  const goldLight = glow('#ffd496', 1.40);
  const faceY = 2.04;
  const faceWidth = 4.68;
  const faceHeight = 2.74;

  for (const sign of [-1, 1]) {
    const x = sign * 2.49;
    box(root, .23, 3.49, .25, x, 1.735, -.085, oak);
    box(root, .32, .14, .41, x, .12, -.07, darkWood);
    box(root, .41, .096, .60, x, .033, -.07, warmWood);
    box(root, .10, .72, .085, x, .69, .08, warmWood).rotation.z = -sign * .45;
    for (const y of [.74, 2.98]) {
      sphere(root, .066, x, y, .085, brass, 1, 1, .36);
    }
    sphere(root, .14, x, 3.44, -.08, brass, 1, .70, 1);
    markSnow(sphere(root, .15, x, 3.52, -.08, snow, 1, .34, 1));
    box(root, .14, .12, .24, sign * 2.46, 3.27, .29, darkWood);
    sphere(root, .083, sign * 2.46, 3.22, .39, goldLight);
    halo(root, sign * 2.46, 3.22, .42, '#ffbc70', .55, .31);
  }
  box(root, 5.04, 3.04, .30, 0, faceY, -.045, darkWood);
  for (const side of [-1, 1]) {
    box(root, 5.10, .143, .36, 0, faceY + side * 1.46, 0, warmWood);
    box(root, .153, 2.86, .35, side * 2.43, faceY, 0, oak);
    box(root, 4.77, .026, .016, 0, faceY + side * 1.404, .153, brass);
    box(root, .026, 2.81, .016, side * 2.38, faceY, .153, brass);
    const roof = box(root, 5.42, .113, .43, 0, 3.60, side * .193 - .055, oak);
    roof.rotation.x = side * .26;
    const cap = markSnow(box(root, 5.36, .077, .425, 0, 3.675, side * .194 - .055, snow));
    cap.rotation.x = roof.rotation.x;
  }
  const ribbon = wreath(root, 0, 3.62, .28, .235);
  ribbon.rotation.z = -.12;
  markSnow(sphere(root, .35, 0, 3.70, -.09, snow, 3.8, .22, .48));

  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 750;
  const draw = canvas.getContext('2d');
  const accessibleFeed = document.querySelector('#wish-feed-accessible');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  mesh(root, new THREE.PlaneGeometry(faceWidth, faceHeight), new THREE.MeshBasicMaterial({
    map: texture,
    toneMapped: false,
    fog: false,
  }), 0, faceY, .127);

  function linesFor(text, maxWidth) {
    const lines = [];
    let line = '';
    for (const char of text) {
      if (line && draw.measureText(line + char).width > maxWidth) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
    if (line) lines.push(line);
    return lines;
  }

  let lastPaint = '';
  function display(wishes, status = 'ready') {
    const sign = status + ':' + wishes.map(wish => wish.id).join(',');
    if (lastPaint === sign) return;
    lastPaint = sign;
    const panel = draw.createLinearGradient(0, 0, 1280, 750);
    panel.addColorStop(0, '#283e35');
    panel.addColorStop(1, '#162820');
    draw.fillStyle = panel;
    draw.fillRect(0, 0, 1280, 750);
    draw.strokeStyle = '#a18455';
    draw.lineWidth = 2;
    draw.strokeRect(23, 21, 1234, 708);

    draw.fillStyle = '#f7d49a';
    draw.beginPath();
    draw.moveTo(68, 48);
    draw.lineTo(77, 65);
    draw.lineTo(94, 74);
    draw.lineTo(77, 83);
    draw.lineTo(68, 100);
    draw.lineTo(59, 83);
    draw.lineTo(42, 74);
    draw.lineTo(59, 65);
    draw.closePath();
    draw.fill();

    draw.font = '700 63px ' + TEXT_FONT;
    draw.fillText('祝福墙', 117, 94);
    draw.lineWidth = 1.8;
    draw.strokeStyle = '#927448';
    draw.beginPath();
    draw.moveTo(52, 129);
    draw.lineTo(1228, 129);
    draw.stroke();

    if (!wishes.length) {
      const message = status === 'loading' ? '正在读取祝福…' :
        status === 'error' ? '暂时无法读取祝福' : '在这里留下第一句祝福';
      draw.textAlign = 'center';
      draw.fillStyle = '#f1e7d3';
      draw.font = '600 48px ' + TEXT_FONT;
      draw.fillText(message, 640, 422);
      draw.textAlign = 'left';
    }

    const accessibleItems = [];
    wishes.forEach((wish, index) => {
      const rowY = 155 + index * 184;
      draw.fillStyle = index % 2 ? '#304638' : '#23392e';
      draw.fillRect(52, rowY, 1176, 172);
      draw.fillStyle = '#af8c56';
      draw.fillRect(52, rowY + 17, 3, 128);
      draw.fillStyle = '#f1cc91';
      draw.font = '600 41px ' + TEXT_FONT;
      draw.fillText('ID  ' + wish.visitorId, 77, rowY + 39, 1106);
      draw.fillStyle = '#fff3df';
      draw.font = '500 46px ' + TEXT_FONT;
      let lines = linesFor(wish.message, 1128);
      if (lines.length > 3) {
        draw.font = '500 42px ' + TEXT_FONT;
        lines = linesFor(wish.message, 1128);
      }
      lines.forEach((line, lineIndex) => draw.fillText(line, 77, rowY + 83 + lineIndex * 42));
      const item = document.createElement('li');
      item.textContent = 'ID ' + wish.visitorId + '：' + wish.message;
      accessibleItems.push(item);
    });
    accessibleFeed.replaceChildren(...accessibleItems);
    texture.needsUpdate = true;
  }
  display([], 'loading');

  obstacle(root.position.x, root.position.z, 5.18, .58, root.rotation.y);
  interactive(root, '祝福墙 · 写下祝福', openComposer);

  const direction = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
  const wallFocus = new THREE.Vector3(root.position.x, faceY + .10, root.position.z);
  function frame(aspect, position, target) {
    const fov = aspect < .75 ? 65 : 44;
    const distance = Math.max(6.6, 2.88 / (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect));
    position.copy(wallFocus).addScaledVector(direction, distance);
    position.y += .89;
    target.copy(wallFocus);
  }

  return { display, frame };
}
