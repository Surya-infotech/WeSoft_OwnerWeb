import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { formatCurrencyWithConfig, formatDuration, getModuleList, getModuleDefs } from './PlanUtils';
import { fetchInvoiceSettings } from './invoiceSettingUtils';

const formatPlanPrice = (value, currency) => formatCurrencyWithConfig(value ?? 0, currency);

const formatTaxPrice = (price, taxtype, currency) => {
    if (!price && price !== 0) return price;
    if (taxtype === 'percentage') return `${price}%`;
    if (taxtype === 'fixed' && currency) return formatPlanPrice(price, currency);
    return price;
};

const INVOICE_WIDTH_PX = 794;

function escapeHtml(text) {
    if (text == null) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
}

function getGeneratedDateTime() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const timeStr = d.toLocaleString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true });
    return `${year}/${month}/${day} ${timeStr}`;
}

function getThemePrimaryRgbForPdf() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--primary-color').trim();
    if (!raw) return 'rgb(2, 136, 2)';
    if (/^rgb/i.test(raw)) return raw;
    let hex = raw.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    if (hex.length !== 6) return 'rgb(2, 136, 2)';
    const n = parseInt(hex, 16);
    if (Number.isNaN(n)) return 'rgb(2, 136, 2)';
    return `rgb(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255})`;
}

function hexToRgb(hex) {
    if (!hex) return null;
    let normalized = String(hex).replace('#', '').trim();
    if (normalized.length === 3) normalized = normalized.split('').map((c) => c + c).join('');
    if (normalized.length !== 6) return null;
    const n = parseInt(normalized, 16);
    if (Number.isNaN(n)) return null;
    return `rgb(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255})`;
}

function resolveThemeColors(themeHex) {
    const hex = themeHex && /^#?[0-9a-f]{3,6}$/i.test(String(themeHex).trim()) ? String(themeHex).trim() : '#028802';
    const normalizedHex = hex.startsWith('#') ? hex : `#${hex}`;
    return {
        hex: normalizedHex,
        rgb: hexToRgb(normalizedHex) || getThemePrimaryRgbForPdf(),
        tint: `${normalizedHex}14`,
    };
}

function formatPdfLimitValue(limit, subscription, translations) {
    if (!limit) return '-';
    if (
        subscription?.planaccess === 'unlimited' ||
        subscription?.planaccess === 'Unlimited'
    ) {
        return translations.unlimited;
    }
    const val = limit.limit ?? limit.value ?? limit.count;
    if (val !== undefined && val !== null) {
        if (
            val === -1 ||
            val === 'unlimited' ||
            val === '-1' ||
            limit.unlimited
        ) {
            return translations.unlimited;
        }
        return String(val);
    }
    return '-';
}

function getSubscriptionInvoiceNumber(subscription) {
    return String(subscription?.invoicenumber ?? '').trim();
}

function getInvoiceDisplayNumber(subscription, prefix = 'INV-') {
    const invoiceNumber = getSubscriptionInvoiceNumber(subscription);
    const normalizedPrefix = String(prefix || 'INV-').trim() || 'INV-';

    if (invoiceNumber) {
        return `${normalizedPrefix}${invoiceNumber}`;
    }

    const id = String(subscription._id || subscription.subscriptionid || '').replace(/\W/g, '');
    const suffix = id.slice(-8).toUpperCase() || '00000000';
    return `${normalizedPrefix}${suffix}`;
}

function buildCompanyAddressLines(company) {
    if (!company) return [];
    const lines = [];
    if (company.address) lines.push(company.address);
    const cityLine = [company.city, company.state, company.postalCode].filter(Boolean).join(', ');
    if (cityLine) lines.push(cityLine);
    if (company.country) lines.push(company.country);
    return lines;
}

function buildOwnerAddressLines(subscription) {
    if (!subscription) return [];
    const lines = [];
    const mainAddr = subscription.owneraddress;
    if (mainAddr) lines.push(mainAddr);

    const city = subscription.ownercity;
    const state = subscription.ownerstate;

    const cityLine = [city, state].filter(Boolean).join(', ');
    if (cityLine) lines.push(cityLine);

    const country = subscription.ownercountry;
    if (country) lines.push(country);

    return lines;
}

