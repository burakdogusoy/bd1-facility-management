import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Camera, X, ScanLine } from "lucide-react";

interface QRScannerProps {
  onScan: (token: string) => void;
  onClose: () => void;
}

interface BarcodeResult {
  rawValue: string;
}

interface BarcodeDetectorInstance {
  detect(
    source: HTMLVideoElement
  ): Promise<BarcodeResult[]>;
}

interface BarcodeDetectorConstructor {
  new (options: {
    formats: string[];
  }): BarcodeDetectorInstance;

  getSupportedFormats(): Promise<string[]>;
}

type ScannerWindow = Window & {
  BarcodeDetector?: BarcodeDetectorConstructor;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function QRScanner({
  onScan,
  onClose,
}: QRScannerProps) {
  const { i18n } = useTranslation();

  const isTurkish = i18n.language === "tr";

  const videoRef = useRef<HTMLVideoElement>(null);
  const onScanRef = useRef(onScan);

  const [status, setStatus] = useState("starting");
  const [error, setError] = useState("");
  const [invalidCode, setInvalidCode] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    let timer: number | undefined;

    const video = videoRef.current;

    function stopCamera() {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }

      stream?.getTracks().forEach(
        (track) => track.stop()
      );

      stream = null;

      if (video) {
        video.pause();
        video.srcObject = null;
      }
    }

    function fail(message: string) {
      if (!active) return;

      stopCamera();
      setStatus("error");
      setError(message);
    }

    async function startCamera() {
      setStatus("starting");
      setError("");
      setInvalidCode(false);

      const Detector = (
        window as ScannerWindow
      ).BarcodeDetector;

      if (!window.isSecureContext) {
        fail(
          isTurkish
            ? "Kamera kullanımı için HTTPS veya localhost gereklidir."
            : "Camera access requires HTTPS or localhost."
        );
        return;
      }

      if (
        !Detector ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        fail(
          isTurkish
            ? "Tarayıcınız bu QR tarama yöntemini desteklemiyor. Kodu manuel olarak girebilirsiniz."
            : "Your browser does not support this QR scanning method. You can enter the token manually."
        );
        return;
      }

      try {
        const formats =
          await Detector.getSupportedFormats();

        if (!active) return;

        if (!formats.includes("qr_code")) {
          fail(
            isTurkish
              ? "QR kod tarama desteği bulunamadı."
              : "QR code scanning is not supported."
          );
          return;
        }

        const detector = new Detector({
          formats: ["qr_code"],
        });

        const cameraStream =
          await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
              facingMode: {
                ideal: "environment",
              },
              width: {
                ideal: 1280,
              },
              height: {
                ideal: 720,
              },
            },
          });

        if (!active) {
          cameraStream.getTracks().forEach(
            (track) => track.stop()
          );
          return;
        }

        stream = cameraStream;

        if (!video) {
          stopCamera();
          return;
        }

        video.srcObject = stream;

        await video.play();

        if (!active) {
          stopCamera();
          return;
        }

        setStatus("scanning");

        async function detectFrame() {
          if (!active || !video) return;

          try {
            if (video.readyState >= 2) {
              const results =
                await detector.detect(video);

              if (!active) return;

              for (const result of results) {
                const token = result.rawValue.trim();

                if (uuidPattern.test(token)) {
                  active = false;

                  stopCamera();
                  setStatus("success");

                  onScanRef.current(token);
                  return;
                }

                setInvalidCode(true);
              }
            }
          } catch {
            // Temporary frame detection errors
            // do not interrupt the scanning session.
          }

          if (active) {
            timer = window.setTimeout(
              () => void detectFrame(),
              250
            );
          }
        }

        void detectFrame();
      } catch (cameraError) {
        if (!active) return;

        const permissionDenied =
          cameraError instanceof DOMException &&
          cameraError.name === "NotAllowedError";

        fail(
          permissionDenied
            ? isTurkish
              ? "Kamera izni verilmedi. Tarayıcı ayarlarını kontrol edin."
              : "Camera permission was denied. Check your browser settings."
            : isTurkish
              ? "Kamera başlatılamadı. Cihazınızı kontrol edin."
              : "The camera could not be started. Check your device."
        );
      }
    }

    void startCamera();

    return () => {
      active = false;
      stopCamera();
    };
  }, [isTurkish, attempt]);

  return (
    <section
      className="card"
      style={{ marginBottom: 24 }}
      aria-label={
        isTurkish ? "QR kod tarayıcı" : "QR code scanner"
      }
    >
      <header className="page-header">
        <div>
          <h2>
            <Camera size={22} />
            {" "}
            {isTurkish
              ? "QR Kod Okut"
              : "Scan QR Code"}
          </h2>

          <p className="muted">
            {isTurkish
              ? "Kontrol noktasındaki QR kodu kameraya gösterin."
              : "Point your camera at the checkpoint QR code."}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onClose}
          aria-label={isTurkish ? "Kapat" : "Close"}
        >
          <X size={18} />
        </button>
      </header>

      <div
        style={{
          position: "relative",
          maxWidth: 640,
          margin: "16px auto",
          overflow: "hidden",
          borderRadius: 16,
          background: "#111111",
          aspectRatio: "4 / 3",
          display:
            status === "error" ? "none" : "block",
        }}
      >
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
          }}
        />

        {status === "scanning" && (
          <div
            style={{
              position: "absolute",
              top: "20%",
              left: "20%",
              width: "60%",
              height: "60%",
              border: "3px solid #b5a478",
              borderRadius: 18,
              boxShadow:
                "0 0 0 1000px rgba(0,0,0,0.35)",
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "5%",
                width: "90%",
                height: 2,
                background: "#b5a478",
              }}
            />
          </div>
        )}
      </div>

      {status === "starting" && (
        <p className="muted" role="status">
          {isTurkish
            ? "Kamera başlatılıyor..."
            : "Starting camera..."}
        </p>
      )}

      {status === "scanning" && (
        <p
          role="status"
          style={{
            textAlign: "center",
            color: "var(--primary)",
          }}
        >
          <ScanLine size={18} />
          {" "}
          {isTurkish
            ? "QR kod bekleniyor..."
            : "Waiting for QR code..."}
        </p>
      )}

      {invalidCode && status === "scanning" && (
        <div className="error-message" role="status">
          {isTurkish
            ? "Bu QR kod geçerli bir BD1 kontrol noktası kodu değil."
            : "This QR code is not a valid BD1 checkpoint token."}
        </div>
      )}

      {status === "success" && (
        <div className="success-message" role="status">
          {isTurkish
            ? "QR kod başarıyla okundu."
            : "QR code scanned successfully."}
        </div>
      )}

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      <div className="form-actions">
        {status === "error" && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              setAttempt((previous) => previous + 1)
            }
          >
            <Camera size={18} />
            {isTurkish ? "Tekrar Dene" : "Try Again"}
          </button>
        )}

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onClose}
        >
          {isTurkish
            ? "Manuel Kod Girişi"
            : "Enter Token Manually"}
        </button>
      </div>
    </section>
  );
}
