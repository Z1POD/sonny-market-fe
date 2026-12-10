// Can this device comfortably render a 3D model? Used to default the product page to 3D and fall back to photos
// on weak phones. Everything here is a best-effort hint: Safari doesn't expose memory, so absence ≠ weak.

type Nav = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};

export interface CapabilityInput {
  hasWebGL: boolean;
  softwareRenderer: boolean;
  memoryGb?: number;
  cores?: number;
  saveData?: boolean;
  slowNetwork?: boolean;
}

/** Pure decision, unit-tested. */
export function canRender3D(i: CapabilityInput): boolean {
  if (!i.hasWebGL || i.softwareRenderer) return false;
  if (i.saveData) return false;
  if (i.memoryGb !== undefined && i.memoryGb < 2) return false;
  if (i.cores !== undefined && i.cores <= 2) return false;
  if (i.slowNetwork) return false;
  return true;
}

let cached: boolean | undefined;

export function deviceCan3D(): boolean {
  if (cached !== undefined) return cached;
  if (typeof window === "undefined") return true;
  let hasWebGL = false;
  let softwareRenderer = false;
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    if (gl) {
      hasWebGL = true;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const r = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
      softwareRenderer = /swiftshader|llvmpipe|software|basic render/i.test(r);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch { /* no WebGL */ }
  const n = navigator as Nav;
  cached = canRender3D({
    hasWebGL,
    softwareRenderer,
    memoryGb: n.deviceMemory,
    cores: n.hardwareConcurrency,
    saveData: n.connection?.saveData,
    slowNetwork: n.connection?.effectiveType === "slow-2g" || n.connection?.effectiveType === "2g",
  });
  return cached;
}
