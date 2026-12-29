import { useEffect, useRef } from 'react';

// Orthographic sphere with a recessed pupil and radial bands of reflective points.
export function EyeVisualization3D() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const R = 560;
    ctx.translate(600, 600);
    let seed = 345;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const points: {
      x: number;
      y: number;
      z: number;
      size: number;
      shine: number;
    }[] = [];
    const colors = Array.from(
      { length: 64 },
      (_, i) =>
        'rgb(' +
        Math.round(2 + 195 * (i / 63) ** 3) +
        ',' +
        (44 + i * 3.34) +
        ',' +
        (41 + i * 2.93) +
        ')',
    );
    for (let j = 0; j < 560; j++) {
      const a = (j * Math.PI) / 280;
      const intensity = 0.25 + random() * 0.75;
      const phase = random() * 5;
      for (let i = 0; i < 100; i++) {
        const t = i / 99;
        const angle =
          a +
          0.009 * Math.sin(14 * t + phase) +
          0.014 * Math.sin(a * 20 + 7 * t);
        const polar =
          0.275 + t * 1.31 + 0.012 * Math.sin(a * 31) * Math.sin(t * 3.14);
        const r = R * Math.sin(polar);
        const light =
          0.55 +
          0.24 * Math.sin(a * 17 + 5 * t) +
          0.19 * Math.sin(a * 39 - 3 * t);
        points.push({
          x: r * Math.cos(angle),
          y: r * Math.sin(angle),
          z: R * Math.cos(polar),
          size: 1.05 + (2.1 * r) / R,
          shine:
            (0.22 + light * intensity) *
            (0.6 + random() * 0.7) *
            (0.5 +
              0.52 * Math.sin(4 * t) +
              0.42 * Math.exp(-((t - 0.08) ** 2) * 900) +
              0.16 * Math.sin(t * 62 + phase)),
        });
      }
    }
    let yaw = -0.105,
      pitch = 0.04;
    function draw() {
      const c = Math.cos(yaw),
        s = Math.sin(yaw),
        u = Math.cos(pitch),
        v = Math.sin(pitch);
      ctx.clearRect(-600, -600, 1200, 1200);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#011513';
      ctx.fillRect(-R, -R, 2 * R, 2 * R);
      for (const p of points) {
        const x = c * p.x + s * p.z,
          depth = c * p.z - s * p.x;
        const y = u * p.y - v * depth,
          z = (u * depth + v * p.y) / R;
        if (z < 0) continue;
        const light = Math.max(0, 0.42 * z - (0.45 * x) / R - (0.65 * y) / R);
        ctx.fillStyle =
          colors[
            Math.max(0, Math.min(63, Math.floor(p.shine * (31 + 44 * light))))
          ];
        const d = p.size * (0.62 + 0.38 * z);
        ctx.fillRect(x - d, y - d, d * 2, d * 2);
      }
      const pupilX = R * s * 0.963,
        pupilY = -R * v * c * 0.963;
      ctx.beginPath();
      ctx.ellipse(
        pupilX,
        pupilY,
        154 * c * u,
        154,
        Math.atan2(pupilY, pupilX),
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = '#000e0e';
      ctx.fill();
      ctx.strokeStyle = '#56edc088';
      ctx.lineWidth = 2;
      ctx.stroke();
      const rim = ctx.createRadialGradient(0, 0, 355, 0, 0, R);
      rim.addColorStop(0, '#00171000');
      rim.addColorStop(0.92, '#00171080');
      rim.addColorStop(1, '#73ffe080');
      ctx.fillStyle = rim;
      ctx.fillRect(-R, -R, 2 * R, 2 * R);
      const glint = ctx.createRadialGradient(-210, -285, 0, -210, -285, 368);
      glint.addColorStop(0, '#bdfff635');
      glint.addColorStop(1, '#53f5e000');
      ctx.fillStyle = glint;
      ctx.fillRect(-R, -R, 2 * R, 2 * R);
      ctx.restore();
    }
    let frame = 0;
    function turn(x: number, y: number) {
      yaw = Math.min(0.78, Math.max(-0.78, x));
      pitch = Math.min(0.78, Math.max(-0.78, y));
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    }
    let startX = 0,
      startY = 0;
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      startX = e.clientX - (yaw * canvas.clientWidth) / 3;
      startY = e.clientY + (pitch * canvas.clientWidth) / 3;
    };
    canvas.onpointermove = (e) => {
      if (canvas.hasPointerCapture(e.pointerId))
        turn(
          ((e.clientX - startX) * 3) / canvas.clientWidth,
          ((startY - e.clientY) * 3) / canvas.clientWidth,
        );
    };
    canvas.ondblclick = () => turn(0, 0);
    canvas.onkeydown = (e) => {
      if (e.key.startsWith('Arrow') || e.key === 'Home') {
        e.preventDefault();
        if (e.key === 'Home') turn(0, 0);
        else
          turn(
            yaw +
              (e.key === 'ArrowRight' ? 0.1 : e.key === 'ArrowLeft' ? -0.1 : 0),
            pitch +
              (e.key === 'ArrowUp' ? 0.1 : e.key === 'ArrowDown' ? -0.1 : 0),
          );
      }
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      ctx.resetTransform();
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.ondblclick =
        canvas.onkeydown =
          null;
    };
  }, []);
  return (
    <canvas
      tabIndex={0}
      ref={ref}
      width={1200}
      height={1200}
      aria-label="Interactive 3D eye. Drag or use arrow keys to rotate. Double click or press Home to center."
    />
  );
}
