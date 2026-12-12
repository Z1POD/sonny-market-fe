import * as THREE from "three";

/**
 * Model-space pattern coordinates in the `uv1` channel, for full-wrap artwork on meshes whose own UVs cannot carry a
 * pattern (shattered islands, no UVs). Each triangle is projected along its dominant normal axis, so front/back/sides
 * all get an undistorted tile; the canvas spans the mesh's largest dimension, so layer scale reads as a fraction of it.
 * The geometry is made non-indexed (per-triangle vertices) and is private to this call, never the cached source.
 */
export function ensurePatternUv(mesh: THREE.Mesh) {
  if (mesh.geometry.attributes["uv1"]) return;
  const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  const pos = geo.attributes["position"] as THREE.BufferAttribute;
  geo.computeBoundingBox();
  const size = geo.boundingBox!.getSize(new THREE.Vector3());
  const S = Math.max(size.x, size.y, size.z, 1e-6);
  const c = geo.boundingBox!.getCenter(new THREE.Vector3());
  const uv = new Float32Array(pos.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
  for (let t = 0; t + 2 < pos.count; t += 3) {
    a.fromBufferAttribute(pos, t); b.fromBufferAttribute(pos, t + 1); d.fromBufferAttribute(pos, t + 2);
    n.crossVectors(b.sub(a), d.sub(a));
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    for (let k = 0; k < 3; k++) {
      p.fromBufferAttribute(pos, t + k).sub(c);
      let u: number, v: number;
      if (az >= ax && az >= ay) { u = n.z >= 0 ? p.x : -p.x; v = p.y; }
      else if (ax >= ay) { u = n.x >= 0 ? -p.z : p.z; v = p.y; }
      else { u = p.x; v = n.y >= 0 ? -p.z : p.z; }
      uv[(t + k) * 2] = 0.5 + u / S;
      uv[(t + k) * 2 + 1] = 0.5 - v / S; // canvas y points down (flipY = false)
    }
  }
  geo.setAttribute("uv1", new THREE.BufferAttribute(uv, 2));
  mesh.geometry = geo;
}
