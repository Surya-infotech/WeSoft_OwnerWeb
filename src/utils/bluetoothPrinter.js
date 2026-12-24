/**
 * Bluetooth Thermal Printer Utility for WeSoft
 * Supports:
 *  1. Mini "Cat" Thermal Printers (SC03h, C9, C15, Walkprint, Funprint, etc.) via 0x5178 raster protocol
 *  2. Standard POS Thermal Printers (Epson, TVS, Star, Xprinter, POS-58, POS-80) via ESC/POS
 */
import JsBarcode from "jsbarcode";
import { formatOrderItemQtyLabel, getOrderItemBaseLineAmount, isWeightedOrderItem } from "./scaleBarcodeParser.js";
import {
    buildPrepMetaLine,
    expandLabelsByCopies,
    formatLabelPriceText,
    resolveEffectiveSymbology,
} from "./barcodeLabelTemplates.js";

const PRINTER_SERVICE_UUIDS = [
    "0000ae30-0000-1000-8000-00805f9b34fb", // Cat / SC03h printers (Service 0xAE30)
    "0000af30-0000-1000-8000-00805f9b34fb", // Cat adv service
    "000018f0-0000-1000-8000-00805f9b34fb", // Standard ESC/POS printer service
    "0000ffe0-0000-1000-8000-00805f9b34fb", // HM-10 / generic Chinese BLE thermal printers
    "0000ffe5-0000-1000-8000-00805f9b34fb", // HM-10 / generic BLE serial alternate
    "0000ff00-0000-1000-8000-00805f9b34fb", // Common POS-5802 / POS-80 / Zjiang / Rongta
    "e7810a71-73ae-499d-8c15-faa9aef0c3f2", // Common thermal POS
    "49535343-fe7d-4ae5-8fa9-9fafd205e455", // ISSC / Microchip transparent serial (portable printers)
    "6e400001-b5a3-f393-e0a9-e50e24dcca9e", // Nordic UART Service (NUS) (Star, Zebra, Brother, modern BLE)
    "0000ae00-0000-1000-8000-00805f9b34fb", // Cat / Peripage base service
    "0000fee7-0000-1000-8000-00805f9b34fb", // Tencent / Jerry chipset thermal printers
    "0000fff0-0000-1000-8000-00805f9b34fb", // Common Shenzhen OEM POS thermal printers
];

import { computeOrderFinancials, formatChargeLabel, formatTaxLabel } from './orderFinancials.js';

const RECEIPT_FONT_FAMILY = "'Consolas', 'Roboto Mono', 'SFMono-Regular', Menlo, Monaco, 'Courier Prime', 'Courier New', monospace";

export const isBluetoothSupported = () => {
    return typeof navigator !== "undefined" && Boolean(navigator.bluetooth);
};

const BT_PRINTER_STORAGE_KEYS = {
    name: "wesoft_bt_printer_name",
    id: "wesoft_bt_printer_id",
    autoConnect: "wesoft_bt_printer_autoconnect",
};

/**
 * Reads saved Bluetooth printer pairing state from localStorage.
 * @returns {{ autoConnect: boolean, name: string, id: string }}
 */
export const getSavedBluetoothPrinterState = () => {
    try {
        return {
            autoConnect: localStorage.getItem(BT_PRINTER_STORAGE_KEYS.autoConnect) === "true",
            name: localStorage.getItem(BT_PRINTER_STORAGE_KEYS.name) || "",
            id: localStorage.getItem(BT_PRINTER_STORAGE_KEYS.id) || "",
        };
    } catch {
        return { autoConnect: false, name: "", id: "" };
    }
};

/**
 * Persists paired Bluetooth printer session details for auto-reconnect.
 * @param {{ device?: { id?: string }, name?: string }} session
 */
export const saveBluetoothPrinterState = (session) => {
    try {
        localStorage.setItem(BT_PRINTER_STORAGE_KEYS.autoConnect, "true");
        if (session?.device?.id) {
            localStorage.setItem(BT_PRINTER_STORAGE_KEYS.id, session.device.id);
        }
        if (session?.name) {
            localStorage.setItem(BT_PRINTER_STORAGE_KEYS.name, session.name);
        }
    } catch {
        /* ignore storage errors */
    }
};

/**
 * Clears saved Bluetooth printer pairing state from localStorage.
 */
export const clearBluetoothPrinterState = () => {
    try {
        localStorage.removeItem(BT_PRINTER_STORAGE_KEYS.autoConnect);
        localStorage.removeItem(BT_PRINTER_STORAGE_KEYS.id);
        localStorage.removeItem(BT_PRINTER_STORAGE_KEYS.name);
    } catch {
        /* ignore storage errors */
    }
};

/**
 * CRC8 checksum calculation for Cat Printer 0x5178 protocol
 */
const crc8 = (bytes) => {
    let crc = 0;
    for (const b of bytes) {
        crc ^= b;
        for (let i = 0; i < 8; i++) {
            crc = crc & 0x80 ? (crc << 1) ^ 0x07 : crc << 1;
        }
        crc &= 0xff;
    }
    return crc;
};

/**
 * Make 0x5178 command packet for Cat Printers
 */
const makeCatCommand = (cmd, payload = new Uint8Array(), type = 0) => {
    const packet = new Uint8Array(8 + payload.length);
    packet[0] = 0x51;
    packet[1] = 0x78;
    packet[2] = cmd;
    packet[3] = type;
    packet[4] = payload.length & 0xff;
    packet[5] = (payload.length >> 8) & 0xff;
    packet.set(payload, 6);
    packet[6 + payload.length] = crc8(payload);
    packet[7 + payload.length] = 0xff;
    return packet;
};

/**
 * Retrieve list of previously authorized Bluetooth devices
 */
export const getPreviousBluetoothDevices = async () => {
    if (isBluetoothSupported() && typeof navigator.bluetooth?.getDevices === "function") {
        try {
            return await navigator.bluetooth.getDevices();
        } catch (e) {
            console.warn("getPreviousBluetoothDevices error:", e);
            return [];
        }
    }
    return [];
};

/**
 * Connect to a Bluetooth printer. Automatically detects if printer is Cat Printer or ESC/POS.
 * Accepts an optional existingDevice (e.g. from getDevices() on page refresh).
 */
export const connectBluetoothPrinter = async (existingDevice = null) => {
    if (!isBluetoothSupported()) {
        throw new Error(
            "Bluetooth is not supported in this browser. Please use Google Chrome or Microsoft Edge."
        );
    }

    const device =
        existingDevice ||
        (await navigator.bluetooth.requestDevice({
            acceptAllDevices: true,
            optionalServices: PRINTER_SERVICE_UUIDS,
        }));

    if (!device.gatt) {
        throw new Error("Device does not support GATT communication.");
    }

    // Enable watchAdvertisements if supported to aid reconnections
    if (device.watchAdvertisements && !device.watchingAdvertisements) {
        try {
            await device.watchAdvertisements();
        } catch {
            // ignore
        }
    }

    let server = null;
    let attempts = 0;
    while (!server && attempts < 3) {
        attempts++;
        try {
            server = device.gatt.connected ? device.gatt : await device.gatt.connect();
        } catch (err) {
            if (attempts >= 3) throw err;
            await new Promise((r) => setTimeout(r, 600));
        }
    }

    const deviceName = device.name || "Bluetooth Printer";
    const isCatByName = /sc03|cat|gb0|mx|gt|mini|c9|c1|c2|walkprint|funprint|iprint/i.test(deviceName);

    let txChar = null;
    let rxChar = null;
    let detectedType = isCatByName ? "CAT_PRINTER" : "ESCPOS";

    // 1. Try Cat Printer Service first (0xAE30)
    try {
        const catService = await server.getPrimaryService("0000ae30-0000-1000-8000-00805f9b34fb");
        if (catService) {
            try {
                txChar = await catService.getCharacteristic("0000ae01-0000-1000-8000-00805f9b34fb");
            } catch {
                // ignore
            }
            try {
                rxChar = await catService.getCharacteristic("0000ae02-0000-1000-8000-00805f9b34fb");
                await rxChar.startNotifications();
            } catch {
                // ignore
            }
            if (txChar) {
                detectedType = "CAT_PRINTER";
            }
        }
    } catch {
        // Not Cat service, proceed to generic services
    }

    // 2. Generic discovery if not found yet
    if (!txChar) {
        for (const serviceUuid of PRINTER_SERVICE_UUIDS) {
            try {
                const service = await server.getPrimaryService(serviceUuid);
                const chars = await service.getCharacteristics();
                for (const c of chars) {
                    if (c.properties.write || c.properties.writeWithoutResponse) {
                        txChar = c;
                        break;
                    }
                }
                if (txChar) {
                    if (serviceUuid.includes("ae30") || serviceUuid.includes("af30")) {
                        detectedType = "CAT_PRINTER";
                    }
                    break;
                }
            } catch {
                // continue
            }
        }
    }

    // 3. Fallback: inspect all discovered primary services on the device
    if (!txChar && typeof server.getPrimaryServices === "function") {
        try {
            const allServices = await server.getPrimaryServices();
            for (const service of allServices) {
                try {
                    const chars = await service.getCharacteristics();
                    for (const c of chars) {
                        if (c.properties.write || c.properties.writeWithoutResponse) {
                            txChar = c;
                            if (service.uuid && (service.uuid.includes("ae30") || service.uuid.includes("af30"))) {
                                detectedType = "CAT_PRINTER";
                            }
                            break;
                        }
                    }
                    if (txChar) break;
                } catch {
                    // continue
                }
            }
        } catch {
            // continue
        }
    }

    if (!txChar) {
        throw new Error(
            `Connected to ${deviceName}, but could not find a writable Bluetooth characteristic.`
        );
    }

    // Wake up / query printer state if Cat Printer
    if (detectedType === "CAT_PRINTER") {
        try {
            // Wakeup / GetDeviceState cmd 0xA3, payload [1]
            await txChar.writeValueWithoutResponse(makeCatCommand(0xa3, new Uint8Array([1])));
        } catch {
            // ignore
        }
    }

    return {
        device,
        server,
        txCharacteristic: txChar,
        rxCharacteristic: rxChar,
        printerType: detectedType,
        name: deviceName,
    };
};

export const disconnectBluetoothPrinter = (device) => {
    if (device?.gatt?.connected) {
        device.gatt.disconnect();
    }
};

/* ==========================================================================
   Cat Printer (0x5178 Raster Protocol) Rendering & Printing
   ========================================================================== */

const getPaperDotWidth = (settings) => {
    if (settings?.paperWidth === "80mm") return 576;
    if (settings?.paperWidth === "custom" && settings?.customPaperWidthMm) {
        return Math.max(300, Math.min(832, Math.round(Number(settings.customPaperWidthMm) * 8)));
    }
    return 384; // default 58mm
};

const getEscPosColumns = (settings) => {
    if (settings?.paperWidth === "80mm") return 48;
    if (settings?.paperWidth === "custom" && settings?.customPaperWidthMm) {
        return Math.max(24, Math.min(64, Math.round(Number(settings.customPaperWidthMm) / 1.66)));
    }
    return 32; // default 58mm
};

const resolveKotFieldValue = (fieldKey, kot) => {
    if (!kot) return "";
    switch (fieldKey) {
        case "orderType":
            return kot.ordertype || kot.orderType || "";
        case "tableDetails": {
            if (kot.tableDetails) return kot.tableDetails;
            if (kot.areatabledetails && kot.areatabledetails.length > 0) {
                return kot.areatabledetails
                    .map((at) => {
                        const tbls = at.tables
                            ? at.tables
                                .map((t) => (typeof t === "object" ? (t.tableno || t.tableNo || "-") : t))
                                .filter(Boolean)
                                .join(", ")
                            : "-";
                        const cleanTbls = String(tbls).replace(/^T-T-/i, "T-").replace(/,\s*T-T-/gi, ", T-");
                        return at.areaname ? `${at.areaname} - ${cleanTbls}` : cleanTbls;
                    })
                    .join(" | ");
            }
            const rawTNo = kot.tableNo || kot.tableno || "";
            const tNo = String(rawTNo).replace(/^T-T-/i, "T-").replace(/,\s*T-T-/gi, ", T-");
            const aName = kot.areaname || kot.areaName || "";
            if (aName && tNo) {
                return `${aName} - ${tNo}`;
            }
            if (tNo) {
                return `${tNo}`;
            }
            return aName || "";
        }
        case "serverName":
            return kot.employeename || kot.serverName || "";
        case "customerName":
            return kot.customername || kot.customerName || "";
        case "dateTime":
            return kot.kotGeneratedAtFormatted || (kot.kotGeneratedAt ? new Date(kot.kotGeneratedAt).toLocaleString() : new Date().toLocaleString());
        case "orderNo": {
            if (!kot.orderNo) return "";
            const s = String(kot.orderNo).trim();
            return s.startsWith("#") ? s : `#${s}`;
        }
        case "kotNo": {
            if (!kot.kotNo) return "";
            const s = String(kot.kotNo).trim();
            return s.startsWith("#") ? s : `#${s}`;
        }
        case "invoiceNo":
            return kot.invoiceno || kot.invoiceNo ? `#${kot.invoiceno || kot.invoiceNo}` : "";
        case "cashierName":
            return kot.cashiername || kot.cashierName || "";
        case "customerDetails":
            return kot.customername
                ? `${kot.customername}${kot.customerphone ? ` (${kot.customerphone})` : ""}`
                : (kot.customerphone || "");
        default:
            return "";
    }
};

const resolveKotFieldLabel = (fieldKey) => {
    switch (fieldKey) {
        case "orderType": return "Type";
        case "tableDetails": return "Table";
        case "serverName": return "Server";
        case "customerName": return "Customer";
        case "dateTime": return "Date & Time";
        case "orderNo": return "Order #";
        case "kotNo": return "KOT #";
        case "invoiceNo": return "Invoice #";
        case "cashierName": return "Cashier";
        case "customerDetails": return "Customer";
        default: return "";
    }
};

const DEFAULT_KOT_HEADER_ROWS = [
    {
        id: "kot_r1",
        columns: 2,
        left: { field: "orderType", showLabel: true },
        right: { field: "tableDetails", showLabel: true },
    },
    {
        id: "kot_r2",
        columns: 2,
        left: { field: "serverName", showLabel: true },
        right: { field: "customerName", showLabel: true },
    },
    {
        id: "kot_r3",
        columns: 1,
        left: { field: "dateTime", showLabel: true },
    },
];

