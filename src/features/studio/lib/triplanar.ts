import * as THREE from "three";

/**
 * Smooth tri-planar mapping for full-wrap artwork on meshes whose own UVs cannot carry a pattern (`wrap_mapping:
 * "planar"`). The pattern canvas is sampled in the fragment shader from the model-space position, blending the three
 * axis projections by the surface normal. Unlike a per-triangle axis choice, the blend changes continuously over
 * folds and curves, so the artwork never tears where cloth turns from facing the camera to facing sideways.
 * The canvas spans the mesh's largest dimension, so a layer's scale reads as a fraction of it.
 */
export interface Triplanar {
  uniforms: { uTri: { value: number }; uWrap: { value: number }; uInner: { value: THREE.Color }; uPatCenter: { value: THREE.Vector3 }; uPatSize: { value: number } };
}

/** Pattern-canvas coordinate (0..1, canvas y down) of a model-space point on a face with the given normal; mirrors the shader. */
export function triplanarUv(local: THREE.Vector3, normal: THREE.Vector3, center: THREE.Vector3, size: number): THREE.Vector2 {
  const p = local.clone().sub(center).divideScalar(size);
  const ax = Math.abs(normal.x), ay = Math.abs(normal.y), az = Math.abs(normal.z);
  if (az >= ax && az >= ay) return new THREE.Vector2(0.5 + (normal.z >= 0 ? p.x : -p.x), 0.5 - p.y);
  if (ax >= ay) return new THREE.Vector2(0.5 - (normal.x >= 0 ? p.z : -p.z), 0.5 - p.y);
  return new THREE.Vector2(0.5 + p.x, 0.5 + (normal.y >= 0 ? p.z : -p.z));
}

export function meshPatternFrame(mesh: THREE.Mesh) {
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox!;
  const size = box.getSize(new THREE.Vector3());
  return { center: box.getCenter(new THREE.Vector3()), size: Math.max(size.x, size.y, size.z, 1e-6) };
}

/** Installs the wrap shader hooks on a material: tri-planar sampling (`uTri` = 1) and plain-colour cloth interior (`uWrap` = 1). Call before the first render. */
export function attachTriplanar(material: THREE.Material, mesh: THREE.Mesh): Triplanar {
  const existing = material.userData["triplanar"] as Triplanar | undefined;
  if (existing) return existing;
  const frame = meshPatternFrame(mesh);
  const tri: Triplanar = { uniforms: { uTri: { value: 0 }, uWrap: { value: 0 }, uInner: { value: new THREE.Color() }, uPatCenter: { value: frame.center }, uPatSize: { value: frame.size } } };
  material.userData["triplanar"] = tri;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, tri.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPatPos;\nvarying vec3 vPatNrm;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPatPos = position;\nvPatNrm = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPatPos;\nvarying vec3 vPatNrm;\nuniform float uTri;\nuniform float uWrap;\nuniform vec3 uInner;\nuniform vec3 uPatCenter;\nuniform float uPatSize;")
      .replace("#include <map_fragment>", `
#ifdef USE_MAP
if (uTri > 0.5) {
  vec3 n = normalize(vPatNrm);
  vec3 w = pow(abs(n), vec3(6.0));
  w /= (w.x + w.y + w.z + 1e-5);
  vec3 p = (vPatPos - uPatCenter) / uPatSize;
  float sx = n.x >= 0.0 ? 1.0 : -1.0;
  float sy = n.y >= 0.0 ? 1.0 : -1.0;
  float sz = n.z >= 0.0 ? 1.0 : -1.0;
  vec4 tx = texture2D(map, vec2(0.5 - sx * p.z, 0.5 - p.y));
  vec4 ty = texture2D(map, vec2(0.5 + p.x, 0.5 + sy * p.z));
  vec4 tz = texture2D(map, vec2(0.5 + sz * p.x, 0.5 - p.y));
  diffuseColor *= tx * w.x + ty * w.y + tz * w.z;
} else {
  #include <map_fragment>
}
// The inside of the cloth (seen through the neck opening) is plain garment colour, never the artwork.
if (uWrap > 0.5 && !gl_FrontFacing) diffuseColor.rgb = uInner;
#else
#include <map_fragment>
#endif`);
  };
  material.customProgramCacheKey = () => "triplanar-wrap";
  return tri;
}
