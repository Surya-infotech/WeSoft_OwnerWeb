import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import { formatOrderDateTime, formatOrderPrice } from "./orderHelpers.js";
import { formatOrderItemQtyLabel, getOrderItemBaseLineAmount, isWeightedOrderItem } from "../../../utils/scaleBarcodeParser.js";

const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/**
 * Normalizes a base64 string or data URI into a valid data URI.
 */
const normalizeBase64Image = (base64) => {
  if (!base64 || typeof base64 !== "string") return null;
  const trimmed = base64.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:")) return trimmed;

  // Detect mime type from raw base64 header or default to png
  let mime = "image/png";
  if (trimmed.startsWith("/9j/")) {
    mime = "image/jpeg";
  } else if (trimmed.startsWith("iVBOR")) {
    mime = "image/png";
  } else if (trimmed.startsWith("R0lGOD")) {
    mime = "image/gif";
  } else if (trimmed.startsWith("UklGR")) {
    mime = "image/webp";
  } else if (trimmed.startsWith("PHN2Zy") || trimmed.startsWith("PD94b")) {
    mime = "image/svg+xml";
  }

  return `data:${mime};base64,${trimmed}`;
};

/**
 * Extracts and resolves the base64 logo from orderData if provided by the backend.
 */
const getLogoBase64FromOrder = (orderData) => {
  if (!orderData || typeof orderData !== "object") return null;
  const candidate = orderData.logobase64 || orderData.logoBase64;
  if (candidate && typeof candidate === "string" && candidate.trim()) {
    return normalizeBase64Image(candidate);
  }
  return null;
};

/**
 * Loads an image URL as base64 data URL to prevent cross-origin canvas tainting in html2canvas.
 */
const loadLogoAsBase64 = async (url) => {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:")) return normalizeBase64Image(trimmed);

  try {
    const response = await fetch(trimmed, { mode: "cors" });
    if (!response.ok) throw new Error("Fetch failed");
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    try {
      return await new Promise((resolve) => {
        const img = new window.Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = img.naturalWidth || img.width;
            canvas.height = img.naturalHeight || img.height;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL("image/png"));
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = trimmed;
      });
    } catch {
      return null;
    }
  }
};

/**
 * CSS stylesheet exactly matching SavoryOps_UserWebsite / SavoryOps_UserApp
 */
const generateInvoiceStyles = () => `
  @page {
    size: A4;
    margin: 0;
  }
  .invoice-wrapper {
    box-sizing: border-box;
    font-family: Arial, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    margin: 0 auto;
    padding: 0;
    background-color: #ffffff;
    color: #333333;
    font-size: 12px;
    line-height: 1.35;
    width: 100%;
    max-width: 794px;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .invoice-wrapper * {
    box-sizing: border-box;
  }
  .invoice-wrapper .header {
    text-align: center;
    border-bottom: 2px solid #28a745;
    padding-bottom: 10px;
    margin-bottom: 15px;
    background-color: #ffffff;
    padding: 15px;
    border-radius: 6px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    position: relative;
    min-height: 95px;
    box-sizing: border-box;
  }
  .invoice-wrapper .logo {
    position: absolute;
    left: 15px;
    top: 15px;
    width: 70px;
    height: 70px;
    max-width: 70px;
    max-height: 70px;
    object-fit: contain;
    border-radius: 4px;
    display: block;
  }
  .invoice-wrapper .header-content {
    margin: 0 95px;
    min-height: 65px;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .invoice-wrapper .header-content.no-logo {
    margin: 0 95px;
  }
  .invoice-wrapper .header h1 {
    color: #28a745;
    margin: 0 0 5px 0;
    font-size: 20px;
    font-weight: bold;
    text-transform: capitalize;
    letter-spacing: 0.2px;
  }
  .invoice-wrapper .header h2 {
    color: #333333;
    margin: 0 0 6px 0;
    font-size: 16px;
    font-weight: 600;
  }
  .invoice-wrapper .header p {
    margin: 0;
    font-size: 11px;
    color: #666666;
  }
  .invoice-wrapper .header-date {
    position: absolute;
    right: 15px;
    bottom: 15px;
    text-align: right;
    font-size: 11px;
    color: #444444;
  }
  .invoice-wrapper .order-info {
    margin-bottom: 15px;
    width: 100%;
    box-sizing: border-box;
  }
  .invoice-wrapper .order-info-row-full {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 15px;
  }
  .invoice-wrapper .order-info-row-full .info-item {
    display: flex;
    align-items: center;
    padding: 0;
  }
  .invoice-wrapper .info-row-wrapper {
    display: flex;
    gap: 15px;
    margin-bottom: 15px;
    flex-wrap: wrap;
  }
  .invoice-wrapper .info-card {
    flex: 1 1 0;
    background-color: #ffffff;
    padding: 12px;
    border-radius: 6px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    min-width: 0;
    box-sizing: border-box;
  }
  .invoice-wrapper .info-card h3 {
    color: #28a745;
    border-bottom: 1px solid #eeeeee;
    padding-bottom: 5px;
    margin: 0 0 10px 0;
    font-size: 14px;
    font-weight: 600;
  }
  .invoice-wrapper .info-list {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .invoice-wrapper .info-item {
    display: flex;
    align-items: flex-start;
    padding: 2px 0;
    font-size: 11px;
    line-height: 1.35;
  }
  .invoice-wrapper .order-info-row {
    justify-content: space-between;
    gap: 10px;
  }
  .invoice-wrapper .info-pair {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .invoice-wrapper .info-pair-right {
    justify-content: flex-end;
  }
  .invoice-wrapper .info-label {
    font-weight: bold;
    color: #555555;
    font-size: 11px;
    flex-shrink: 0;
  }
  .invoice-wrapper .info-value {
    color: #333333;
    font-size: 11px;
    margin-left: 5px;
    word-break: break-word;
  }
  .invoice-wrapper .status-badge {
    background-color: #28a745;
    color: #ffffff;
    padding: 2px 6px;
    border-radius: 8px;
    font-size: 10px;
    font-weight: bold;
    margin-left: 5px;
    text-transform: capitalize;
  }
  .invoice-wrapper .status-pending {
    background-color: #ffc107;
    color: #333333;
  }
  .invoice-wrapper .status-completed {
    background-color: #28a745;
    color: #ffffff;
  }
  .invoice-wrapper .status-unpaid {
    background-color: #dc3545;
    color: #ffffff;
  }
  .invoice-wrapper .status-paid {
    background-color: #28a745;
    color: #ffffff;
  }
  .invoice-wrapper .status-refunded {
    background-color: #8b5cf6;
    color: #ffffff;
  }
  .invoice-wrapper .status-void {
    background-color: #64748b;
    color: #ffffff;
  }
  .invoice-wrapper .items-section-title {
    color: #28a745;
    margin: 0 0 10px 0;
    font-size: 14px;
    font-weight: bold;
  }
  .invoice-wrapper .items-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 15px;
    background-color: #ffffff;
    border-radius: 6px;
    overflow: hidden;
    border: 1px solid #dddddd;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    font-size: 11px;
  }
  .invoice-wrapper .items-table th,
  .invoice-wrapper .items-table td {
    border: 1px solid #dddddd;
    padding: 6px 8px;
    text-align: left;
    vertical-align: top;
  }
  .invoice-wrapper .price-column,
  .invoice-wrapper .amount-column {
    text-align: right !important;
    white-space: nowrap;
  }
  .invoice-wrapper .qty-column {
    text-align: center !important;
    white-space: nowrap;
  }
  .invoice-wrapper .items-table th {
    background-color: #28a745;
    color: #ffffff;
    font-weight: bold;
    font-size: 11px;
  }
  .invoice-wrapper .items-table tr:nth-child(even) {
    background-color: #f9f9f9;
  }
  .invoice-wrapper .addon-item {
    margin-left: 15px;
    font-style: italic;
    color: #666666;
    font-size: 10px;
    display: block;
    margin-top: 2px;
  }
  .invoice-wrapper .special-instructions {
    color: #dc3545;
    font-style: italic;
    margin-top: 3px;
    font-size: 10px;
    display: block;
  }
  .invoice-wrapper .summary {
    margin-top: 15px;
    background-color: #ffffff;
    padding: 15px;
    border-radius: 6px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    box-sizing: border-box;
  }
  .invoice-wrapper .summary h3 {
    color: #28a745;
    border-bottom: 1px solid #eeeeee;
    padding-bottom: 5px;
    margin: 0 0 10px 0;
    font-size: 14px;
    font-weight: 600;
  }
  .invoice-wrapper .summary-row {
    display: flex;
    justify-content: space-between;
    margin-bottom: 5px;
    padding: 2px 0;
    font-size: 11px;
    color: #444444;
  }
  .invoice-wrapper .total-row {
    font-weight: bold;
    font-size: 14px;
    border-top: 2px solid #28a745;
    padding-top: 8px;
    margin-top: 8px;
    color: #28a745;
  }
  .invoice-wrapper .cancelled-section-title {
    color: #dc2626;
    margin: 18px 0 10px 0;
    font-size: 14px;
    font-weight: bold;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .invoice-wrapper .cancelled-section-title::before {
    content: "";
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background-color: #dc2626;
  }
  .invoice-wrapper .cancelled-items-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 15px;
    background-color: #ffffff;
    border-radius: 6px;
    overflow: hidden;
    border: 1px solid #fecaca;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    font-size: 11px;
  }
  .invoice-wrapper .cancelled-items-table th {
    background-color: #dc2626;
    color: #ffffff;
    font-weight: bold;
    font-size: 11px;
    padding: 6px 8px;
    border: 1px solid #dc2626;
    text-align: left;
  }
  .invoice-wrapper .cancelled-items-table td {
    border: 1px solid #fee2e2;
    padding: 6px 8px;
    text-align: left;
    vertical-align: top;
  }
  .invoice-wrapper .cancelled-items-table tr:nth-child(even) {
    background-color: #fffbfb;
  }
  .invoice-wrapper .cancelled-badge {
    display: inline-block;
    background-color: #fee2e2;
    color: #dc2626;
    border: 1px solid #fca5a5;
    border-radius: 4px;
    padding: 1px 6px;
    font-size: 9px;
    font-weight: bold;
    margin-left: 6px;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    vertical-align: middle;
  }
  .invoice-wrapper .cancelled-item-name {
    color: #991b1b;
  }
  .invoice-wrapper .cancellation-info-box {
    margin-top: 6px;
    padding: 6px 8px;
    background-color: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 4px;
    font-size: 10px;
    color: #7f1d1d;
    line-height: 1.45;
  }
  .invoice-wrapper .cancellation-meta-row {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-bottom: 2px;
  }
  .invoice-wrapper .cancellation-meta-row:last-child {
    margin-bottom: 0;
  }
  .invoice-wrapper .cancellation-meta-row .meta-label {
    font-weight: bold;
    color: #b91c1c;
  }
  .invoice-wrapper .cancellation-meta-row .meta-value {
    color: #450a0a;
  }
  .invoice-wrapper .cancelled-price-text {
    color: #991b1b;
  }
  .invoice-wrapper .refund-deduction-row {
    font-weight: bold;
    color: #dc2626;
    background-color: #fef2f2;
    padding: 4px 6px;
    border-radius: 4px;
    margin-top: 6px;
    border: 1px dashed #fca5a5;
  }
  .invoice-wrapper .net-total-row {
    font-weight: bold;
    font-size: 13px;
    color: #1e293b;
    border-top: 2px solid #28a745;
    padding-top: 6px;
    margin-top: 6px;
  }
  .invoice-wrapper .footer {
    margin-top: 15px;
    text-align: center;
    color: #666666;
    background-color: #ffffff;
    padding: 12px;
    border-radius: 6px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    font-size: 10px;
    box-sizing: border-box;
  }
  .invoice-wrapper .footer p {
    margin: 3px 0;
  }
  @media print {
    .invoice-wrapper {
      padding: 0;
      background-color: #ffffff;
    }
    .invoice-wrapper .header,
    .invoice-wrapper .info-card,
    .invoice-wrapper .summary,
    .invoice-wrapper .footer {
      box-shadow: none;
      border: 1px solid #dddddd;
    }
    .no-print {
      display: none !important;
    }
  }
`;

