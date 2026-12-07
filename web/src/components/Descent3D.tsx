"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

/** Ruido determinista barato. */
function rnd(x: number, y: number, z = 0) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

type Block = { p: [number, number, number]; c: string; s?: number };

const R = 5;            // medio lado de la columna
const DEPTH = 48;       // bloques de alto
const ORBIT = 0.82;     // vueltas que da la cámara al bajar
export const BEATS = [0.06, 0.36, 0.66, 0.95];

const angleAt = (p: number) => -0.5 + p * Math.PI * 2 * ORBIT;
const yAt = (p: number) => 4 - p * (DEPTH - 2);

/** Testigo del mundo: una columna de tierra cortada, con cuevas abiertas hacia donde mirará la cámara. Geometría propia, hecha de cubos. */
function buildColumn() {
  // Huecos: uno por parada, en la cara que estará mirando la cámara en ese momento
  const caves = BEATS.slice(1).map((p, i) => {
    const a = angleAt(p), y = Math.round(yAt(p)) - 2;
    return { x: Math.sin(a) * (R + 0.5), y, z: Math.cos(a) * (R + 0.5), r: [4.6, 5, 5.4][i] };
  });
  const solidAt = (x: number, y: number, z: number) => {
    if (Math.abs(x) > R || Math.abs(z) > R || y > 0 || y <= -DEPTH) return false;
    // base desgarrada
    if (y < -DEPTH + 5 && rnd(x, z) * 5 > y + DEPTH) return false;
    for (const c of caves) {
      const d = Math.hypot(x - c.x, (y - c.y) * 1.25, z - c.z) + (rnd(x, y, z) - 0.5) * 1.3;
      if (d < c.r) return false;
    }
    return true;
  };
  const solid: Block[] = [];
  const glow: Block[] = [];
  for (let y = 0; y > -DEPTH; y--) {
    for (let x = -R; x <= R; x++) {
      for (let z = -R; z <= R; z++) {
        if (!solidAt(x, y, z)) continue;
        const open = !solidAt(x + 1, y, z) || !solidAt(x - 1, y, z) || !solidAt(x, y + 1, z) || !solidAt(x, y - 1, z) || !solidAt(x, y, z + 1) || !solidAt(x, y, z - 1);
        if (!open) continue;
        const n = rnd(x, y, z), d = -y;
        let c: string;
        if (d === 0) c = n > 0.6 ? "#58804a" : "#4c7242";
        else if (d < 4) c = n > 0.5 ? "#6a4a37" : "#5c3f2f";
        else if (d < 22) c = n > 0.972 ? "" : n > 0.5 ? "#6f6a7c" : "#625d6e";
        else if (d < 38) c = n > 0.975 ? "" : n > 0.5 ? "#3d3948" : "#33303d";
        else c = n > 0.95 ? "" : n > 0.5 ? "#201829" : "#18121f";
        // lava en el suelo de la tercera parada
        const lava = caves[1];
        if (!solidAt(x, y + 1, z) && Math.abs(y - (lava.y - 3)) < 1.5 && Math.hypot(x - lava.x, z - lava.z) < lava.r) glow.push({ p: [x, y, z], c: n > 0.5 ? "#ff7a2f" : "#ffb347" });
        else if (c) solid.push({ p: [x, y, z], c });
        // vetas: cambian con la profundidad
        else glow.push({ p: [x, y, z], c: d < 14 ? "#e0b48a" : d < 22 ? "#ff5a5a" : d < 38 ? "#62ede4" : "#e23bff" });
      }
    }
  }
  // Superficie: dos árboles, una caseta y doce antorchas, una por jugador
  ([[-3, -3, 4], [3, 2, 5]] as const).forEach(([x, z, h]) => {
    for (let y = 1; y <= h; y++) solid.push({ p: [x, y, z], c: "#4a3524" });
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = -1; dy <= 1; dy++) {
      if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) * 2 > 3 + rnd(dx, dz, dy)) continue;
      solid.push({ p: [x + dx, h + 1 + dy, z + dz], c: rnd(dx, dy, dz) > 0.5 ? "#3f6b3a" : "#345a31" });
    }
  });
  for (let x = 1; x <= 3; x++) for (let z = -4; z <= -2; z++) for (let y = 1; y <= 3; y++) {
    if (y < 3 && x === 2 && z === -3) continue;
    solid.push({ p: [x, y, z], c: y === 3 ? "#3a2c4d" : "#8a6a44" });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = Math.round(Math.sin(a) * 4.4), z = Math.round(Math.cos(a) * 4.4);
    solid.push({ p: [x, 0.75, z], c: "#3a2a1c", s: 0.25 });
    glow.push({ p: [x, 1.3, z], c: "#ffcf6b", s: 0.34 });
  }
  // El abismo: un corazón violeta y lápidas alrededor
  const last = caves[2];
  const hx = Math.round(last.x * 0.45), hz = Math.round(last.z * 0.45);
  glow.push({ p: [hx, last.y, hz], c: "#ff7bf0", s: 1.2 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const x = hx + Math.round(Math.sin(a) * 2.4), z = hz + Math.round(Math.cos(a) * 2.4);
    solid.push({ p: [x, last.y - 2, z], c: "#6b6377", s: 0.8 }, { p: [x, last.y - 1.2, z], c: "#7d7489", s: 0.8 });
  }
  return { solid, glow, caves };
}

