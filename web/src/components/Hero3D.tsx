"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/** Ruido determinista barato (sin dependencias). */
function rnd(x: number, y: number, z = 0) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

type Block = { p: [number, number, number]; c: string };

/** Isla flotante + altar + obeliscos. Geometría 100 % original hecha de cubos. */
function buildIsland() {
  const solid: Block[] = [];
  const glow: Block[] = [];
  const R = 7;
  for (let x = -R; x <= R; x++) {
    for (let z = -R; z <= R; z++) {
      const r = Math.hypot(x, z) + (rnd(x, z) - 0.5) * 1.6;
      if (r > R) continue;
      const depth = Math.max(1, Math.round((R - r) * 1.15 + rnd(z, x) * 2));
      for (let y = 0; y > -depth; y--) {
        // Solo bloques visibles: capa superior, borde y punta inferior
        const edge = r > R - 1.8 || y === 0 || y === -depth + 1 || rnd(x, z, y) > 0.55;
        if (!edge) continue;
        const n = rnd(x, y, z);
        if (y < -1 && n > 0.94) glow.push({ p: [x, y, z], c: "#e23bff" });
        else solid.push({ p: [x, y, z], c: y === 0 ? (n > 0.7 ? "#3a2c4d" : "#2c2239") : n > 0.5 ? "#1b1524" : "#140f1c" });
      }
    }
  }
  // Altar escalonado
  for (let s = 0; s < 3; s++) {
    const w = 3 - s;
    for (let x = -w; x <= w; x++)
      for (let z = -w; z <= w; z++) {
        if (s < 2 && Math.abs(x) < w && Math.abs(z) < w) continue;
        solid.push({ p: [x, 1 + s, z], c: s === 2 ? "#4a3a5e" : rnd(x, z, s) > 0.5 ? "#33273f" : "#3b2e4a" });
      }
  }
  glow.push({ p: [0, 4, 0], c: "#ff7bf0" });
  // Obeliscos con brasero
  const posts: [number, number, number][] = [[-5, 0, -3], [5, 0, -3], [-4, 0, 4], [4, 0, 4]];
  posts.forEach(([x, , z], i) => {
    const h = 3 + (i % 2);
    for (let y = 1; y <= h; y++) solid.push({ p: [x, y, z], c: y === h ? "#4a3a5e" : "#241b30" });
    glow.push({ p: [x, h + 1, z], c: "#e23bff" });
  });
  // Lápidas
  ([[-2, 5], [2, 6], [-6, 1], [6, 0], [0, -6]] as [number, number][]).forEach(([x, z]) => {
    solid.push({ p: [x, 1, z], c: "#6b6377" }, { p: [x, 2, z], c: "#7d7489" });
  });
  return { solid, glow, posts };
}

function Blocks({ blocks, emissive = false }: { blocks: Block[]; emissive?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    blocks.forEach((b, i) => {
      m.setPosition(b.p[0], b.p[1], b.p[2]);
      ref.current!.setMatrixAt(i, m);
      ref.current!.setColorAt(i, col.set(b.c));
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true;
  }, [blocks]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, blocks.length]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      {emissive ? <meshBasicMaterial toneMapped={false} /> : <meshStandardMaterial roughness={0.95} flatShading />}
    </instancedMesh>
  );
}

function Embers({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null);
  const { pos, speed } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd(i, 1) - 0.5) * 22;
      pos[i * 3 + 1] = rnd(i, 2) * 18 - 6;
      pos[i * 3 + 2] = (rnd(i, 3) - 0.5) * 16;
      speed[i] = 0.4 + rnd(i, 4) * 1.4;
    }
    return { pos, speed };
  }, [count]);
  useFrame((state, dt) => {
    const a = ref.current!.geometry.attributes.position as THREE.BufferAttribute;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      let y = a.getY(i) + speed[i] * dt;
      if (y > 12) y = -6;
      a.setY(i, y);
      a.setX(i, a.getX(i) + Math.sin(t * 0.8 + i) * 0.004);
    }
    a.needsUpdate = true;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#ff7bf0" size={0.16} sizeAttenuation transparent opacity={0.9}
        blending={THREE.AdditiveBlending} depthWrite={false}
      />
    </points>
  );
}

function Scene({ tilt }: { tilt: React.RefObject<{ x: number; y: number }> }) {
  const { camera, size } = useThree();
  useEffect(() => {
    // En vertical la cámara se aleja para que la isla quepa entera.
    const aspect = size.width / size.height;
    camera.position.set(0, 9, aspect < 1 ? 30 / aspect : 30);
    camera.lookAt(0, 2.5, 0);
  }, [camera, size]);
  const group = useRef<THREE.Group>(null);
  const fire = useRef<THREE.PointLight>(null);
  const bolt = useRef<THREE.DirectionalLight>(null);
  const nextBolt = useRef(2.5);
  const { solid, glow } = useMemo(() => buildIsland(), []);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const g = group.current!;
    // Al bajar por la página la isla gira, se aleja y se hunde
    const sc = Math.min(1.2, window.scrollY / Math.max(1, window.innerHeight));
    g.rotation.y += ((tilt.current.x * 0.45 + t * 0.06 + sc * 1.1) - g.rotation.y) * Math.min(1, dt * 2.5);
    g.rotation.x += (tilt.current.y * 0.12 - g.rotation.x) * Math.min(1, dt * 2.5);
    g.position.y = -5 + Math.sin(t * 0.7) * 0.25 - sc * 7;
    g.position.z = -sc * 14;
    fire.current!.intensity = 60 + Math.sin(t * 9) * 12 + Math.sin(t * 23) * 8;
    // Relámpagos
    if (t > nextBolt.current) {
      bolt.current!.intensity = 9;
      nextBolt.current = t + 3 + rnd(t, 1) * 6;
    }
    bolt.current!.intensity *= Math.pow(0.002, dt);
  });

  return (
    <>
      <fogExp2 attach="fog" args={["#0a0612", 0.018]} />
      <ambientLight intensity={0.9} color="#6a4a9c" />
      <directionalLight position={[-6, 8, 4]} intensity={1.6} color="#b58cff" />
      <directionalLight ref={bolt} position={[4, 12, -6]} intensity={0} color="#f2d9ff" />
      <group ref={group} position={[0, -3.2, 0]}>
        <pointLight ref={fire} position={[0, 5.5, 0]} color="#e23bff" intensity={60} distance={30} decay={2} />
        <Blocks blocks={solid} />
        <Blocks blocks={glow} emissive />
      </group>
      <Embers count={140} />
    </>
  );
}

export default function Hero3D() {
  const wrap = useRef<HTMLDivElement>(null);
  const tilt = useRef({ x: 0, y: 0 });
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      tilt.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      tilt.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      tilt.current.x = Math.max(-1, Math.min(1, e.gamma / 35));
      tilt.current.y = Math.max(-1, Math.min(1, (e.beta - 45) / 35));
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("deviceorientation", onTilt, { passive: true });
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.05 });
    io.observe(wrap.current!);
    const onVis = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("deviceorientation", onTilt);
      document.removeEventListener("visibilitychange", onVis);
      io.disconnect();
    };
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0" aria-hidden="true">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={visible ? "always" : "never"}
        camera={{ position: [0, 9, 34], fov: 36 }}
        gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
        
      >
        <Scene tilt={tilt} />
      </Canvas>
    </div>
  );
}