/**
 * Builds the inner invoice HTML matching SavoryOps_UserWebsite / SavoryOps_UserApp
 */
const generateInvoiceBodyHTML = (
  orderData,
  dateFormat = "DD/MM/YYYY",
  timeFormat = "hh:mm A",
  timeZone = "Asia/Kolkata",
  translations = {},
  invoiceGeneratedAt = new Date().toISOString(),
  logoBase64Uri = null
) => {
  const getTranslation = (key) =>
    (translations && translations[key]) || "";

  const formatPrice = (price) => formatOrderPrice(price, orderData);

  const formatCustomerField = (value) => {
    if (value === undefined || value === null) return "N/A";
    const normalized = typeof value === "string" ? value.trim() : value.toString();
    return normalized === "" ? "N/A" : normalized;
  };

  // Table details from areatabledetails or tableno/areaname
  const getTableDetailsHTML = () => {
    const areaDetails = orderData.areatabledetails;
    if (Array.isArray(areaDetails) && areaDetails.length > 0) {
      return areaDetails
        .map((area) => {
          const tableNos =
            area.tables && area.tables.length
              ? area.tables.map((t) => t.tableno).join(", ")
              : "";
          return `<div class="info-item"><span class="info-label">${escapeHtml(area.areaname || "")}:</span><span class="info-value">${escapeHtml(tableNos || "-")}</span></div>`;
        })
        .join("");
    }
    if (orderData.tableno || orderData.areaname) {
      return `<div class="info-item"><span class="info-label">${escapeHtml(getTranslation("tableno"))}:</span><span class="info-value">${escapeHtml(orderData.tableno || "")} ${orderData.areaname ? `(${escapeHtml(orderData.areaname)})` : ""}</span></div>`;
    }
    return "";
  };

  const tableDetailsHTML = getTableDetailsHTML();
  const formattedInvoiceGeneratedAt =
    orderData?.convertedInvoiceDateTime ||
    orderData?.invoiceDateTime ||
    formatOrderDateTime(
      invoiceGeneratedAt,
      dateFormat,
      timeFormat,
      timeZone
    );

  const branchdetails = orderData?.branchdetails || orderData?.branchDetails;
  const branchPhoneDisplay = formatCustomerField(branchdetails?.phone);

  const formatBranchAddress = (details) => {
    if (!details || typeof details !== "object") return "N/A";
    const address = (details.address || "").trim();
    const cityname = (details.cityname || "").trim();
    const statename = (details.statename || "").trim();
    const postalcode = (details.postalcode || "").trim();
    const countryname = (details.countryname || "").trim();

    let cityStateZip = [cityname, statename].filter(Boolean).join(", ");
    if (postalcode) {
      cityStateZip = cityStateZip ? `${cityStateZip} - ${postalcode}` : postalcode;
    }

    const parts = [address, cityStateZip, countryname].filter(Boolean);
    return parts.length > 0 ? parts.join(", ") : "N/A";
  };

  const branchAddressDisplay = formatBranchAddress(branchdetails);

  // Restaurant logo (explicit base64 -> backend logobase64 -> logourl fallback)
  const resolvedLogoUrl =
    (logoBase64Uri ? (normalizeBase64Image(logoBase64Uri) || logoBase64Uri) : null) ||
    getLogoBase64FromOrder(orderData) ||
    orderData?.logourl ||
    orderData?.logoUrl ||
    "";
  const invoiceLogoHtml = resolvedLogoUrl
    ? `<img class="logo" src="${escapeHtml(resolvedLogoUrl)}" alt="Logo" onerror="this.style.display='none'" />`
    : "";

  const rawCustomerEmail =
    orderData?.customerEmail ?? orderData?.customeremail ?? orderData?.customer?.email ?? "";
  const customerEmail =
    typeof rawCustomerEmail === "string"
      ? rawCustomerEmail.trim()
      : rawCustomerEmail
        ? String(rawCustomerEmail).trim()
        : "";
  const hasCustomerEmail = customerEmail !== "" && customerEmail.toLowerCase() !== "n/a";

  const isOrderCancelled =
    String(orderData.orderstatus || orderData.orderStatus || "").toLowerCase() === "cancelled";
  const isItemCancelled = (it) =>
    String(it?.itemstatus || it?.itemStatus || it?.status || "").toLowerCase() === "cancelled";

  // Helpers to merge continuation rounds of the same Combo / Unlimited meal
  const mergeBundleItems = (existingList = [], newList = []) => {
    const merged = [];
    const map = new Map();

    const addOrUpdate = (bi) => {
      if (!bi) return;
      const name = String(bi.itemname || bi.name || bi.productname || "").trim();
      if (!name) return;
      const id = bi.itemid || bi.itemId || bi.id || "";
      const key = id ? `id_${id}` : `name_${name.toLowerCase()}`;
      const isUnlim = Boolean(bi.isunlimited ?? bi.isUnlimited);
      const qty = Number(bi.quantity ?? bi.qty) || 1;

      if (map.has(key)) {
        const existing = map.get(key);
        if (!existing.isunlimited && !isUnlim) {
          existing.quantity = (Number(existing.quantity ?? existing.qty) || 1) + qty;
          existing.qty = existing.quantity;
        }
        if (isUnlim) {
          existing.isunlimited = true;
          existing.isUnlimited = true;
        }
      } else {
        const cloned = {
          ...bi,
          itemname: name,
          quantity: qty,
          qty: qty,
          isunlimited: isUnlim,
          isUnlimited: isUnlim,
        };
        map.set(key, cloned);
        merged.push(cloned);
      }
    };

    (existingList || []).forEach(addOrUpdate);
    (newList || []).forEach(addOrUpdate);

    return merged;
  };

  const mergeAddons = (existingAddons = [], newAddons = []) => {
    const merged = [];
    const map = new Map();

    const addOrUpdate = (addon) => {
      if (!addon) return;
      const name = typeof addon === "object"
        ? (addon.addonname || addon.name || "")
        : String(addon || "");
      if (!name) return;
      const key = name.trim().toLowerCase();
      const price = typeof addon === "object"
        ? (parseFloat(addon.addonprice ?? addon.price) || 0)
        : 0;

      if (map.has(key)) {
        const existing = map.get(key);
        existing.addonprice = parseFloat(((existing.addonprice || 0) + price).toFixed(2));
      } else {
        const cloned = typeof addon === "object"
          ? { ...addon, addonname: name, addonprice: price }
          : { addonname: name, addonprice: price };
        map.set(key, cloned);
        merged.push(cloned);
      }
    };

    (existingAddons || []).forEach(addOrUpdate);
    (newAddons || []).forEach(addOrUpdate);

    return merged;
  };

  const groupProducts = (products = []) => {
    const dealGroups = new Map();
    const result = [];

    for (const product of products) {
      const isDeal = Boolean(
        product.isDeal ||
        product.isdeal ||
        product.bundletype ||
        product.bundleType ||
        (Array.isArray(product.bundleItems) && product.bundleItems.length > 0) ||
        (Array.isArray(product.bundleitems) && product.bundleitems.length > 0)
      );

      if (!isDeal) {
        result.push(product);
        continue;
      }

      const dealId = product.dealsbundlesid || product.dealId || product.itemid || product.itemId || "";
      const dealName = (product.productname || product.itemname || product.name || "").trim().toLowerCase();
      const dealKey = dealId ? `deal_id_${dealId}` : `deal_name_${dealName}`;

      const prodPrice = parseFloat(product.price || 0) || 0;
      const prodQty = Number(product.quantity || product.qty) || 1;
      const regularTotal = prodPrice * prodQty;
      const prodAmount = product.amount !== undefined ? (parseFloat(product.amount) || 0) : regularTotal;

      const currentBundleItems = Array.isArray(product.bundleItems)
        ? product.bundleItems
        : Array.isArray(product.bundleitems)
          ? product.bundleitems
          : [];

      const currentAddons = Array.isArray(product.addons) ? product.addons : [];

      if (dealGroups.has(dealKey)) {
        const existing = dealGroups.get(dealKey);

        existing.bundleItems = mergeBundleItems(existing.bundleItems, currentBundleItems);
        existing.bundleitems = existing.bundleItems;

        existing.addons = mergeAddons(existing.addons, currentAddons);

        existing.amount = Number(((existing.amount || 0) + prodAmount).toFixed(2));

        if ((!existing.price || existing.price === 0) && prodPrice > 0) {
          existing.price = prodPrice;
        }

        if (prodPrice > 0 || prodAmount > 0) {
          if (!existing._hasPaidEntry) {
            existing.quantity = prodQty;
            existing.qty = prodQty;
            existing._hasPaidEntry = true;
          } else {
            existing.quantity = (existing.quantity || 1) + prodQty;
            existing.qty = existing.quantity;
          }
        }

        const extraNotes = product.specialInstructions || product.specialinstructions;
        if (extraNotes && !existing.specialInstructions?.includes(extraNotes)) {
          existing.specialInstructions = existing.specialInstructions
            ? `${existing.specialInstructions}; ${extraNotes}`
            : extraNotes;
        }
      } else {
        const isPaid = prodPrice > 0 || prodAmount > 0;
        const mergedDeal = {
          ...product,
          productname: product.productname || product.itemname || product.name,
          price: prodPrice,
          quantity: prodQty,
          qty: prodQty,
          amount: prodAmount,
          bundleItems: mergeBundleItems([], currentBundleItems),
          bundleitems: currentBundleItems,
          addons: mergeAddons([], currentAddons),
          _hasPaidEntry: isPaid,
        };
        dealGroups.set(dealKey, mergedDeal);
        result.push(mergedDeal);
      }
    }

    return result;
  };

  // If products or items are present, use them; otherwise extract from kotDetails
  let allProducts = [];
  if (Array.isArray(orderData.products) && orderData.products.length > 0) {
    allProducts = orderData.products;
  } else if (Array.isArray(orderData.items) && orderData.items.length > 0) {
    allProducts = orderData.items;
  } else if (Array.isArray(orderData.kotDetails) && orderData.kotDetails.length > 0) {
    for (const kot of orderData.kotDetails) {
      for (const item of (kot.kotItems || [])) {
        allProducts.push(item);
      }
    }
  }

  const activeProducts = groupProducts(allProducts.filter((p) => isOrderCancelled || !isItemCancelled(p)));
  const cancelledProducts = isOrderCancelled ? [] : groupProducts(allProducts.filter((p) => isItemCancelled(p)));

  let itemsRows = "";
  if (activeProducts.length > 0) {
    activeProducts.forEach((product) => {
      const productName = product.productname || product.itemname || product.name || "Item";
      const productPrice = product.price || 0;
      const productQtyLabel = formatOrderItemQtyLabel(product, { prefixFixed: "" });
      const productPriceLabel = isWeightedOrderItem(product)
        ? `${formatPrice(productPrice)}/${escapeHtml(product.weightUnit || "kg")}`
        : formatPrice(productPrice);
      const regularTotal = getOrderItemBaseLineAmount(product);
      const productAmount = isOrderCancelled
        ? (product.amount !== undefined && Number(product.amount) > 0 ? product.amount : regularTotal)
        : (product.amount !== undefined ? product.amount : regularTotal);

      const isDeal = Boolean(
        product.isDeal ||
        product.isdeal ||
        product.bundletype ||
        product.bundleType ||
        (Array.isArray(product.bundleItems) && product.bundleItems.length > 0) ||
        (Array.isArray(product.bundleitems) && product.bundleitems.length > 0)
      );
      const bundletype = product.bundletype || product.bundleType || null;
      const bundleItems = Array.isArray(product.bundleItems)
        ? product.bundleItems
        : Array.isArray(product.bundleitems)
          ? product.bundleitems
          : [];

      let dealTagHtml = "";
      if (isDeal) {
        const dealLabel = bundletype
          ? getTranslation(bundletype.toLowerCase()) || bundletype
          : getTranslation("deal");
        const isUnlimitedDeal = String(bundletype || "").toLowerCase() === "unlimited";
        const dealTagBg = isUnlimitedDeal ? "#F3E8FF" : "#FEF3C7";
        const dealTagColor = isUnlimitedDeal ? "#7C3AED" : "#D97706";
        const dealTagBorder = isUnlimitedDeal ? "#DDD6FE" : "#FCD34D";
        dealTagHtml = ` <span style="display: inline-block; background-color: ${dealTagBg}; color: ${dealTagColor}; border: 1px solid ${dealTagBorder}; border-radius: 4px; padding: 1px 6px; font-size: 9px; font-weight: bold; margin-left: 4px; text-transform: uppercase;">${escapeHtml(dealLabel)}</span>`;
      }

      let bundleItemsHtml = "";
      if (bundleItems.length > 0) {
        const includedItemsLabel = getTranslation("includeditems");
        bundleItemsHtml = `
          <div style="margin-top: 6px; padding: 6px 8px; background-color: #F0FDF4; border: 1px solid #DCFCE7; border-radius: 6px;">
            <div style="font-size: 9px; font-weight: bold; color: #166534; text-transform: uppercase; margin-bottom: 4px; display: flex; align-items: center; gap: 4px;">
              <span style="display: inline-block; width: 5px; height: 5px; border-radius: 50%; background-color: #16A34A; margin-right: 4px;"></span>
              ${escapeHtml(includedItemsLabel)} (${bundleItems.length})
            </div>
            <div style="display: flex; flex-direction: column; gap: 3px;">
              ${bundleItems
            .map((bi) => {
              const isBiUnlim = Boolean(bi?.isunlimited);
              const biQty = bi?.qty || bi?.quantity || 1;
              const biName = bi?.itemname || bi?.name || bi?.productname || "";
              const qtyBadge = isBiUnlim
                ? `<span style="background-color: #DCFCE7; color: #16A34A; font-weight: bold; padding: 0 4px; border-radius: 3px; font-size: 11px; line-height: 1;">&infin;</span>`
                : `<span style="background-color: #DCFCE7; color: #16A34A; font-weight: bold; padding: 0 4px; border-radius: 3px; font-size: 9px;">${escapeHtml(String(biQty))}x</span>`;

              return `
                    <div style="display: flex; align-items: center; gap: 5px; font-size: 10px; color: #374151; background: #ffffff; border: 1px solid #E5E7EB; border-radius: 4px; padding: 2px 6px;">
                      ${qtyBadge}
                      <span>${escapeHtml(biName)}</span>
                    </div>
                  `;
            })
            .join("")}
            </div>
          </div>
        `;
      }

      let addonsHtml = "";
      if (Array.isArray(product.addons) && product.addons.length > 0) {
        product.addons.forEach((addon) => {
          const addonName = addon.addonname || addon.name || "";
          const addonPrice = addon.addonprice || addon.price || 0;
          addonsHtml += `<span class="addon-item">+ ${escapeHtml(addonName)} (${formatPrice(addonPrice)})</span>`;
        });
      }

      let specialInstructionsHtml = "";
      if (product.specialInstructions || product.specialinstructions) {
        const specInst = product.specialInstructions || product.specialinstructions;
        specialInstructionsHtml = `<span class="special-instructions">${escapeHtml(getTranslation("specialinstructions"))}: ${escapeHtml(specInst)}</span>`;
      }

      const cancelReason = product.cancelreason || product.cancelReason || product.reason || "";
      const cancelledBy = product.cancelledby || product.cancelledBy || "";
      const cancelledAt = product.cancelledat || product.cancelledtime || product.cancelledTime || product.cancelledAt || null;

      let cancellationBoxHtml = "";
      if (isOrderCancelled && (cancelReason || cancelledBy || cancelledAt)) {
        cancellationBoxHtml = `
          <div class="cancellation-info-box">
            ${cancelReason ? `
              <div class="cancellation-meta-row">
                <span class="meta-label">${escapeHtml(getTranslation("cancellationreason"))}:</span>
                <span class="meta-value">${escapeHtml(cancelReason)}</span>
              </div>
            ` : ""}
            ${cancelledBy ? `
              <div class="cancellation-meta-row">
                <span class="meta-label">${escapeHtml(getTranslation("cancelledby"))}:</span>
                <span class="meta-value">${escapeHtml(cancelledBy)}</span>
              </div>
            ` : ""}
            ${cancelledAt ? `
              <div class="cancellation-meta-row">
                <span class="meta-label">${escapeHtml(getTranslation("cancelledtime"))}:</span>
                <span class="meta-value">${formatOrderDateTime(cancelledAt, dateFormat, timeFormat, timeZone)}</span>
              </div>
            ` : ""}
          </div>
        `;
      }

      itemsRows += `
        <tr>
          <td>
            <strong>${escapeHtml(productName)}</strong>${dealTagHtml}
            ${bundleItemsHtml}
            ${addonsHtml}
            ${specialInstructionsHtml}
            ${cancellationBoxHtml}
          </td>
          <td class="qty-column">${escapeHtml(productQtyLabel)}</td>
          <td class="price-column">${productPriceLabel}</td>
          <td class="amount-column">${formatPrice(productAmount)}</td>
        </tr>
      `;
    });
  } else {
    itemsRows = `
      <tr>
        <td colspan="4" style="text-align: center; color: #888888; padding: 12px;">
          ${escapeHtml(getTranslation("noitemfound"))}
        </td>
      </tr>
    `;
  }

  let cancelledItemsRows = "";
  if (cancelledProducts.length > 0) {
    cancelledProducts.forEach((product) => {
      const productName = product.productname || product.itemname || product.name || "Item";
      const productPrice = product.price || 0;
      const productQtyLabel = formatOrderItemQtyLabel(product, { prefixFixed: "" });
      const productPriceLabel = isWeightedOrderItem(product)
        ? `${formatPrice(productPrice)}/${escapeHtml(product.weightUnit || "kg")}`
        : formatPrice(productPrice);
      const regularTotal = getOrderItemBaseLineAmount(product);
      const productAmount =
        product.amount !== undefined && Number(product.amount) > 0 ? product.amount : regularTotal;

      const isDeal = Boolean(
        product.isDeal ||
        product.isdeal ||
        product.bundletype ||
        product.bundleType ||
        (Array.isArray(product.bundleItems) && product.bundleItems.length > 0) ||
        (Array.isArray(product.bundleitems) && product.bundleitems.length > 0)
      );
      const bundletype = product.bundletype || product.bundleType || null;
      const bundleItems = Array.isArray(product.bundleItems)
        ? product.bundleItems
        : Array.isArray(product.bundleitems)
          ? product.bundleitems
          : [];

      let dealTagHtml = "";
      if (isDeal) {
        const dealLabel = bundletype
          ? getTranslation(bundletype.toLowerCase()) || bundletype
          : getTranslation("deal");
        const isUnlimitedDeal = String(bundletype || "").toLowerCase() === "unlimited";
        const dealTagBg = isUnlimitedDeal ? "#F3E8FF" : "#FEF3C7";
        const dealTagColor = isUnlimitedDeal ? "#7C3AED" : "#D97706";
        const dealTagBorder = isUnlimitedDeal ? "#DDD6FE" : "#FCD34D";
        dealTagHtml = ` <span style="display: inline-block; background-color: ${dealTagBg}; color: ${dealTagColor}; border: 1px solid ${dealTagBorder}; border-radius: 4px; padding: 1px 6px; font-size: 9px; font-weight: bold; margin-left: 4px; text-transform: uppercase;">${escapeHtml(dealLabel)}</span>`;
      }

      let bundleItemsHtml = "";
      if (bundleItems.length > 0) {
        const includedItemsLabel = getTranslation("includeditems");
        bundleItemsHtml = `
          <div style="margin-top: 6px; padding: 6px 8px; background-color: #F0FDF4; border: 1px solid #DCFCE7; border-radius: 6px;">
            <div style="font-size: 9px; font-weight: bold; color: #166534; text-transform: uppercase; margin-bottom: 4px; display: flex; align-items: center; gap: 4px;">
              <span style="display: inline-block; width: 5px; height: 5px; border-radius: 50%; background-color: #16A34A; margin-right: 4px;"></span>
              ${escapeHtml(includedItemsLabel)} (${bundleItems.length})
            </div>
            <div style="display: flex; flex-direction: column; gap: 3px;">
              ${bundleItems
            .map((bi) => {
              const isBiUnlim = Boolean(bi?.isunlimited);
              const biQty = bi?.qty || bi?.quantity || 1;
              const biName = bi?.itemname || bi?.name || bi?.productname || "";
              const qtyBadge = isBiUnlim
                ? `<span style="background-color: #DCFCE7; color: #16A34A; font-weight: bold; padding: 0 4px; border-radius: 3px; font-size: 11px; line-height: 1;">&infin;</span>`
                : `<span style="background-color: #DCFCE7; color: #16A34A; font-weight: bold; padding: 0 4px; border-radius: 3px; font-size: 9px;">${escapeHtml(String(biQty))}x</span>`;

              return `
                    <div style="display: flex; align-items: center; gap: 5px; font-size: 10px; color: #374151; background: #ffffff; border: 1px solid #E5E7EB; border-radius: 4px; padding: 2px 6px;">
                      ${qtyBadge}
                      <span>${escapeHtml(biName)}</span>
                    </div>
                  `;
            })
            .join("")}
            </div>
          </div>
        `;
      }

      let addonsHtml = "";
      if (Array.isArray(product.addons) && product.addons.length > 0) {
        product.addons.forEach((addon) => {
          const addonName = addon.addonname || addon.name || "";
          const addonPrice = addon.addonprice || addon.price || 0;
          addonsHtml += `<span class="addon-item">+ ${escapeHtml(addonName)} (${formatPrice(addonPrice)})</span>`;
        });
      }

      let specialInstructionsHtml = "";
      if (product.specialInstructions || product.specialinstructions) {
        const specInst = product.specialInstructions || product.specialinstructions;
        specialInstructionsHtml = `<span class="special-instructions">${escapeHtml(getTranslation("specialinstructions"))}: ${escapeHtml(specInst)}</span>`;
      }

      const cancelReason = product.cancelreason || product.cancelReason || product.reason || "";
      const cancelledBy = product.cancelledby || product.cancelledBy || "";
      const cancelledAt = product.cancelledat || product.cancelledtime || product.cancelledTime || product.cancelledAt || null;

      let cancellationBoxHtml = "";
      if (cancelReason || cancelledBy || cancelledAt) {
        cancellationBoxHtml = `
          <div class="cancellation-info-box">
            ${cancelReason ? `
              <div class="cancellation-meta-row">
                <span class="meta-label">${escapeHtml(getTranslation("cancellationreason"))}:</span>
                <span class="meta-value">${escapeHtml(cancelReason)}</span>
              </div>
            ` : ""}
            ${cancelledBy ? `
              <div class="cancellation-meta-row">
                <span class="meta-label">${escapeHtml(getTranslation("cancelledby"))}:</span>
                <span class="meta-value">${escapeHtml(cancelledBy)}</span>
              </div>
            ` : ""}
            ${cancelledAt ? `
              <div class="cancellation-meta-row">
                <span class="meta-label">${escapeHtml(getTranslation("cancelledtime"))}:</span>
                <span class="meta-value">${formatOrderDateTime(cancelledAt, dateFormat, timeFormat, timeZone)}</span>
              </div>
            ` : ""}
          </div>
        `;
      }

      cancelledItemsRows += `
        <tr>
          <td>
            <strong class="cancelled-item-name">${escapeHtml(productName)}</strong>
            <span class="cancelled-badge">${escapeHtml(getTranslation("cancelled"))}</span>
            ${dealTagHtml}
            ${bundleItemsHtml}
            ${addonsHtml}
            ${specialInstructionsHtml}
            ${cancellationBoxHtml}
          </td>
          <td class="qty-column" style="color: #991b1b;">${escapeHtml(productQtyLabel)}</td>
          <td class="price-column cancelled-price-text">${productPriceLabel}</td>
          <td class="amount-column cancelled-price-text">${formatPrice(productAmount)}</td>
        </tr>
      `;
    });
  }

  // Before-tax charges
  const beforeTaxCharges = (orderData?.additionalCharges || [])
    .concat(orderData?.specialDayCharges || [])
    .filter((c) => c.applicationtiming === "before_tax");

  let beforeTaxRows = "";
  beforeTaxCharges.forEach((chg) => {
    const rawVal = chg.chargevalue ?? chg.val ?? chg.value;
    const valLabel =
      rawVal != null && rawVal !== ""
        ? chg.chargetype === "percentage"
          ? ` (${rawVal}%)`
          : chg.chargetype === "fixed"
            ? ` (${formatPrice(rawVal)})`
            : ` (${rawVal})`
        : "";
    beforeTaxRows += `
      <div class="summary-row">
        <span>${escapeHtml(chg.name || chg.chargename || chg.eventname || "Charge")}${valLabel}</span>
        <span>${formatPrice(chg.amount || 0)}</span>
      </div>
    `;
  });

  // Deduplicated Exclusive Taxes
  const invoiceTaxes = (() => {
    let list;
    if (Array.isArray(orderData.taxes) && orderData.taxes.length > 0) {
      list = [...orderData.taxes];
    } else {
      const branch = Array.isArray(orderData.branchTaxes) ? orderData.branchTaxes : [];
      const orderType = Array.isArray(orderData.orderTypeTaxes) ? orderData.orderTypeTaxes : [];
      const itemLvl = Array.isArray(orderData.itemTaxes) ? orderData.itemTaxes : [];
      list = [...branch, ...orderType, ...itemLvl];
    }
    if (list.length === 0 && Array.isArray(allProducts)) {
      const itemTaxMap = new Map();
      for (const item of allProducts || []) {
        if (!isOrderCancelled && isItemCancelled(item)) continue;
        const itemTaxesList =
          item.appliedTaxes && item.appliedTaxes.length > 0 ? item.appliedTaxes : item.taxes || [];
        for (const t of itemTaxesList) {
          if (!t || !t.taxname) continue;
          const key = t.taxid ?? t.taxname;
          if (itemTaxMap.has(key)) {
            const existing = itemTaxMap.get(key);
            existing.calculatedAmount =
              (existing.calculatedAmount || 0) + (t.calculatedAmount || t.amount || 0);
          } else {
            itemTaxMap.set(key, { ...t });
          }
        }
      }
      list = Array.from(itemTaxMap.values());
    }
    const valid = list.filter(
      (t) =>
        t &&
        t.taxname &&
        String(t.taxname).trim() !== "" &&
        String(t.taxcomputation ?? "exclusive").toLowerCase() !== "inclusive"
    );
    return Array.from(new Map(valid.map((t) => [t.taxid ?? t.taxname, t])).values());
  })();

  let taxesRows = "";
  invoiceTaxes.forEach((tax) => {
    const taxAmount =
      tax.calculatedAmount != null && Number(tax.calculatedAmount) > 0
        ? Number(tax.calculatedAmount)
        : tax.amount != null
          ? Number(tax.amount)
          : Number(tax.price || 0);
    const rateLabel =
      tax.taxtype === "percentage"
        ? ` (${tax.price ?? tax.rate}%)`
        : tax.taxtype === "fixed"
          ? ` (${formatPrice(tax.price ?? tax.rate)})`
          : "";
    taxesRows += `
      <div class="summary-row">
        <span>${escapeHtml(tax.taxname)}${rateLabel}</span>
        <span>${formatPrice(taxAmount)}</span>
      </div>
    `;
  });

  // After-tax charges
  const afterTaxCharges = (orderData?.additionalCharges || [])
    .concat(orderData?.specialDayCharges || [])
    .filter((c) => c.applicationtiming === "after_tax");

  let afterTaxRows = "";
  afterTaxCharges.forEach((chg) => {
    const rawVal = chg.chargevalue ?? chg.val ?? chg.value;
    const valLabel =
      rawVal != null && rawVal !== ""
        ? chg.chargetype === "percentage"
          ? ` (${rawVal}%)`
          : chg.chargetype === "fixed"
            ? ` (${formatPrice(rawVal)})`
            : ` (${rawVal})`
        : "";
    afterTaxRows += `
      <div class="summary-row">
        <span>${escapeHtml(chg.name || chg.chargename || chg.eventname || "Charge")}${valLabel}</span>
        <span>${formatPrice(chg.amount || 0)}</span>
      </div>
    `;
  });

  // Discount (Coupon)
  const discountAmountVal = Number(
    orderData.discountAmount ??
    orderData.coupon?.discountamount ??
    orderData.discount?.amount ??
    orderData.discount ??
    0
  );
  const couponCodeVal = orderData.coupon?.couponcode || "";
  const discountRow = discountAmountVal > 0
    ? `
      <div class="summary-row">
        <span>${escapeHtml(getTranslation("discount"))}${couponCodeVal ? ` (${escapeHtml(couponCodeVal)})` : ""}</span>
        <span>-${formatPrice(discountAmountVal)}</span>
      </div>
    `
    : "";

  // Membership Discount
  const memberObj = orderData.membership || null;
  const memberAllowanceSave = Number(memberObj?.allowanceSavings || 0);
  const memberPlanSave = Number(memberObj?.discountamount || 0);
  const memberDiscountVal = Number(
    orderData.membershipDiscountAmount ??
    ((memberPlanSave + memberAllowanceSave) || 0)
  ) || 0;
  const memberCodeLabel = memberObj?.memberCode
    ? ` (${escapeHtml(memberObj.badgeText || memberObj.planName || "VIP")} · ${escapeHtml(memberObj.memberCode)})`
    : (memberObj?.planName ? ` (${escapeHtml(memberObj.planName)})` : "");
  const membershipBreakdownSub = memberAllowanceSave > 0 && memberPlanSave > 0
    ? `
      <div class="summary-row" style="font-size: 0.85em; color: #64748b;">
        <span>${escapeHtml(getTranslation("freeitems"))} ${formatPrice(memberAllowanceSave)} · ${escapeHtml(getTranslation("plan"))} ${formatPrice(memberPlanSave)}</span>
        <span></span>
      </div>
    `
    : "";
  const membershipRow = memberDiscountVal > 0
    ? `
      <div class="summary-row">
        <span>${escapeHtml(getTranslation("membershipdiscount"))}${memberCodeLabel}</span>
        <span>-${formatPrice(memberDiscountVal)}</span>
      </div>
      ${membershipBreakdownSub}
    `
    : "";
  const invoiceSubtotalNum = Number(orderData.subtotalprice ?? orderData.subtotalPrice ?? 0) || 0;
  const afterMembershipVal = Math.max(0, invoiceSubtotalNum - memberDiscountVal);
  const afterMembershipRow = memberDiscountVal > 0 && discountAmountVal > 0
    ? `
      <div class="summary-row" style="font-size: 0.9em; color: #64748b;">
        <span>${escapeHtml(getTranslation("aftermembership"))}</span>
        <span>${formatPrice(afterMembershipVal)}</span>
      </div>
    `
    : "";
  const loyaltyDiscountVal = Number(
    orderData.loyaltyPointsDiscount ??
    orderData.loyalty?.discountAmount ??
    0
  ) || 0;
  const loyaltyPtsLabel = Number(orderData.loyalty?.pointsRedeemed || 0) > 0
    ? ` (${orderData.loyalty.pointsRedeemed} ${escapeHtml(getTranslation("loyaltypointsabbr"))})`
    : "";
  const loyaltyDiscountRow = loyaltyDiscountVal > 0
    ? `
      <div class="summary-row" style="color: #b45309;">
        <span>${escapeHtml(getTranslation("loyaltypointsdiscount"))}${loyaltyPtsLabel}</span>
        <span>-${formatPrice(loyaltyDiscountVal)}</span>
      </div>
    `
    : "";
  const netSubtotalRow = (memberDiscountVal > 0 || discountAmountVal > 0 || loyaltyDiscountVal > 0)
    ? `
      <div class="summary-row" style="font-weight: 600;">
        <span>${escapeHtml(getTranslation("netsubtotal"))}</span>
        <span>${formatPrice(Math.max(0, afterMembershipVal - discountAmountVal - loyaltyDiscountVal))}</span>
      </div>
    `
    : "";

  // Round off
  const roundoffAmount = Number(orderData?.roundoff?.roundedAmount ?? orderData?.roundoffAmount ?? 0);
  let roundoffRow = "";
  if (orderData?.roundoff?.status || roundoffAmount !== 0) {
    const roundoffDisplay =
      roundoffAmount > 0
        ? `+${formatPrice(roundoffAmount)}`
        : roundoffAmount < 0
          ? `-${formatPrice(Math.abs(roundoffAmount))}`
          : formatPrice(0);
    roundoffRow = `
      <div class="summary-row">
        <span>${escapeHtml(getTranslation("roundoff"))}</span>
        <span>${roundoffDisplay}</span>
      </div>
    `;
  }

  const rawPaymentStatus = orderData.paymentstatus || orderData.paymentStatus || "Paid";
  const paymentStatus = String(rawPaymentStatus).toLowerCase().replace(/\s+/g, "-");
  const paymentStatusLabel = getTranslation(rawPaymentStatus) || rawPaymentStatus || getTranslation("paid");

  const explicitRefundAmt = Number(orderData.refundAmount || 0);
  const refundDetailsList = Array.isArray(orderData.refundDetails) ? orderData.refundDetails : [];

  const isRefundedStatus = String(rawPaymentStatus).toLowerCase() === "refunded";
  const isPaidStatus = String(rawPaymentStatus).toLowerCase() === "paid";

  let effectiveRefund = 0;
  if (explicitRefundAmt > 0) {
    effectiveRefund = explicitRefundAmt;
  } else if (refundDetailsList.length > 0) {
    effectiveRefund = refundDetailsList.reduce(
      (sum, r) => sum + (Number(r?.amount ?? r?.refundAmount) || 0),
      0
    );
  } else if (isOrderCancelled && (isRefundedStatus || isPaidStatus)) {
    const subtotalNum = Number(orderData.subtotalprice ?? orderData.subtotalPrice) || 0;
    const totalNum = Number(orderData.totalprice ?? orderData.totalPrice) || 0;
    const rawTotalTax = Number(orderData.totaltax ?? orderData.totalTax) || 0;
    const taxesSum =
      invoiceTaxes.reduce(
        (sum, t) => sum + (Number(t.calculatedAmount ?? t.amount ?? t.price) || 0),
        0
      ) || rawTotalTax;
    const allChargesSum = (orderData?.additionalCharges || [])
      .concat(orderData?.specialDayCharges || [])
      .reduce((sum, c) => sum + (Number(c?.amount) || 0), 0);
    effectiveRefund = totalNum > 0 ? totalNum : subtotalNum + taxesSum + allChargesSum;
  } else if (isRefundedStatus && Number((orderData.totalprice ?? orderData.totalPrice) || 0) > 0) {
    effectiveRefund = Number((orderData.totalprice ?? orderData.totalPrice) || 0);
  }

  const hasRefund = effectiveRefund > 0;
  const grandTotalNum = Number(orderData.totalprice ?? orderData.totalPrice) || 0;
  const netTotalDisplay = Math.max(0, grandTotalNum - effectiveRefund);
  const depositAppliedVal = Number(orderData.reservationDepositApplied || 0);
  const hasDepositApplied = depositAppliedVal > 0;
  const balanceDueVal = orderData.balanceDue != null
    ? Number(orderData.balanceDue)
    : Math.max(0, grandTotalNum - depositAppliedVal);
  const giftCardPaidVal = Number(
    orderData.giftCardPaidAmount ?? orderData.splitPaymentSummary?.giftCardPaidAmount ?? 0
  ) || 0;
  const walletPaidVal = Number(
    orderData.walletPaidAmount ?? orderData.splitPaymentSummary?.walletPaidAmount ?? 0
  ) || 0;
  const remainingMethodVal = String(
    orderData.remainingPaymentMethod ?? orderData.splitPaymentSummary?.remainingPaymentMethod ?? ""
  ).trim();
  const remLowerVal = remainingMethodVal.toLowerCase();
  const remainingMethodLabel = ["cash", "online", "razorpay", "stripe", "paypal"].includes(remLowerVal)
    ? getTranslation(remLowerVal)
    : (remainingMethodVal || getTranslation("remainingpaid"));
  const remainingPaidVal = orderData.remainingPaidAmount != null
    ? Number(orderData.remainingPaidAmount)
    : Math.max(0, balanceDueVal - giftCardPaidVal - walletPaidVal);
  const cashbackEarnedVal = Number(
    orderData.cashback?.cashbackAmount ?? orderData.cashbackEarnedAmount ?? 0
  ) || 0;
  const giftCardCodesLabel = (Array.isArray(orderData.giftCardPayments) ? orderData.giftCardPayments : [])
    .map((p) => p?.maskedCode || (p?.cardNumberLast4 ? `****-${p.cardNumberLast4}` : ""))
    .filter(Boolean)
    .join(", ");

  const subtotalPriceVal = orderData.subtotalprice ?? orderData.subtotalPrice ?? 0;
  const totalPriceVal = orderData.totalprice ?? orderData.totalPrice ?? 0;
  const businessNameVal = orderData.businessname || orderData.businessName || "SavoryOps Restaurant";
  const branchNameVal = orderData.branchname || orderData.branchName || "";
  const customerNameVal = orderData.customername || orderData.customerName || "Customer";
  const customerPhoneVal =
    orderData.customerPhone ||
    orderData.customerphone ||
    orderData.customer?.phone ||
    orderData.phone ||
    orderData.phoneNumber ||
    "";
  const orderNoVal = orderData.orderno ?? orderData.orderNo ?? "";
  const orderTypeVal = orderData.ordertype || orderData.orderType || "";

  return `
    <div class="invoice-wrapper">
      <!-- Header Card with UserApp parity -->
      <div class="header">
        ${invoiceLogoHtml}
        <div class="header-content${!invoiceLogoHtml ? " no-logo" : ""}">
          <h1>${escapeHtml(getTranslation("invoice"))}</h1>
          <h2>${escapeHtml(businessNameVal)}</h2>
          ${branchNameVal ? `<p>${escapeHtml(branchNameVal)}</p>` : ""}
        </div>
        <div class="header-date">
          <span>${formattedInvoiceGeneratedAt}</span>
        </div>
      </div>

      <!-- Customer Info & Business Info Cards Side-by-Side (Row 1) -->
      <div class="info-row-wrapper">
        <div class="customer-info info-card">
          <h3>${escapeHtml(getTranslation("customerinfo"))}</h3>
          <div class="info-list">
            <div class="info-item">
              <span class="info-label">${escapeHtml(getTranslation("customername"))}:</span>
              <span class="info-value">${escapeHtml(formatCustomerField(customerNameVal))}</span>
            </div>
            <div class="info-item">
              <span class="info-label">${escapeHtml(getTranslation("customerphone"))}:</span>
              <span class="info-value">${escapeHtml(formatCustomerField(customerPhoneVal))}</span>
            </div>
            ${hasCustomerEmail
      ? `<div class="info-item">
                  <span class="info-label">${escapeHtml(getTranslation("customeremail"))}:</span>
                  <span class="info-value">${escapeHtml(customerEmail)}</span>
                </div>`
      : ""
    }
          </div>
        </div>

        <div class="business-info info-card">
          <h3>${escapeHtml(getTranslation("businessinfo"))}</h3>
          <div class="info-list">
            <div class="info-item">
              <span class="info-label">${escapeHtml(getTranslation("branchphone"))}:</span>
              <span class="info-value">${escapeHtml(branchPhoneDisplay)}</span>
            </div>
            <div class="info-item">
              <span class="info-label">${escapeHtml(getTranslation("branchaddress"))}:</span>
              <span class="info-value">${escapeHtml(branchAddressDisplay)}</span>
            </div>
            ${tableDetailsHTML
      ? `<div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid #eeeeee;">
                  <div class="info-item" style="margin-bottom: 6px;"><span class="info-label" style="font-weight: bold; color: #28a745;">${escapeHtml(getTranslation("tabledetails"))}</span></div>
                  ${tableDetailsHTML}
                </div>`
      : ""
    }
          </div>
        </div>
      </div>

      <!-- Order Info Card Full Width (Row 2) -->
      <div class="order-info info-card">
        <h3>${escapeHtml(getTranslation("orderinfo"))}</h3>
        <div class="order-info-row-full">
          <div class="info-item">
            <span class="info-label">${escapeHtml(getTranslation("orderno"))}:</span>
            <span class="info-value">#${escapeHtml(orderNoVal)}</span>
          </div>
          <div class="info-item">
            <span class="info-label">${escapeHtml(getTranslation("ordertype"))}:</span>
            <span class="info-value">${escapeHtml(getTranslation(orderTypeVal) || orderTypeVal)}</span>
          </div>
          <div class="info-item">
            <span class="info-label">${escapeHtml(getTranslation("orderdate"))}:</span>
            <span class="info-value">${escapeHtml(orderData.convertedOrderDateTime || orderData.orderDateTime || formatOrderDateTime(orderData.rawCreatedAt || orderData.createdAt, dateFormat, timeFormat, timeZone))}</span>
          </div>
          <div class="info-item">
            <span class="info-label">${escapeHtml(getTranslation("payment"))}:</span>
            <span class="status-badge status-${escapeHtml(paymentStatus)}">${escapeHtml(paymentStatusLabel)}</span>
          </div>
        </div>
      </div>

      <!-- Items Section (Row 3) -->
      <div class="items-section-title">${escapeHtml(getTranslation("items"))}</div>
      <table class="items-table">
        <thead>
          <tr>
            <th style="width: 66%;">${escapeHtml(getTranslation("item"))}</th>
            <th class="qty-column" style="width: 8%; text-align: center;">${escapeHtml(getTranslation("Qty") || getTranslation("qty"))}</th>
            <th class="price-column" style="width: 13%; text-align: right;">${escapeHtml(getTranslation("Price") || getTranslation("price"))}</th>
            <th class="amount-column" style="width: 13%; text-align: right;">${escapeHtml(getTranslation("Amount") || getTranslation("amount"))}</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRows}
        </tbody>
      </table>

      <!-- Cancelled Items Section (Row 4 - if any) -->
      ${cancelledProducts.length > 0
      ? `
          <div class="cancelled-section-title">${escapeHtml(getTranslation("cancelleditems"))} (${cancelledProducts.length})</div>
          <table class="cancelled-items-table">
            <thead>
              <tr>
                <th style="width: 66%;">${escapeHtml(getTranslation("item"))}</th>
                <th class="qty-column" style="width: 8%; text-align: center;">${escapeHtml(getTranslation("Qty") || getTranslation("qty"))}</th>
                <th class="price-column" style="width: 13%; text-align: right;">${escapeHtml(getTranslation("Price") || getTranslation("price"))}</th>
                <th class="amount-column" style="width: 13%; text-align: right;">${escapeHtml(getTranslation("Amount") || getTranslation("amount"))}</th>
              </tr>
            </thead>
            <tbody>
              ${cancelledItemsRows}
            </tbody>
          </table>
        `
      : ""
    }

      <!-- Order Summary Card (Row 5) -->
      <div class="summary">
        <h3>${escapeHtml(getTranslation("ordersummary"))}</h3>
        <div class="summary-row">
          <span>${escapeHtml(getTranslation("subtotal"))}</span>
          <span>${formatPrice(subtotalPriceVal)}</span>
        </div>
        ${membershipRow}
        ${afterMembershipRow}
        ${discountRow}
        ${loyaltyDiscountRow}
        ${netSubtotalRow}
        ${beforeTaxRows}
        ${taxesRows}
        ${afterTaxRows}
        ${roundoffRow}
        <div class="summary-row total-row">
          <span>${escapeHtml(getTranslation("total"))}</span>
          <span>${formatPrice(totalPriceVal)}</span>
        </div>
        ${hasDepositApplied
      ? `
            <div class="summary-row" style="color: #15803d; font-weight: 600;">
              <span>${escapeHtml(getTranslation("advancedepositapplied"))}${orderData.linkedReservationId ? ` (${escapeHtml(getTranslation("resabbr"))}${escapeHtml(String(orderData.linkedReservationId))})` : ""}</span>
              <span>-${formatPrice(depositAppliedVal)}</span>
            </div>
            <div class="summary-row net-total-row">
              <span>${escapeHtml(getTranslation("balancedue"))}</span>
              <span>${formatPrice(balanceDueVal)}</span>
            </div>
          `
      : ""
    }
        ${(giftCardPaidVal > 0 || walletPaidVal > 0)
      ? `
            ${giftCardPaidVal > 0 ? `<div class="summary-row"><span>${escapeHtml(getTranslation("giftcardpaid"))}${giftCardCodesLabel ? ` (${escapeHtml(giftCardCodesLabel)})` : ""}</span><span>-${formatPrice(giftCardPaidVal)}</span></div>` : ""}
            ${walletPaidVal > 0 ? `<div class="summary-row"><span>${escapeHtml(getTranslation("walletpaid"))}</span><span>-${formatPrice(walletPaidVal)}</span></div>` : ""}
            ${remainingPaidVal > 0 ? `<div class="summary-row"><span>${escapeHtml(remainingMethodLabel)}</span><span>${formatPrice(remainingPaidVal)}</span></div>` : ""}
          `
      : ""
    }
        ${cashbackEarnedVal > 0
      ? `
            <div class="summary-row" style="color: #15803d; font-weight: 700;">
              <span>${escapeHtml(getTranslation("cashbackearned"))}</span>
              <span>+${formatPrice(cashbackEarnedVal)} (${escapeHtml(getTranslation("addedtowallet"))})</span>
            </div>
          `
      : ""
    }
        ${hasRefund
      ? `
            <div class="summary-row refund-deduction-row">
              <span>${escapeHtml(getTranslation("refundamount"))}</span>
              <span>-${formatPrice(effectiveRefund)}</span>
            </div>
            <div class="summary-row net-total-row">
              <span>${escapeHtml(getTranslation("netamount"))}</span>
              <span>${formatPrice(netTotalDisplay)}</span>
            </div>
          `
      : ""
    }
      </div>

      <!-- Footer Card (Row 7) -->
      <div class="footer">
        <p><strong>${escapeHtml(getTranslation("thankyou"))}</strong></p>
        <p>${escapeHtml(getTranslation("computerbasedgeneratedinvoice"))}</p>
      </div>
    </div>
  `;
};

