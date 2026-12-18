import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Eye, ScanLine } from 'lucide-react';

function createIrisTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = 256;
    const cy = 256;
    ctx.fillStyle = '#061523';
    ctx.fillRect(0, 0, 512, 512);

    const grad = ctx.createRadialGradient(cx, cy, 42, cx, cy, 240);
    grad.addColorStop(0, '#02060c');
    grad.addColorStop(0.24, '#02060c');
    grad.addColorStop(0.28, '#0b4f6c');
    grad.addColorStop(0.58, '#00d4c8');
    grad.addColorStop(0.84, '#1d4ed8');
    grad.addColorStop(1, '#061224');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 242, 0, Math.PI * 2);
    ctx.fill();

    // Radial iris fibers
    for (let i = 0; i < 220; i++) {
      const angle = (i / 220) * Math.PI * 2;
      const r1 = 68 + (i % 7) * 2;
      const r2 = 218 - (i % 5) * 6;
      ctx.strokeStyle =
        i % 3 === 0 ? 'rgba(0, 212, 200, 0.35)' : 'rgba(79, 140, 255, 0.25)';
      ctx.lineWidth = i % 4 === 0 ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
      ctx.lineTo(
        cx + Math.cos(angle + 0.03) * r2,
        cy + Math.sin(angle + 0.03) * r2
      );
      ctx.stroke();
    }

    // Pupil
    ctx.fillStyle = '#02050a';
    ctx.beginPath();
    ctx.arc(cx, cy, 66, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function createRetinaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#132038';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(0, 212, 200, 0.48)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 28; i++) {
      const y = 60 + i * 14;
      ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y - 24, 340, y + 24, 512, y);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function AnatomicalEye({
  dragRotation,
}: {
  dragRotation: { x: number; y: number };
}) {
  const groupRef = useRef<THREE.Group>(null);
  const scanRingRef = useRef<THREE.Mesh>(null);
  const irisTexture = useMemo(() => createIrisTexture(), []);
  const retinaTexture = useMemo(() => createRetinaTexture(), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      const microX = Math.sin(t * 0.7) * 0.04;
      const microY = Math.cos(t * 0.55) * 0.06;
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        dragRotation.x + microX,
        0.08
      );
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        dragRotation.y + microY,
        0.08
      );
    }
    if (scanRingRef.current) {
      scanRingRef.current.position.y = Math.sin(t * 1.4) * 1.15;
      const scale = 1 + Math.sin(t * 2.8) * 0.025;
      scanRingRef.current.scale.set(scale, scale, 1);
    }
  });

  return (
    <group ref={groupRef}>
      {/* Sclera / Outer Globe */}
      <mesh>
        <sphereGeometry args={[1.42, 48, 48]} />
        <meshStandardMaterial
          map={retinaTexture}
          color="#1b2c48"
          roughness={0.32}
          metalness={0.18}
        />
      </mesh>

      {/* Subtle retinal vessel wireframe shell */}
      <mesh scale={1.015}>
        <sphereGeometry args={[1.42, 28, 28]} />
        <meshBasicMaterial
          color="#00d4c8"
          wireframe
          transparent
          opacity={0.11}
        />
      </mesh>

      {/* Iris Plane */}
      <mesh position={[0, 0, 1.33]}>
        <circleGeometry args={[0.68, 48]} />
        <meshStandardMaterial
          map={irisTexture}
          roughness={0.22}
          metalness={0.1}
          emissive="#003a44"
          emissiveIntensity={0.45}
        />
      </mesh>

      {/* Cornea Glass Dome */}
      <mesh position={[0, 0, 1.12]}>
        <sphereGeometry args={[0.72, 36, 36, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
        <meshPhysicalMaterial
          color="#a5f3fc"
          transparent
          opacity={0.18}
          roughness={0.05}
          metalness={0.05}
          clearcoat={1}
        />
      </mesh>

      {/* Cyan Scanning Ring */}
      <mesh ref={scanRingRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.58, 0.018, 16, 80]} />
        <meshBasicMaterial color="#00d4c8" transparent opacity={0.85} />
      </mesh>

      {/* Equatorial Orbit Ring */}
      <mesh rotation={[0.45, 0.3, 0]}>
        <torusGeometry args={[1.76, 0.009, 12, 80]} />
        <meshBasicMaterial color="#4f8cff" transparent opacity={0.4} />
      </mesh>
    </group>
  );
}

function EyeFallback() {
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center rounded-2xl border border-[var(--border-accent)] bg-[var(--bg-secondary)] p-6 text-center">
      <div className="relative flex h-44 w-44 items-center justify-center rounded-full border border-[#00D4C8]/40 bg-[#0D1524] shadow-[0_0_60px_rgba(0,212,200,0.18)]">
        <div className="flex h-28 w-28 items-center justify-center rounded-full border border-[#4F8CFF]/50 bg-radial from-[#060B14] via-[#0b4f6c] to-[#00D4C8]/40">
          <Eye className="h-10 w-10 text-[#00D4C8]" />
        </div>
        <ScanLine className="absolute -bottom-3 h-6 w-6 animate-pulse text-[#00D4C8]" />
      </div>
      <p className="mt-5 font-mono-tech text-xs text-[var(--text-secondary)]">
        Lightweight 2D Anatomical Preview (WebGL fallback active)
      </p>
    </div>
  );
}

export function EyeVisualization3D() {
  const [webglSupported, setWebglSupported] = useState(true);
  const [dragRotation, setDragRotation] = useState({ x: 0.08, y: -0.22 });
  const isDragging = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      const gl =
        canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) setWebglSupported(false);
    } catch {
      setWebglSupported(false);
    }
  }, []);

  if (!webglSupported) {
    return (
      <div className="h-[360px] w-full sm:h-[420px]">
        <EyeFallback />
      </div>
    );
  }

  return (
    <div
      className="relative h-[360px] w-full cursor-grab active:cursor-grabbing sm:h-[430px]"
      onPointerDown={(e) => {
        isDragging.current = true;
        lastPos.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!isDragging.current) return;
        const dx = e.clientX - lastPos.current.x;
        const dy = e.clientY - lastPos.current.y;
        lastPos.current = { x: e.clientX, y: e.clientY };
        setDragRotation((prev) => ({
          x: Math.max(-0.85, Math.min(0.85, prev.x + dy * 0.006)),
          y: prev.y + dx * 0.006,
        }));
      }}
      onPointerUp={() => {
        isDragging.current = false;
      }}
      onPointerLeave={() => {
        isDragging.current = false;
      }}
      aria-label="Interactive 3D anatomical eye visualization. Drag to rotate."
      role="img"
    >
      <div className="pointer-events-none absolute inset-0 rounded-2xl bg-radial from-[#00D4C8]/12 via-transparent to-transparent" />
      <Canvas camera={{ position: [0, 0, 4.35], fov: 42 }} dpr={[1, 1.5]}>
        <ambientLight intensity={0.65} />
        <pointLight position={[3, 3, 4]} intensity={2.2} color="#00d4c8" />
        <pointLight position={[-3, -2, 3]} intensity={1.4} color="#4f8cff" />
        <AnatomicalEye dragRotation={dragRotation} />
      </Canvas>
      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/85 px-3 py-1 font-mono-tech text-[11px] text-[var(--text-secondary)]">
        <span className="h-2 w-2 rounded-full bg-[#00D4C8]" />
        Drag to rotate 3D ocular model
      </div>
    </div>
  );
}
