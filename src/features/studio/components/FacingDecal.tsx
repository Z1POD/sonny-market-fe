import { useLayoutEffect, useRef, type ComponentProps } from "react";
import * as THREE from "three";
import { DecalGeometry } from "three/examples/jsm/geometries/DecalGeometry.js";

type V3 = [number, number, number] | THREE.Vector3;
type E3 = [number, number, number] | THREE.Euler;
const vec = (v: V3) => (Array.isArray(v) ? new THREE.Vector3(...v) : v.clone());
const euler = (e: E3) => (Array.isArray(e) ? new THREE.Euler(...e) : e.clone());

/**
 * A projected decal that only lands on surfaces facing the print zone's outward direction (its local +Z).
 * A plain decal box also catches the garment's far wall (a back print showing through on the chest); dropping the
 * triangles that face away keeps every print on its own side regardless of the zone's projection depth.
 */
export function FacingDecal({ position, rotation, scale, minFacing = 0.1, children, ...props }:
  { position: V3; rotation: E3; scale: V3; minFacing?: number } & Omit<ComponentProps<"mesh">, "position" | "rotation" | "scale">) {
  const ref = useRef<THREE.Mesh>(null);
  const key = [...vec(position).toArray(), ...(Array.isArray(rotation) ? rotation : rotation.toArray().slice(0, 3)), ...vec(scale).toArray()].join(",");
  useLayoutEffect(() => {
    const target = ref.current;
    const parent = target?.parent;
    if (!target || !(parent instanceof THREE.Mesh)) return;
    const rot = euler(rotation);
    // DecalGeometry works in world space; zero the parent's matrix so the result is in the mesh's own space.
    const saved = parent.matrixWorld.clone();
    parent.matrixWorld.identity();
    const full = new DecalGeometry(parent, vec(position), rot, vec(scale));
    parent.matrixWorld = saved;
    const geo = keepFacing(full, new THREE.Vector3(0, 0, 1).applyEuler(rot), minFacing);
    full.dispose();
    target.geometry = geo;
    return () => geo.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, minFacing]);
  return <mesh ref={ref} {...props}>{children}</mesh>;
}

function keepFacing(src: THREE.BufferGeometry, outward: THREE.Vector3, min: number) {
  const pos = src.attributes["position"] as THREE.BufferAttribute | undefined;
  const nor = src.attributes["normal"] as THREE.BufferAttribute | undefined;
  const uv = src.attributes["uv"] as THREE.BufferAttribute | undefined;
  if (!pos || !nor) return src.clone();
  const keep: number[] = [];
  for (let t = 0; t + 2 < pos.count; t += 3) {
    const d = (nor.getX(t) + nor.getX(t + 1) + nor.getX(t + 2)) * outward.x
      + (nor.getY(t) + nor.getY(t + 1) + nor.getY(t + 2)) * outward.y
      + (nor.getZ(t) + nor.getZ(t + 1) + nor.getZ(t + 2)) * outward.z;
    if (d / 3 >= min) keep.push(t);
  }
  const out = new THREE.BufferGeometry();
  const take = (attr: THREE.BufferAttribute, size: number) => {
    const arr = new Float32Array(keep.length * 3 * size);
    keep.forEach((t, i) => { for (let k = 0; k < 3; k++) for (let c = 0; c < size; c++) arr[(i * 3 + k) * size + c] = attr.array[(t + k) * size + c] as number; });
    return new THREE.BufferAttribute(arr, size);
  };
  out.setAttribute("position", take(pos, 3));
  out.setAttribute("normal", take(nor, 3));
  if (uv) out.setAttribute("uv", take(uv, 2));
  return out;
}