export const DEFAULT_KOT_PRINT_SETTINGS = {
    paperWidth: "58mm",
    customPaperWidthMm: 58,
    showBranchName: true,
    showKotNo: true,
    showOrderNo: true,
    showOrderType: true,
    showTableDetails: true,
    showServerName: false,
    showCustomerName: true,
    showDateTime: true,
    headerRows: DEFAULT_KOT_HEADER_ROWS,
    showItemAddons: true,
    showSpecialInstructions: true,
    customHeader: "",
    customFooter: "",
    copies: 1,
};

/**
 * Render KOT details onto a crisp HTML5 Canvas (dynamically sized for 58mm, 80mm, or Custom)
 */
const renderKotCanvas = (kot, branchTitle = "", settings = {}, copyNum = 1, totalCopies = 1) => {
    const width = getPaperDotWidth(settings);
    const scale = width / 384;
    const items = kot.kotItems || [];

    const showBranch = settings?.showBranchName !== false;
    const showKotNo = settings?.showKotNo !== false;
    const showOrderNo = settings?.showOrderNo !== false;
    const showAddons = settings?.showItemAddons !== false;
    const showInstructions = settings?.showSpecialInstructions !== false;

    // Pre-calculate needed canvas height
    let estimatedHeight = Math.round(240 * scale);
    items.forEach((item) => {
        estimatedHeight += Math.round(38 * scale);
        if (item.bundleItems?.length) estimatedHeight += Math.round(item.bundleItems.length * 18 * scale);
        if (item.addons?.length && showAddons) estimatedHeight += Math.round(item.addons.length * 20 * scale);
        if (item.specialInstructions && showInstructions) estimatedHeight += Math.round(24 * scale);
    });
    estimatedHeight += Math.round(200 * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = estimatedHeight;
    const ctx = canvas.getContext("2d");

    // Pure white background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, canvas.height);

    ctx.fillStyle = "#000000";
    ctx.textBaseline = "top";
    let y = Math.round(16 * scale);

    // Header - Branch Name
    const effectiveBranchName = (branchTitle || kot.branchname || "").toUpperCase();
    if (effectiveBranchName && showBranch) {
        ctx.font = `bold ${Math.round(24 * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        ctx.fillText(effectiveBranchName, width / 2, y);
        y += Math.round(30 * scale);
    }

    // Subtitle matching live preview
    ctx.font = `bold ${Math.round(15 * scale)}px ${RECEIPT_FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.fillText("--- KITCHEN ORDER TICKET ---", width / 2, y);
    y += Math.round(22 * scale);

    if (kot.kotStationName) {
        ctx.font = `bold ${Math.round(16 * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        ctx.fillText(`STATION: ${String(kot.kotStationName).toUpperCase()}`, width / 2, y);
        y += Math.round(22 * scale);
    }

    // Custom Header Note inside dashed note box (matching preview)
    if (settings?.customHeader) {
        const boxH = Math.round(26 * scale);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = "#44403c";
        ctx.lineWidth = 1;
        ctx.strokeRect(10, y, width - 20, boxH);
        ctx.restore();

        ctx.font = `italic ${Math.round(13 * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        ctx.fillText(settings.customHeader, width / 2, y + Math.round(6 * scale));
        y += boxH + Math.round(10 * scale);
    }

    // KOT # & Order #
    if (showKotNo) {
        ctx.font = `bold ${Math.round(28 * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        const kotNoStr = kot.kotNo ? (String(kot.kotNo).toUpperCase().startsWith("KOT") ? kot.kotNo : `KOT #${kot.kotNo}`) : "KOT #12";
        ctx.fillText(kotNoStr, width / 2, y);
        y += Math.round(36 * scale);
    }

    if (showOrderNo) {
        ctx.font = `bold ${Math.round(20 * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        const orderNoStr = kot.orderNo ? (String(kot.orderNo).toUpperCase().startsWith("ORDER") ? kot.orderNo : `Order #${kot.orderNo}`) : "Order #104";
        ctx.fillText(orderNoStr, width / 2, y);
        y += Math.round(28 * scale);
    }

    // Solid Divider Line
    ctx.save();
    ctx.setLineDash([]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#000000";
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(width - 10, y);
    ctx.stroke();
    ctx.restore();
    y += 12;

    // Header Rows Builder (exact match to BranchCustomPrintTab preview)
    const headerRows = (settings?.headerRows && Array.isArray(settings.headerRows) && settings.headerRows.length > 0)
        ? settings.headerRows
        : DEFAULT_KOT_HEADER_ROWS;

    headerRows.forEach((row) => {
        const leftVal = resolveKotFieldValue(row.left?.field, kot);
        const leftLbl = row.left?.customLabel || resolveKotFieldLabel(row.left?.field);
        const showLeftLbl = row.left?.showLabel !== false;

        const hasRight = row.columns === 2 && row.right?.field && row.right?.field !== "none";
        const rightVal = hasRight ? resolveKotFieldValue(row.right?.field, kot) : "";
        const rightLbl = hasRight ? (row.right?.customLabel || resolveKotFieldLabel(row.right?.field)) : "";
        const showRightLbl = hasRight && row.right?.showLabel !== false;

        if (!hasRight) {
            // Single column row (space-between: label on left, value on right)
            if (leftVal || (showLeftLbl && leftLbl)) {
                if (showLeftLbl && leftLbl) {
                    ctx.textAlign = "left";
                    ctx.font = `bold 14px ${RECEIPT_FONT_FAMILY}`;
                    ctx.fillText(`${leftLbl}:`, 10, y);

                    ctx.textAlign = "right";
                    ctx.font = `14px ${RECEIPT_FONT_FAMILY}`;
                    ctx.fillText(leftVal || "-", width - 10, y);
                } else {
                    ctx.textAlign = "left";
                    ctx.font = `14px ${RECEIPT_FONT_FAMILY}`;
                    ctx.fillText(leftVal || "", 10, y);
                }
                y += 20;
            }
        } else {
            // 2-column row (left col on left, right col on right)
            const leftStr = leftVal ? (showLeftLbl && leftLbl ? `${leftLbl}: ${leftVal}` : leftVal) : (showLeftLbl && leftLbl ? `${leftLbl}:` : "");
            const rightStr = rightVal ? (showRightLbl && rightLbl ? `${rightLbl}: ${rightVal}` : rightVal) : (showRightLbl && rightLbl ? `${rightLbl}:` : "");

            if (leftStr || rightStr) {
                ctx.font = `14px ${RECEIPT_FONT_FAMILY}`;
                if (leftStr) {
                    ctx.textAlign = "left";
                    ctx.fillText(leftStr, 10, y);
                }
                if (rightStr) {
                    ctx.textAlign = "right";
                    ctx.fillText(rightStr, width - 10, y);
                }
                ctx.textAlign = "left";
                y += 20;
            }
        }
    });

    // Dashed Divider Line before items table
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(width - 10, y);
    ctx.stroke();
    ctx.restore();
    y += 10;

    // Items Column Headers
    ctx.font = `bold 16px ${RECEIPT_FONT_FAMILY}`;
    ctx.textAlign = "left";
    ctx.fillText("ITEM", 10, y);
    ctx.textAlign = "right";
    ctx.fillText("QTY", width - 10, y);
    y += 24;

    // Dashed Divider Line below table headers
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(width - 10, y);
    ctx.stroke();
    ctx.restore();
    y += 12;

    // Items List
    items.forEach((item) => {
        const qtyLabel = formatOrderItemQtyLabel(item);
        const itemName = item.itemname || "Item";

        ctx.font = `bold 17px ${RECEIPT_FONT_FAMILY}`;
        const maxNameWidth = width - (isWeightedOrderItem(item) ? 105 : 75); // Leave room for weight or "x{qty}" on right
        const words = String(itemName).split(" ");
        const lines = [];
        let cur = words[0] || "";
        for (let w = 1; w < words.length; w++) {
            if (ctx.measureText(cur + " " + words[w]).width < maxNameWidth) {
                cur += " " + words[w];
            } else {
                lines.push(cur);
                cur = words[w];
            }
        }
        lines.push(cur);

        // First line with Qty aligned to right
        ctx.textAlign = "left";
        ctx.fillText(lines[0], 10, y);
        ctx.textAlign = "right";
        ctx.font = `bold 18px ${RECEIPT_FONT_FAMILY}`;
        ctx.fillText(qtyLabel, width - 10, y);
        y += 24;

        // Any additional wrapped lines
        if (lines.length > 1) {
            ctx.textAlign = "left";
            ctx.font = `bold 17px ${RECEIPT_FONT_FAMILY}`;
            for (let l = 1; l < lines.length; l++) {
                ctx.fillText(lines[l], 10, y);
                y += 22;
            }
        }

        if (item.bundleItems && Array.isArray(item.bundleItems) && item.bundleItems.length > 0) {
            ctx.textAlign = "left";
            ctx.font = `italic 14px ${RECEIPT_FONT_FAMILY}`;
            const isUnlimDeal = String(item.bundletype || "").toLowerCase() === "unlimited";
            item.bundleItems.forEach((bi) => {
                const isBiUnlim = isUnlimDeal && Boolean(bi.isunlimited ?? bi.isUnlimited);
                const bQty = bi.quantity ?? bi.qty ?? 1;
                ctx.fillText(isBiUnlim ? `  • ${bi.itemname}` : `  • ${bQty}x ${bi.itemname}`, 10, y);
                y += 18;
            });
        }

        if (showAddons && item.addons && Array.isArray(item.addons)) {
            ctx.textAlign = "left";
            ctx.font = `italic 14px ${RECEIPT_FONT_FAMILY}`;
            item.addons.forEach((addon) => {
                const aName = typeof addon === "object" ? (addon.addonname || addon.name || "") : addon;
                if (aName) {
                    ctx.fillText(`  + ${aName}`, 10, y);
                    y += 18;
                }
            });
        }

        if (showInstructions && item.specialInstructions) {
            ctx.textAlign = "left";
            ctx.font = `bold 14px ${RECEIPT_FONT_FAMILY}`;
            ctx.fillText(`  Note: ${item.specialInstructions}`, 10, y);
            y += 20;
        }

        y += 4;
    });

    // Solid Divider Line
    ctx.save();
    ctx.setLineDash([]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#000000";
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(width - 10, y);
    ctx.stroke();
    ctx.restore();
    y += 14;

    // Custom Footer Note inside dashed note box (matching preview)
    if (settings?.customFooter) {
        const boxH = Math.round(26 * scale);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = "#44403c";
        ctx.lineWidth = 1;
        ctx.strokeRect(10, y, width - 20, boxH);
        ctx.restore();

        ctx.font = `italic 13px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        ctx.fillText(settings.customFooter, width / 2, y + Math.round(6 * scale));
        y += boxH + Math.round(12 * scale);
    }

    // End of KOT receipt footer matching BranchCustomPrintTab live preview
    const copyText = totalCopies > 1 ? ` • Copy ${copyNum} of ${totalCopies}` : "";
    ctx.textAlign = "center";
    ctx.font = `bold 13px ${RECEIPT_FONT_FAMILY}`;
    ctx.fillText(`[ End of KOT${copyText} ]`, width / 2, y);
    y += 24;

    // Trimmed Canvas
    const trimmed = document.createElement("canvas");
    trimmed.width = width;
    trimmed.height = y + 10;
    const tCtx = trimmed.getContext("2d");
    tCtx.fillStyle = "#ffffff";
    tCtx.fillRect(0, 0, width, trimmed.height);
    tCtx.drawImage(canvas, 0, 0);

    return trimmed;
};

/**
 * Render Test Ticket onto Canvas
 */
const renderTestCanvas = (branchTitle = "WeSoft") => {
    const width = 384;
    const height = 260;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#000000";
    ctx.textBaseline = "top";
    ctx.textAlign = "center";

    let y = 16;
    ctx.font = `bold 24px ${RECEIPT_FONT_FAMILY}`;
    ctx.fillText("PRINTER TEST OK", width / 2, y);
    y += 32;

    ctx.font = `bold 18px ${RECEIPT_FONT_FAMILY}`;
    ctx.fillText(branchTitle.toUpperCase(), width / 2, y);
    y += 26;

    ctx.font = `15px ${RECEIPT_FONT_FAMILY}`;
    ctx.fillText("Connected via Web Bluetooth", width / 2, y);
    y += 22;

    ctx.fillText(new Date().toLocaleString(), width / 2, y);
    y += 28;

    ctx.lineWidth = 2;
    ctx.strokeStyle = "#000000";
    ctx.beginPath();
    ctx.moveTo(15, y);
    ctx.lineTo(width - 15, y);
    ctx.stroke();
    y += 14;

    ctx.font = `bold 16px ${RECEIPT_FONT_FAMILY}`;
    ctx.fillText("Ready to auto-print new KOTs!", width / 2, y);

    return canvas;
};

/**
 * Convert HTML5 Canvas to 1-bit monochrome bitmap array (384 dots = 48 bytes per line)
 */
const canvasTo1BitBitmap = (canvas) => {
    const width = canvas.width;
    const height = canvas.height;
    const bytesPerRow = Math.ceil(width / 8); // 48 bytes
    const bitmap = new Uint8Array(bytesPerRow * height);
    const ctx = canvas.getContext("2d");

    let imgData;
    try {
        imgData = ctx.getImageData(0, 0, width, height);
    } catch (err) {
        console.error("canvasTo1BitBitmap error reading canvas (tainted?):", err);
        return { width, height, bytesPerRow, data: bitmap };
    }

    const pixels = imgData.data;

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const idx = (y * width + x) * 4;
            const r = pixels[idx];
            const g = pixels[idx + 1];
            const b = pixels[idx + 2];
            const brightness = (r + g + b) / 3;

            // Dark pixel => set bit to 1
            if (brightness < 128) {
                const byteIdx = y * bytesPerRow + Math.floor(x / 8);
                const bitOffset = x % 8;
                bitmap[byteIdx] |= 1 << bitOffset;
            }
        }
    }

    return { width, height, bytesPerRow, data: bitmap };
};

const writeBleCharacteristic = async (characteristic, data) => {
    if (!characteristic) throw new Error("Printer is not connected.");
    if (characteristic.properties?.writeWithoutResponse && typeof characteristic.writeValueWithoutResponse === "function") {
        await characteristic.writeValueWithoutResponse(data);
    } else if (characteristic.properties?.write && typeof characteristic.writeValueWithResponse === "function") {
        await characteristic.writeValueWithResponse(data);
    } else if (typeof characteristic.writeValue === "function") {
        await characteristic.writeValue(data);
    }
};

/**
 * Print raster canvas on Cat Printer (SC03h / Walkprint / Funprint)
 */
const printCatBitmap = async (txChar, canvas) => {
    const { height, bytesPerRow, data } = canvasTo1BitBitmap(canvas);

    // Speed: cmd 0xBD, payload = [32]
    await writeBleCharacteristic(txChar, makeCatCommand(0xbd, new Uint8Array([32])));
    await new Promise((r) => setTimeout(r, 20));

    // Energy: cmd 0xAF, payload = [0xC0, 0x5D, 0x00, 0x00] (24000)
    await writeBleCharacteristic(
        txChar,
        makeCatCommand(0xaf, new Uint8Array([0xc0, 0x5d, 0x00, 0x00]))
    );
    await new Promise((r) => setTimeout(r, 20));

    // Apply Energy: cmd 0xBE, payload = [1]
    await writeBleCharacteristic(txChar, makeCatCommand(0xbe, new Uint8Array([1])));
    await new Promise((r) => setTimeout(r, 20));

    // Send lines: cmd 0xA2, payload = 48 bytes per line
    for (let row = 0; row < height; row++) {
        const start = row * bytesPerRow;
        const lineData = data.slice(start, start + bytesPerRow);

        const packet = makeCatCommand(0xa2, lineData);
        await writeBleCharacteristic(txChar, packet);

        // Throttle 12ms per line to prevent Bluetooth hardware buffer overruns
        await new Promise((r) => setTimeout(r, 12));
    }

    // Finish feed: feed 80 lines to push receipt out of printhead
    const feedPayload = new Uint8Array([80 & 0xff, (80 >> 8) & 0xff]);
    await writeBleCharacteristic(txChar, makeCatCommand(0xa1, feedPayload));
    await new Promise((r) => setTimeout(r, 50));
};

/* ==========================================================================
   Standard ESC/POS Protocol Printing
   ========================================================================== */

const sendEscPosData = async (characteristic, uint8Array) => {
    if (!characteristic) throw new Error("Printer is not connected.");
    const CHUNK_SIZE = 80;
    for (let i = 0; i < uint8Array.length; i += CHUNK_SIZE) {
        const chunk = uint8Array.slice(i, i + CHUNK_SIZE);
        await writeBleCharacteristic(characteristic, chunk);
        await new Promise((res) => setTimeout(res, 20));
    }
};

class EscPosBuilder {
    constructor() {
        this.buffer = [];
    }
    raw(bytes) {
        for (let i = 0; i < bytes.length; i++) this.buffer.push(bytes[i]);
        return this;
    }
    text(str) {
        const encoder = new TextEncoder();
        const encoded = encoder.encode(str);
        for (let i = 0; i < encoded.length; i++) this.buffer.push(encoded[i]);
        return this;
    }
    init() {
        return this.raw([0x1b, 0x40]);
    }
    align(alignment = 0) {
        return this.raw([0x1b, 0x61, alignment]);
    }
    bold(enable = true) {
        return this.raw([0x1b, 0x45, enable ? 1 : 0]);
    }
    size(mode = 0) {
        return this.raw([0x1d, 0x21, mode]);
    }
    feed(lines = 1) {
        for (let i = 0; i < lines; i++) this.buffer.push(0x0a);
        return this;
    }
    cut() {
        return this.feed(3).raw([0x1d, 0x56, 0x42, 0x00]);
    }
    build() {
        return new Uint8Array(this.buffer);
    }
}

const formatTwoColumns = (left, right, width = 32) => {
    const rawLeft = String(left || "").trimEnd();
    const rightStr = String(right || "").trim();
    if (!rawLeft) {
        const sp = " ".repeat(Math.max(0, width - rightStr.length));
        return `${sp}${rightStr}\n`;
    }
    const leadingSpaces = rawLeft.match(/^\s*/)[0] || "";
    const cleanLeft = rawLeft.trimStart();
    const available = width - rightStr.length - 1;
    if (available <= 0) {
        return `${rawLeft}\n${" ".repeat(Math.max(0, width - rightStr.length))}${rightStr}\n`;
    }
    if (rawLeft.length <= available) {
        const spaces = " ".repeat(Math.max(1, width - rawLeft.length - rightStr.length));
        return `${rawLeft}${spaces}${rightStr}\n`;
    }
    const words = cleanLeft.split(" ");
    let line1 = leadingSpaces;
    let remIdx = 0;
    for (let i = 0; i < words.length; i++) {
        const test = line1.trim() ? `${line1} ${words[i]}` : `${line1}${words[i]}`;
        if (test.length <= available) {
            line1 = test;
            remIdx = i + 1;
        } else {
            break;
        }
    }
    if (!line1.trim()) {
        const sliceLen = Math.max(1, available - leadingSpaces.length);
        line1 = leadingSpaces + cleanLeft.slice(0, sliceLen);
        const remainder = cleanLeft.slice(sliceLen).trim();
        const spaces = " ".repeat(Math.max(1, width - line1.length - rightStr.length));
        return `${line1}${spaces}${rightStr}\n  ${remainder}\n`;
    }
    const remainder = words.slice(remIdx).join(" ").trim();
    const spaces = " ".repeat(Math.max(1, width - line1.length - rightStr.length));
    if (remainder) {
        return `${line1}${spaces}${rightStr}\n  ${remainder}\n`;
    }
    return `${line1}${spaces}${rightStr}\n`;
};

const buildKotEscPos = (kot, branchTitle = "", settings = {}, copyNum = 1, totalCopies = 1) => {
    const builder = new EscPosBuilder();
    const colWidth = getEscPosColumns(settings);
    const solidDivider = "-".repeat(colWidth) + "\n";
    const dashedDivider = "- ".repeat(Math.floor(colWidth / 2)).trim() + "\n";

    const showBranch = settings?.showBranchName !== false;
    const showKotNo = settings?.showKotNo !== false;
    const showOrderNo = settings?.showOrderNo !== false;
    const showAddons = settings?.showItemAddons !== false;
    const showInstructions = settings?.showSpecialInstructions !== false;

    builder.init();
    builder.align(1);
    const effectiveBranchName = (branchTitle || kot.branchname || "").toUpperCase();
    if (effectiveBranchName && showBranch) {
        builder.bold(true).size(0x10).text(`${effectiveBranchName}\n`).size(0).bold(false);
    }
    builder.bold(true).text("--- KITCHEN ORDER TICKET ---\n").bold(false);

    if (settings?.customHeader) {
        builder.feed(1);
        builder.text(`[ ${settings.customHeader} ]\n`);
    }
    builder.feed(1);

    builder.bold(true);
    if (showKotNo) {
        const kotNoStr = kot.kotNo ? (String(kot.kotNo).toUpperCase().startsWith("KOT") ? kot.kotNo : `KOT #${kot.kotNo}`) : "KOT #12";
        builder.size(0x11).text(`${kotNoStr}\n`).size(0);
    }
    if (showOrderNo) {
        const orderNoStr = kot.orderNo ? (String(kot.orderNo).toUpperCase().startsWith("ORDER") ? kot.orderNo : `Order #${kot.orderNo}`) : "Order #104";
        builder.text(`${orderNoStr}\n`);
    }
    builder.bold(false);
    builder.feed(1);

    builder.align(0);
    builder.text(solidDivider);

    const headerRows = (settings?.headerRows && Array.isArray(settings.headerRows) && settings.headerRows.length > 0)
        ? settings.headerRows
        : DEFAULT_KOT_HEADER_ROWS;

    headerRows.forEach((row) => {
        const leftVal = resolveKotFieldValue(row.left?.field, kot);
        const leftLbl = row.left?.customLabel || resolveKotFieldLabel(row.left?.field);
        const showLeftLbl = row.left?.showLabel !== false;

        const hasRight = row.columns === 2 && row.right?.field && row.right?.field !== "none";
        const rightVal = hasRight ? resolveKotFieldValue(row.right?.field, kot) : "";
        const rightLbl = hasRight ? (row.right?.customLabel || resolveKotFieldLabel(row.right?.field)) : "";
        const showRightLbl = hasRight && row.right?.showLabel !== false;

        if (!hasRight) {
            // Single column row (space-between: label on left, value on right)
            if (leftVal || (showLeftLbl && leftLbl)) {
                if (showLeftLbl && leftLbl) {
                    builder.text(formatTwoColumns(`${leftLbl}:`, leftVal || "-", colWidth));
                } else {
                    builder.text(`${leftVal || ""}\n`);
                }
            }
        } else {
            // 2-column row (left col on left, right col on right)
            const leftStr = leftVal ? (showLeftLbl && leftLbl ? `${leftLbl}: ${leftVal}` : leftVal) : (showLeftLbl && leftLbl ? `${leftLbl}:` : "");
            const rightStr = rightVal ? (showRightLbl && rightLbl ? `${rightLbl}: ${rightVal}` : rightVal) : (showRightLbl && rightLbl ? `${rightLbl}:` : "");

            if (leftStr || rightStr) {
                builder.text(formatTwoColumns(leftStr, rightStr, colWidth));
            }
        }
    });

    builder.text(dashedDivider);

    builder.bold(true);
    builder.text(formatTwoColumns("ITEM", "QTY", colWidth));
    builder.bold(false);
    builder.text(dashedDivider);

    const items = kot.kotItems || [];
    items.forEach((item) => {
        const qtyLabel = formatOrderItemQtyLabel(item);
        builder.bold(true);
        builder.text(formatTwoColumns(item.itemname || "Item", qtyLabel, colWidth));
        builder.bold(false);

        if (item.bundleItems && Array.isArray(item.bundleItems) && item.bundleItems.length > 0) {
            const isUnlimDeal = String(item.bundletype || "").toLowerCase() === "unlimited";
            item.bundleItems.forEach((bi) => {
                const isBiUnlim = isUnlimDeal && Boolean(bi.isunlimited ?? bi.isUnlimited);
                const bQty = bi.quantity ?? bi.qty ?? 1;
                builder.text(isBiUnlim ? `  • ${bi.itemname}\n` : `  • ${bQty}x ${bi.itemname}\n`);
            });
        }

        if (showAddons && item.addons && Array.isArray(item.addons)) {
            item.addons.forEach((addon) => {
                const aName = typeof addon === "object" ? (addon.addonname || addon.name || "") : addon;
                if (aName) {
                    builder.text(`  + ${aName}\n`);
                }
            });
        }
        if (showInstructions && item.specialInstructions) {
            builder.text(`  Note: ${item.specialInstructions}\n`);
        }
    });

    builder.text(solidDivider);

    if (settings?.customFooter) {
        builder.feed(1);
        builder.align(1);
        builder.text(`[ ${settings.customFooter} ]\n`);
        builder.align(0);
    }

    const copyText = totalCopies > 1 ? ` • Copy ${copyNum} of ${totalCopies}` : "";
    builder.feed(1);
    builder.align(1);
    builder.bold(true);
    builder.text(`[ End of KOT${copyText} ]\n`);
    builder.bold(false);
    builder.align(0);

    builder.feed(2);
    builder.cut();

    return builder.build();
};

const buildTestReceiptEscPos = (branchTitle = "WeSoft") => {
    const builder = new EscPosBuilder();
    builder.init();
    builder.align(1);
    builder.bold(true).size(0x11).text("BLUETOOTH PRINTER\nTEST SUCCESSFUL\n").size(0);
    builder.feed(1);
    builder.bold(false).text(`${branchTitle}\n`);
    builder.text("Connected via Web Bluetooth\n");
    builder.text(`${new Date().toLocaleString()}\n`);
    builder.feed(1);
    builder.text("--------------------------------\n");
    builder.text("Ready to auto-print new KOTs!\n");
    builder.text("--------------------------------\n");
    builder.cut();
    return builder.build();
};

/* ==========================================================================
   Unified Print Functions
   ========================================================================== */

/**
 * Print a KOT ticket with automatic protocol selection (Cat Printer or ESC/POS)
 */
export const printKotTicket = async (printerSession, kot, branchTitle = "", settings = null) => {
    if (!printerSession?.txCharacteristic) throw new Error("Printer is not connected.");

    const effectiveSettings = settings || DEFAULT_KOT_PRINT_SETTINGS;
    const copies = Math.max(1, parseInt(effectiveSettings?.copies, 10) || 1);
    for (let c = 0; c < copies; c++) {
        if (printerSession.printerType === "CAT_PRINTER") {
            const canvas = renderKotCanvas(kot, branchTitle, effectiveSettings, c + 1, copies);
            await printCatBitmap(printerSession.txCharacteristic, canvas);
        } else {
            const escPosData = buildKotEscPos(kot, branchTitle, effectiveSettings, c + 1, copies);
            await sendEscPosData(printerSession.txCharacteristic, escPosData);
        }
        if (c < copies - 1) {
            await new Promise((r) => setTimeout(r, 600));
        }
    }
};

/**
 * Print a test receipt with automatic protocol selection
 */
export const printTestSlip = async (printerSession, branchTitle = "WeSoft") => {
    if (!printerSession?.txCharacteristic) throw new Error("Printer is not connected.");

    if (printerSession.printerType === "CAT_PRINTER") {
        const canvas = renderTestCanvas(branchTitle);
        await printCatBitmap(printerSession.txCharacteristic, canvas);
    } else {
        const escPosData = buildTestReceiptEscPos(branchTitle);
        await sendEscPosData(printerSession.txCharacteristic, escPosData);
    }
};

/**
 * Web Audio API synthesizer chime when new KOT is received
 */
export const playKitchenChime = () => {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        if (ctx.state === "suspended") {
            ctx.resume();
        }

        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = "sine";
        osc1.frequency.setValueAtTime(659.25, now); // E5
        gain1.gain.setValueAtTime(0.3, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.35);

        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = "sine";
        osc2.frequency.setValueAtTime(880.0, now + 0.15); // A5
        gain2.gain.setValueAtTime(0.35, now + 0.15);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(now + 0.15);
        osc2.stop(now + 0.6);
    } catch {
        // audio policy ignored
    }
};

/* ==========================================================================
   Order Receipt Print & Layout Helpers
   ========================================================================== */

export const DEFAULT_ORDER_HEADER_ROWS = [
    {
        id: "r1",
        columns: 2,
        left: { field: "invoiceNo", showLabel: true },
        right: { field: "orderNo", showLabel: true },
    },
    {
        id: "r2",
        columns: 2,
        left: { field: "kotNo", showLabel: true },
        right: { field: "dateTime", showLabel: true },
    },
    {
        id: "r3",
        columns: 2,
        left: { field: "tableDetails", showLabel: true },
        right: { field: "serverName", showLabel: true },
    },
    {
        id: "r4",
        columns: 2,
        left: { field: "customerDetails", showLabel: true },
        right: { field: "cashierName", showLabel: true },
    },
];

export const DEFAULT_ORDER_PRINT_SETTINGS = {
    paperWidth: "58mm",
    customPaperWidthMm: 58,
    showBusinessName: true,
    showLogo: false,
    businessLogo: "",
    showBranchName: true,
    showAddress: true,
    showContact: true,
    showTaxNumber: true,
    taxNumberLabel: "",
    taxNumberValue: "",
    showOrderNo: true,
    showKotNo: true,
    showOrderType: true,
    twoDetailsPerRow: false,
    showMetaLabels: true,
    headerRows: DEFAULT_ORDER_HEADER_ROWS,
    showTableDetails: true,
    showServerName: true,
    showCashierName: true,
    showCustomerDetails: true,
    showItemAddons: true,
    showAddonPrice: true,
    showSpecialInstructions: true,
    showItemPrice: true,
    showSubtotal: true,
    showExtraCharges: true,
    showAdditionalCharges: true,
    showDiscount: true,
    showLoyaltyPoints: true,
    showTaxBreakdown: true,
    showRoundOff: true,
    showPaymentMode: true,
    headerTagline: "Fresh Food, Crafted with Love",
    footerMessage: "Thank you for dining with us! Please visit again.",
};

export const resolveReceiptFieldValue = (fieldKey, order) => {
    if (!order) return "";
    switch (fieldKey) {
        case "orderType": {
            const rawType = order.ordertype || order.orderType || order.order_type || "";
            if (typeof rawType === "object" && rawType !== null) {
                return rawType.ordertypename || rawType.name || "";
            }
            return String(rawType || "Dine-in");
        }
        case "invoiceNo":
            return order.invoiceNo || order.invoiceno
                ? `${String(order.invoiceNo || order.invoiceno).startsWith('#') ? '' : '#'}${order.invoiceNo || order.invoiceno}`
                : (order.orderNo || order.orderno ? `#INV-${order.orderNo || order.orderno}` : "");
        case "orderNo":
            return order.orderNo || order.orderno
                ? `${String(order.orderNo || order.orderno).startsWith('#') ? '' : '#'}${order.orderNo || order.orderno}`
                : "";
        case "kotNo":
            return order.kotNo || order.kotno
                ? `${String(order.kotNo || order.kotno).startsWith('#') ? '' : '#'}${order.kotNo || order.kotno}`
                : "";
        case "dateTime":
            if (order.orderDateFormatted) return order.orderDateFormatted;
            if (order.createdAt) {
                const parsed = new Date(order.createdAt);
                if (!isNaN(parsed.getTime())) {
                    return parsed.toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
                }
                return String(order.createdAt);
            }
            return new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
        case "tableDetails": {
            if (order.tableDetails) return order.tableDetails;
            if (order.areatabledetails && Array.isArray(order.areatabledetails) && order.areatabledetails.length > 0) {
                return order.areatabledetails
                    .map((at) => {
                        const tbls = at.tables
                            ? at.tables
                                .map((t) => (typeof t === "object" ? (t.tableno || t.tableNo || "-") : t))
                                .filter(Boolean)
                                .join(", ")
                            : "-";
                        const cleanTbls = String(tbls).replace(/^T-T-/i, "T-").replace(/,\s*T-T-/gi, ", T-");
                        return at.areaname ? `${at.areaname} - ${cleanTbls}` : cleanTbls;
                    })
                    .join(" | ");
            }
            const rawTNo = order.tableno || order.tableNo || "";
            const tNo = String(rawTNo).replace(/^T-T-/i, "T-").replace(/,\s*T-T-/gi, ", T-");
            const aName = order.areaName || order.areaname || "";
            if (aName && tNo) {
                return `${aName} - ${tNo}`;
            }
            if (tNo) {
                return `${tNo}`;
            }
            return aName || "";
        }
        case "serverName":
            return (order.employeename || order.employeeName || order.waiterName || order.serverName || "").replace(/^-\s*$/, "");
        case "cashierName":
            return order.cashierName || order.cashiername || "Cashier";
        case "customerDetails": {
            const cName = order.customerName || order.customername;
            const cPhone = order.customerPhone || order.customerphone || order.phoneNumber;
            if (cName && cName !== "Guest") {
                return cPhone ? `${cName} (${cPhone})` : cName;
            }
            if (cPhone) return cPhone;
            return cName === "Guest" ? "Walk-In" : "";
        }
        default:
            return "";
    }
};

export const formatFullBranchAddress = (branch) => {
    if (!branch) return "";
    if (typeof branch === "string") return branch.trim();

    if (branch.fullAddress && typeof branch.fullAddress === "string") {
        return branch.fullAddress.trim();
    }

    const parts = [];
    const street = (branch.address || branch.branchaddress || branch.branchAddress || "").trim();
    if (street) parts.push(street);

    const city = (branch.cityname || branch.cityName || branch.city || "").trim();
    const state = (branch.statename || branch.stateName || branch.state || "").trim();
    const postal = (branch.postalcode || branch.postalCode || branch.zipcode || branch.pincode || "").trim();
    const country = (branch.countryname || branch.countryName || branch.country || "").trim();

    const cityStatePostal = [];
    if (city && !street.toLowerCase().includes(city.toLowerCase())) {
        cityStatePostal.push(city);
    }
    if (state && !street.toLowerCase().includes(state.toLowerCase())) {
        cityStatePostal.push(state);
    }
    if (postal && !street.toLowerCase().includes(postal.toLowerCase())) {
        cityStatePostal.push(postal);
    }

    if (cityStatePostal.length > 0) {
        parts.push(cityStatePostal.join(", "));
    }

    if (country && !street.toLowerCase().includes(country.toLowerCase())) {
        parts.push(country);
    }

    return parts.length > 0 ? parts.join(", ") : street;
};

const resolveReceiptFieldLabel = (fieldKey) => {
    switch (fieldKey) {
        case "orderType": return "Order Type";
        case "invoiceNo": return "Invoice #";
        case "orderNo": return "Order #";
        case "kotNo": return "KOT #";
        case "dateTime": return "Date";
        case "tableDetails": return "Table";
        case "serverName": return "Waiter";
        case "cashierName": return "Cashier";
        case "customerDetails": return "Customer";
        default: return "";
    }
};

const getReceiptCurrencyConfig = (order = {}, branchInfo = {}, settings = {}) => {
    const decimal = Number(
        order?.decimal ??
        branchInfo?.decimal ??
        settings?.decimal ??
        2
    );
    const thousandseparator = String(
        order?.thousandseparator ??
        order?.thousandSeparator ??
        branchInfo?.thousandseparator ??
        branchInfo?.thousandSeparator ??
        settings?.thousandseparator ??
        settings?.thousandSeparator ??
        ","
    );
    const decimalseparator = String(
        order?.decimalseparator ??
        order?.decimalSeparator ??
        branchInfo?.decimalseparator ??
        branchInfo?.decimalSeparator ??
        settings?.decimalseparator ??
        settings?.decimalSeparator ??
        "."
    );
    const currencysymbol = String(
        order?.currencysymbol ??
        order?.currencySymbol ??
        branchInfo?.currencysymbol ??
        branchInfo?.currencySymbol ??
        settings?.currencysymbol ??
        settings?.currencySymbol ??
        order?.currency ??
        branchInfo?.currency ??
        "₹"
    );
    const currencyposition = String(
        order?.currencyposition ??
        order?.currencyPosition ??
        branchInfo?.currencyposition ??
        branchInfo?.currencyPosition ??
        settings?.currencyposition ??
        settings?.currencyPosition ??
        "left"
    );

    return {
        decimal: Number.isFinite(decimal) ? decimal : 2,
        thousandseparator,
        decimalseparator,
        currencysymbol,
        currencyposition,
    };
};

export const formatReceiptPrice = (amount, currencyConfig) => {
    const num = Number(amount) || 0;
    const {
        decimal = 2,
        thousandseparator = ",",
        decimalseparator = ".",
        currencysymbol = "",
        currencyposition = "left",
    } = currencyConfig || {};

    let formattedAmount;
    try {
        const formatter = new Intl.NumberFormat("en-US", {
            minimumFractionDigits: decimal,
            maximumFractionDigits: decimal,
            useGrouping: true,
        });
        formattedAmount = formatter.format(num);

        if (thousandseparator === "." && decimalseparator === ",") {
            formattedAmount = formattedAmount.replace(/,/g, "__THOUSAND__").replace(/\./g, ",").replace(/__THOUSAND__/g, ".");
        } else {
            if (thousandseparator && thousandseparator !== ",") {
                formattedAmount = formattedAmount.replace(/,/g, thousandseparator);
            }
            if (decimalseparator && decimalseparator !== ".") {
                formattedAmount = formattedAmount.replace(/\./g, decimalseparator);
            }
        }
    } catch {
        formattedAmount = num.toFixed(decimal);
        if (decimalseparator && decimalseparator !== ".") {
            formattedAmount = formattedAmount.replace(/\./g, decimalseparator);
        }
    }

    if (!currencysymbol) return formattedAmount;

    const normPos = String(currencyposition).toLowerCase().replace(/_/g, "-");
    switch (normPos) {
        case "left-space":
        case "leftspace":
            return `${currencysymbol} ${formattedAmount}`;
        case "right":
            return `${formattedAmount}${currencysymbol}`;
        case "right-space":
        case "rightspace":
            return `${formattedAmount} ${currencysymbol}`;
        case "left":
        default:
            return `${currencysymbol}${formattedAmount}`;
    }
};

/**
 * Generates thermal receipt HTML matching BranchCustomPrintTab live preview
 */
const buildOrderReceiptHtml = (order, branchInfo = {}, settings = {}) => {
    const s = { ...DEFAULT_ORDER_PRINT_SETTINGS, ...settings };
    const pWidth = s.paperWidth === "80mm" ? "80mm" : "58mm";
    const businessName =
        branchInfo?.businessname ||
        branchInfo?.businessName ||
        order?.businessname ||
        order?.businessName ||
        s.businessName ||
        "";
    const branchName = branchInfo?.branchname || order.branchName || "WeSoft Kitchen";
    const address = formatFullBranchAddress(branchInfo) || branchInfo?.address || order.branchAddress || "";
    const phone = branchInfo?.phone || order.branchPhone || "";
    const currConfig = getReceiptCurrencyConfig(order, branchInfo, s);

    let html = `
        <div class="thermal-receipt thermal-receipt--${pWidth}">
            ${s.showBusinessName !== false && businessName ? `
                <div class="receipt-center receipt-title">${businessName.toUpperCase()}</div>
            ` : ""}
            ${s.showBranchName ? `<div class="receipt-center ${s.showBusinessName !== false && businessName ? "receipt-subtitle" : "receipt-title"}">${branchName.toUpperCase()}</div>` : ""}
            ${s.headerTagline ? `<div class="receipt-center" style="font-size: 0.85em; font-style: italic; margin-bottom: 4px; color: #000000;">"${s.headerTagline}"</div>` : ""}
            ${s.showAddress && address ? `<div class="receipt-center" style="font-size: 0.85em; color: #000000; margin-bottom: 2px;">${address}</div>` : ""}
            ${s.showContact && phone ? `<div class="receipt-center" style="font-size: 0.85em; color: #000000; margin-bottom: 4px;">Tel: ${phone}</div>` : ""}
            ${s.showTaxNumber && s.taxNumberValue ? `<div class="receipt-center" style="font-size: 0.85em; font-weight: 700; margin-bottom: 4px; color: #000000;">${s.taxNumberLabel ? `${s.taxNumberLabel}: ` : ""}${s.taxNumberValue}</div>` : ""}
            <div class="receipt-double-divider"></div>
    `;

    // Metadata rows
    const headerRows = s.headerRows && s.headerRows.length > 0 ? s.headerRows : DEFAULT_ORDER_HEADER_ROWS;
    headerRows.forEach((row) => {
        const leftVal = resolveReceiptFieldValue(row.left?.field, order);
        const leftLbl = row.left?.customLabel || resolveReceiptFieldLabel(row.left?.field);
        const showLeftLbl = row.left?.showLabel !== false;

        const hasRight = row.columns === 2 && row.right?.field && row.right?.field !== "none";
        const rightVal = hasRight ? resolveReceiptFieldValue(row.right?.field, order) : "";
        const rightLbl = hasRight ? (row.right?.customLabel || resolveReceiptFieldLabel(row.right?.field)) : "";
        const showRightLbl = hasRight && row.right?.showLabel !== false;

        if (!hasRight) {
            if (leftVal || (showLeftLbl && leftLbl)) {
                html += `
                    <div class="receipt-meta-row ${!showLeftLbl ? "no-labels" : ""}">
                        ${showLeftLbl && leftLbl ? `<span class="meta-lbl">${leftLbl}:</span>` : ""}
                        <span class="meta-val">${leftVal || ""}</span>
                    </div>
                `;
            }
        } else {
            const leftStr = leftVal ? (showLeftLbl && leftLbl ? `<span class="meta-lbl">${leftLbl}: </span><span class="meta-val">${leftVal}</span>` : `<span class="meta-val">${leftVal}</span>`) : "";
            const rightStr = rightVal ? (showRightLbl && rightLbl ? `<span class="meta-lbl">${rightLbl}: </span><span class="meta-val">${rightVal}</span>` : `<span class="meta-val">${rightVal}</span>`) : "";
            if (leftStr || rightStr) {
                html += `
                    <div class="receipt-meta-row receipt-meta-2col">
                        <div class="meta-col meta-col-left">${leftStr}</div>
                        <div class="meta-col meta-col-right">${rightStr}</div>
                    </div>
                `;
            }
        }
    });

    html += `<div class="receipt-solid-divider"></div>`;

    // Items table header
    html += `
        <div class="receipt-table-header ${s.showItemPrice !== false ? "with-price" : "grid-3col"}">
            <span class="col-item">ITEM</span>
            <span class="col-qty">QTY</span>
            ${s.showItemPrice !== false ? `<span class="col-price">PRICE</span>` : ""}
            <span class="col-amount">AMOUNT</span>
        </div>
        <div class="receipt-divider"></div>
    `;

    // Items list
    (order.items || []).forEach((item) => {
        const qtyLabel = formatOrderItemQtyLabel(item, { prefixFixed: "" });
        const price = Number(item.price) || 0;
        const amount = getOrderItemBaseLineAmount(item);
        const priceText = isWeightedOrderItem(item)
            ? `${formatReceiptPrice(price, currConfig)}/${item.weightUnit || "kg"}`
            : formatReceiptPrice(price, currConfig);
        html += `
            <div class="receipt-item-row">
                <div class="item-main ${s.showItemPrice !== false ? "with-price" : "grid-3col"}">
                    <span class="col-item">${item.name}</span>
                    <span class="col-qty">${qtyLabel}</span>
                    ${s.showItemPrice !== false ? `<span class="col-price">${priceText}</span>` : ""}
                    <span class="col-amount">${formatReceiptPrice(amount, currConfig)}</span>
                </div>
                ${item.bundleItems && Array.isArray(item.bundleItems) && item.bundleItems.length > 0 ? `
                    <div class="item-bundle-items" style="padding-left: 8px; font-size: 0.85em; font-style: italic; color: #000000;">
                        ${item.bundleItems.map(bi => {
            const isBiUnlim = String(item.bundletype || "").toLowerCase() === "unlimited" && Boolean(bi.isunlimited ?? bi.isUnlimited);
            const bQty = bi.quantity ?? bi.qty ?? 1;
            return isBiUnlim ? `• ${bi.itemname}` : `• ${bQty}x ${bi.itemname}`;
        }).join("<br/>")}
                    </div>
                ` : ""}
                ${s.showItemAddons !== false && item.addons && item.addons.length > 0 ? item.addons.map(a => {
            const rawName = typeof a === "object" ? (a.name || a.addonname || a.addonName || "") : String(a || "");
            if (!rawName) return "";
            const aName = rawName.startsWith("+") ? rawName.slice(1).trim() : rawName.trim();
            const aPriceVal = typeof a === "object" ? (a.price ?? a.addonprice ?? a.addonPrice) : null;
            const hasPrice = s.showAddonPrice !== false && aPriceVal != null && aPriceVal !== "" && !isNaN(Number(aPriceVal));
            return `
                        <div class="item-addon">
                            <span class="addon-name">+ ${aName}</span>
                            ${hasPrice ? `<span class="addon-price">+ ${formatReceiptPrice(Number(aPriceVal), currConfig)}</span>` : ""}
                        </div>
                    `;
        }).join("") : ""}
                ${s.showSpecialInstructions !== false && item.specialInstructions ? `
                    <div class="item-instruction">Note: ${item.specialInstructions}</div>
                ` : ""}
            </div>
        `;
    });

    html += `<div class="receipt-solid-divider"></div>`;

    // Totals
    const formatReceipt = (val) => formatReceiptPrice(val, currConfig);
    const financials = order.financials || computeOrderFinancials(order, formatReceipt);

    if (s.showSubtotal !== false) {
        html += `<div class="receipt-meta-row"><span class="meta-lbl">Subtotal</span><span class="meta-val">${formatReceipt(financials.subtotal)}</span></div>`;
    }
    if (s.showDiscount !== false && financials.membershipDiscountAmount > 0) {
        const memberLbl = financials.membership?.memberCode ? `Membership (${financials.membership.memberCode})` : "Membership";
        html += `<div class="receipt-meta-row"><span class="meta-lbl">${memberLbl}</span><span class="meta-val">- ${formatReceipt(financials.membershipDiscountAmount)}</span></div>`;
        const allowSave = Number(financials.membership?.allowanceSavings || 0);
        const planSave = Number(financials.membership?.discountamount || 0);
        if (allowSave > 0 && planSave > 0) {
            html += `<div class="receipt-meta-row" style="font-size:0.85em;opacity:0.8;"><span class="meta-lbl">Free Items ${formatReceipt(allowSave)} · Plan ${formatReceipt(planSave)}</span><span class="meta-val"></span></div>`;
        }
        if (financials.discountAmount > 0) {
            const afterMem = Math.max(0, (Number(financials.subtotal) || 0) - financials.membershipDiscountAmount);
            html += `<div class="receipt-meta-row"><span class="meta-lbl">After Membership</span><span class="meta-val">${formatReceipt(afterMem)}</span></div>`;
        }
    }
    if (s.showDiscount !== false && financials.discountAmount > 0) {
        const discountLbl = order?.coupon?.couponcode ? `Discount (${order.coupon.couponcode})` : "Discount";
        html += `<div class="receipt-meta-row"><span class="meta-lbl">${discountLbl}</span><span class="meta-val">- ${formatReceipt(financials.discountAmount)}</span></div>`;
    }
    if (s.showLoyaltyPoints !== false && financials.loyaltyPointsDiscount > 0) {
        const loyaltyLbl = financials.loyalty?.pointsRedeemed > 0
            ? `Loyalty Discount (${financials.loyalty.pointsRedeemed} pts)`
            : "Loyalty Discount";
        html += `<div class="receipt-meta-row"><span class="meta-lbl">${loyaltyLbl}</span><span class="meta-val">- ${formatReceipt(financials.loyaltyPointsDiscount)}</span></div>`;
    }
    if ((s.showDiscount !== false || s.showLoyaltyPoints !== false) && (financials.membershipDiscountAmount > 0 || financials.discountAmount > 0 || financials.loyaltyPointsDiscount > 0)) {
        const netSub = Math.max(0, (Number(financials.subtotal) || 0) - financials.membershipDiscountAmount - financials.discountAmount - financials.loyaltyPointsDiscount);
        html += `<div class="receipt-meta-row" style="font-weight:700;"><span class="meta-lbl">Net Subtotal</span><span class="meta-val">${formatReceipt(netSub)}</span></div>`;
    }
    if (s.showAdditionalCharges !== false && financials.beforeTaxCharges.length > 0) {
        financials.beforeTaxCharges.forEach(c => {
            html += `<div class="receipt-meta-row"><span class="meta-lbl">${formatChargeLabel(c, formatReceipt)}</span><span class="meta-val">${formatReceipt(c.amount || 0)}</span></div>`;
        });
    }
    if (s.showTaxBreakdown !== false && financials.displayTaxes.length > 0) {
        financials.displayTaxes.forEach(t => {
            const taxAmt = financials.getTaxAmount ? financials.getTaxAmount(t) : (t.calculatedAmount || t.amount || 0);
            html += `<div class="receipt-meta-row"><span class="meta-lbl">${formatTaxLabel(t, formatReceipt)}</span><span class="meta-val">${formatReceipt(taxAmt)}</span></div>`;
        });
    }
    if (s.showTaxBreakdown !== false && financials.displayTaxes.length > 1) {
        html += `<div class="receipt-meta-row" style="font-weight: 700;"><span class="meta-lbl">Total Tax</span><span class="meta-val">${formatReceipt(financials.calculatedTotalTax)}</span></div>`;
    }
    if (s.showAdditionalCharges !== false && financials.afterTaxCharges.length > 0) {
        financials.afterTaxCharges.forEach(c => {
            html += `<div class="receipt-meta-row"><span class="meta-lbl">${formatChargeLabel(c, formatReceipt)}</span><span class="meta-val">${formatReceipt(c.amount || 0)}</span></div>`;
        });
    }
    if (s.showRoundOff !== false && financials.hasRoundoff) {
        const roVal = Number(financials.roundoffAmount || 0);
        const roStr = roVal < 0 ? `- ${formatReceipt(Math.abs(roVal))}` : roVal > 0 ? `+ ${formatReceipt(roVal)}` : formatReceipt(0);
        html += `<div class="receipt-meta-row"><span class="meta-lbl">Round Off</span><span class="meta-val">${roStr}</span></div>`;
    }

    html += `<div class="receipt-double-divider"></div>`;
    html += `<div class="receipt-total-row"><span class="total-lbl">Total Price</span><span class="total-val">${formatReceipt(financials.totalPrice)}</span></div>`;

    if (financials.hasReservationDeposit) {
        html += `<div class="receipt-meta-row" style="color:#15803d;font-weight:700;"><span class="meta-lbl">Advance Deposit Applied</span><span class="meta-val">- ${formatReceipt(financials.reservationDepositApplied)}</span></div>`;
        html += `<div class="receipt-meta-row" style="font-weight:800;"><span class="meta-lbl">Balance Due</span><span class="meta-val">${formatReceipt(financials.balanceDue)}</span></div>`;
    }

    if (financials.giftCardPaidAmount > 0 || financials.walletPaidAmount > 0) {
        if (financials.giftCardPaidAmount > 0) {
            html += `<div class="receipt-meta-row"><span class="meta-lbl">Gift Card Paid</span><span class="meta-val">- ${formatReceipt(financials.giftCardPaidAmount)}</span></div>`;
        }
        if (financials.walletPaidAmount > 0) {
            html += `<div class="receipt-meta-row"><span class="meta-lbl">Wallet Paid</span><span class="meta-val">- ${formatReceipt(financials.walletPaidAmount)}</span></div>`;
        }
        if (financials.remainingPaidAmount > 0) {
            html += `<div class="receipt-meta-row"><span class="meta-lbl">${financials.remainingPaymentMethod || "Remaining"}</span><span class="meta-val">${formatReceipt(financials.remainingPaidAmount)}</span></div>`;
        }
    }

    if (s.showPaymentMode !== false && order.paymentMethod) {
        html += `<div class="receipt-meta-row receipt-payment-row"><span class="meta-lbl">Payment Mode:</span><span class="meta-val">${order.paymentMethod}</span></div>`;
    }

    if (financials.cashbackEarnedAmount > 0) {
        html += `<div class="receipt-meta-row" style="color:#15803d;font-weight:700;"><span class="meta-lbl">Cashback Earned</span><span class="meta-val">+${formatReceipt(financials.cashbackEarnedAmount)} added to wallet</span></div>`;
    }

    if (s.showLoyaltyPoints !== false && financials.loyalty && (financials.loyalty.pointsRedeemed > 0 || financials.loyalty.pointsEarned > 0 || financials.loyalty.availablePointsAfter != null)) {
        html += `<div class="receipt-solid-divider"></div>`;
        if (Number(financials.loyalty.pointsRedeemed || 0) > 0) {
            html += `<div class="receipt-meta-row"><span class="meta-lbl">Points Redeemed</span><span class="meta-val">${financials.loyalty.pointsRedeemed}</span></div>`;
        }
        if (Number(financials.loyalty.pointsEarned || 0) > 0) {
            html += `<div class="receipt-meta-row"><span class="meta-lbl">Points Earned</span><span class="meta-val">+${financials.loyalty.pointsEarned}</span></div>`;
        }
        if (financials.loyalty.availablePointsAfter != null) {
            html += `<div class="receipt-meta-row"><span class="meta-lbl">Updated Points Balance</span><span class="meta-val">${financials.loyalty.availablePointsAfter} pts</span></div>`;
        }
    }

    html += `<div class="receipt-solid-divider"></div>`;

    if (s.footerMessage) {
        html += `<div class="receipt-footer">${s.footerMessage}</div>`;
    }

    html += `</div>`;
    return html;
};

/**
 * Print order receipt via hidden browser print iframe
 */
const printBrowserReceipt = (receiptHtml, paperWidth = "58mm") => {
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "none";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Order Receipt</title>
            <style>
                @page {
                    margin: 0;
                    size: ${paperWidth === "80mm" ? "80mm auto" : "58mm auto"};
                }
                body {
                    margin: 0 auto;
                    padding: ${paperWidth === "80mm" ? "12px 14px 28px 14px" : "8px 10px 24px 10px"};
                    font-family: ${RECEIPT_FONT_FAMILY};
                    width: ${paperWidth === "80mm" ? "360px" : "260px"};
                    font-size: ${paperWidth === "80mm" ? "13px" : "12px"};
                    color: #000000;
                    background: #fff;
                    box-sizing: border-box;
                    line-height: 1.35;
                }
                .receipt-center { text-align: center; word-break: break-word; }
                .receipt-title { font-size: 1.25em; font-weight: 900; margin-bottom: 4px; letter-spacing: 0.05em; color: #000000; }
                .receipt-subtitle { font-size: 0.95em; font-weight: 700; margin-bottom: 6px; color: #000000; }
                .receipt-logo-wrap { margin-bottom: 6px; }
                .receipt-divider { border: none; border-top: 1px dashed #000000; margin: 6px 0; height: 0; clear: both; }
                .receipt-solid-divider { border: none; border-top: 1.5px solid #000000; margin: 6px 0; height: 0; clear: both; }
                .receipt-double-divider { border: none; border-top: 2px solid #000000; border-bottom: 1px solid #000000; height: 4px; margin: 6px 0; clear: both; }
                .receipt-meta-row { display: flex; justify-content: space-between; align-items: baseline; margin: 3px 0; font-size: 0.95em; color: #000000 !important; }
                .receipt-meta-row.no-labels { justify-content: flex-start; }
                .receipt-meta-2col { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; }
                .meta-col { flex: 1; display: flex; align-items: baseline; gap: 4px; font-size: 0.95em; }
                .meta-col-left { justify-content: flex-start; text-align: left; }
                .meta-col-right { justify-content: flex-end; text-align: right; }
                .meta-lbl { font-weight: 700; white-space: nowrap; color: #000000 !important; }
                .meta-val { font-weight: 600; color: #000000 !important; }
                .receipt-meta-row span { color: #000000 !important; }
                .receipt-payment-row { margin: 6px 0; font-weight: 700; }
                .receipt-payment-row .meta-lbl { font-weight: 800; font-size: 1.05em; }
                .receipt-payment-row .meta-val { font-weight: 800; font-size: 1.05em; }
                .receipt-table-header { font-weight: 900; margin: 4px 0; font-size: 0.95em; color: #000000; }
                .receipt-table-header.with-price { display: grid; grid-template-columns: 1fr 30px 66px 72px; gap: 4px; align-items: center; }
                .receipt-table-header.grid-3col { display: grid; grid-template-columns: 1fr 40px 80px; gap: 4px; align-items: center; }
                .col-item { text-align: left; }
                .col-qty { text-align: center; }
                .col-price { text-align: right; white-space: nowrap; }
                .col-amount { text-align: right; white-space: nowrap; }
                .receipt-item-row { margin: 5px 0; }
                .item-main { font-weight: 700; color: #000000; }
                .item-main.with-price { display: grid; grid-template-columns: 1fr 30px 66px 72px; gap: 4px; align-items: center; }
                .item-addon { display: flex; justify-content: space-between; align-items: center; padding-left: 8px; font-size: 0.88em; font-style: italic; word-break: break-word; color: #000000; }
                .item-addon .addon-name { flex: 1; text-align: left; font-weight: 600; color: #000000; }
                .item-addon .addon-price { text-align: right; white-space: nowrap; margin-left: 8px; font-weight: 700; color: #000000; }
                .item-instruction { padding-left: 8px; font-size: 0.88em; font-style: italic; font-weight: 600; color: #000000; }
                .receipt-total-row { display: flex; justify-content: space-between; align-items: baseline; font-size: 1.18em; font-weight: 900; margin: 6px 0; color: #000000 !important; }
                .receipt-total-row span { color: #000000 !important; font-weight: 900; }
                .receipt-footer { text-align: center; font-size: 0.95em; font-weight: 600; margin: 10px 0 16px 0; padding-bottom: 12px; white-space: pre-line; word-break: break-word; color: #000000 !important; }
                @media print {
                    *, body, div, span, p {
                        color: #000000 !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                }
            </style>
        </head>
        <body>
            ${receiptHtml}
        </body>
        </html>
    `);
    doc.close();

    const triggerPrint = () => {
        try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
        } catch (e) {
            console.warn("Print error:", e);
        }
        setTimeout(() => {
            if (document.body.contains(iframe)) {
                document.body.removeChild(iframe);
            }
        }, 1200);
    };

    const imgs = doc.getElementsByTagName("img");
    if (imgs.length > 0) {
        let loadedCount = 0;
        let fired = false;
        const checkDone = () => {
            if (fired) return;
            fired = true;
            setTimeout(triggerPrint, 150);
        };
        for (let i = 0; i < imgs.length; i++) {
            if (imgs[i].complete) {
                loadedCount++;
            } else {
                imgs[i].onload = () => {
                    loadedCount++;
                    if (loadedCount >= imgs.length) checkDone();
                };
                imgs[i].onerror = () => {
                    loadedCount++;
                    if (loadedCount >= imgs.length) checkDone();
                };
            }
        }
        if (loadedCount >= imgs.length) {
            checkDone();
        } else {
            setTimeout(checkDone, 1200);
        }
    } else {
        setTimeout(triggerPrint, 250);
    }
};

/**
 * Build ESC/POS binary data for Order receipt
 */
const buildOrderEscPos = (order, branchInfo = {}, settings = {}) => {
    const s = { ...DEFAULT_ORDER_PRINT_SETTINGS, ...settings };
    const currConfig = getReceiptCurrencyConfig(order, branchInfo, s);
    const builder = new EscPosBuilder();
    const colWidth = getEscPosColumns(s);
    const solidDivider = "-".repeat(colWidth) + "\n";
    const dashedDivider = "- ".repeat(Math.floor(colWidth / 2)).trim() + "\n";
    const doubleDivider = "=".repeat(colWidth) + "\n";

    const businessName =
        branchInfo?.businessname ||
        branchInfo?.businessName ||
        order?.businessname ||
        order?.businessName ||
        s.businessName ||
        "";
    const branchName = branchInfo?.branchname || order.branchName || "WeSoft Kitchen";
    const address = formatFullBranchAddress(branchInfo) || branchInfo?.address || order.branchAddress || "";
    const phone = branchInfo?.phone || order.branchPhone || "";

    builder.init();
    builder.align(1);
    if (s.showBusinessName !== false && businessName) {
        builder.bold(true).size(0x10).text(`${businessName.toUpperCase()}\n`).size(0).bold(false);
    }
    if (s.showBranchName && branchName) {
        builder.bold(true).text(`${branchName.toUpperCase()}\n`).bold(false);
    }
    if (s.headerTagline) {
        builder.text(`"${s.headerTagline}"\n`);
    }
    if (s.showAddress && address) {
        builder.text(`${address}\n`);
    }
    if (s.showContact && phone) {
        builder.text(`Tel: ${phone}\n`);
    }
    if (s.showTaxNumber && s.taxNumberValue) {
        builder.bold(true).text(`${s.taxNumberLabel ? `${s.taxNumberLabel}: ` : ""}${s.taxNumberValue}\n`).bold(false);
    }
    builder.text(doubleDivider);

    // Header metadata rows
    const headerRows = s.headerRows && s.headerRows.length > 0 ? s.headerRows : DEFAULT_ORDER_HEADER_ROWS;
    headerRows.forEach((row) => {
        const leftVal = resolveReceiptFieldValue(row.left?.field, order);
        const leftLbl = row.left?.customLabel || resolveReceiptFieldLabel(row.left?.field);
        const showLeftLbl = row.left?.showLabel !== false;

        const hasRight = row.columns === 2 && row.right?.field && row.right?.field !== "none";
        const rightVal = hasRight ? resolveReceiptFieldValue(row.right?.field, order) : "";
        const rightLbl = hasRight ? (row.right?.customLabel || resolveReceiptFieldLabel(row.right?.field)) : "";
        const showRightLbl = hasRight && row.right?.showLabel !== false;

        if (!hasRight) {
            if (leftVal || (showLeftLbl && leftLbl)) {
                if (showLeftLbl && leftLbl) {
                    builder.text(formatTwoColumns(`${leftLbl}:`, leftVal || "-", colWidth));
                } else {
                    builder.text(`${leftVal || ""}\n`);
                }
            }
        } else {
            const leftStr = leftVal ? (showLeftLbl && leftLbl ? `${leftLbl}: ${leftVal}` : leftVal) : (showLeftLbl && leftLbl ? `${leftLbl}:` : "");
            const rightStr = rightVal ? (showRightLbl && rightLbl ? `${rightLbl}: ${rightVal}` : rightVal) : (showRightLbl && rightLbl ? `${rightLbl}:` : "");
            if (leftStr || rightStr) {
                builder.text(formatTwoColumns(leftStr, rightStr, colWidth));
            }
        }
    });

    builder.text(solidDivider);
    builder.bold(true);
    builder.text(formatTwoColumns("ITEM", "QTY  AMOUNT", colWidth));
    builder.bold(false);
    builder.text(dashedDivider);

    (order.items || []).forEach((item) => {
        const qtyLabel = formatOrderItemQtyLabel(item);
        const amount = getOrderItemBaseLineAmount(item);
        builder.bold(true);
        builder.text(formatTwoColumns(item.name || "Item", `${qtyLabel}  ${formatReceiptPrice(amount, currConfig)}`, colWidth));
        builder.bold(false);

        if (item.bundleItems && Array.isArray(item.bundleItems) && item.bundleItems.length > 0) {
            const isUnlimDeal = String(item.bundletype || "").toLowerCase() === "unlimited";
            item.bundleItems.forEach((bi) => {
                const isBiUnlim = isUnlimDeal && Boolean(bi.isunlimited ?? bi.isUnlimited);
                const bQty = bi.quantity ?? bi.qty ?? 1;
                builder.text(isBiUnlim ? `  • ${bi.itemname}\n` : `  • ${bQty}x ${bi.itemname}\n`);
            });
        }

        if (s.showItemAddons !== false && item.addons && item.addons.length > 0) {
            item.addons.forEach((a) => {
                const rawName = typeof a === "object" ? (a.name || a.addonname || a.addonName || "") : String(a || "");
                if (!rawName) return;
                const aName = rawName.startsWith("+") ? rawName.slice(1).trim() : rawName.trim();
                const aPriceVal = typeof a === "object" ? (a.price ?? a.addonprice ?? a.addonPrice) : null;
                const hasPrice = s.showAddonPrice !== false && aPriceVal != null && aPriceVal !== "" && !isNaN(Number(aPriceVal));
                if (hasPrice) {
                    const priceStr = `+ ${formatReceiptPrice(Number(aPriceVal), currConfig)}`;
                    builder.text(formatTwoColumns(`  + ${aName}`, priceStr, colWidth));
                } else {
                    builder.text(`  + ${aName}\n`);
                }
            });
        }
        if (s.showSpecialInstructions !== false && item.specialInstructions) {
            builder.text(`  Note: ${item.specialInstructions}\n`);
        }
    });

    builder.text(solidDivider);

    const formatReceipt = (val) => formatReceiptPrice(val, currConfig);
    const financials = order.financials || computeOrderFinancials(order, formatReceipt);

    if (s.showSubtotal !== false) {
        builder.text(formatTwoColumns("Subtotal", formatReceipt(financials.subtotal), colWidth));
    }
    if (s.showDiscount !== false && financials.membershipDiscountAmount > 0) {
        const memberLbl = financials.membership?.memberCode ? `Member (${financials.membership.memberCode})` : "Membership";
        builder.text(formatTwoColumns(memberLbl, `- ${formatReceipt(financials.membershipDiscountAmount)}`, colWidth));
        const allowSave = Number(financials.membership?.allowanceSavings || 0);
        const planSave = Number(financials.membership?.discountamount || 0);
        if (allowSave > 0 && planSave > 0) {
            builder.text(`  Free ${formatReceipt(allowSave)} + Plan ${formatReceipt(planSave)}`);
        }
        if (financials.discountAmount > 0) {
            const afterMem = Math.max(0, (Number(financials.subtotal) || 0) - financials.membershipDiscountAmount);
            builder.text(formatTwoColumns("After Membership", formatReceipt(afterMem), colWidth));
        }
    }
    if (s.showDiscount !== false && financials.discountAmount > 0) {
        const discountLbl = order?.coupon?.couponcode ? `Discount (${order.coupon.couponcode})` : "Discount";
        builder.text(formatTwoColumns(discountLbl, `- ${formatReceipt(financials.discountAmount)}`, colWidth));
    }
    if (s.showLoyaltyPoints !== false && financials.loyaltyPointsDiscount > 0) {
        const loyaltyLbl = financials.loyalty?.pointsRedeemed > 0
            ? `Loyalty (${financials.loyalty.pointsRedeemed} pts)`
            : "Loyalty Disc";
        builder.text(formatTwoColumns(loyaltyLbl, `- ${formatReceipt(financials.loyaltyPointsDiscount)}`, colWidth));
    }
    if ((s.showDiscount !== false || s.showLoyaltyPoints !== false) && (financials.membershipDiscountAmount > 0 || financials.discountAmount > 0 || financials.loyaltyPointsDiscount > 0)) {
        const netSub = Math.max(0, (Number(financials.subtotal) || 0) - financials.membershipDiscountAmount - financials.discountAmount - financials.loyaltyPointsDiscount);
        builder.text(formatTwoColumns("Net Subtotal", formatReceipt(netSub), colWidth));
    }
    if (s.showAdditionalCharges !== false && financials.beforeTaxCharges.length > 0) {
        financials.beforeTaxCharges.forEach((c) => {
            builder.text(formatTwoColumns(formatChargeLabel(c, formatReceipt), formatReceipt(c.amount || 0), colWidth));
        });
    }
    if (s.showTaxBreakdown !== false && financials.displayTaxes.length > 0) {
        financials.displayTaxes.forEach((t) => {
            const taxAmt = financials.getTaxAmount ? financials.getTaxAmount(t) : (t.calculatedAmount || t.amount || 0);
            builder.text(formatTwoColumns(formatTaxLabel(t, formatReceipt), formatReceipt(taxAmt), colWidth));
        });
    }
    if (s.showTaxBreakdown !== false && financials.displayTaxes.length > 1) {
        builder.text(formatTwoColumns("Total Tax", formatReceipt(financials.calculatedTotalTax), colWidth));
    }
    if (s.showAdditionalCharges !== false && financials.afterTaxCharges.length > 0) {
        financials.afterTaxCharges.forEach((c) => {
            builder.text(formatTwoColumns(formatChargeLabel(c, formatReceipt), formatReceipt(c.amount || 0), colWidth));
        });
    }
    if (s.showRoundOff !== false && financials.hasRoundoff) {
        const roVal = Number(financials.roundoffAmount || 0);
        const roStr = roVal < 0 ? `- ${formatReceipt(Math.abs(roVal))}` : roVal > 0 ? `+ ${formatReceipt(roVal)}` : formatReceipt(0);
        builder.text(formatTwoColumns("Round Off", roStr, colWidth));
    }

    builder.text(doubleDivider);
    builder.bold(true);
    builder.text(formatTwoColumns("Total Price", formatReceipt(financials.totalPrice), colWidth));
    if (financials.hasReservationDeposit) {
        builder.bold(false);
        builder.text(formatTwoColumns("Advance Deposit", `- ${formatReceipt(financials.reservationDepositApplied)}`, colWidth));
        builder.bold(true);
        builder.text(formatTwoColumns("Balance Due", formatReceipt(financials.balanceDue), colWidth));
    }
    builder.bold(false);

    if (financials.giftCardPaidAmount > 0) {
        builder.text(formatTwoColumns("Gift Card Paid", `- ${formatReceipt(financials.giftCardPaidAmount)}`, colWidth));
    }
    if (financials.walletPaidAmount > 0) {
        builder.text(formatTwoColumns("Wallet Paid", `- ${formatReceipt(financials.walletPaidAmount)}`, colWidth));
    }
    if ((financials.giftCardPaidAmount > 0 || financials.walletPaidAmount > 0) && financials.remainingPaidAmount > 0) {
        builder.text(formatTwoColumns(financials.remainingPaymentMethod || "Remaining", formatReceipt(financials.remainingPaidAmount), colWidth));
    }

    if (s.showPaymentMode !== false && order.paymentMethod) {
        builder.text(formatTwoColumns("Payment Mode:", order.paymentMethod, colWidth));
    }

    if (financials.cashbackEarnedAmount > 0) {
        builder.text(formatTwoColumns("Cashback Earned:", `+${formatReceipt(financials.cashbackEarnedAmount)}`, colWidth));
    }

    if (s.showLoyaltyPoints !== false && financials.loyalty && (financials.loyalty.pointsRedeemed > 0 || financials.loyalty.pointsEarned > 0 || financials.loyalty.availablePointsAfter != null)) {
        builder.text(dashedDivider);
        if (Number(financials.loyalty.pointsRedeemed || 0) > 0) {
            builder.text(formatTwoColumns("Points Redeemed", String(financials.loyalty.pointsRedeemed), colWidth));
        }
        if (Number(financials.loyalty.pointsEarned || 0) > 0) {
            builder.text(formatTwoColumns("Points Earned", `+${financials.loyalty.pointsEarned}`, colWidth));
        }
        if (financials.loyalty.availablePointsAfter != null) {
            builder.text(formatTwoColumns("Points Balance", `${financials.loyalty.availablePointsAfter} pts`, colWidth));
        }
    }

    if (s.footerMessage) {
        builder.text(dashedDivider);
        builder.align(1);
        builder.text(`${s.footerMessage}\n`);
        builder.align(0);
    }

    builder.feed(2);
    builder.cut();
    return builder.build();
};

/**
 * Render complete customer Order receipt onto HTML5 Canvas (for Cat Printer / raster bitmap printing)
 * Matches the layout and options of BranchCustomPrintTab live preview
 */
const renderOrderCanvas = async (order, branchInfo = {}, settings = {}) => {
    const s = { ...DEFAULT_ORDER_PRINT_SETTINGS, ...settings };
    const width = getPaperDotWidth(s);
    const scale = width / 384;
    const items = order?.items || [];

    const businessName =
        branchInfo?.businessname ||
        branchInfo?.businessName ||
        order?.businessname ||
        order?.businessName ||
        s.businessName ||
        "";
    const branchName = branchInfo?.branchname || order?.branchName || "WeSoft Kitchen";
    const address = formatFullBranchAddress(branchInfo) || branchInfo?.address || order?.branchAddress || "";
    const phone = branchInfo?.phone || order?.branchPhone || "";
    const currConfig = getReceiptCurrencyConfig(order, branchInfo, s);

    // Estimate initial height
    let estimatedHeight = Math.round(350 * scale);
    items.forEach((item) => {
        estimatedHeight += Math.round(40 * scale);
        if (item.addons?.length && s.showItemAddons !== false) {
            estimatedHeight += Math.round(item.addons.length * 18 * scale);
        }
        if (item.specialInstructions && s.showSpecialInstructions !== false) {
            estimatedHeight += Math.round(22 * scale);
        }
    });
    // Space for header rows, totals, charges, taxes, footer
    estimatedHeight += Math.round(350 * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = Math.max(650, estimatedHeight);
    const ctx = canvas.getContext("2d");

    // Pure white background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, canvas.height);

    ctx.fillStyle = "#000000";
    ctx.textBaseline = "top";
    let y = Math.round(14 * scale);

    // 1. Business Name (if showBusinessName !== false)
    if (s.showBusinessName !== false && businessName) {
        ctx.font = `bold ${Math.round(20 * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        ctx.fillText(businessName.toUpperCase(), width / 2, y);
        y += Math.round(24 * scale);
    }

    // 2. Branch Name (if showBranchName enabled)
    if (s.showBranchName && branchName) {
        const isSub = Boolean(s.showBusinessName !== false && businessName);
        ctx.font = isSub ? `bold ${Math.round(15 * scale)}px ${RECEIPT_FONT_FAMILY}` : `bold ${Math.round(20 * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        ctx.fillText(branchName.toUpperCase(), width / 2, y);
        y += Math.round((isSub ? 20 : 26) * scale);
    }

    // 3. Header Tagline
    if (s.headerTagline) {
        ctx.font = `italic ${Math.round(13 * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        ctx.fillText(`"${s.headerTagline}"`, width / 2, y);
        y += Math.round(18 * scale);
    }

    // 4. Address
    if (s.showAddress && address) {
        ctx.font = `${Math.round(12 * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        const maxAddrW = width - 40;
        const words = String(address).split(" ");
        let line = "";
        for (let n = 0; n < words.length; n++) {
            const testLine = line + words[n] + " ";
            if (ctx.measureText(testLine).width > maxAddrW && n > 0) {
                ctx.fillText(line.trim(), width / 2, y);
                line = words[n] + " ";
                y += Math.round(16 * scale);
            } else {
                line = testLine;
            }
        }
        ctx.fillText(line.trim(), width / 2, y);
        y += Math.round(18 * scale);
    }

    // 5. Contact / Phone
    if (s.showContact && phone) {
        ctx.font = `${Math.round(12 * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        ctx.fillText(`Tel: ${phone}`, width / 2, y);
        y += Math.round(18 * scale);
    }

    // 6. Tax Number
    if (s.showTaxNumber && s.taxNumberValue) {
        ctx.font = `bold ${Math.round(12 * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        const taxStr = s.taxNumberLabel ? `${s.taxNumberLabel}: ${s.taxNumberValue}` : s.taxNumberValue;
        ctx.fillText(taxStr, width / 2, y);
        y += Math.round(18 * scale);
    }

    // Divider Helpers
    const drawDoubleDivider = () => {
        ctx.save();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "#000000";
        ctx.beginPath();
        ctx.moveTo(10, y);
        ctx.lineTo(width - 10, y);
        ctx.moveTo(10, y + 3);
        ctx.lineTo(width - 10, y + 3);
        ctx.stroke();
        ctx.restore();
        y += 8;
    };

    const drawSolidDivider = (weight = 1.5) => {
        ctx.save();
        ctx.lineWidth = weight;
        ctx.strokeStyle = "#000000";
        ctx.beginPath();
        ctx.moveTo(10, y);
        ctx.lineTo(width - 10, y);
        ctx.stroke();
        ctx.restore();
        y += 8;
    };

    const drawDashedDivider = () => {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.strokeStyle = "#000000";
        ctx.beginPath();
        ctx.moveTo(10, y);
        ctx.lineTo(width - 10, y);
        ctx.stroke();
        ctx.restore();
        y += 8;
    };

    drawDoubleDivider();

    // 7. Header Metadata Rows
    const headerRows = s.headerRows && s.headerRows.length > 0 ? s.headerRows : DEFAULT_ORDER_HEADER_ROWS;
    headerRows.forEach((row) => {
        const leftVal = resolveReceiptFieldValue(row.left?.field, order);
        const leftLbl = row.left?.customLabel || resolveReceiptFieldLabel(row.left?.field);
        const showLeftLbl = row.left?.showLabel !== false;

        const hasRight = row.columns === 2 && row.right?.field && row.right?.field !== "none";
        const rightVal = hasRight ? resolveReceiptFieldValue(row.right?.field, order) : "";
        const rightLbl = hasRight ? (row.right?.customLabel || resolveReceiptFieldLabel(row.right?.field)) : "";
        const showRightLbl = hasRight && row.right?.showLabel !== false;

        if (!hasRight) {
            if (leftVal || (showLeftLbl && leftLbl)) {
                if (showLeftLbl && leftLbl) {
                    ctx.textAlign = "left";
                    ctx.font = `bold ${Math.round(13 * scale)}px ${RECEIPT_FONT_FAMILY}`;
                    ctx.fillText(`${leftLbl}:`, 10, y);

                    ctx.textAlign = "right";
                    ctx.font = `${Math.round(13 * scale)}px ${RECEIPT_FONT_FAMILY}`;
                    ctx.fillText(leftVal || "-", width - 10, y);
                } else {
                    ctx.textAlign = "left";
                    ctx.font = `${Math.round(13 * scale)}px ${RECEIPT_FONT_FAMILY}`;
                    ctx.fillText(leftVal || "", 10, y);
                }
                y += Math.round(18 * scale);
            }
        } else {
            const leftStr = leftVal ? (showLeftLbl && leftLbl ? `${leftLbl}: ${leftVal}` : leftVal) : (showLeftLbl && leftLbl ? `${leftLbl}:` : "");
            const rightStr = rightVal ? (showRightLbl && rightLbl ? `${rightLbl}: ${rightVal}` : rightVal) : (showRightLbl && rightLbl ? `${rightLbl}:` : "");

            if (leftStr || rightStr) {
                ctx.font = `${Math.round(13 * scale)}px ${RECEIPT_FONT_FAMILY}`;
                if (leftStr) {
                    ctx.textAlign = "left";
                    ctx.fillText(leftStr, 10, y);
                }
                if (rightStr) {
                    ctx.textAlign = "right";
                    ctx.fillText(rightStr, width - 10, y);
                }
                y += Math.round(18 * scale);
            }
        }
    });

    drawSolidDivider(1.5);

    // 8. Items Table Header
    const showPrice = s.showItemPrice !== false;
    ctx.font = `bold ${Math.round(13 * scale)}px ${RECEIPT_FONT_FAMILY}`;
    ctx.textAlign = "left";
    ctx.fillText("ITEM", 10, y);

    if (showPrice) {
        ctx.textAlign = "center";
        ctx.fillText("QTY", width - 145 * scale, y);
        ctx.textAlign = "right";
        ctx.fillText("PRICE", width - 80 * scale, y);
        ctx.fillText("AMOUNT", width - 10, y);
    } else {
        ctx.textAlign = "center";
        ctx.fillText("QTY", width - 85 * scale, y);
        ctx.textAlign = "right";
        ctx.fillText("AMOUNT", width - 10, y);
    }
    y += Math.round(18 * scale);

    drawDashedDivider();

    // 9. Items List
    items.forEach((item) => {
        const qtyLabel = formatOrderItemQtyLabel(item, { prefixFixed: "" });
        const price = Number(item.price) || 0;
        const amount = getOrderItemBaseLineAmount(item);
        const rateLabel = isWeightedOrderItem(item)
            ? `${formatReceiptPrice(price, currConfig)}/${item.weightUnit || "kg"}`
            : formatReceiptPrice(price, currConfig);
        const itemName = item.name || "Item";

        const maxNameWidth = showPrice ? (width - 160 * scale) : (width - 105 * scale);
        ctx.font = `bold ${Math.round(13 * scale)}px ${RECEIPT_FONT_FAMILY}`;

        const words = String(itemName).split(" ");
        const lines = [];
        let cur = words[0] || "";
        for (let w = 1; w < words.length; w++) {
            if (ctx.measureText(cur + " " + words[w]).width < maxNameWidth) {
                cur += " " + words[w];
            } else {
                lines.push(cur);
                cur = words[w];
            }
        }
        lines.push(cur);

        // First line
        ctx.textAlign = "left";
        ctx.fillText(lines[0], 10, y);

        if (showPrice) {
            ctx.textAlign = "center";
            ctx.font = `${Math.round(13 * scale)}px ${RECEIPT_FONT_FAMILY}`;
            ctx.fillText(qtyLabel, width - 145 * scale, y);

            ctx.textAlign = "right";
            ctx.fillText(rateLabel, width - 80 * scale, y);
            ctx.fillText(formatReceiptPrice(amount, currConfig), width - 10, y);
        } else {
            ctx.textAlign = "center";
            ctx.font = `${Math.round(13 * scale)}px ${RECEIPT_FONT_FAMILY}`;
            ctx.fillText(qtyLabel, width - 85 * scale, y);

            ctx.textAlign = "right";
            ctx.fillText(formatReceiptPrice(amount, currConfig), width - 10, y);
        }
        y += Math.round(18 * scale);

        // Additional lines of item name if wrapped
        if (lines.length > 1) {
            ctx.textAlign = "left";
            ctx.font = `bold ${Math.round(13 * scale)}px ${RECEIPT_FONT_FAMILY}`;
            for (let l = 1; l < lines.length; l++) {
                ctx.fillText(lines[l], 10, y);
                y += Math.round(16 * scale);
            }
        }

        // Addons
        if (s.showItemAddons !== false && item.addons && item.addons.length > 0) {
            ctx.save();
            ctx.fillStyle = "#000000";
            item.addons.forEach((a) => {
                const rawName = typeof a === "object" ? (a.name || a.addonname || a.addonName || "") : String(a || "");
                if (!rawName) return;
                const aName = rawName.startsWith("+") ? rawName.slice(1).trim() : rawName.trim();
                const aPriceVal = typeof a === "object" ? (a.price ?? a.addonprice ?? a.addonPrice) : null;
                const hasPrice = s.showAddonPrice !== false && aPriceVal != null && aPriceVal !== "" && !isNaN(Number(aPriceVal));

                ctx.textAlign = "left";
                ctx.font = `italic 500 ${Math.round(11 * scale)}px ${RECEIPT_FONT_FAMILY}`;
                ctx.fillText(`  + ${aName}`, 10, y);

                if (hasPrice) {
                    ctx.textAlign = "right";
                    ctx.font = `bold ${Math.round(11 * scale)}px ${RECEIPT_FONT_FAMILY}`;
                    const priceStr = `+ ${formatReceiptPrice(Number(aPriceVal), currConfig)}`;
                    ctx.fillText(priceStr, width - 10, y);
                }
                y += Math.round(15 * scale);
            });
            ctx.restore();
        }

        // Special Instructions
        if (s.showSpecialInstructions !== false && item.specialInstructions) {
            ctx.textAlign = "left";
            ctx.font = `italic ${Math.round(11 * scale)}px ${RECEIPT_FONT_FAMILY}`;
            ctx.fillText(`  Note: ${item.specialInstructions}`, 10, y);
            y += Math.round(15 * scale);
        }

        y += Math.round(3 * scale);
    });

    drawSolidDivider(1.5);

    // 10. Totals Section
    const drawTotalRow = (label, valStr, isBold = false, fontSize = 13, color = "#000000") => {
        ctx.save();
        ctx.fillStyle = color;
        ctx.font = `${isBold ? "bold " : ""}${Math.round(fontSize * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "left";
        ctx.fillText(label, 10, y);
        ctx.textAlign = "right";
        ctx.fillText(valStr, width - 10, y);
        ctx.restore();
        y += Math.round((fontSize + 6) * scale);
    };

    const formatReceipt = (val) => formatReceiptPrice(val, currConfig);
    const financials = order.financials || computeOrderFinancials(order, formatReceipt);

    if (s.showSubtotal !== false) {
        drawTotalRow("Subtotal", formatReceipt(financials.subtotal), false, 13);
    }

    if (s.showDiscount !== false && financials.membershipDiscountAmount > 0) {
        const memberLbl = financials.membership?.memberCode ? `Member (${financials.membership.memberCode})` : "Membership";
        drawTotalRow(memberLbl, `- ${formatReceipt(financials.membershipDiscountAmount)}`, false, 12);
        const allowSave = Number(financials.membership?.allowanceSavings || 0);
        const planSave = Number(financials.membership?.discountamount || 0);
        if (allowSave > 0 && planSave > 0) {
            drawTotalRow(`Free ${formatReceipt(allowSave)} · Plan ${formatReceipt(planSave)}`, "", false, 10);
        }
        if (financials.discountAmount > 0) {
            const afterMem = Math.max(0, (Number(financials.subtotal) || 0) - financials.membershipDiscountAmount);
            drawTotalRow("After Membership", formatReceipt(afterMem), false, 12);
        }
    }

    if (s.showDiscount !== false && financials.discountAmount > 0) {
        const discountLbl = order?.coupon?.couponcode ? `Discount (${order.coupon.couponcode})` : "Discount";
        drawTotalRow(discountLbl, `- ${formatReceipt(financials.discountAmount)}`, false, 12);
    }

    if (s.showLoyaltyPoints !== false && financials.loyaltyPointsDiscount > 0) {
        const loyaltyLbl = financials.loyalty?.pointsRedeemed > 0
            ? `Loyalty (${financials.loyalty.pointsRedeemed} pts)`
            : "Loyalty Discount";
        drawTotalRow(loyaltyLbl, `- ${formatReceipt(financials.loyaltyPointsDiscount)}`, false, 12);
    }

    if ((s.showDiscount !== false || s.showLoyaltyPoints !== false) && (financials.membershipDiscountAmount > 0 || financials.discountAmount > 0 || financials.loyaltyPointsDiscount > 0)) {
        const netSub = Math.max(0, (Number(financials.subtotal) || 0) - financials.membershipDiscountAmount - financials.discountAmount - financials.loyaltyPointsDiscount);
        drawTotalRow("Net Subtotal", formatReceipt(netSub), true, 12);
    }

    if (s.showAdditionalCharges !== false && financials.beforeTaxCharges.length > 0) {
        financials.beforeTaxCharges.forEach((c) => {
            drawTotalRow(formatChargeLabel(c, formatReceipt), formatReceipt(c.amount || 0), false, 12);
        });
    }

    if (s.showTaxBreakdown !== false && financials.displayTaxes.length > 0) {
        financials.displayTaxes.forEach((t) => {
            const taxAmt = financials.getTaxAmount ? financials.getTaxAmount(t) : (t.calculatedAmount || t.amount || 0);
            drawTotalRow(formatTaxLabel(t, formatReceipt), formatReceipt(taxAmt), false, 12);
        });
    }

    if (s.showTaxBreakdown !== false && financials.displayTaxes.length > 1) {
        drawTotalRow("Total Tax", formatReceipt(financials.calculatedTotalTax), true, 13);
    }

    if (s.showAdditionalCharges !== false && financials.afterTaxCharges.length > 0) {
        financials.afterTaxCharges.forEach((c) => {
            drawTotalRow(formatChargeLabel(c, formatReceipt), formatReceipt(c.amount || 0), false, 12);
        });
    }

    if (s.showRoundOff !== false && financials.hasRoundoff) {
        const roVal = Number(financials.roundoffAmount || 0);
        const roStr = roVal < 0 ? `- ${formatReceipt(Math.abs(roVal))}` : roVal > 0 ? `+ ${formatReceipt(roVal)}` : formatReceipt(0);
        drawTotalRow("Round Off", roStr, false, 12);
    }

    drawDoubleDivider();

    // TOTAL PRICE
    drawTotalRow("Total Price", formatReceipt(financials.totalPrice), true, 16);

    if (financials.hasReservationDeposit) {
        drawTotalRow("Advance Deposit Applied", `- ${formatReceipt(financials.reservationDepositApplied)}`, true, 12);
        drawTotalRow("Balance Due", formatReceipt(financials.balanceDue), true, 14);
    }

    if (financials.giftCardPaidAmount > 0) {
        drawTotalRow("Gift Card Paid", `- ${formatReceipt(financials.giftCardPaidAmount)}`, false, 12);
    }
    if (financials.walletPaidAmount > 0) {
        drawTotalRow("Wallet Paid", `- ${formatReceipt(financials.walletPaidAmount)}`, false, 12);
    }
    if ((financials.giftCardPaidAmount > 0 || financials.walletPaidAmount > 0) && financials.remainingPaidAmount > 0) {
        drawTotalRow(financials.remainingPaymentMethod || "Remaining", formatReceipt(financials.remainingPaidAmount), false, 12);
    }

    // Payment Mode
    if (s.showPaymentMode !== false && order.paymentMethod) {
        drawTotalRow("Payment Mode:", String(order.paymentMethod), false, 12);
    }

    if (financials.cashbackEarnedAmount > 0) {
        drawTotalRow("Cashback Earned", `+${formatReceipt(financials.cashbackEarnedAmount)}`, true, 11);
    }

    if (s.showLoyaltyPoints !== false && financials.loyalty && (financials.loyalty.pointsRedeemed > 0 || financials.loyalty.pointsEarned > 0 || financials.loyalty.availablePointsAfter != null)) {
        drawSolidDivider(1);
        if (Number(financials.loyalty.pointsRedeemed || 0) > 0) {
            drawTotalRow("Points Redeemed", String(financials.loyalty.pointsRedeemed), false, 11);
        }
        if (Number(financials.loyalty.pointsEarned || 0) > 0) {
            drawTotalRow("Points Earned", `+${financials.loyalty.pointsEarned}`, false, 11);
        }
        if (financials.loyalty.availablePointsAfter != null) {
            drawTotalRow("Points Balance", `${financials.loyalty.availablePointsAfter} pts`, false, 11);
        }
    }

    // Footer Message
    if (s.footerMessage) {
        drawSolidDivider(1);
        ctx.font = `${Math.round(12 * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        const fLines = String(s.footerMessage).split("\n");
        fLines.forEach((fl) => {
            ctx.fillText(fl.trim(), width / 2, y);
            y += Math.round(16 * scale);
        });
        y += Math.round(6 * scale);
    }

    // End spacing
    y += Math.round(16 * scale);

    // Trim canvas
    const trimmed = document.createElement("canvas");
    trimmed.width = width;
    trimmed.height = y;
    const tCtx = trimmed.getContext("2d");
    tCtx.fillStyle = "#ffffff";
    tCtx.fillRect(0, 0, width, trimmed.height);
    tCtx.drawImage(canvas, 0, 0);

    return trimmed;
};

/**
 * Print order receipt ticket with automatic Bluetooth thermal / browser fallback
 */
export const printOrderReceipt = async (orderData, branchInfo = {}, settings = null, printerSession = null) => {
    const s = settings || DEFAULT_ORDER_PRINT_SETTINGS;
    if (printerSession?.txCharacteristic) {
        try {
            if (printerSession.printerType === "CAT_PRINTER") {
                const canvas = await renderOrderCanvas(orderData, branchInfo, s);
                await printCatBitmap(printerSession.txCharacteristic, canvas);
                return;
            } else {
                const escPosData = buildOrderEscPos(orderData, branchInfo, s);
                await sendEscPosData(printerSession.txCharacteristic, escPosData);
                return;
            }
        } catch (err) {
            console.warn("Bluetooth order print error, falling back to browser print:", err);
        }
    }
    const html = buildOrderReceiptHtml(orderData, branchInfo, s);
    printBrowserReceipt(html, s.paperWidth || "58mm");
};

/* ==========================================================================
   Barcode Label Printing via Bluetooth POS Thermal & Mini Cat Printers
   ========================================================================== */

const renderBarcodeCanvasStrip = (code, symbology, targetWidth, barHeight = 76, showHumanCode = true) => {
    const offscreen = document.createElement("canvas");
    const effective = resolveEffectiveSymbology(code, symbology);
    try {
        JsBarcode(offscreen, String(code || "000000"), {
            format: effective,
            width: targetWidth >= 500 ? 2.4 : 1.9,
            height: barHeight,
            displayValue: showHumanCode,
            fontSize: targetWidth >= 500 ? 20 : 16,
            margin: 6,
            textMargin: 4,
            background: "#ffffff",
            lineColor: "#000000",
            fontOptions: "bold",
            font: "monospace",
        });
    } catch {
        JsBarcode(offscreen, String(code || "000000"), {
            format: "CODE128",
            width: targetWidth >= 500 ? 2.2 : 1.7,
            height: barHeight,
            displayValue: showHumanCode,
            fontSize: targetWidth >= 500 ? 20 : 16,
            margin: 6,
            textMargin: 4,
            background: "#ffffff",
            lineColor: "#000000",
            fontOptions: "bold",
            font: "monospace",
        });
    }
    return offscreen;
};

const renderBarcodeLabelCatCanvas = (label, settings = {}) => {
    const width = getPaperDotWidth({ paperWidth: settings?.paperWidth || "58mm" });
    const scale = width / 384;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = Math.round(520 * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000000";

    const showBusinessName = settings.showBusinessName !== false;
    const showItemName = settings.showItemName !== false;
    const showHumanCode = settings.showHumanCode !== false;
    const showPrice = settings.showPrice !== false;
    const showPrepMeta = settings.showPrepMeta !== false;
    const symbology = settings.symbology || "AUTO";
    const translations = settings.translations || {};

    let y = Math.round(18 * scale);

    if (showBusinessName) {
        const header = Array.from(new Set([label.businessName, label.branchName].filter(Boolean))).join(" · ");
        if (header) {
            ctx.font = `600 ${Math.round(15 * scale)}px ${RECEIPT_FONT_FAMILY}`;
            ctx.textAlign = "center";
            ctx.fillText(header.slice(0, 34), width / 2, y);
            y += Math.round(20 * scale);
        }
    }

    if (showItemName && label.title) {
        ctx.font = `bold ${Math.round(20 * scale)}px ${RECEIPT_FONT_FAMILY}`;
        ctx.textAlign = "center";
        const words = String(label.title).split(/\s+/);
        let line1 = "";
        let line2 = "";
        for (const w of words) {
            const candidate = line1 ? `${line1} ${w}` : w;
            if (ctx.measureText(candidate).width <= width - 24 * scale && !line2) {
                line1 = candidate;
            } else {
                line2 = line2 ? `${line2} ${w}` : w;
            }
        }
        if (line1) {
            ctx.fillText(line1, width / 2, y);
            y += Math.round(24 * scale);
        }
        if (line2) {
            ctx.fillText(line2.slice(0, 30), width / 2, y);
            y += Math.round(24 * scale);
        }
    }

    const barcodeStrip = renderBarcodeCanvasStrip(
        label.barcodeValue,
        symbology,
        width,
        Math.round(68 * scale),
        showHumanCode
    );
    const drawW = Math.min(width - Math.round(20 * scale), barcodeStrip.width);
    const drawH = Math.round((barcodeStrip.height / Math.max(1, barcodeStrip.width)) * drawW);
    ctx.drawImage(barcodeStrip, (width - drawW) / 2, y, drawW, drawH);
    y += drawH + Math.round(18 * scale);

    if (showPrice) {
        const priceText = formatLabelPriceText(label);
        if (priceText) {
            ctx.font = `bold ${Math.round(22 * scale)}px ${RECEIPT_FONT_FAMILY}`;
            ctx.textAlign = "center";
            ctx.fillText(priceText, width / 2, y);
            y += Math.round(24 * scale);
        }
    }

    if (showPrepMeta) {
        const prepLine = buildPrepMetaLine(label, translations);
        if (prepLine) {
            ctx.font = `600 ${Math.round(13 * scale)}px ${RECEIPT_FONT_FAMILY}`;
            ctx.textAlign = "center";
            ctx.fillText(prepLine.slice(0, 42), width / 2, y);
            y += Math.round(18 * scale);
        }
    }

    y += Math.round(10 * scale);
    ctx.beginPath();
    ctx.setLineDash([6, 4]);
    ctx.moveTo(12, y);
    ctx.lineTo(width - 12, y);
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
    y += Math.round(18 * scale);

    const trimmed = document.createElement("canvas");
    trimmed.width = width;
    trimmed.height = Math.max(80, y);
    const tCtx = trimmed.getContext("2d");
    tCtx.fillStyle = "#ffffff";
    tCtx.fillRect(0, 0, trimmed.width, trimmed.height);
    tCtx.drawImage(canvas, 0, 0);
    return trimmed;
};

const buildLabelEscPos = (expandedLabels = [], settings = {}) => {
    const b = new EscPosBuilder();
    const showBusinessName = settings.showBusinessName !== false;
    const showItemName = settings.showItemName !== false;
    const showHumanCode = settings.showHumanCode !== false;
    const showPrice = settings.showPrice !== false;
    const showPrepMeta = settings.showPrepMeta !== false;
    const symbology = settings.symbology || "AUTO";
    const translations = settings.translations || {};
    const encoder = new TextEncoder();

    b.init();

    expandedLabels.forEach((label, idx) => {
        b.align(1);
        if (showBusinessName) {
            const header = Array.from(new Set([label.businessName, label.branchName].filter(Boolean))).join(" - ");
            if (header) {
                b.bold(false).text(`${header}\n`);
            }
        }
        if (showItemName && label.title) {
            b.bold(true).text(`${label.title}\n`).bold(false);
        }

        const rawCode = String(label.barcodeValue || "").trim() || "000000";
        const effSymb = resolveEffectiveSymbology(rawCode, symbology);

        // Barcode height (68 dots), width (2), HRI position (below=2 or none=0)
        b.raw([0x1d, 0x68, 68]);
        b.raw([0x1d, 0x77, settings?.paperWidth === "80mm" ? 3 : 2]);
        b.raw([0x1d, 0x48, showHumanCode ? 2 : 0]);

        if (effSymb === "EAN13" && /^\d{13}$/.test(rawCode)) {
            const digits = encoder.encode(rawCode);
            b.raw([0x1d, 0x6b, 67, digits.length, ...digits]);
        } else if (effSymb === "EAN8" && /^\d{8}$/.test(rawCode)) {
            const digits = encoder.encode(rawCode);
            b.raw([0x1d, 0x6b, 68, digits.length, ...digits]);
        } else {
            // Code 128 Subset B ({B)
            const codeBytes = encoder.encode(rawCode);
            b.raw([0x1d, 0x6b, 73, codeBytes.length + 2, 0x7b, 0x42, ...codeBytes]);
        }
        b.feed(1);

        if (showPrice) {
            const priceText = formatLabelPriceText(label);
            if (priceText) {
                b.bold(true).text(`${priceText}\n`).bold(false);
            }
        }

        if (showPrepMeta) {
            const prepLine = buildPrepMetaLine(label, translations);
            if (prepLine) {
                b.text(`${prepLine}\n`);
            }
        }

        if (settings.cutBetweenLabels !== false || idx === expandedLabels.length - 1) {
            b.cut();
        } else {
            b.text("------------------------\n").feed(1);
        }
    });

    return b.build();
};

/**
 * Driver 3: Print barcode labels to a connected Bluetooth POS Thermal or Mini Cat Printer.
 */
export const printBarcodeLabelsToBluetooth = async (printerSession, labels = [], settings = {}) => {
    if (!printerSession?.txCharacteristic) {
        throw new Error("Bluetooth printer is not connected.");
    }
    const expanded = expandLabelsByCopies(labels);
    if (expanded.length === 0) {
        return { ok: false, count: 0 };
    }

    if (printerSession.printerType === "CAT_PRINTER") {
        for (const lbl of expanded) {
            const canvas = renderBarcodeLabelCatCanvas(lbl, settings);
            await printCatBitmap(printerSession.txCharacteristic, canvas);
        }
        return { ok: true, count: expanded.length };
    }

    const escPosBytes = buildLabelEscPos(expanded, settings);
    await sendEscPosData(printerSession.txCharacteristic, escPosBytes);
    return { ok: true, count: expanded.length };
};