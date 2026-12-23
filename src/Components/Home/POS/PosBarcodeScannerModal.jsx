import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import CloseIcon from "@mui/icons-material/Close";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import CircularProgress from "@mui/material/CircularProgress";
import zxingReaderWasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";
import { useLanguage } from "../../../Context/useLanguage";
import { normalizeBarcodeCode } from "../../../utils/barcodeUtils";

const SUPPORTED_BARCODE_FORMATS = [
  "ean_13",
  "ean_8",
  "upc_a",
  "upc_e",
  "code_128",
  "code_39",
  "itf",
  "qr_code",
];

const ZXING_MODULE_OVERRIDES = zxingReaderWasmUrl
  ? {
    locateFile: (path, prefix) => (path.endsWith(".wasm") ? zxingReaderWasmUrl : `${prefix}${path}`),
  }
  : undefined;

const resolveBarcodeDetectorClass = async () => {
  if (typeof window !== "undefined" && typeof window.BarcodeDetector === "function") {
    try {
      if (typeof window.BarcodeDetector.getSupportedFormats === "function") {
        const nativeSupported = await window.BarcodeDetector.getSupportedFormats();
        if (Array.isArray(nativeSupported) && nativeSupported.length > 0) {
          return window.BarcodeDetector;
        }
      } else {
        return window.BarcodeDetector;
      }
    } catch {
      /* Fall back to cross-browser WASM ponyfill if native detector check fails */
    }
  }

  const { BarcodeDetector: PonyfillBarcodeDetector, prepareZXingModule } = await import(
    "barcode-detector/ponyfill"
  );
  if (ZXING_MODULE_OVERRIDES) {
    prepareZXingModule({ overrides: ZXING_MODULE_OVERRIDES });
  }
  return PonyfillBarcodeDetector;
};

/**
 * Browser Camera Barcode Scanner modal for tablets / laptops without USB HID scanners,
 * with automatic 1200ms debounce, Continuous Scan toggle, cross-browser WASM fallback,
 * and manual/HID fallback input.
 */
