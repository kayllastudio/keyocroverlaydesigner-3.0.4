export interface CameraDeviceLike {
  deviceId: string;
  kind?: string;
  label?: string;
}

const DEPRIORITIZED_CAMERA_PATTERN =
  /\b(ir|infrared|windows hello|virtual|obs|snap|manycam|droidcam|epoccam|ivcam)\b/i;

const PREFERRED_CAPTURE_PATTERN =
  /\b(capture|cam link|elgato|avermedia|blackmagic|magewell|usb video|webcam|integrated|hd camera|fhd|uhd)\b/i;

export function scoreCameraDevice(device: CameraDeviceLike, index: number): number {
  const label = (device.label || "").trim();
  let score = 0;
  if (PREFERRED_CAPTURE_PATTERN.test(label)) score += 100;
  if (DEPRIORITIZED_CAMERA_PATTERN.test(label)) score -= 200;
  if (!label) score -= 10;
  // Preserve original order as slight tie-breaker
  return score - index * 0.01;
}

export function rankCameraDevices<T extends CameraDeviceLike>(devices: T[]): T[] {
  return [...devices]
    .map((device, index) => ({ device, score: scoreCameraDevice(device, index) }))
    .sort((a, b) => b.score - a.score)
    .map((item) => item.device);
}
