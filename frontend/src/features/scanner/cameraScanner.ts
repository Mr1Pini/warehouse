const SCAN_INTERVAL_MS = 250;
const BARCODE_FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"];

interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorInstance {
  detect: (source: HTMLVideoElement) => Promise<DetectedBarcode[]>;
}

type BarcodeDetectorConstructor = new (options: { formats: string[] }) => BarcodeDetectorInstance;

export interface ScannerSession {
  stop: () => void;
}

function nativeDetector(): BarcodeDetectorConstructor | null {
  const candidate = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
  return candidate ?? null;
}

async function startNative(
  Detector: BarcodeDetectorConstructor,
  video: HTMLVideoElement,
  onCode: (code: string) => void,
): Promise<ScannerSession> {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
  video.srcObject = stream;
  await video.play();

  const detector = new Detector({ formats: BARCODE_FORMATS });
  let isActive = true;

  const timer = window.setInterval(async () => {
    if (!isActive || video.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) {
      return;
    }
    const [barcode] = await detector.detect(video).catch(() => []);
    if (barcode?.rawValue && isActive) {
      onCode(barcode.rawValue);
    }
  }, SCAN_INTERVAL_MS);

  return {
    stop: () => {
      isActive = false;
      window.clearInterval(timer);
      stream.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
    },
  };
}

async function startZxing(video: HTMLVideoElement, onCode: (code: string) => void): Promise<ScannerSession> {
  const { BrowserMultiFormatReader } = await import("@zxing/browser");
  const reader = new BrowserMultiFormatReader();
  const controls = await reader.decodeFromVideoDevice(undefined, video, (result) => {
    if (result) {
      onCode(result.getText());
    }
  });
  return { stop: () => controls.stop() };
}

export function isCameraAvailable(): boolean {
  return Boolean(navigator.mediaDevices?.getUserMedia);
}

export function startCameraScanner(video: HTMLVideoElement, onCode: (code: string) => void): Promise<ScannerSession> {
  const Detector = nativeDetector();
  return Detector ? startNative(Detector, video, onCode) : startZxing(video, onCode);
}
