import { createRetinalImpulse } from './retinalImpulse';
import { useEffect, type RefObject } from 'react';

type Vec = [number, number, number];
type Props = {
  story: RefObject<HTMLElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  onChapter: (i: number) => void;
};
const tau = Math.PI * 2;
function smooth(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function ring(angle: number, r: number, z: number): Vec {
  return [Math.cos(angle) * r, Math.sin(angle) * r, z];
}

// Alternating stops are full-screen, text-free camera moves. The same
// keyframes run in reverse when the visitor scrolls back up.
const shots = [
  // horizontal %, vertical %, magnification, roll, color shift, phone Y
  [71, 51, 1, 0, 0, 68],
  [50, 48, 3.35, -29, 24, 50],
  [29, 51, 0.965, 0, 43, 31],
  [50, 54, 1.42, 0, 0, 50],
  [50, 51, 0.92, 0, 0, 50],
  [51, 48, 1.67, -36, 65, 50],
  [70, 51, 1.04, 0, 88, 68],
  [50, 50, 1.34, 8, 0, 50],
  [28, 51, 1.01, 0, 187, 31],
];
function impulseAmount(p: number) {
  return smooth(0.805, 0.853, p) - smooth(0.897, 0.945, p);
}

function camera(host: HTMLElement, p: number) {
  const frame = p * 8,
    index = Math.min(7, Math.floor(frame)),
    t = smooth(
      index % 2 === 0 ? 0.18 : 0,
      index % 2 === 0 ? 1 : 0.82,
      frame - index,
    );
  const [x, y, size, roll, hue, phoneY] = shots[index].map(
    (v, i) => v + (shots[index + 1][i] - v) * t,
  );
  const distance = Math.abs(p * 4 - Math.round(p * 4));
  const cover = 1 - smooth(0.1, 0.36, distance);
  const night = smooth(0.265, 0.36, p) - smooth(0.57, 0.68, p);
  const sweep = smooth(0.32, 0.37, p) - smooth(0.54, 0.6, p);
  const set = (key: string, value: number, unit = '') =>
    host.style.setProperty('--' + key, value + unit);
  set('eye-x', x, '%');
  set('eye-y', y, '%');
  set('eye-phone', phoneY, '%');
  set('zoom', size);
  set('roll', roll, 'deg');
  set('tint', hue * (1 - impulseAmount(p)), 'deg');
  set('copy', cover);
  set('lead', 1 - smooth(0.055, 0.3, distance));
  set('travel', 1 - cover);
  set('night', Math.max(night, impulseAmount(p) * 0.91));
  set('scan', sweep);
  set('field', smooth(0.05, 0.22, p));
  set('pulse', smooth(0.2, 0.49, distance));
  // The sheet follows the projected scan line, including the camera zoom.

  set(
    'beam-offset',
    ((2.35 * smooth(0.36, 0.64, p) - 1.175) * 456 * size) / 1400,
  );

  set('spin', p * 450, 'deg');
  const copy = host.querySelector<HTMLElement>('.copy');
  if (copy) copy.inert = cover < 0.05;
}

export function EyeVisualization3D({ story, canvasRef, onChapter }: Props) {
  useEffect(() => {
    const host = story.current!,
      canvas = canvasRef.current!,
      ctx = canvas.getContext('2d')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let seed = 345;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // Cache the radial fibers once. Each sample retains its own depth during rotation.
    const fibers: {
      x: number;
      y: number;
      z: number;
      shine: number;
      size: number;
    }[] = [];
    for (let k = 0; k < 440; k++) {
      const a = (k * tau) / 440,
        intensity = 0.25 + rand() * 0.75,
        phase = rand() * 5;
      for (let i = 0; i < 78; i++) {
        const t = i / 77,
          angle =
            a +
            0.009 * Math.sin(14 * t + phase) +
            0.014 * Math.sin(a * 20 + 7 * t);
        const polar =
          0.275 + t * 1.3 + 0.012 * Math.sin(a * 31) * Math.sin(t * Math.PI);
        const r = Math.sin(polar);
        const light =
          0.55 +
          0.24 * Math.sin(a * 17 + 5 * t) +
          0.19 * Math.sin(a * 39 - 3 * t);
        fibers.push({
          x: r * Math.cos(angle),
          y: r * Math.sin(angle),
          z: Math.cos(polar),
          size: 0.003 + 0.004 * r,
          shine:
            (0.22 + light * intensity) *
            (0.6 + rand() * 0.7) *
            (0.5 +
              0.52 * Math.sin(4 * t) +
              0.42 * Math.exp(-((t - 0.08) ** 2) * 900) +
              0.16 * Math.sin(t * 62 + phase)),
        });
      }
    }
    const dust = Array.from({ length: 340 }, () => [
      rand() * 1400 - 700,
      rand() * 1100 - 550,
      rand(),
    ]);
    const palette = Array.from(
      { length: 48 },
      (_, i) =>
        'rgb(' +
        Math.round(2 + 195 * (i / 47) ** 3) +
        ',' +
        (44 + i * 4.47) +
        ',' +
        (41 + i * 3.93) +
        ')',
    );
    let progress = 0,
      yaw = 0,
      pitch = 0,
      target = 0,
      frame = 0,
      visible = true,
      previous = -1;
    let impulse: ReturnType<typeof createRetinalImpulse> | undefined;
    let lastCamera = -1;
    function draw(time: number) {
      const p = progress,
        blue = smooth(0.31, 0.63, p) - smooth(0.81, 0.98, p),
        open = smooth(0.55, 0.74, p) - smooth(0.81, 0.98, p);
      const scan = smooth(0.34, 0.39, p) - smooth(0.57, 0.615, p);
      const line = 2.35 * smooth(0.36, 0.64, p) - 1.175;
      const idle = reduced.matches ? 0 : Math.sin(time * 0.00065);
      const R =
        430 +
        64 * smooth(0.01, 0.26, p) -
        38 * smooth(0.26, 0.43, p) -
        174 * open +
        idle * 4;
      const a =
        yaw - 0.095 - 0.32 * Math.sin(p * tau * 2) - 1.04 * open + 0.035 * idle;
      const b = pitch + 0.05 + 0.16 * Math.sin(p * tau * 2) + 0.08 * open;
      const c = Math.cos(a),
        s = Math.sin(a),
        u = Math.cos(b),
        v = Math.sin(b);
      const shift = -0.33 * open;
      function project([x, y, z]: Vec): Vec {
        z += shift;
        const depth = c * z - s * x;
        return [
          (c * x + s * z) * R,
          (u * y - v * depth) * R,
          u * depth + v * y,
        ];
      }
      ctx.setTransform(1, 0, 0, 1, 700, 550);
      ctx.clearRect(-700, -550, 1400, 1100);
      host.style.setProperty('--progress', String(p));
      if (lastCamera !== p) {
        camera(host, p);
        lastCamera = p;
      }
      function path(vertices: Vec[], color: string, width = 1) {
        ctx.beginPath();
        vertices.forEach(([x, y], i) =>
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y),
        );
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      }
      function curve(fn: (t: number) => Vec, color: string, width = 1, n = 70) {
        const pts: Vec[] = [];
        for (let i = 0; i <= n; i++) pts.push(project(fn(i / n)));
        path(pts, color, width);
      }
      function halo(x: number, y: number, r: number, color: string) {
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      for (const [x, y, d] of dust) {
        ctx.fillStyle = 'rgba(171,255,239,' + (0.12 + d * 0.45) + ')';
        ctx.fillRect(
          x + d * idle * 8,
          y + d * (p - 0.5) * 180,
          1 + d * 2,
          1 + d * 2,
        );
      }
      const strength = impulseAmount(p);
      const phase = (time / 1900 + (p - 0.805) * 5) % 1;
      if (strength > 0) impulse ??= createRetinalImpulse();
      if (strength === 1) {
        impulse?.(ctx, phase, 1, yaw, pitch);
        return;
      }
      const [cx, cy] = project([0, 0, 0]);
      halo(cx, cy, R * 1.29, '#000e14');
      ctx.globalAlpha = 1 - open;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, tau);
      ctx.fillStyle = '#011614';
      ctx.fill();
      ctx.globalAlpha = 1;
      // Latitude and longitude curves on each optical surface.
      function mesh(
        point: (angle: number, t: number) => Vec,
        color: string,
        steps: number,
      ) {
        for (let i = 1; i <= steps; i++)
          curve((t) => point(t * tau, i / steps), color, i === steps ? 3 : 1.2);
        for (let i = 0; i < steps * 2; i++)
          curve((t) => point((i * tau) / (steps * 2), t), color, 1, 28);
      }
      if (blue > 0 || Math.abs(a) > 0.22) {
        ctx.globalAlpha = Math.min(1, blue + 0.24);
        mesh(
          (theta, t) => ring(theta, Math.sin(t * 1.64), -Math.cos(t * 1.64)),
          '#4cdac399',
          22,
        );
        ctx.globalAlpha = 1;
      }
      // Retina, branching vessels and optic nerve on the posterior hemisphere.
      if (open > 0) {
        ctx.globalAlpha = open;
        for (let k = 0; k < 12; k++) {
          const angle = (k * tau) / 12;
          function vessel(t: number, offset = 0) {
            const phi = t * 1.46;
            return ring(
              angle + 0.19 * Math.sin(7 * t + k) + offset,
              0.98 * Math.sin(phi),
              -0.98 * Math.cos(phi),
            );
          }
          curve((t) => vessel(t), '#82ffe1', 3);
          for (let j = 1; j < 5; j++)
            curve(
              (t) => vessel(j * 0.15 + t * 0.29, (j % 2 ? 1 : -1) * t * 0.24),
              '#5df7da',
              1.6,
              18,
            );
        }
        for (let j = 0; j < 22; j++)
          curve(
            (t) =>
              ring(
                (j * tau) / 22,
                0.1 + 0.025 * Math.sin(t * 5),
                -1 - t * 0.56,
              ),
            '#79e7cc99',
            2,
          );
        mesh(
          (theta, t) =>
            ring(
              theta,
              0.42 * Math.sin(t * Math.PI),
              0.54 + 0.18 * Math.cos(t * Math.PI),
            ),
          '#82eaff88',
          18,
        );
        ctx.globalAlpha = 1;
      }
      const scale = 1 - 0.38 * open,
        depthScale = 1 - 0.89 * open,
        zOffset = 1.07 * open;
      // Batch points by brightness to avoid thousands of canvas state changes.
      const bins = Array.from({ length: 48 }, () => new Path2D());
      for (const f of fibers) {
        const x = f.x * scale,
          y = f.y * scale,
          z = f.z * depthScale + zOffset + shift;
        const depth = c * z - s * x;
        const X = c * x + s * z,
          Y = u * y - v * depth,
          Z = u * depth + v * y;
        if (Z < shift * c * u && open < 0.05) continue;
        const swept =
          smooth(Y - 0.05, Y + 0.05, line) * (1 - smooth(0.58, 0.7, p));
        const light = Math.max(0, 0.42 * Z - 0.45 * X - 0.65 * Y);
        const intensity = f.shine * (24 + 33 * light) * (1 - 0.82 * swept);
        const d = R * f.size * (0.74 + 0.26 * Math.abs(Z));
        bins[Math.max(0, Math.min(47, Math.floor(intensity)))].rect(
          X * R - d,
          Y * R - d,
          d * 2,
          d * 2,
        );
      }
      bins.forEach((bin, i) => {
        ctx.fillStyle = palette[i];
        ctx.fill(bin);
      });
      const pupil = 0.273 * scale,
        front = 0.963 * depthScale + zOffset;
      ctx.beginPath();
      for (let i = 0; i <= 96; i++) {
        const [x, y] = project(ring((i * tau) / 96, pupil, front));
        ctx.lineTo(x, y);
      }
      ctx.fillStyle = '#00100ff5';
      ctx.fill();
      ctx.strokeStyle = '#83ffdfbf';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (blue > 0 || scan > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-700, -550, 1400, Math.max(0, 550 + line * R));
        ctx.clip();
        ctx.globalAlpha = Math.max(scan, blue);
        mesh(
          (theta, t) => {
            const phi = 0.275 + 1.3 * t;
            return ring(
              theta,
              scale * Math.sin(phi),
              zOffset + depthScale * Math.cos(phi),
            );
          },
          '#74faffbb',
          22,
        );
        ctx.restore();
      }
      if (open > 0) {
        ctx.globalAlpha = open;
        mesh(
          (theta, t) =>
            ring(
              theta,
              0.685 * Math.sin(t * 1.46),
              1.61 + 0.36 * Math.cos(t * 1.46),
            ),
          '#bafff6a8',
          18,
        );
        ctx.globalAlpha = 1;
      }
      halo(cx - R * 0.34, cy - R * 0.52, R * 0.55, '#9effef30');
      if (scan > 0) {
        // The scan plane is fixed to the camera so rotation never hides the sweep.
        ctx.save();
        ctx.globalAlpha = scan;
        function grid(x: number, z: number): Vec {
          return [
            x * R * (1 + z * 0.1),
            line * R + R * (z * 0.22 + x * 0.035),
            z,
          ];
        }
        const corners = [
          grid(-1.16, -1),
          grid(1.16, -1),
          grid(1.16, 1),
          grid(-1.16, 1),
          grid(-1.16, -1),
        ];
        ctx.shadowColor = '#00ffef';
        ctx.shadowBlur = 14;
        path(corners, '#69fffe', 3);
        ctx.fillStyle = '#00efef25';
        ctx.fill();
        for (let j = -16; j <= 16; j++) {
          path(
            [grid((j / 16) * 1.16, -1), grid((j / 16) * 1.16, 1)],
            '#48ffffaa',
            1.5,
          );
          if (j % 2 === 0)
            path([grid(-1.16, j / 16), grid(1.16, j / 16)], '#70ffedb0', 1.4);
        }
        const y = line * R;
        const glow = ctx.createLinearGradient(0, y - 75, 0, y + 25);
        glow.addColorStop(0, '#00ffef00');
        glow.addColorStop(0.75, '#00ffef77');
        glow.addColorStop(1, '#00ffef00');
        ctx.fillStyle = glow;
        ctx.fillRect(-R, y - 75, 2 * R, 100);
        path(
          [
            [-R * 1.13, y, 0],
            [R * 1.13, y, 0],
          ],
          '#edffff',
          5,
        );
        ctx.restore();
      }

      if (open > 0.52) {
        const labels: [string, Vec, number, number][] = [
          ['Cornea', [0, -0.4, 1.9], -480, -337],
          ['Iris', [0, 0.48, 1.13], -383, 324],
          ['Lens', [0, -0.38, 0.54], -71, -394],
          ['Retina', [0, -0.65, -0.74], 416, -345],
          ['Optic nerve', [0, 0.04, -1.41], 410, 306],
        ];
        const mobile = canvas.clientWidth < 550;
        const font = mobile ? 36 : 24;
        labels.forEach(([label, point, x, y], i) => {
          ctx.globalAlpha = smooth(0.52 + i * 0.065, 0.74 + i * 0.065, open);
          const pin = project(point);
          ctx.font = '500 ' + font + 'px Inter, sans-serif';
          const w = ctx.measureText(label).width + 50;
          path([pin, [pin[0], y * 0.77, 0], [x, y, 0]], '#92ffeb', 2);
          ctx.beginPath();
          ctx.arc(pin[0], pin[1], 7, 0, tau);
          ctx.fillStyle = '#cefff5';
          ctx.fill();
          ctx.beginPath();
          ctx.roundRect(x - w / 2, y - font * 0.95, w, font * 1.9, 12);
          ctx.fillStyle = '#042925f5';
          ctx.fill();
          ctx.strokeStyle = '#72edcdcc';
          ctx.stroke();
          ctx.fillStyle = '#e2fff7';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, x, y);
        });
        ctx.globalAlpha = 1;
      }
      if (strength > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.globalAlpha = strength;
        ctx.fillStyle = '#000';
        ctx.fillRect(-700, -550, 1400, 1100);
        ctx.restore();
        impulse?.(ctx, phase, strength, yaw, pitch);
      }
    }
    let last = -100;
    function tick(time: number) {
      frame = 0;
      const moving = Math.abs(target - progress) > 0.0002;
      if (moving || time - last > 65 || reduced.matches) {
        progress =
          reduced.matches || !moving
            ? target
            : progress +
              (target - progress) *
                (1 - Math.exp(-Math.min(65, time - last) / 80));
        const chapter = Math.round(progress * 4);
        if (chapter !== previous) {
          previous = chapter;
          onChapter(chapter);
        }
        draw(time);
        last = time;
      }
      if (visible && !reduced.matches) frame = requestAnimationFrame(tick);
    }
    function request() {
      last = -100;
      if (!frame) frame = requestAnimationFrame(tick);
    }
    function scroll() {
      const raw = Math.max(
        0,
        Math.min(
          1,
          -host.getBoundingClientRect().top /
            Math.max(
              1,
              host.offsetHeight - host.firstElementChild!.clientHeight,
            ),
        ),
      );
      target = reduced.matches ? Math.round(raw * 4) / 4 : raw;
      if (!frame) request();
    }
    function reset() {
      yaw = pitch = 0;
      request();
    }
    let startX = 0,
      startY = 0;
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      startX = e.clientX - (yaw * canvas.clientWidth) / 4;
      startY = e.clientY + (pitch * canvas.clientWidth) / 4;
    };
    canvas.onpointermove = (e) => {
      if (!canvas.hasPointerCapture(e.pointerId)) return;
      yaw = Math.max(
        -0.93,
        Math.min(0.93, ((e.clientX - startX) * 4) / canvas.clientWidth),
      );
      pitch = Math.max(
        -0.85,
        Math.min(0.85, ((startY - e.clientY) * 4) / canvas.clientWidth),
      );
      request();
    };
    canvas.ondblclick = reset;
    canvas.onkeydown = (e) => {
      if (e.key === 'Home') {
        e.preventDefault();
        reset();
      }
      if (!e.key.startsWith('Arrow')) return;
      e.preventDefault();
      yaw = Math.max(
        -0.93,
        Math.min(
          0.93,
          yaw +
            (e.key === 'ArrowRight' ? 0.12 : e.key === 'ArrowLeft' ? -0.12 : 0),
        ),
      );
      pitch = Math.max(
        -0.85,
        Math.min(
          0.85,
          pitch +
            (e.key === 'ArrowUp' ? 0.12 : e.key === 'ArrowDown' ? -0.12 : 0),
        ),
      );
      request();
    };
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) scroll();
    });
    watcher.observe(canvas);
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('resize', scroll);
    reduced.addEventListener('change', scroll);
    canvas.addEventListener('resetview', reset);
    scroll();
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('resize', scroll);
      reduced.removeEventListener('change', scroll);
      canvas.removeEventListener('resetview', reset);
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.ondblclick =
        canvas.onkeydown =
          null;
    };
  }, [story, canvasRef, onChapter]);
  return (
    <canvas
      ref={canvasRef}
      width={1400}
      height={1100}
      tabIndex={0}
      aria-label="Interactive eye. Drag or use arrow keys to rotate. Home resets rotation. Scroll to separate the cornea, iris, lens, retina and optic nerve."
    />
  );
}
