
import * as React from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { fieldFragment, fullscreenVertex, ribbonFragment, ribbonVertex } from "./shaders";
import type { RenderTier } from "./quality";

/** Deterministic PRNG so the carrier shape is a stable signature of the identity seed. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type SceneProps = { tier: Exclude<RenderTier, "fallback">; seed: number; intensity: number; showRibbon: boolean };

function Field({ tier, seed, intensity }: Omit<SceneProps, "showRibbon">) {
  const { size, gl } = useThree();
  const material = React.useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: fullscreenVertex,
        fragmentShader: fieldFragment(tier === "high" ? 4 : 3, tier === "high" ? 4 : 3),
        uniforms: {
          uTime: { value: (seed % 997) * 1.0 },
          uRes: { value: new THREE.Vector2(1, 1) },
          uScroll: { value: 0 },
          uIntensity: { value: intensity },
          uSeed: { value: seed % 1000 },
        },
        depthWrite: false,
        depthTest: false,
      }),
    [tier, seed, intensity],
  );
  React.useEffect(() => () => material.dispose(), [material]);

  useFrame((_, delta) => {
    const u = material.uniforms;
    u.uTime!.value += Math.min(delta, 0.05);
    const dpr = gl.getPixelRatio();
    (u.uRes!.value as THREE.Vector2).set(size.width * dpr, size.height * dpr);
    const target = window.scrollY / Math.max(1, window.innerHeight);
    u.uScroll!.value = tier === "static" ? target : u.uScroll!.value + (target - u.uScroll!.value) * 0.08;
  });

  return (
    <mesh frustumCulled={false} renderOrder={-1}>
      <planeGeometry args={[2, 2]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

function Ribbons({ tier, seed }: { tier: SceneProps["tier"]; seed: number }) {
  const group = React.useRef<THREE.Group>(null);
  const { viewport, pointer } = useThree();
  const strands = tier === "high" ? 3 : 2;
  const segments = tier === "high" ? 360 : 180;

  const materials = React.useMemo(() => {
    const rand = mulberry32(seed);
    return Array.from({ length: strands }, (_, i) => {
      return new THREE.ShaderMaterial({
        vertexShader: ribbonVertex,
        fragmentShader: ribbonFragment,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: rand() * 100 },
          uLength: { value: 11 },
          uWidth: { value: (i === 0 ? 0.55 : 0.22) + rand() * 0.12 },
          uAmp: { value: 0.45 + rand() * 0.35 },
          uFreqA: { value: 0.45 + rand() * 0.35 },
          uFreqB: { value: 1.1 + rand() * 0.9 },
          uTwist: { value: 0.25 + rand() * 0.5 },
          uPhase: { value: rand() * Math.PI * 2 + i * 0.9 },
          uPointer: { value: new THREE.Vector2(0, 0) },
          uEnergy: { value: 0 },
          uOpacity: { value: i === 0 ? 0.95 : 0.55 },
        },
      });
    });
  }, [seed, strands]);
  React.useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);

  const target = React.useMemo(() => new THREE.Vector2(), []);
  useFrame((_, delta) => {
    target.set(pointer.x, pointer.y);
    const scroll = window.scrollY / Math.max(1, window.innerHeight);
    const fade = 1 - Math.min(1, Math.max(0, scroll * 1.15));
    if (group.current) {
      group.current.visible = fade > 0.01;
      group.current.position.y = 0.25 + scroll * 2.2;
      group.current.scale.setScalar(Math.max(0.65, Math.min(1, viewport.width / 9)));
    }
    if (fade <= 0.01) return;
    for (const m of materials) {
      const u = m.uniforms;
      u.uTime!.value += Math.min(delta, 0.05);
      (u.uPointer!.value as THREE.Vector2).lerp(target, 0.06);
      u.uEnergy!.value += ((Math.abs(pointer.x) + Math.abs(pointer.y) > 0 ? 1 : 0) - u.uEnergy!.value) * 0.03;
      u.uOpacity!.value = (m === materials[0] ? 0.95 : 0.55) * fade;
    }
  });

  return (
    <group ref={group} rotation={[0.12, -0.18, -0.16]}>
      {materials.map((m, i) => (
        <mesh key={i} position={[0, -i * 0.18, -i * 0.6]} frustumCulled={false}>
          <planeGeometry args={[1, 1, segments, 12]} />
          <primitive object={m} attach="material" />
        </mesh>
      ))}
    </group>
  );
}

/** In on-demand ("static") mode, render a frame when the page scrolls so scroll-linked state stays correct. */
function ScrollInvalidator() {
  const invalidate = useThree((s) => s.invalidate);
  React.useEffect(() => {
    const on = () => invalidate();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [invalidate]);
  return null;
}

function Scene(props: SceneProps) {
  return (
    <>
      {props.tier === "static" && <ScrollInvalidator />}
      <Field tier={props.tier} seed={props.seed} intensity={props.intensity} />
      {props.showRibbon && <Ribbons tier={props.tier} seed={props.seed} />}
    </>
  );
}

/**
 * One WebGL context for the whole public site: ambient field + hero ribbon.
 * Pauses when the tab is hidden; "static" renders a single frame on demand.
 */
export default function SignalCanvas({ tier, seed, intensity, showRibbon }: SceneProps) {
  const [hidden, setHidden] = React.useState(false);
  React.useEffect(() => {
    const onVis = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  return (
    <Canvas
      aria-hidden
      dpr={tier === "high" ? [1, 1.75] : 1}
      frameloop={tier === "static" ? "demand" : hidden ? "never" : "always"}
      camera={{ fov: 35, position: [0, 0, 7], near: 0.1, far: 50 }}
      gl={{ antialias: tier === "high", alpha: false, powerPreference: "high-performance", stencil: false, depth: true }}
      onCreated={({ gl }) => gl.setClearColor("#090A0D")}
      style={{ position: "absolute", inset: 0 }}
    >
      <Scene tier={tier} seed={seed} intensity={intensity} showRibbon={showRibbon} />
    </Canvas>
  );
}