const PosBarcodeScannerModal = ({
  open,
  onClose,
  onBarcodeDetected,
  hideManualInput = false,
  formats = null,
  title = "",
  subtitle = "",
  usePortal = false,
}) => {
  const { translations } = useLanguage();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const detectorRef = useRef(null);
  const rafRef = useRef(null);
  const lastScanRef = useRef({ code: "", time: 0 });
  const onDetectedRef = useRef(onBarcodeDetected);
  onDetectedRef.current = onBarcodeDetected;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [continuousScan, setContinuousScan] = useState(false);
  const continuousScanRef = useRef(continuousScan);
  continuousScanRef.current = continuousScan;
  const [cameraState, setCameraState] = useState("initializing"); // initializing | active | unsupported | denied
  const [manualCode, setManualCode] = useState("");
  const [lastFeedback, setLastFeedback] = useState(null);

  useEffect(() => {
    if (!open) return undefined;

    let cancelled = false;
    setLastFeedback(null);
    setManualCode("");

    const stopMedia = () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };

    const startCamera = async () => {
      const hasMedia = Boolean(navigator?.mediaDevices?.getUserMedia);
      if (!hasMedia) {
        if (!cancelled) setCameraState("unsupported");
        return;
      }

      setCameraState("initializing");
      try {
        const DetectorClass = await resolveBarcodeDetectorClass();
        if (cancelled) return;
        if (!DetectorClass) {
          setCameraState("unsupported");
          return;
        }

        const requestedFormats = Array.isArray(formats) && formats.length > 0
          ? formats
          : SUPPORTED_BARCODE_FORMATS;
        let activeFormats = requestedFormats;
        if (typeof DetectorClass.getSupportedFormats === "function") {
          const supported = await DetectorClass.getSupportedFormats();
          const filtered = requestedFormats.filter((f) => supported.includes(f));
          if (filtered.length > 0) activeFormats = filtered;
        }

        detectorRef.current = new DetectorClass({ formats: activeFormats });
        let stream = null;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 },
              advanced: [{ focusMode: "continuous" }],
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => { });
        }
        setCameraState("active");

        let lastAttemptAt = 0;
        const scanFrame = async (timestamp = 0) => {
          if (cancelled) return;
          const videoEl = videoRef.current;
          if (
            timestamp - lastAttemptAt >= 120 &&
            videoEl &&
            videoEl.readyState >= 2 &&
            videoEl.videoWidth > 0 &&
            videoEl.videoHeight > 0 &&
            detectorRef.current
          ) {
            lastAttemptAt = timestamp;
            try {
              const detected = await detectorRef.current.detect(videoEl);
              if (Array.isArray(detected) && detected.length > 0) {
                const rawVal = normalizeBarcodeCode(detected[0]?.rawValue);
                const now = Date.now();
                const isSameDebounced =
                  rawVal &&
                  rawVal === lastScanRef.current.code &&
                  now - lastScanRef.current.time < 1200;

                if (rawVal && !isSameDebounced) {
                  lastScanRef.current = { code: rawVal, time: now };
                  const result = await onDetectedRef.current?.(rawVal);
                  if (!cancelled) {
                    setLastFeedback(result?.message || rawVal);
                  }
                  if (!continuousScanRef.current) {
                    onCloseRef.current?.();
                    return;
                  }
                }
              }
            } catch {
              /* ignore single frame detection failure */
            }
          }
          if (!cancelled) {
            rafRef.current = requestAnimationFrame(scanFrame);
          }
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err) {
        if (!cancelled) {
          const isPermissionErr =
            err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError";
          setCameraState(isPermissionErr ? "denied" : "unsupported");
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopMedia();
    };
  }, [formats, open]);

  if (!open) return null;

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const clean = normalizeBarcodeCode(manualCode);
    if (!clean) return;
    const result = await onBarcodeDetected?.(clean);
    setLastFeedback(result?.message || clean);
    setManualCode("");
    if (!continuousScan) {
      onClose?.();
    }
  };

  const modalContent = (
    <div
      className="pos-coupon-modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="pos-coupon-modal pos-scanner-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pos-camera-scanner-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pos-coupon-modal-head">
          <div className="pos-coupon-modal-title-wrap">
            <span className="pos-coupon-modal-icon">
              <QrCodeScannerIcon fontSize="small" />
            </span>
            <div>
              <h3 id="pos-camera-scanner-title" className="pos-coupon-modal-title">
                {title || translations.camerascan}
              </h3>
              <p className="pos-coupon-modal-subtitle">
                {subtitle || translations.camerascanhint}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="pos-coupon-modal-close"
            aria-label={translations.close}
            onClick={onClose}
          >
            <CloseIcon fontSize="small" />
          </button>
        </div>

        <div className="pos-scanner-modal-body">
          <div className="pos-scanner-viewport">
            {cameraState === "active" || cameraState === "initializing" ? (
              <>
                <video
                  ref={videoRef}
                  className="pos-scanner-video"
                  playsInline
                  muted
                  autoPlay
                />
                {cameraState === "initializing" && (
                  <div className="pos-scanner-overlay-msg">
                    <CircularProgress size={26} color="inherit" />
                    <span>{translations.startingcamera}</span>
                  </div>
                )}
              </>
            ) : (
              <div className="pos-scanner-fallback-box">
                <QrCodeScannerIcon className="pos-scanner-fallback-icon" />
                <p>
                  {cameraState === "denied"
                    ? translations.camerapermissiondenied
                    : translations.camerabarcodeunsupported}
                </p>
              </div>
            )}
          </div>

          {!hideManualInput && (
            <>
              <div className="pos-scanner-controls-row">
                <label className="pos-scanner-continuous-toggle">
                  <input
                    type="checkbox"
                    checked={continuousScan}
                    onChange={(e) => setContinuousScan(e.target.checked)}
                  />
                  <span>{translations.continuousscan}</span>
                </label>
                {lastFeedback ? (
                  <span className="pos-scanner-last-pill">{lastFeedback}</span>
                ) : null}
              </div>

              <form onSubmit={handleManualSubmit} className="pos-coupon-modal-input-row pos-scanner-manual-form">
                <input
                  type="text"
                  data-barcode-scan-ignore="true"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder={translations.enterorscanbarcode}
                  autoComplete="off"
                  autoFocus={cameraState !== "active"}
                />
                <button type="submit" className="pos-coupon-modal-apply-btn">
                  {translations.scanlookupaction}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return usePortal && typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
};

export default PosBarcodeScannerModal;
