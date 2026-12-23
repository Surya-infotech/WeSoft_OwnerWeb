import {
  buildPrepMetaLine,
  expandLabelsByCopies,
  formatLabelPriceText,
  getLabelTemplateById,
  renderBarcodeSvgMarkup,
  resolveEffectiveSymbology,
} from "./barcodeLabelTemplates.js";

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const sanitizeZplText = (value, maxLen = 42) => {
  const clean = String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[\^~]/g, " ")
    .trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1))}…`;
};

const renderStickerHtmlBlock = (label, tpl, options, translations) => {
  const {
    showBusinessName = true,
    showItemName = true,
    showHumanCode = true,
    showPrice = true,
    showPrepMeta = true,
    symbology = "AUTO",
  } = options || {};

  const { svgMarkup } = renderBarcodeSvgMarkup(label.barcodeValue, symbology, {
    height: tpl.barHeightPx,
    width: tpl.moduleWidth,
    displayValue: showHumanCode,
    fontSize: tpl.humanFontPx,
  });

  const headerParts = [label.businessName, label.branchName].filter(Boolean);
  const headerText = Array.from(new Set(headerParts)).join(" · ");
  const priceText = showPrice ? formatLabelPriceText(label) : "";
  const prepText = showPrepMeta ? buildPrepMetaLine(label, translations) : "";
  const subParts = [];
  if (label.subtitle) subParts.push(label.subtitle);
  if (label.skuOrCode && label.skuOrCode !== label.barcodeValue) subParts.push(label.skuOrCode);

  return `
    <div class="label-sticker">
      <div class="label-top">
        ${showBusinessName && headerText ? `<div class="label-brand">${escapeHtml(headerText)}</div>` : ""}
        ${showItemName ? `<div class="label-title">${escapeHtml(label.title)}</div>` : ""}
        ${subParts.length > 0 ? `<div class="label-sub">${escapeHtml(subParts.join(" · "))}</div>` : ""}
      </div>
      <div class="label-barcode-wrap">${svgMarkup}</div>
      <div class="label-bottom">
        ${priceText ? `<div class="label-price">${escapeHtml(priceText)}</div>` : ""}
        ${prepText ? `<div class="label-prep">${escapeHtml(prepText)}</div>` : ""}
      </div>
    </div>
  `;
};

/**
 * Builds the printable HTML string for Driver 1 (Universal Browser Thermal & A4 Print).
 */
const buildBarcodePrintHtml = ({
  labels = [],
  templateId = "thermal_40x30",
  options = {},
  translations = {},
}) => {
  const tpl = getLabelTemplateById(templateId);
  const expanded = expandLabelsByCopies(labels);
  if (expanded.length === 0) {
    return { ok: false, count: 0, html: "", pageCount: 0 };
  }

  let bodyHtml = "";
  let pageCss = "";
  let pageCount = expanded.length;

  if (tpl.category === "thermal") {
    pageCss = `
      @page {
        size: ${tpl.widthMm}mm ${tpl.heightMm}mm;
        margin: 0;
      }
      .label-sheet {
        display: block;
      }
      .label-sticker {
        width: ${tpl.widthMm}mm;
        height: ${tpl.heightMm}mm;
        padding: ${tpl.paddingMm}mm;
        page-break-after: always;
        break-after: page;
        border: none;
      }
      .label-sticker:last-child {
        page-break-after: auto;
        break-after: auto;
      }
    `;
    bodyHtml = `<div class="label-sheet">${expanded
      .map((lbl) => renderStickerHtmlBlock(lbl, tpl, options, translations))
      .join("")}</div>`;
  } else {
    const perPage = tpl.perPage || tpl.cols * tpl.rows || 24;
    const pages = [];
    for (let i = 0; i < expanded.length; i += perPage) {
      pages.push(expanded.slice(i, i + perPage));
    }
    pageCount = pages.length;

    pageCss = `
      @page {
        size: A4 portrait;
        margin: ${tpl.pageMarginTopMm || 0}mm ${tpl.pageMarginLeftMm || 0}mm;
      }
      .a4-page {
        display: grid;
        grid-template-columns: repeat(${tpl.cols}, ${tpl.widthMm}mm);
        grid-auto-rows: ${tpl.heightMm}mm;
        column-gap: ${tpl.colGapMm || 0}mm;
        row-gap: ${tpl.rowGapMm || 0}mm;
        page-break-after: always;
        break-after: page;
      }
      .a4-page:last-child {
        page-break-after: auto;
        break-after: auto;
      }
      .label-sticker {
        width: ${tpl.widthMm}mm;
        height: ${tpl.heightMm}mm;
        padding: ${tpl.paddingMm}mm;
        break-inside: avoid;
      }
    `;
    bodyHtml = pages
      .map(
        (pageItems) =>
          `<div class="a4-page">${pageItems
            .map((lbl) => renderStickerHtmlBlock(lbl, tpl, options, translations))
            .join("")}</div>`
      )
      .join("");
  }

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(translations.barcodelabelstudio)}</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    html, body {
      background: #ffffff;
      color: #000000;
      font-family: Arial, Helvetica, sans-serif;
    }
    ${pageCss}
    .label-sticker {
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: stretch;
      text-align: center;
      background: #ffffff;
    }
    .label-top {
      display: flex;
      flex-direction: column;
      gap: 0.4mm;
    }
    .label-brand {
      font-size: ${Math.max(5.5, tpl.metaFontPt - 0.5)}pt;
      color: #333333;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-weight: 600;
    }
    .label-title {
      font-size: ${tpl.titleFontPt}pt;
      font-weight: 700;
      line-height: 1.15;
      color: #000000;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      word-break: break-word;
    }
    .label-sub {
      font-size: ${Math.max(5.2, tpl.metaFontPt - 0.6)}pt;
      color: #444444;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .label-barcode-wrap {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      flex: 1;
      min-height: 0;
      padding: 0.4mm 0;
    }
    .label-barcode-wrap svg {
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      display: block;
      shape-rendering: crispEdges;
    }
    .label-bottom {
      display: flex;
      flex-direction: column;
      gap: 0.3mm;
    }
    .label-price {
      font-size: ${tpl.priceFontPt}pt;
      font-weight: 800;
      line-height: 1.1;
      color: #000000;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .label-prep {
      font-size: ${tpl.metaFontPt}pt;
      line-height: 1.15;
      color: #111111;
      font-weight: 600;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      word-break: break-word;
    }
  </style>
</head>
<body>${bodyHtml}</body>
</html>`;

  return { ok: true, count: expanded.length, pageCount, html };
};