function Blocks({ blocks, emissive = false }: { blocks: Block[]; emissive?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), col = new THREE.Color(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    blocks.forEach((b, i) => {
      m.compose(v.set(b.p[0], b.p[1], b.p[2]), q, sc.setScalar(b.s ?? 1));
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

function Scene({ progress }: { progress: React.RefObject<number> }) {
  const { camera, size } = useThree();
  const { solid, glow, caves } = useMemo(() => buildColumn(), []);
  const torch = useRef<THREE.PointLight>(null);
  const lava = useRef<THREE.PointLight>(null);
  const heart = useRef<THREE.PointLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const cur = useRef(0);

  useFrame((state, dt) => {
    // La cámara persigue al scroll con algo de inercia
    cur.current += (progress.current - cur.current) * Math.min(1, dt * 5);
    const p = cur.current, t = state.clock.elapsedTime;
    const a = angleAt(p), y = yAt(p);
    const aspect = size.width / size.height;
    const dist = (aspect < 1 ? 30 / aspect : 38) + Math.sin(p * Math.PI) * 10; // bajo tierra se aleja para que se vea el corte entero
    camera.position.set(Math.sin(a) * dist, y + 7 - p * 5, Math.cos(a) * dist);
    camera.lookAt(0, y - 1, 0);
    // La luz del día se va; abajo solo quedan la antorcha, la lava y el corazón
    sun.current!.intensity = 2.2 * Math.max(0, 1 - p * 2.2);
    torch.current!.position.set(Math.sin(a) * 9, y + 1, Math.cos(a) * 9);
    torch.current!.intensity = 70 + Math.sin(t * 11) * 9 + Math.sin(t * 27) * 5;
    lava.current!.intensity = 90 + Math.sin(t * 3) * 25;
    heart.current!.intensity = 120 + Math.sin(t * 2.2) * 50;
  });

  return (
    <>
      <fogExp2 attach="fog" args={["#07060b", 0.016]} />
      <ambientLight intensity={0.55} color="#7a66a8" />
      <directionalLight ref={sun} position={[8, 14, 6]} intensity={2.2} color="#ffe9c9" />
      <pointLight ref={torch} color="#ffb86b" intensity={70} distance={26} decay={2} />
      <pointLight ref={lava} position={[caves[1].x * 0.5, caves[1].y - 1, caves[1].z * 0.5]} color="#ff6a1f" intensity={90} distance={16} decay={2} />
      <pointLight ref={heart} position={[caves[2].x * 0.45, caves[2].y, caves[2].z * 0.45]} color="#e23bff" intensity={120} distance={20} decay={2} />
      <Blocks blocks={solid} />
      <Blocks blocks={glow} emissive />
    </>
  );
}

export default function Descent3D({ progress, active }: { progress: React.RefObject<number>; active: boolean }) {
  return (
    <Canvas
      dpr={[1, 1.5]} frameloop={active ? "always" : "never"} camera={{ position: [0, 9, 26], fov: 38 }}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
    >
      <Scene progress={progress} />
    </Canvas>
  );
}
