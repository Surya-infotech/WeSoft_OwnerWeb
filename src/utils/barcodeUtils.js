import {
  normalizeScaleBarcodeConfig,
  normalizeScalePluCode,
  parseScaleBarcode,
} from "./scaleBarcodeParser";

const SCANNER_MUTED_STORAGE_KEY = "savoryops_pos_scanner_muted";

let sharedAudioCtx = null;

/**
 * Trims and normalizes a barcode or SKU code string.
 */
export const normalizeBarcodeCode = (raw) => String(raw ?? "").trim();

/**
 * Generates an internal valid 13-digit EAN-13 barcode (GS1 in-store prefix "200").
 */
export const generateInternalEan13Barcode = (ownerId = 0) => {
  const ownerSegment = String(Math.abs(Number(ownerId) || 0))
    .padStart(4, "0")
    .slice(-4);
  const timeSegment = String(Date.now() % 1000).padStart(3, "0");
  const randSegment = String(Math.floor(Math.random() * 100)).padStart(2, "0");
  const base12 = `200${ownerSegment}${timeSegment}${randSegment}`.slice(0, 12);

  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    const digit = Number(base12[i]) || 0;
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${base12}${checkDigit}`;
};

/**
 * Builds an O(1) lookup Map from active branch items:
 * priority: primary barcode -> secondary pack barcode -> scale PLU map -> exact SKU -> case-insensitive SKU.
 */
export const buildBarcodeIndexMap = (items = [], scaleBarcodeConfig = null) => {
  const indexMap = new Map();
  const scalePluMap = new Map();
  indexMap._scalePluMap = scalePluMap;
  indexMap._scaleConfig = normalizeScaleBarcodeConfig(scaleBarcodeConfig || {});
  if (!Array.isArray(items)) return indexMap;

  // 1) Primary barcodes
  for (const item of items) {
    if (!item) continue;
    const primary = normalizeBarcodeCode(item.barcode);
    if (primary && !indexMap.has(primary)) {
      indexMap.set(primary, {
        item,
        matchedBy: "barcode",
        matchedCode: primary,
        packQty: 1,
        label: "",
      });
    }
    const normalizedPlu = normalizeScalePluCode(item.scalePluCode);
    if (normalizedPlu && !scalePluMap.has(normalizedPlu)) {
      scalePluMap.set(normalizedPlu, item);
    }
  }

  // 2) Secondary / Multi-pack barcodes
  for (const item of items) {
    if (!item || !Array.isArray(item.secondaryBarcodes)) continue;
    for (const sec of item.secondaryBarcodes) {
      const code = normalizeBarcodeCode(sec?.code);
      if (code && !indexMap.has(code)) {
        const packNum = Number(sec?.packQty);
        indexMap.set(code, {
          item,
          matchedBy: "secondary_barcode",
          matchedCode: code,
          packQty: Number.isFinite(packNum) && packNum >= 1 ? Math.round(packNum) : 1,
          label: normalizeBarcodeCode(sec?.label),
        });
      }
    }
  }

  // 3) SKU fallback (exact + case-insensitive secondary key)
  for (const item of items) {
    if (!item) continue;
    const sku = normalizeBarcodeCode(item.sku);
    if (!sku) continue;
    const entry = {
      item,
      matchedBy: "sku",
      matchedCode: sku,
      packQty: 1,
      label: "",
    };
    if (!indexMap.has(sku)) {
      indexMap.set(sku, entry);
    }
    const ciKey = `sku_ci:${sku.toLowerCase()}`;
    if (!indexMap.has(ciKey)) {
      indexMap.set(ciKey, entry);
    }
  }

  return indexMap;
};

/**
 * Looks up a scanned or typed code in the memoized barcodeIndexMap,
 * including configured GS1/EAN-13 weighing-scale PLU barcodes.
 */
export const lookupBarcodeFromIndex = (barcodeIndexMap, rawCode, scaleConfigOverride = null) => {
  if (!(barcodeIndexMap instanceof Map)) return null;
  const clean = normalizeBarcodeCode(rawCode);
  if (!clean) return null;

  const direct = barcodeIndexMap.get(clean);
  if (direct) return direct;

  const effectiveConfig = scaleConfigOverride
    ? normalizeScaleBarcodeConfig(scaleConfigOverride)
    : barcodeIndexMap._scaleConfig;

  if (effectiveConfig?.enabled && barcodeIndexMap._scalePluMap instanceof Map) {
    const parsed = parseScaleBarcode(clean, effectiveConfig);
    if (parsed.isScaleBarcode && parsed.normalizedPlu) {
      const weightItem = barcodeIndexMap._scalePluMap.get(parsed.normalizedPlu);
      if (weightItem) {
        return {
          item: weightItem,
          matchedBy: "scale_barcode",
          matchedCode: parsed.pluCode,
          packQty: 1,
          label: "",
          scaleData: parsed,
        };
      }
    }
  }

  return barcodeIndexMap.get(`sku_ci:${clean.toLowerCase()}`) || null;
};

export const getScannerSoundMuted = () => {
  try {
    return localStorage.getItem(SCANNER_MUTED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
};

export const setScannerSoundMuted = (muted) => {
  try {
    localStorage.setItem(SCANNER_MUTED_STORAGE_KEY, muted ? "true" : "false");
  } catch {
    /* ignore storage errors */
  }
};

/**
 * Plays non-blocking WebAudio feedback for barcode scans.
 * @param {"success" | "addon" | "error"} kind
 * @param {boolean} muted
 */
export const playScanFeedbackSound = (kind = "success", muted = false) => {
  if (muted || typeof window === "undefined") return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;

  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioContextClass();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => { });
    }

    const now = sharedAudioCtx.currentTime;
    const playTone = (freq, startOffset, duration, type = "sine", peakGain = 0.08) => {
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.01);
    };

    if (kind === "error") {
      playTone(240, 0, 0.11, "triangle", 0.09);
      playTone(175, 0.13, 0.14, "triangle", 0.09);
    } else if (kind === "addon") {
      playTone(880, 0, 0.08, "sine", 0.075);
      playTone(1175, 0.09, 0.12, "sine", 0.08);
    } else {
      playTone(1245, 0, 0.06, "sine", 0.07);
      playTone(1660, 0.065, 0.09, "sine", 0.075);
    }
  } catch {
    /* ignore audio errors on locked browsers */
  }
};

/**
 * Extracts a signed GC1.<payload>.<sig> token from a raw scanned string or claim/QR URL.
 */
export const extractGiftCardQrToken = (rawInput) => {
  const str = String(rawInput || "").trim();
  if (!str) return "";
  if (str.startsWith("GC1.")) {
    const directMatch = str.match(/^GC1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
    return directMatch ? directMatch[0] : "";
  }
  try {
    if (/^https?:\/\//i.test(str) || str.includes("claimToken=") || str.includes("qrToken=")) {
      const parsedUrl = str.startsWith("http")
        ? new URL(str)
        : new URL(`https://local.invalid/?${str.replace(/^\?/, "")}`);
      const paramToken =
        parsedUrl.searchParams.get("claimToken") ||
        parsedUrl.searchParams.get("qrToken") ||
        parsedUrl.searchParams.get("token");
      if (paramToken) {
        const cleanParam = String(paramToken).trim();
        if (cleanParam.startsWith("GC1.")) {
          const paramMatch = cleanParam.match(/^GC1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
          if (paramMatch) return paramMatch[0];
        }
      }
    }
  } catch {
    /* ignore malformed URL and fall back to pattern scan */
  }
  const embeddedMatch = str.match(/GC1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
  return embeddedMatch ? embeddedMatch[0] : "";
};

