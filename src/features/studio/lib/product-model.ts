import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { ModelAsset, PrintZone } from "../types";

/** Clone instances, not cached geometry/textures; preserve hierarchy and skeletons. */
export function prepareProductModel(source: THREE.Object3D, config: ModelAsset, zones: PrintZone[] = []) {
  const scene = clone(source);
  const meshes: THREE.Mesh[] = [];
  const materials: THREE.Material[] = [];
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.castShadow = true;
    object.receiveShadow = true;
    meshes.push(object);
    const copy = (material: THREE.Material) => {
      // Fabric sheen needs a physical material; upgrade plain standard ones when the backend asks for sheen.
      let instance: THREE.Material;
      if (config.material?.sheen != null && material instanceof THREE.MeshStandardMaterial && !(material instanceof THREE.MeshPhysicalMaterial)) {
        const phys = new THREE.MeshPhysicalMaterial();
        THREE.MeshStandardMaterial.prototype.copy.call(phys, material);
        instance = phys;
      } else {
        instance = material.clone();
      }
      materials.push(instance);
      return instance;
    };
    object.material = Array.isArray(object.material) ? object.material.map(copy) : copy(object.material);
  });
  const hidden = hiddenMeshes(meshes, config, zones);
  for (const mesh of hidden) {
    mesh.visible = false;
    mesh.raycast = () => {};
  }
  const visibleMeshes = meshes.filter((m) => !hidden.has(m));
  const names = config.printableMeshNodes ?? (config.meshNode ? [config.meshNode] : null);
  // A zone that names its own mesh_node (e.g. a collar or trim piece) is printable even when the model-level list omits it.
  const zoneNodes = zones.map((z) => z.meshNode).filter((n): n is string => !!n);
  const printable = visibleMeshes.filter((mesh) => !names || names.includes(mesh.name) || zoneNodes.includes(mesh.name));
  if (printable.length === 0) throw new Error("This product has no configured printable meshes");
  return { scene, meshes: visibleMeshes, printable, materials };
}

export function zoneTargetsMesh(zone: PrintZone, meshName: string, defaultMeshName: string) {
  return zone.meshNode ? zone.meshNode === meshName : zone.kind === "wrap" || meshName === defaultMeshName;
}
/** The mesh a zone without its own mesh_node prints on: the model's `mesh_node` when it is printable, else the first printable mesh. */
export function defaultPrintMesh(config: ModelAsset, printable: THREE.Mesh[]): string {
  return printable.find((m) => m.name === config.meshNode)?.name ?? printable[0]?.name ?? "";
}

/**
 * Meshes that must not render. The backend's `hidden_mesh_nodes` is authoritative. As a fallback for GLBs that carry a
 * baked helper (outline / shadow / duplicate shell): a mesh that is not printable, has no UVs and sits exactly on a
 * UV-mapped mesh (same vertex count and bounding box) would only z-fight with it, so it is hidden too.
 */
function hiddenMeshes(meshes: THREE.Mesh[], config: ModelAsset, zones: PrintZone[]): Set<THREE.Mesh> {
  const out = new Set<THREE.Mesh>();
  const explicit = config.hiddenMeshNodes ?? [];
  const protectedNames = new Set([...(config.printableMeshNodes ?? []), ...(config.meshNode ? [config.meshNode] : []), ...zones.map((z) => z.meshNode).filter(Boolean) as string[]]);
  for (const m of meshes) if (explicit.includes(m.name) && !protectedNames.has(m.name)) out.add(m);
  const box = (m: THREE.Mesh) => new THREE.Box3().setFromObject(m);
  for (const m of meshes) {
    if (out.has(m) || protectedNames.has(m.name) || m.geometry.attributes["uv"]) continue;
    const count = m.geometry.attributes["position"]?.count;
    const b = box(m);
    const twin = meshes.find((o) => o !== m && o.geometry.attributes["uv"] && o.geometry.attributes["position"]?.count === count && box(o).equals(b));
    if (twin) out.add(m);
  }
  return out;
}
