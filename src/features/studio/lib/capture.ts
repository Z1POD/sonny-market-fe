import type { CaptureAngle, MockupCapture, Vec3 } from "../types";

export interface CaptureRequest { angle: CaptureAngle; position: Vec3; /** Print zone this shot shows (sent as the mockup's zone_id). */ zoneId?: string }
type CaptureFn = (shots: CaptureRequest[]) => Promise<MockupCapture[]>;

let registered: CaptureFn | null = null;

export function registerCapture(fn: CaptureFn | null) {
  registered = fn;
}

/** Captures the given camera shots (selection frame and handles are hidden while rendering). */
export function captureMockups(shots: CaptureRequest[]) {
  if (!registered) return Promise.reject(new Error("Canvas not ready"));
  return registered(shots);
}