/**
 * Verifies a scanned Gift Card QR token against the POS balance endpoint.
 */
export const verifyPosGiftCardQrBalance = async ({
  backendUrl,
  ownerId,
  branchId,
  isPublic = false,
  token = "",
  qrToken = "",
}) => {
  const cleanQr = extractGiftCardQrToken(qrToken);
  if (!cleanQr || !backendUrl || !ownerId || !branchId) {
    return { ok: false, message: "" };
  }
  const url = isPublic
    ? `${backendUrl}/Owner/Home/PublicPosCheckGiftCardBalance/${ownerId}/${branchId}`
    : `${backendUrl}/Owner/Home/CheckGiftCardBalance/${ownerId}/${branchId}`;
  const res = await fetch(url, {
    method: "POST",
    headers: isPublic
      ? { "Content-Type": "application/json" }
      : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
    body: JSON.stringify({ qrToken: cleanQr }),
  });
  const data = await res.json().catch(() => ({}));
  const cardStatus = String(data?.giftCard?.status || "").trim().toLowerCase();
  if (!res.ok || data?.valid === false || !data?.giftCard || (cardStatus && cardStatus !== "active")) {
    return { ok: false, message: data?.message || "" };
  }
  return { ok: true, giftCard: data.giftCard, qrToken: cleanQr };
};

/**
 * Validates balance & uniqueness and builds a new applied gift card entry.
 */
export const resolveScannedGiftCardItem = ({
  giftCard,
  qrToken,
  grossDue = 0,
  appliedGiftCards = [],
}) => {
  const cardStatus = String(giftCard?.status || "active").trim().toLowerCase();
  if (cardStatus !== "active") {
    const statusKeyMap = {
      frozen: "gcfrozen",
      expired: "expired",
      cancelled: "cancelled",
    };
    return { errorKey: statusKeyMap[cardStatus] || "gczerobalance" };
  }
  const availBal = Number(giftCard?.currentBalance || 0);
  if (availBal <= 0) return { errorKey: "gczerobalance" };
  const exists = appliedGiftCards.some(
    (item) => Number(item.giftCardId) === Number(giftCard.giftCardId)
  );
  if (exists) return { errorKey: "gcalreadyapplied" };
  const currentPaid = appliedGiftCards.reduce(
    (sum, c) => sum + Math.max(0, Number(c.amount || 0)),
    0
  );
  const remaining = Math.max(
    0,
    Math.round((Number(grossDue || 0) - currentPaid + Number.EPSILON) * 100) / 100
  );
  const defaultApply =
    Math.round((Math.min(availBal, remaining) + Number.EPSILON) * 100) / 100;
  return {
    errorKey: null,
    entry: {
      giftCardId: giftCard.giftCardId,
      maskedCode: giftCard.maskedCode,
      qrToken,
      availableBalance: availBal,
      amount: defaultApply,
    },
  };
};