function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

function isS3Host(hostname) {
    return /amazonaws\.com$/i.test(hostname) || /\.s3[.-]/i.test(hostname);
}

function getProxiedLogoUrl(logoUrl) {
    if (!logoUrl) return '';
    const normalized =
        /^(https?:|data:)/i.test(logoUrl)
            ? logoUrl
            : logoUrl.startsWith('/')
                ? `${window.location.origin}${logoUrl}`
                : logoUrl;

    if (normalized.startsWith('data:')) return normalized;

    const proxyBase = import.meta.env.VITE_S3_MEDIA_PROXY ?? '/media-proxy';
    try {
        const parsed = new URL(normalized);
        if (!isS3Host(parsed.hostname)) return '';
        return `${String(proxyBase).replace(/\/$/, '')}${parsed.pathname}${parsed.search}`;
    } catch {
        return '';
    }
}

async function loadImageViaCanvas(src) {
    const isLocal = src.startsWith('/') || src.startsWith(window.location.origin);

    return new Promise((resolve) => {
        const img = new Image();
        if (!isLocal) img.crossOrigin = 'anonymous';
        img.onload = () => {
            try {
                const maxHeight = 56;
                const scale = Math.min(1, maxHeight / img.naturalHeight);
                const w = Math.max(1, Math.round(img.naturalWidth * scale));
                const h = Math.max(1, Math.round(img.naturalHeight * scale));
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL('image/png'));
            } catch {
                resolve('');
            }
        };
        img.onerror = () => resolve('');
        img.src = src;
    });
}

async function loadLogoDataUrl(logoUrl) {
    if (!logoUrl) return '';
    const urls = [...new Set([getProxiedLogoUrl(logoUrl), logoUrl].filter(Boolean))];

    for (const url of urls) {
        if (url.startsWith('data:')) return url;
        try {
            const response = await fetch(url, { cache: 'no-cache' });
            if (response.ok) {
                const blob = await response.blob();
                if (blob.size > 0) {
                    const dataUrl = await blobToDataUrl(blob);
                    if (dataUrl) return dataUrl;
                }
            }
        } catch {
            /* try canvas */
        }
        const fromCanvas = await loadImageViaCanvas(url);
        if (fromCanvas) return fromCanvas;
    }
    return '';
}

