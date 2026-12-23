import JsBarcode from "jsbarcode";
import { formatCurrencyFromDetails } from "./FormatCurrency.js";
import { verifyEan13CheckDigit } from "./scaleBarcodeParser.js";

export const BARCODE_LABEL_TEMPLATES = [
  {
    id: "thermal_40x30",
    category: "thermal",
    labelKey: "templateThermal40x30",
    widthMm: 40,
    heightMm: 30,
    paddingMm: 1.6,
    barHeightPx: 38,
    moduleWidth: 1.5,
    humanFontPx: 9,
    titleFontPt: 7.5,
    metaFontPt: 6.2,
    priceFontPt: 8.5,
    zplBarWidth: 2,
    zplBarHeight: 54,
    escPaperWidth: "58mm",
  },
  {
    id: "thermal_50x25",
    category: "thermal",
    labelKey: "templateThermal50x25",
    widthMm: 50,
    heightMm: 25,
    paddingMm: 1.5,
    barHeightPx: 28,
    moduleWidth: 1.4,
    humanFontPx: 8.5,
    titleFontPt: 7.5,
    metaFontPt: 6,
    priceFontPt: 8,
    zplBarWidth: 2,
    zplBarHeight: 46,
    escPaperWidth: "58mm",
  },
  {
    id: "thermal_58x40",
    category: "thermal",
    labelKey: "templateThermal58x40",
    widthMm: 58,
    heightMm: 40,
    paddingMm: 2,
    barHeightPx: 38,
    moduleWidth: 1.55,
    humanFontPx: 10,
    titleFontPt: 8.5,
    metaFontPt: 7,
    priceFontPt: 9.5,
    zplBarWidth: 2,
    zplBarHeight: 64,
    escPaperWidth: "58mm",
  },
  {
    id: "thermal_100x50",
    category: "thermal",
    labelKey: "templateThermal100x50",
    widthMm: 100,
    heightMm: 50,
    paddingMm: 3,
    barHeightPx: 54,
    moduleWidth: 2.1,
    humanFontPx: 12,
    titleFontPt: 11,
    metaFontPt: 8.5,
    priceFontPt: 12,
    zplBarWidth: 3,
    zplBarHeight: 92,
    escPaperWidth: "80mm",
  },
  {
    id: "a4_24",
    category: "a4",
    labelKey: "templateA424Up",
    cols: 3,
    rows: 8,
    perPage: 24,
    widthMm: 70,
    heightMm: 37,
    pageMarginTopMm: 0.5,
    pageMarginLeftMm: 0,
    colGapMm: 0,
    rowGapMm: 0,
    paddingMm: 2.2,
    barHeightPx: 36,
    moduleWidth: 1.55,
    humanFontPx: 9.5,
    titleFontPt: 8.5,
    metaFontPt: 6.8,
    priceFontPt: 9.5,
    zplBarWidth: 2,
    zplBarHeight: 62,
    escPaperWidth: "80mm",
  },
  {
    id: "a4_30",
    category: "a4",
    labelKey: "templateA430Up",
    cols: 3,
    rows: 10,
    perPage: 30,
    widthMm: 66.7,
    heightMm: 25.4,
    pageMarginTopMm: 21.5,
    pageMarginLeftMm: 4.95,
    colGapMm: 0,
    rowGapMm: 0,
    paddingMm: 1.5,
    barHeightPx: 26,
    moduleWidth: 1.4,
    humanFontPx: 8.5,
    titleFontPt: 7.5,
    metaFontPt: 6,
    priceFontPt: 8,
    zplBarWidth: 2,
    zplBarHeight: 46,
    escPaperWidth: "58mm",
  },
  {
    id: "a4_40",
    category: "a4",
    labelKey: "templateA440Up",
    cols: 4,
    rows: 10,
    perPage: 40,
    widthMm: 52.5,
    heightMm: 29.7,
    pageMarginTopMm: 0,
    pageMarginLeftMm: 0,
    colGapMm: 0,
    rowGapMm: 0,
    paddingMm: 1.6,
    barHeightPx: 30,
    moduleWidth: 1.25,
    humanFontPx: 8.5,
    titleFontPt: 7.5,
    metaFontPt: 6,
    priceFontPt: 8,
    zplBarWidth: 2,
    zplBarHeight: 50,
    escPaperWidth: "58mm",
  },
];

export const getLabelTemplateById = (templateId) => {
  return (
    BARCODE_LABEL_TEMPLATES.find((t) => t.id === templateId) ||
    BARCODE_LABEL_TEMPLATES[0]
  );
};