/**
 * Directly downloads the Order Invoice matching UserApp/UserWebsite design as a high-quality PDF in the browser.
 */
export const downloadOrderInvoicePDF = async (
  orderData,
  dateFormat = "DD/MM/YYYY",
  timeFormat = "hh:mm A",
  timeZone = "Asia/Kolkata",
  translations = {}
) => {
  if (!orderData) {
    throw new Error("Order data is required to download invoice");
  }

  // Prioritize dateFormat, timeFormat, and timeZone directly from backend-supplied orderData (from owner MiscSetting)
  const activeDateFormat = orderData?.dateFormat || dateFormat || "DD/MM/YYYY";
  const activeTimeFormat = orderData?.timeFormat || timeFormat || "hh:mm A";
  const activeTimeZone = orderData?.timeZone || timeZone || "Asia/Kolkata";

  // 1. First priority: Use base64 logo provided directly by backend with orderData
  let logoBase64 = getLogoBase64FromOrder(orderData);

  // 2. Second priority: If backend didn't supply base64, attempt to load logourl as base64
  const logoUrlCandidate = orderData?.logourl || orderData?.logoUrl;
  if (!logoBase64 && logoUrlCandidate) {
    logoBase64 = await loadLogoAsBase64(logoUrlCandidate);
  }

  const styles = generateInvoiceStyles();
  const body = generateInvoiceBodyHTML(
    orderData,
    activeDateFormat,
    activeTimeFormat,
    activeTimeZone,
    translations,
    new Date().toISOString(),
    logoBase64
  );

  // Use a completely isolated off-screen iframe to prevent ANY style leakage into the Order Details page
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.left = "-9999px";
  iframe.style.top = "0";
  iframe.style.width = "794px";
  iframe.style.height = "1200px";
  iframe.style.border = "none";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";
  iframe.style.zIndex = "-99999";
  document.body.appendChild(iframe);

  try {
    const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
    iframeDoc.open();
    iframeDoc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <style>
            html, body {
              margin: 0;
              padding: 0;
              background-color: #ffffff;
            }
            ${styles}
          </style>
        </head>
        <body>
          ${body}
        </body>
      </html>
    `);
    iframeDoc.close();

    // Ensure all images (including base64 logo) are fully painted and decoded before html2canvas capture
    const images = Array.from(iframeDoc.images || []);
    if (images.length > 0) {
      await Promise.all(
        images.map((img) => {
          if (img.complete) {
            if (typeof img.decode === "function") {
              return img.decode().catch(() => { });
            }
            return Promise.resolve();
          }
          return new Promise((resolve) => {
            img.onload = () => {
              if (typeof img.decode === "function") {
                img.decode().catch(() => { }).then(resolve);
              } else {
                resolve();
              }
            };
            img.onerror = () => resolve();
          });
        })
      );
    }

    // Wait for layout, fonts, and images to paint inside the iframe
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );
    await new Promise((resolve) => setTimeout(resolve, 150));

    const targetElement = iframeDoc.querySelector(".invoice-wrapper") || iframeDoc.body;
    const captureHeight = targetElement.scrollHeight || targetElement.offsetHeight || 900;

    const canvas = await html2canvas(targetElement, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: "#ffffff",
      width: 794,
      height: captureHeight,
      windowWidth: 794,
      windowHeight: captureHeight,
    });

    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });

    const pageW = doc.internal.pageSize.getWidth(); // 210
    const pageH = doc.internal.pageSize.getHeight(); // 297
    const margin = 8; // 8mm padding on top, bottom, left, right
    const contentW = pageW - margin * 2; // 194
    const contentH = pageH - margin * 2; // 281

    const imgW = contentW;
    const imgH = (canvas.height * imgW) / canvas.width;

    if (imgH <= contentH) {
      // Single page: draw centered with top/left/right/bottom padding
      const imgData = canvas.toDataURL("image/png", 1.0);
      doc.addImage(imgData, "PNG", margin, margin, imgW, imgH, undefined, "FAST");
    } else {
      // Multi-page slice
      const pageHeightPx = Math.floor((contentH / imgW) * canvas.width);
      const totalPages = Math.ceil(canvas.height / pageHeightPx);

      for (let i = 0; i < totalPages; i++) {
        if (i > 0) {
          doc.addPage();
        }
        const sourceY = i * pageHeightPx;
        const sourceHeight = Math.min(pageHeightPx, canvas.height - sourceY);

        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = canvas.width;
        pageCanvas.height = sourceHeight;
        const pctx = pageCanvas.getContext("2d");
        pctx.fillStyle = "#ffffff";
        pctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        pctx.drawImage(
          canvas,
          0,
          sourceY,
          canvas.width,
          sourceHeight,
          0,
          0,
          canvas.width,
          sourceHeight
        );

        const pageImgData = pageCanvas.toDataURL("image/png", 1.0);
        const pageImgH = (sourceHeight * imgW) / canvas.width;
        doc.addImage(pageImgData, "PNG", margin, margin, imgW, pageImgH, undefined, "FAST");
      }
    }

    const orderIdentifier =
      orderData.orderno ||
      orderData.orderNo ||
      orderData.invoiceNo ||
      String(orderData._id || "order").slice(-6);
    const safeOrderNo = String(orderIdentifier).replace(/[^\w-]/g, "");
    const fileName = `Invoice_Order_${safeOrderNo || "Receipt"}.pdf`;

    doc.save(fileName);
    return true;
  } finally {
    if (document.body.contains(iframe)) {
      document.body.removeChild(iframe);
    }
  }
};