async function fetchInvoiceBranding(adminPanelBackendPath) {
    const empty = { logoUrl: '/logo.png', softwareName: 'SavoryOps', primaryColor: '#028802', company: {} };
    if (!adminPanelBackendPath) return empty;

    try {
        const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
        const token = localStorage.getItem(tokenname);
        const headers = { 'Content-Type': 'application/json', 'x-user': 'admin' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const response = await fetch(`${adminPanelBackendPath}/System/GetGeneralSetting_landingpage`, {
            method: 'GET',
            headers,
        });
        const data = await response.json();
        if (!response.ok) return empty;

        const payload = data.result ?? data.data ?? data;
        const general = payload?.generalSetting ?? {};

        return {
            logoUrl: '/logo.png',
            softwareName: 'SavoryOps',
            primaryColor: '#028802',
            company: {
                email: general.email || '',
                phone: general.phone || '',
                address: general.address || '',
                city: general.cityname || '',
                state: general.statename || '',
                country: general.countryname || '',
                postalCode: general.postalcode || '',
                copyright: general.copyright || '',
            },
        };
    } catch {
        return empty;
    }
}

function summaryRowHtml(label, value, extraClass = '') {
    return `<div class="summary-row${extraClass ? ` ${extraClass}` : ''}"><span>${escapeHtml(label)}</span><span>${escapeHtml(value)}</span></div>`;
}

function buildTaxSummaryRows(subscription, currency, amountAfterDiscount) {
    if (!subscription.taxes?.length) return '';
    return subscription.taxes
        .map((tax) => {
            const taxAmount =
                tax.taxtype === 'percentage'
                    ? (amountAfterDiscount * tax.price) / 100
                    : tax.price || 0;
            const taxLabel = `${tax.taxname} (${formatTaxPrice(tax.price, tax.taxtype, currency)})`;
            return summaryRowHtml(taxLabel, formatPlanPrice(taxAmount, currency));
        })
        .join('');
}

function getStatusBadgeClass(status) {
    const s = String(status || '').toLowerCase();
    if (s === 'active') return 'status-paid';
    if (s === 'expired') return 'status-unpaid';
    if (s === 'cancelled') return 'status-void';
    return 'status-paid';
}

function getStatusLabel(status, translations) {
    const s = String(status || '').toLowerCase();
    if (s === 'active') return translations.active || status;
    if (s === 'expired') return translations.expired || status;
    if (s === 'cancelled') return translations.cancelled || status;
    return status || '—';
}

function generateSubscriptionInvoiceStyles(theme) {
    const { rgb } = theme;
    return `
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
            max-width: ${INVOICE_WIDTH_PX}px;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }
        .invoice-wrapper * {
            box-sizing: border-box;
        }
        .invoice-wrapper .header {
            text-align: center;
            background-color: #ffffff;
            padding: 15px;
            border-radius: 6px;
            border: 1px solid #e2e8f0;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
            margin-bottom: 15px;
            position: relative;
            min-height: 95px;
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
            margin: 0 110px;
            min-height: 65px;
            display: flex;
            flex-direction: column;
            justify-content: center;
        }
        .invoice-wrapper .header h1 {
            color: ${rgb};
            margin: 0 0 5px 0;
            font-size: 20px;
            font-weight: bold;
            text-transform: capitalize;
            letter-spacing: 0.2px;
        }
        .invoice-wrapper .header h2 {
            color: #333333;
            margin: 0 0 5px 0;
            font-size: 15px;
            font-weight: 600;
        }
        .invoice-wrapper .header p {
            margin: 0;
            font-size: 11px;
            font-weight: 600;
            color: #555555;
        }
        .invoice-wrapper .header-date {
            position: absolute;
            right: 15px;
            bottom: 15px;
            text-align: right;
            font-size: 11px;
            color: #444444;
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
            padding: 12px 14px;
            border-radius: 6px;
            border: 1px solid #e2e8f0;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
            min-width: 0;
        }
        .invoice-wrapper .info-card--full {
            flex: none;
            width: 100%;
            margin-bottom: 15px;
        }
        .invoice-wrapper .info-card h3 {
            color: ${rgb};
            border-bottom: 1px solid #eeeeee;
            padding-bottom: 5px;
            margin: 0 0 10px 0;
            font-size: 14px;
            font-weight: 600;
        }
        .invoice-wrapper .info-list {
            display: flex;
            flex-direction: column;
            gap: 4px;
        }
        .invoice-wrapper .info-item {
            display: flex;
            align-items: flex-start;
            padding: 2px 0;
            font-size: 11px;
            line-height: 1.35;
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
        .invoice-wrapper .order-info-row-full {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 12px 18px;
        }
        .invoice-wrapper .order-info-row-full .info-item {
            display: flex;
            align-items: center;
            padding: 0;
        }
        .invoice-wrapper .status-badge {
            color: #ffffff;
            padding: 2px 8px;
            border-radius: 8px;
            font-size: 10px;
            font-weight: bold;
            margin-left: 5px;
            text-transform: capitalize;
        }
        .invoice-wrapper .status-paid {
            background-color: #28a745;
        }
        .invoice-wrapper .status-unpaid {
            background-color: #dc3545;
        }
        .invoice-wrapper .status-void {
            background-color: #64748b;
        }
        .invoice-wrapper .modules-grid {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 6px 12px;
        }
        .invoice-wrapper .module-cell {
            display: flex;
            align-items: center;
            gap: 5px;
            font-size: 11px;
            font-weight: 600;
            color: #333333;
            background: #f9fafb;
            border: 1px solid #e5e7eb;
            border-radius: 4px;
            padding: 5px 8px;
        }
        .invoice-wrapper .module-check {
            color: #16a34a;
            font-weight: 700;
            flex-shrink: 0;
        }
        .invoice-wrapper .items-section-title {
            color: ${rgb};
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
            table-layout: fixed;
        }
        .invoice-wrapper .items-table th,
        .invoice-wrapper .items-table td {
            border: 1px solid #dddddd;
            padding: 8px 10px;
            text-align: left;
            vertical-align: top;
            word-wrap: break-word;
        }
        .invoice-wrapper .items-table th {
            background-color: ${rgb};
            color: #ffffff;
            font-weight: bold;
            font-size: 11px;
            text-transform: uppercase;
        }
        .invoice-wrapper .items-table tr:nth-child(even) td {
            background-color: #f9f9f9;
        }
        .invoice-wrapper .amount-column {
            text-align: right !important;
            white-space: nowrap;
            font-variant-numeric: tabular-nums;
            font-weight: 600;
        }
        .invoice-wrapper .addon-item {
            color: #666666;
            font-size: 10px;
            display: block;
            margin-top: 2px;
        }
        .invoice-wrapper .addon-pill {
            display: inline-block;
            margin-left: 6px;
            padding: 1px 6px;
            border-radius: 8px;
            font-size: 9px;
            font-weight: bold;
            text-transform: uppercase;
        }
        .invoice-wrapper .summary {
            margin-top: 15px;
            background-color: #ffffff;
            padding: 15px;
            border-radius: 6px;
            border: 1px solid #e2e8f0;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
        }
        .invoice-wrapper .summary h3 {
            color: ${rgb};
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
            font-variant-numeric: tabular-nums;
        }
        .invoice-wrapper .summary-row.is-discount span:last-child {
            color: #dc3545;
            font-weight: 600;
        }
        .invoice-wrapper .summary-row.is-addon span:last-child {
            color: ${rgb};
            font-weight: 600;
        }
        .invoice-wrapper .total-row {
            font-weight: bold;
            font-size: 14px;
            border-top: 2px solid ${rgb};
            padding-top: 8px;
            margin-top: 8px;
            margin-bottom: 0;
            color: ${rgb};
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
        }
        .invoice-wrapper .footer p {
            margin: 3px 0;
        }
        .invoice-wrapper .notes-box {
            margin: 0 0 8px 0;
            padding: 8px 12px;
            font-size: 11px;
            color: #444444;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 4px;
            white-space: pre-wrap;
        }
    `;
}

function buildInvoiceHtml({
    branding,
    logoDataUrl,
    subscription,
    currency,
    translations,
    theme,
    invoiceSettings,
}) {
    const { softwareName, company } = branding;
    const { rgb, tint } = theme;

    const generatedAt = getGeneratedDateTime();
    const invoicePrefix = invoiceSettings?.invoicePrefix || 'INV-';
    const invoiceNo = getInvoiceDisplayNumber(subscription, invoicePrefix);
    const formatMoney = (value) => formatPlanPrice(value ?? 0, currency);

    const addonAmount =
        subscription.addonamount !== undefined && subscription.addonamount !== null
            ? Number(subscription.addonamount)
            : Array.isArray(subscription.addons)
                ? subscription.addons.reduce(
                    (sum, a) => sum + (Number(a.price) || 0) * (Number(a.quantity) || 1),
                    0,
                )
                : 0;

    const discountAmount = Number(subscription.discountamount) || 0;
    const couponDiscountAmount = Number(subscription.coupondiscountamount) || 0;
    const referralDiscountAmount = Number(subscription.referraldiscountamount) || 0;
    const priceAfterPlanDiscount = (subscription.price ?? 0) - discountAmount;
    const subtotalWithAddons = priceAfterPlanDiscount + addonAmount;
    const amountAfterDiscount = Math.max(
        subtotalWithAddons - couponDiscountAmount - referralDiscountAmount,
        0,
    );
    const totalTaxAmount = subscription.taxesamount ?? 0;
    const totalAmount = subscription.totalamount ?? 0;
    const currencyName = currency?.currency || '';

    const durationText =
        subscription.duration && subscription.durationvalue
            ? formatDuration(subscription.durationvalue, subscription.duration, translations)
            : subscription.duration || '—';

    const addressText = buildCompanyAddressLines(company).join(', ');
    const ownerAddressText = buildOwnerAddressLines(subscription).join(', ');
    const ownerPhone = subscription?.ownerphone;

    const periodStart = `${subscription.purchasedAtFormatted || '—'} ${subscription.timezone || ''}`.trim();
    const periodEnd = `${subscription.expiredAtFormatted || '—'} ${subscription.timezone || ''}`.trim();

    const logoBlock = logoDataUrl
        ? `<img src="${logoDataUrl}" alt="" class="logo" />`
        : '';

    const lineItemTitle = escapeHtml(subscription.planname || translations.planname);

    const taxSummaryRows = buildTaxSummaryRows(subscription, currency, amountAfterDiscount);

    const moduleSource = subscription?.modules ? subscription : subscription?.plan?.modules ? subscription.plan : null;
    const activeModules = getModuleList(moduleSource, translations);

    const isUnlimitedAccess =
        subscription?.planaccess?.toLowerCase() === 'unlimited' ||
        subscription?.plan?.planaccess?.toLowerCase() === 'unlimited';

    let planLimitsList = [];
    if (subscription?.planlimits && subscription.planlimits.length > 0) {
        planLimitsList = subscription.planlimits.map((l) => ({
            page: l.page,
            value: formatPdfLimitValue(l, subscription, translations),
        }));
    } else if (isUnlimitedAccess) {
        planLimitsList = [
            { page: translations.Business, value: translations.unlimited },
            { page: translations.branch, value: translations.unlimited },
        ];
    }

    const lbl = {
        invoice: translations.subscriptioninvoice,
        billTo: translations.billto,
        subscriptionDetails: translations.subscriptiondetails,
        planLimits: translations.planlimits,
        moduleDetails: translations.moduledetails,
        paymentDetails: translations.paymentdetails,
        addonAmount: translations.addonamount,
        limitAddon: translations.limitaddon,
        moduleAddon: translations.moduleaddon,
        quantity: translations.quantity,
        start: translations.startdate,
        end: translations.enddate,
        paymentMethod: translations.paymentmethod,
        transactionId: translations.transactionid,
        status: translations.status,
        phone: translations.phone,
        email: translations.email,
        address: translations.address,
        plan: translations.Plan ?? translations.planname,
        duration: translations.duration,
        amount: translations.Amount ?? translations.amount,
        price: translations.Price ?? translations.price ?? translations.planprice,
        discount: translations.discount,
        couponDiscount: translations.coupondiscount,
        referralDiscount: translations.referraldiscount,
        totaltax: translations.totaltax,
        total: translations.totalamount,
        computerGenerated: translations.computerbasedgeneratedinvoice,
        notes: invoiceSettings?.notes || '',
    };

    const discountRow = discountAmount > 0 ? summaryRowHtml(lbl.discount, `-${formatMoney(discountAmount)}`, 'is-discount') : '';
    const couponDiscountRow = couponDiscountAmount > 0 ? summaryRowHtml(lbl.couponDiscount, `-${formatMoney(couponDiscountAmount)}`, 'is-discount') : '';
    const addonRow = addonAmount > 0 ? summaryRowHtml(lbl.addonAmount, `+${formatMoney(addonAmount)}`, 'is-addon') : '';
    const referralDiscountRow = referralDiscountAmount > 0 ? summaryRowHtml(lbl.referralDiscount, `-${formatMoney(referralDiscountAmount)}`, 'is-discount') : '';

    const totalDiscountAmount = discountAmount + couponDiscountAmount + referralDiscountAmount;
    const amountRow =
        (totalDiscountAmount > 0 || addonAmount > 0)
            ? summaryRowHtml(lbl.amount, formatMoney(amountAfterDiscount))
            : '';

    const totalDisplay = `${formatMoney(totalAmount)}${currencyName ? ` ${currencyName}` : ''}`;

    return `
        <div class="invoice-wrapper">
            <div class="header">
                ${logoBlock}
                <div class="header-content">
                    <h1>${escapeHtml(lbl.invoice)}</h1>
                    <h2>${escapeHtml(softwareName)}</h2>
                    <p>#${escapeHtml(invoiceNo)}</p>
                </div>
                <div class="header-date">
                    <span>${escapeHtml(generatedAt)}</span>
                </div>
            </div>

            <div class="info-row-wrapper">
                <div class="info-card">
                    <h3>${escapeHtml(softwareName)}</h3>
                    <div class="info-list">
                        ${company?.phone ? `<div class="info-item"><span class="info-label">${escapeHtml(lbl.phone)}:</span><span class="info-value">${escapeHtml(company.phone)}</span></div>` : ''}
                        ${company?.email ? `<div class="info-item"><span class="info-label">${escapeHtml(lbl.email)}:</span><span class="info-value">${escapeHtml(company.email)}</span></div>` : ''}
                        ${addressText ? `<div class="info-item"><span class="info-label">${escapeHtml(lbl.address)}:</span><span class="info-value">${escapeHtml(addressText)}</span></div>` : ''}
                    </div>
                </div>

                <div class="info-card">
                    <h3>${escapeHtml(lbl.billTo)}</h3>
                    <div class="info-list">
                        <div class="info-item">
                            <span class="info-label" style="color:#222222;font-size:12px;">${escapeHtml(subscription.ownername || '—')}</span>
                        </div>
                        ${ownerPhone ? `<div class="info-item"><span class="info-label">${escapeHtml(lbl.phone)}:</span><span class="info-value">${escapeHtml(ownerPhone)}</span></div>` : ''}
                        ${subscription.owneremail ? `<div class="info-item"><span class="info-label">${escapeHtml(lbl.email)}:</span><span class="info-value">${escapeHtml(subscription.owneremail)}</span></div>` : ''}
                        ${ownerAddressText ? `<div class="info-item"><span class="info-label">${escapeHtml(lbl.address)}:</span><span class="info-value">${escapeHtml(ownerAddressText)}</span></div>` : ''}
                    </div>
                </div>
            </div>

            <div class="info-card info-card--full">
                <h3>${escapeHtml(lbl.subscriptionDetails)}</h3>
                <div class="order-info-row-full">
                    <div class="info-item">
                        <span class="info-label">${escapeHtml(lbl.start)}:</span>
                        <span class="info-value">${escapeHtml(periodStart)}</span>
                    </div>
                    <div class="info-item">
                        <span class="info-label">${escapeHtml(lbl.end)}:</span>
                        <span class="info-value">${escapeHtml(periodEnd)}</span>
                    </div>
                    <div class="info-item">
                        <span class="info-label">${escapeHtml(lbl.paymentMethod)}:</span>
                        <span class="info-value">${escapeHtml(subscription.paymentmethod || '—')}</span>
                    </div>
                    ${subscription.status ? `
                    <div class="info-item">
                        <span class="info-label">${escapeHtml(lbl.status)}:</span>
                        <span class="status-badge ${getStatusBadgeClass(subscription.status)}">${escapeHtml(getStatusLabel(subscription.status, translations))}</span>
                    </div>
                    ` : ''}
                </div>
                ${subscription.transactionid ? `
                <div class="info-item" style="margin-top:6px;padding-top:6px;border-top:1px solid #f0f0f0;">
                    <span class="info-label">${escapeHtml(lbl.transactionId)}:</span>
                    <span class="info-value">${escapeHtml(subscription.transactionid)}</span>
                </div>
                ` : ''}
            </div>

            ${planLimitsList.length > 0 ? `
            <div class="info-card info-card--full">
                <h3>${escapeHtml(lbl.planLimits)}</h3>
                <div class="order-info-row-full">
                    ${planLimitsList.map((item) => `
                        <div class="info-item">
                            <span class="info-label">${escapeHtml(item.page)}:</span>
                            <span class="info-value" style="font-weight:700;color:${rgb};">${escapeHtml(item.value)}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
            ` : ''}

            ${activeModules.length > 0 ? `
            <div class="info-card info-card--full">
                <h3>${escapeHtml(lbl.moduleDetails)}</h3>
                <div class="modules-grid">
                    ${activeModules.map((mod) => `
                        <div class="module-cell">
                            <span class="module-check">&#10003;</span>
                            <span>${escapeHtml(mod.name)}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
            ` : ''}

            <div class="items-section-title">${escapeHtml(lbl.plan)}</div>
            <table class="items-table">
                <thead>
                    <tr>
                        <th style="width:62%;">${escapeHtml(lbl.plan)}</th>
                        <th style="width:20%;">${escapeHtml(lbl.duration)}</th>
                        <th class="amount-column" style="width:18%;">${escapeHtml(lbl.amount)}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td><strong>${lineItemTitle}</strong></td>
                        <td>${escapeHtml(durationText)}</td>
                        <td class="amount-column">${escapeHtml(formatMoney(subscription.price))}</td>
                    </tr>
                    ${(subscription.addons || []).map((addon) => {
        const isLimitAddon = addon.addontype === 'limit';
        const pageLabel = addon.pagename
            ? translations[addon.pagename] ||
            translations[addon.pagename.toLowerCase()] ||
            addon.pagename
            : '';
        const addonDurationText =
            addon.duration && addon.durationvalue
                ? formatDuration(addon.durationvalue, addon.duration, translations)
                : '';
        const addonModules =
            !isLimitAddon && addon.modules
                ? getModuleDefs(translations).filter((mod) => Boolean(addon.modules[mod.key]))
                : [];
        const qty = addon.quantity || 1;
        const singlePrice = Number(addon.price) || 0;
        const lineTotal = singlePrice * qty;

        const descParts = [];
        if (isLimitAddon) {
            descParts.push(`+${addon.pagelimit} ${pageLabel}`);
        } else if (addonModules.length > 0) {
            descParts.push(addonModules.map((m) => m.name).join(', '));
        }
        const descText = descParts.join(', ');
        const durationCol = addonDurationText + (qty > 1 ? ` (${lbl.quantity}: ${qty})` : '');

        return `
                        <tr>
                            <td>
                                <strong>${escapeHtml(addon.addonname || '—')}</strong>
                                <span class="addon-pill" style="background:${isLimitAddon ? tint : '#eef2ff'};color:${isLimitAddon ? rgb : '#4f46e5'};">
                                    ${escapeHtml(isLimitAddon ? lbl.limitAddon : lbl.moduleAddon)}
                                </span>
                                ${descText ? `<span class="addon-item">${escapeHtml(descText)}</span>` : ''}
                            </td>
                            <td>${escapeHtml(durationCol || '—')}</td>
                            <td class="amount-column">${escapeHtml(formatMoney(lineTotal))}</td>
                        </tr>
                    `;
    }).join('')}
                </tbody>
            </table>

            <div class="summary">
                <h3>${escapeHtml(lbl.paymentDetails)}</h3>
                ${summaryRowHtml(lbl.price, formatMoney(subscription.price))}
                ${discountRow}
                ${couponDiscountRow}
                ${addonRow}
                ${referralDiscountRow}
                ${amountRow}
                ${taxSummaryRows}
                ${summaryRowHtml(lbl.totaltax, formatMoney(totalTaxAmount))}
                ${summaryRowHtml(lbl.total, totalDisplay, 'total-row')}
            </div>

            <div class="footer">
                ${lbl.notes ? `<div class="notes-box">${escapeHtml(lbl.notes)}</div>` : ''}
                ${lbl.computerGenerated ? `<p>${escapeHtml(lbl.computerGenerated)}</p>` : ''}
                ${company?.copyright ? `<p>${escapeHtml(company.copyright)}</p>` : ''}
            </div>
        </div>
    `;
}

export async function downloadSubscriptionInvoicePdf({
    subscription,
    currency,
    translations,
    adminPanelBackendPath,
    invoiceSettings: invoiceSettingsOverride,
}) {
    if (!subscription) return;

    const [branding, fetchedInvoiceSettings] = await Promise.all([
        fetchInvoiceBranding(adminPanelBackendPath),
        invoiceSettingsOverride
            ? Promise.resolve(invoiceSettingsOverride)
            : fetchInvoiceSettings(adminPanelBackendPath),
    ]);
    const invoiceSettings = {
        notes: String(fetchedInvoiceSettings?.notes ?? '').trim(),
        invoicePrefix: fetchedInvoiceSettings?.invoicePrefix || 'INV-',
    };
    const logoDataUrl = await loadLogoDataUrl(branding.logoUrl);
    const theme = resolveThemeColors(branding.primaryColor);

    const styles = generateSubscriptionInvoiceStyles(theme);
    const body = buildInvoiceHtml({
        branding,
        logoDataUrl,
        subscription,
        currency,
        translations,
        theme,
        invoiceSettings,
    });

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '0';
    iframe.style.width = `${INVOICE_WIDTH_PX}px`;
    iframe.style.height = '1200px';
    iframe.style.border = 'none';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.zIndex = '-99999';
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

        const images = Array.from(iframeDoc.images || []);
        if (images.length > 0) {
            await Promise.all(
                images.map((img) => {
                    if (img.complete) {
                        if (typeof img.decode === 'function') {
                            return img.decode().catch(() => { });
                        }
                        return Promise.resolve();
                    }
                    return new Promise((resolve) => {
                        img.onload = () => {
                            if (typeof img.decode === 'function') {
                                img.decode().catch(() => { }).then(resolve);
                            } else {
                                resolve();
                            }
                        };
                        img.onerror = () => resolve();
                    });
                }),
            );
        }

        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        await new Promise((r) => setTimeout(r, 150));

        const targetElement = iframeDoc.querySelector('.invoice-wrapper') || iframeDoc.body;
        const captureHeight = targetElement.scrollHeight || targetElement.offsetHeight || 900;

        const canvas = await html2canvas(targetElement, {
            scale: 2,
            useCORS: true,
            logging: false,
            backgroundColor: '#ffffff',
            width: INVOICE_WIDTH_PX,
            height: captureHeight,
            windowWidth: INVOICE_WIDTH_PX,
            windowHeight: captureHeight,
        });

        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        const margin = 8;
        const contentW = pageW - margin * 2;
        const contentH = pageH - margin * 2;
        const imgW = contentW;
        const imgH = (canvas.height * imgW) / canvas.width;

        if (imgH <= contentH) {
            const imgData = canvas.toDataURL('image/png', 1.0);
            doc.addImage(imgData, 'PNG', margin, margin, imgW, imgH, undefined, 'FAST');
        } else {
            const pageHeightPx = Math.floor((contentH / imgW) * canvas.width);
            const totalPages = Math.ceil(canvas.height / pageHeightPx);

            for (let i = 0; i < totalPages; i++) {
                if (i > 0) doc.addPage();
                const sourceY = i * pageHeightPx;
                const sourceHeight = Math.min(pageHeightPx, canvas.height - sourceY);

                const pageCanvas = document.createElement('canvas');
                pageCanvas.width = canvas.width;
                pageCanvas.height = sourceHeight;
                const pctx = pageCanvas.getContext('2d');
                pctx.fillStyle = '#ffffff';
                pctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
                pctx.drawImage(canvas, 0, sourceY, canvas.width, sourceHeight, 0, 0, canvas.width, sourceHeight);

                const pageImgData = pageCanvas.toDataURL('image/png', 1.0);
                const pageImgH = (sourceHeight * imgW) / canvas.width;
                doc.addImage(pageImgData, 'PNG', margin, margin, imgW, pageImgH, undefined, 'FAST');
            }
        }

        const safePlan = (subscription.planname || 'Plan').replace(/[^\w-]+/g, '_');
        const safeId = String(subscription._id || '').slice(-8);
        doc.save(`Subscription_Invoice_${safePlan}_${safeId}.pdf`);
    } finally {
        if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
        }
    }
}