export const getDefaultTemplateForSource = (sourceType) => {
  if (sourceType === "purchase") return "thermal_58x40";
  if (sourceType === "ingredient") return "thermal_50x25";
  return "thermal_40x30";
};

const isValidEan8 = (raw) => {
  const code = String(raw || "").trim();
  if (!/^\d{8}$/.test(code)) return false;
  let sum = 0;
  for (let i = 0; i < 7; i += 1) {
    sum += Number(code[i]) * (i % 2 === 0 ? 3 : 1);
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(code[7]);
};

export const resolveEffectiveSymbology = (rawCode, preferred = "AUTO") => {
  const code = String(rawCode || "").trim();
  const pref = String(preferred || "AUTO").toUpperCase();
  if (pref === "CODE128") return "CODE128";
  if (pref === "EAN13") {
    return verifyEan13CheckDigit(code) ? "EAN13" : "CODE128";
  }
  if (pref === "EAN8") {
    return isValidEan8(code) ? "EAN8" : "CODE128";
  }
  if (verifyEan13CheckDigit(code)) return "EAN13";
  if (isValidEan8(code)) return "EAN8";
  return "CODE128";
};

/**
 * Generates clean vector SVG markup via JsBarcode, automatically falling back to CODE128
 * when the code does not match EAN check digits so rendering never throws.
 */
export const renderBarcodeSvgMarkup = (
  rawCode,
  preferredSymbology = "AUTO",
  {
    height = 34,
    width = 1.4,
    displayValue = true,
    fontSize = 9,
  } = {}
) => {
  const code = String(rawCode || "").trim() || "000000";
  const format = resolveEffectiveSymbology(code, preferredSymbology);

  const quietMargin = Math.max(16, Math.ceil(width * 12));

  const attemptRender = (fmt) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    JsBarcode(svg, code, {
      format: fmt,
      width,
      height,
      displayValue,
      fontSize,
      margin: 0,
      marginTop: 2,
      marginBottom: 2,
      marginLeft: quietMargin,
      marginRight: quietMargin,
      textMargin: 1.5,
      background: "#ffffff",
      lineColor: "#000000",
      fontOptions: "600",
      font: "'Consolas', 'Roboto Mono', monospace",
      valid: (ok) => {
        if (!ok) {
          throw new Error(`Invalid code for ${fmt}`);
        }
      },
    });
    const rawW = parseFloat(svg.getAttribute("width"));
    const rawH = parseFloat(svg.getAttribute("height"));
    if (Number.isFinite(rawW) && Number.isFinite(rawH) && rawW > 0 && rawH > 0 && !svg.getAttribute("viewBox")) {
      svg.setAttribute("viewBox", `0 0 ${rawW} ${rawH}`);
    }
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    svg.setAttribute("shape-rendering", "crispEdges");
    svg.style.maxWidth = "100%";
    svg.style.height = "auto";
    svg.style.display = "block";
    return { svgMarkup: svg.outerHTML, formatUsed: fmt };
  };

  try {
    return attemptRender(format);
  } catch {
    try {
      return attemptRender("CODE128");
    } catch {
      return { svgMarkup: "", formatUsed: "CODE128" };
    }
  }
};

export const formatLabelPriceText = (label) => {
  if (!label || label.rawPrice === undefined || label.rawPrice === null) return "";
  const formatted = formatCurrencyFromDetails(label.rawPrice, label);
  const withUnit =
    label.pricingMode === "weight" && label.weightUnit
      ? `${formatted}/${label.weightUnit}`
      : formatted;
  return label.taxIncludedLabel
    ? `${withUnit} (${label.taxIncludedLabel})`
    : withUnit;
};

export const buildPrepMetaLine = (label, translations = {}) => {
  if (!label) return "";
  const parts = [];
  if (label.packedDate) {
    parts.push(`${translations.labelprepshort}: ${label.packedDate}`);
  }
  if (label.expiryDate) {
    parts.push(`${translations.labelexpshort}: ${label.expiryDate}`);
  }
  if (label.batchNo) {
    parts.push(`${translations.labelbatchshort}: ${label.batchNo}`);
  }
  if (label.storageNote) {
    parts.push(`${translations.labelbinshort}: ${label.storageNote}`);
  }
  return parts.join(" | ");
};

export const expandLabelsByCopies = (labels = []) => {
  const expanded = [];
  for (const label of labels) {
    const count = Math.min(500, Math.max(1, Math.round(Number(label?.copies) || 1)));
    for (let i = 0; i < count; i += 1) {
      expanded.push(label);
    }
  }
  return expanded;
};
