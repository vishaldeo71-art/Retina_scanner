// Cache the tissue and branching fibers. Only the moving light is drawn per frame.
export function createRetinalImpulse() {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 1100;
  const base = surface.getContext('2d')!;
  base.translate(550, 550);
  const tau = 2 * Math.PI;
  let seed = 1997;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function disc(radius: number, stops: [number, string][]) {
    const g = base.createRadialGradient(0, 0, 0, 0, 0, radius);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    base.fillStyle = g;
    base.beginPath();
    base.arc(0, 0, radius, 0, tau);
    base.fill();
  }
  disc(482, [
    [0, '#ffcf88'],
    [0.13, '#a95328'],
    [0.42, '#492033'],
    [0.8, '#271629'],
    [0.96, '#592f29'],
    [0.98, '#e7a778'],
    [0.99, '#624342'],
    [1, '#060e15'],
  ]);
  for (let i = 0; i < 5200; i++) {
    const a = rand() * tau,
      r = rand() * 447;
    base.beginPath();
    base.moveTo(r * Math.cos(a), r * Math.sin(a));
    const end = Math.min(464, r + rand() * 140);
    base.lineTo(end * Math.cos(a + 0.015), end * Math.sin(a + 0.015));
    base.strokeStyle = rand() > 0.45 ? '#ffb25312' : '#1304101a';
    base.lineWidth = rand() * 2.8;
    base.stroke();
  }
  disc(57, [
    [0, '#fffbd5'],
    [0.52, '#ffda88'],
    [0.94, '#cd6032'],
    [1, '#ffc976'],
  ]);
  const fibers: {
    path: Path2D;
    start: number;
    length: number;
    width: number;
  }[] = [];
  // Child branches inherit the signal's distance from the optic disc.
  function grow(
    x: number,
    y: number,
    a: number,
    length: number,
    width: number,
    start: number,
    depth: number,
  ) {
    const path = new Path2D();
    path.moveTo(x, y);
    const bend = (rand() - 0.5) * 0.82;
    const phase = rand() * tau;
    const n = Math.ceil(length / 5);
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        dir =
          a +
          bend * t +
          0.19 * Math.sin(8 * t + phase) +
          0.09 * Math.sin(17 * t);
      x += (Math.cos(dir) * length) / n;
      y += (Math.sin(dir) * length) / n;
      path.lineTo(x, y);
      if (depth > 0 && i === Math.floor(0.57 * n)) {
        grow(
          x,
          y,
          dir + (rand() > 0.5 ? 1 : -1) * (0.44 + rand() * 0.45),
          length * 0.6,
          width * 0.52,
          start + t * length,
          depth - 1,
        );
      }
    }
    fibers.push({ path, start, length, width });
    if (depth > 0) {
      grow(
        x,
        y,
        a + bend + 0.32,
        length * 0.68,
        width * 0.63,
        start + length,
        depth - 1,
      );
      grow(
        x,
        y,
        a + bend - 0.29,
        length * 0.72,
        width * 0.68,
        start + length,
        depth - 1,
      );
    }
  }
  for (let i = 0; i < 11; i++)
    grow(
      0,
      0,
      (tau * (i + 0.13 * rand())) / 11,
      149 + rand() * 31,
      5 + rand() * 3,
      0,
      3,
    );
  base.lineCap = 'round';
  for (const f of fibers) {
    base.lineWidth = f.width + 2;
    base.strokeStyle = '#210c1dcb';
    base.stroke(f.path);
    base.lineWidth = f.width;
    base.strokeStyle = '#b55f42a8';
    base.stroke(f.path);
  }
  return (
    ctx: CanvasRenderingContext2D,
    phase: number,
    alpha: number,
    yaw: number,
    pitch: number,
  ) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.rotate(yaw * 0.45);
    ctx.scale(Math.cos(yaw * 0.55), Math.cos(pitch * 0.6));
    ctx.drawImage(surface, -550, -550);
    ctx.beginPath();
    ctx.arc(0, 0, 466, 0, tau);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const head = phase * 530;
    for (const f of fibers) {
      const distance = head - f.start;
      if (distance < 0 || distance > f.length + 182) continue;
      // A hot tip and overlapping, successively dimmer afterglows.
      for (const [trail, weight, color] of [
        [178, 3.5, '#ff561119'],
        [107, 1.8, '#ff751f64'],
        [65, 1, '#ffbb57'],
        [23, 0.66, '#fff8da'],
      ] as const) {
        if (distance > f.length + trail) continue;
        ctx.setLineDash([trail, 1000]);
        ctx.lineDashOffset = trail - distance;
        ctx.strokeStyle = color;
        ctx.lineWidth = weight * (f.width + 1.6);
        ctx.stroke(f.path);
      }
    }
    const light = ctx.createRadialGradient(0, 0, 1, 0, 0, 120);
    light.addColorStop(0, '#ffebae');
    light.addColorStop(1, '#ff730000');
    ctx.fillStyle = light;
    ctx.fillRect(-120, -120, 240, 240);
    ctx.restore();
  };
}
