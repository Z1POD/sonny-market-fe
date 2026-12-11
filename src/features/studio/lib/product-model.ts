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
  const names = config.printableMeshNodes ?? (config.meshNode ? [config.meshNode] : null);
  // A zone that names its own mesh_node (e.g. a collar or trim piece) is printable even when the model-level list omits it.
  const zoneNodes = zones.map((z) => z.meshNode).filter((n): n is string => !!n);
  const printable = meshes.filter((mesh) => !names || names.includes(mesh.name) || zoneNodes.includes(mesh.name));
  if (printable.length === 0) throw new Error("This product has no configured printable meshes");
  return { scene, meshes, printable, materials };
}

export function zoneTargetsMesh(zone: PrintZone, meshName: string, defaultMeshName: string) {
  return zone.meshNode ? zone.meshNode === meshName : zone.kind === "wrap" || meshName === defaultMeshName;
}
/** The mesh a zone without its own mesh_node prints on: the model's `mesh_node` when it is printable, else the first printable mesh. */
export function defaultPrintMesh(config: ModelAsset, printable: THREE.Mesh[]): string {
  return printable.find((m) => m.name === config.meshNode)?.name ?? printable[0]?.name ?? "";
}
