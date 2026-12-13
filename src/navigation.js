export function createNavigation(THREE, obstacles) {
  const cell = .60;
  const extent = 23.4;
  const width = Math.round(extent * 2 / cell) + 1;
  const total = width * width;
  const blocked = new Uint8Array(total);
  const colliders = obstacles.map(obstacle => ({
    ...obstacle,
    cos: Math.cos(obstacle.rotation),
    sin: Math.sin(obstacle.rotation),
  }));

  function canWalk(x, z, clearance = .24) {
    if (Math.max(Math.abs(x), Math.abs(z)) > 22.1 || Math.hypot(x, z) > 25.6) return false;
    return colliders.every(({ x: cx, z: cz, width: w, depth: d, cos, sin }) => {
      const dx = x - cx;
      const dz = z - cz;
      if (d === undefined) return dx * dx + dz * dz > (w + clearance) ** 2;
      const localX = Math.abs(dx * cos - dz * sin);
      const localZ = Math.abs(dx * sin + dz * cos);
      return localX > w / 2 + clearance || localZ > d / 2 + clearance;
    });
  }

  function indexToPoint(index) {
    return new THREE.Vector3((index % width) * cell - extent, 0, Math.floor(index / width) * cell - extent);
  }

  for (let index = 0; index < total; index += 1) {
    const point = indexToPoint(index);
    blocked[index] = canWalk(point.x, point.z, .3) ? 0 : 1;
  }

  function nearest(x, z) {
    const col = THREE.MathUtils.clamp(Math.round((x + extent) / cell), 0, width - 1);
    const row = THREE.MathUtils.clamp(Math.round((z + extent) / cell), 0, width - 1);
    let best = -1;
    let bestSquare = Infinity;
    for (let offsetZ = -11; offsetZ <= 11; offsetZ += 1) {
      const testRow = row + offsetZ;
      if (testRow < 0 || testRow >= width) continue;
      for (let offsetX = -11; offsetX <= 11; offsetX += 1) {
        const testColumn = col + offsetX;
        if (testColumn < 0 || testColumn >= width) continue;
        const distanceSquared = (testColumn * cell - extent - x) ** 2 + (testRow * cell - extent - z) ** 2;
        const index = testRow * width + testColumn;
        if (!blocked[index] && distanceSquared < bestSquare) {
          best = index;
          bestSquare = distanceSquared;
        }
      }
    }
    return best;
  }

  function typicalSegment(a, b) {
    const steps = Math.max(1, Math.ceil(a.distanceTo(b) / .22));
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const x = THREE.MathUtils.lerp(a.x, b.x, t);
      const z = THREE.MathUtils.lerp(a.z, b.z, t);
      if (!canWalk(x, z, .29)) return false;
    }
    return true;
  }

  function findPath(from, target) {
    const start = nearest(from.x, from.z);
    const goal = nearest(target.x, target.z);
    if (start < 0 || goal < 0) return [];
    const correctedTarget = canWalk(target.x, target.z, .31) ? target : indexToPoint(goal);
    if (typicalSegment(from, correctedTarget)) return [correctedTarget.clone()];

    const open = new Set([start]);
    const previous = new Int32Array(total).fill(-1);
    const walked = new Float32Array(total).fill(Infinity);
    const scores = new Float32Array(total).fill(Infinity);
    const goalColumn = goal % width;
    const goalRow = Math.floor(goal / width);
    const offsets = [-1, 0, 1];
    walked[start] = 0;
    scores[start] = 0;

    while (open.size) {
      let current = -1;
      for (const index of open) {
        if (current === -1 || scores[index] < scores[current]) current = index;
      }
      if (current === goal) {
        const nodes = [correctedTarget.clone()];
        for (let index = current; index !== -1; index = previous[index]) nodes.unshift(indexToPoint(index));
        const result = [];
        let point = from;
        for (let index = 0; index < nodes.length; index += 1) {
          while (index + 1 < nodes.length && typicalSegment(point, nodes[index + 1])) index += 1;
          point = nodes[index];
          if (result.length || point.distanceTo(from) > .04) result.push(point);
        }
        return result;
      }

      open.delete(current);
      const col = current % width;
      const row = Math.floor(current / width);
      for (const dz of offsets) {
        for (const dx of offsets) {
          const c = col + dx;
          const r = row + dz;
          if ((!dx && !dz) || c < 0 || c >= width || r < 0 || r >= width) continue;
          const index = r * width + c;
          if (blocked[index] || (dx && dz && (blocked[current + dx] || blocked[current + dz * width]))) continue;
          const cost = walked[current] + (dx && dz ? Math.SQRT2 : 1);
          if (cost >= walked[index]) continue;
          previous[index] = current;
          walked[index] = cost;
          const x = Math.abs(goalColumn - c);
          const z = Math.abs(goalRow - r);
          scores[index] = cost + Math.abs(x - z) + Math.min(x, z) * Math.SQRT2;
          open.add(index);
        }
      }
    }
    return [];
  }

  return { canWalk, findPath };
}
