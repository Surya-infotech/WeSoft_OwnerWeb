import { useEffect, useRef } from "react";
import { normalizeBarcodeCode } from "../utils/barcodeUtils";

/**
 * Global keyboard-wedge HID barcode scanner listener.
 * Buffers rapid keystrokes (<= maxInterKeyMs apart) terminated by Enter or Tab.
 * Never interferes with human typing inside inputs/textareas (> 45ms intervals).
 */
const useBarcodeScannerListener = ({
  onScan,
  enabled = true,
  maxInterKeyMs = 45,
  minLength = 4,
}) => {
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const bufferRef = useRef("");
  const firstKeyTimeRef = useRef(0);
  const lastKeyTimeRef = useRef(0);

  useEffect(() => {
    const resetBuffer = () => {
      bufferRef.current = "";
      firstKeyTimeRef.current = 0;
      lastKeyTimeRef.current = 0;
    };

    if (!enabled || typeof window === "undefined") {
      resetBuffer();
      return undefined;
    }

    const isEditableElement = (el) => {
      if (!el) return false;
      const tag = String(el.tagName || "").toUpperCase();
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(el.isContentEditable);
    };

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        resetBuffer();
        return;
      }

      const target = e.target;
      if (target && typeof target.closest === "function" && target.closest('[data-barcode-scan-ignore="true"]')) {
        resetBuffer();
        return;
      }

      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const key = e.key;

      if (key === "Enter" || key === "Tab") {
        const bufferedCode = normalizeBarcodeCode(bufferRef.current);
        const len = bufferedCode.length;
        const elapsedSinceLast = now - lastKeyTimeRef.current;
        const totalDuration = now - firstKeyTimeRef.current;
        const avgInterval = len > 1 ? totalDuration / (len - 1) : maxInterKeyMs + 1;
        const inEditable = isEditableElement(target);

        const isRapidScan =
          len >= minLength &&
          elapsedSinceLast <= Math.max(maxInterKeyMs * 2, 100) &&
          (!inEditable || avgInterval <= 35);

        if (isRapidScan) {
          e.preventDefault();
          e.stopPropagation();
          resetBuffer();
          onScanRef.current?.(bufferedCode, { sourceTarget: target });
          return;
        }

        resetBuffer();
        return;
      }

      // Non-printable navigation/control keys reset scanner state
      if (typeof key !== "string" || key.length !== 1) {
        if (key !== "Shift") {
          resetBuffer();
        }
        return;
      }

      const gap = lastKeyTimeRef.current > 0 ? now - lastKeyTimeRef.current : 0;
      if (bufferRef.current.length === 0 || gap > maxInterKeyMs) {
        bufferRef.current = key;
        firstKeyTimeRef.current = now;
      } else {
        bufferRef.current += key;
      }
      lastKeyTimeRef.current = now;
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      resetBuffer();
    };
  }, [enabled, maxInterKeyMs, minLength]);
};

export default useBarcodeScannerListener;
