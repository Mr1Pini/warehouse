import { memo, useEffect, useId, useRef, useState } from "react";
import { BARCODE_FORMAT_MESSAGE, isBarcode } from "../../shared/lib/barcode";
import { Alert, Button, Card, ErrorText, fieldErrorId, TextInput } from "../../shared/ui";
import { isCameraAvailable, startCameraScanner } from "./cameraScanner";
import type { ScannerSession } from "./cameraScanner";

export interface BarcodeScannerProps {
  onDetected: (code: string) => void;
  onClose: () => void;
  title?: string;
}

type CameraState = "starting" | "scanning" | "unavailable" | "denied";

function cameraErrorState(error: unknown): CameraState {
  return error instanceof DOMException && error.name === "NotAllowedError" ? "denied" : "unavailable";
}

export const BarcodeScanner = memo(function BarcodeScanner({ onDetected, onClose, title = "Сканування штрихкоду" }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onDetectedRef = useRef(onDetected);
  const inputId = useId();
  const [cameraState, setCameraState] = useState<CameraState>(() => (isCameraAvailable() ? "starting" : "unavailable"));
  const [manualCode, setManualCode] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isCameraAvailable()) {
      return;
    }

    let session: ScannerSession | null = null;
    let isCancelled = false;

    const start = async () => {
      try {
        const started = await startCameraScanner(video, (code) => {
          session?.stop();
          onDetectedRef.current(code);
        });
        if (isCancelled) {
          started.stop();
          return;
        }
        session = started;
        setCameraState("scanning");
      } catch (error) {
        if (!isCancelled) {
          setCameraState(cameraErrorState(error));
        }
      }
    };

    void start();
    return () => {
      isCancelled = true;
      session?.stop();
    };
  }, []);

  const submitManual = () => {
    const code = manualCode.trim();
    if (!isBarcode(code)) {
      setManualError(BARCODE_FORMAT_MESSAGE);
      return;
    }
    onDetected(code);
  };

  return (
    <Card
      title={title}
      description="Наведіть камеру на штрихкод упаковки або введіть цифри вручну"
      actions={
        <Button variant="ghost" size="sm" icon="close" onClick={onClose}>
          Закрити
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {cameraState === "denied" && <Alert tone="warning">Доступ до камери заборонено. Дозвольте його в налаштуваннях браузера або введіть код вручну.</Alert>}
        {cameraState === "unavailable" && <Alert tone="info">Камера недоступна на цьому пристрої. Введіть код вручну.</Alert>}
        <video
          ref={videoRef}
          muted
          playsInline
          aria-label="Зображення з камери"
          className={cameraState === "starting" || cameraState === "scanning" ? "aspect-video w-full max-w-md rounded-2xl bg-tapioca object-cover" : "hidden"}
        />
        <div role="search" className="flex flex-wrap items-start gap-2">
          <label htmlFor={inputId} className="sr-only">
            Штрихкод
          </label>
          <TextInput
            id={inputId}
            inputMode="numeric"
            placeholder="4820000123456"
            value={manualCode}
            invalid={Boolean(manualError)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submitManual();
              }
            }}
            onChange={(event) => {
              setManualCode(event.target.value);
              setManualError(null);
            }}
            className="max-w-xs"
          />
          <Button variant="secondary" onClick={submitManual}>
            Знайти
          </Button>
          {manualError && (
            <ErrorText id={fieldErrorId(inputId)} className="w-full">
              {manualError}
            </ErrorText>
          )}
        </div>
      </div>
    </Card>
  );
});