/**
 * Driver 1: Universal Browser Thermal & A4 Sticker Print via hidden iframe with exact @page dimensions.
 */
export const printBarcodeLabelsBrowser = ({
  labels = [],
  templateId = "thermal_40x30",
  options = {},
  translations = {},
}) => {
  const built = buildBarcodePrintHtml({ labels, templateId, options, translations });
  if (!built.ok) {
    return { ok: false, count: 0 };
  }
  const { html, count } = built;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 800);
  };

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    cleanup();
    return { ok: false, count: 0 };
  }

  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.onafterprint = cleanup;
      iframe.contentWindow.print();
    } catch {
      cleanup();
    }
  };

  setTimeout(triggerPrint, 250);
  return { ok: true, count };
};

/**
 * Driver 2: Pure JS Zebra ZPL Generator (^XA ... ^XZ blocks at 203 dpi).
 */
export const generateZplLabels = ({
  labels = [],
  templateId = "thermal_40x30",
  options = {},
  translations = {},
}) => {
  const tpl = getLabelTemplateById(templateId);
  const expanded = expandLabelsByCopies(labels);
  if (expanded.length === 0) return "";

  const {
    showBusinessName = true,
    showItemName = true,
    showHumanCode = true,
    showPrice = true,
    showPrepMeta = true,
    symbology = "AUTO",
  } = options || {};

  const dotsPerMm = 8; // 203 dpi standard thermal printer
  const pw = Math.round(tpl.widthMm * dotsPerMm);
  const ll = Math.round(tpl.heightMm * dotsPerMm);
  const padX = Math.max(12, Math.round((tpl.paddingMm || 2) * dotsPerMm));
  const usableWidth = Math.max(160, pw - padX * 2);
  const hriFlag = showHumanCode ? "Y" : "N";
  const barWidth = tpl.zplBarWidth || 2;
  const barHeight = Math.min(tpl.zplBarHeight || 54, Math.max(36, Math.round(ll * 0.32)));

  const blocks = expanded.map((label) => {
    const code = String(label.barcodeValue || "").trim() || "000000";
    const effSymb = resolveEffectiveSymbology(code, symbology);
    const headerText = Array.from(new Set([label.businessName, label.branchName].filter(Boolean))).join(" - ");
    const titleText = sanitizeZplText(label.title, tpl.widthMm >= 55 ? 36 : 26);
    const priceText = showPrice ? sanitizeZplText(formatLabelPriceText(label), 32) : "";
    const prepText = showPrepMeta ? sanitizeZplText(buildPrepMetaLine(label, translations), 88) : "";

    const lines = [
      "^XA",
      "^CI28",
      `^PW${pw}`,
      `^LL${ll}`,
      "^LH0,0",
    ];

    let cursorY = 12;

    if (showBusinessName && headerText) {
      lines.push(`^FO${padX},${cursorY}^A0N,18,18^FB${usableWidth},1,0,C^FD${sanitizeZplText(headerText, 38)}^FS`);
      cursorY += 20;
    }

    if (showItemName && titleText) {
      const titleFontH = tpl.widthMm >= 55 ? 24 : 20;
      lines.push(`^FO${padX},${cursorY}^A0N,${titleFontH},${titleFontH}^FB${usableWidth},2,2,C^FD${titleText}^FS`);
      cursorY += titleText.length > 20 ? titleFontH * 2 + 4 : titleFontH + 6;
    }

    const estModules =
      effSymb === "EAN13" ? 95 : effSymb === "EAN8" ? 67 : (11 * code.length + 35);
    let effectiveBarWidth = barWidth;
    while (effectiveBarWidth > 1 && estModules * effectiveBarWidth > usableWidth) {
      effectiveBarWidth -= 1;
    }
    const estWidth = Math.min(usableWidth, estModules * effectiveBarWidth);
    const barcodeX = Math.max(padX, Math.round((pw - estWidth) / 2));
    lines.push(`^FO${barcodeX},${cursorY}^BY${effectiveBarWidth},2,${barHeight}`);
    if (effSymb === "EAN13") {
      lines.push(`^BEN,${barHeight},${hriFlag},N^FD${code}^FS`);
    } else if (effSymb === "EAN8") {
      lines.push(`^B8N,${barHeight},${hriFlag},N^FD${code}^FS`);
    } else {
      lines.push(`^BCN,${barHeight},${hriFlag},N,N^FD${code}^FS`);
    }
    cursorY += barHeight + (showHumanCode ? 22 : 8);

    if (priceText && cursorY < ll - 16) {
      lines.push(`^FO${padX},${cursorY}^A0N,24,24^FB${usableWidth},1,0,C^FD${priceText}^FS`);
      cursorY += 26;
    }

    if (prepText && cursorY < ll - 12) {
      lines.push(`^FO${padX},${cursorY}^A0N,16,16^FB${usableWidth},2,1,C^FD${prepText}^FS`);
    }

    lines.push("^XZ");
    return lines.join("\n");
  });

  return blocks.join("\n\n");
};

export const downloadZplFile = (zplContent, filename = "savoryops-labels.zpl") => {
  if (!zplContent) return;
  const blob = new Blob([zplContent], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const sendZplToNetworkPrinter = async ({
  ip,
  port = 9100,
  zpl,
  relayUrl = "http://localhost:9101/print-zpl",
}) => {
  const cleanIp = String(ip || "").trim();
  if (!cleanIp) {
    throw new Error("Printer IP address is required.");
  }
  const cleanPort = Math.max(1, Math.min(65535, Number(port) || 9100));
  const cleanRelay = String(relayUrl || "").trim() || "http://localhost:9101/print-zpl";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(cleanRelay, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip: cleanIp, port: cleanPort, zpl }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(text || `Relay error HTTP ${response.status}`);
    }
    return await response.json().catch(() => ({ ok: true }));
  } finally {
    clearTimeout(timer);
  }
};
