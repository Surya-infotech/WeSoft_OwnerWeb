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
const INVOICE_PAD_PX = 36;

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

function amountCell(value) {
    return `<td style="padding:4px 12px 4px 4px;font-size:13px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:#222;">${escapeHtml(value)}</td>`;
}

function labelCell(label) {
    return `<td style="padding:4px 4px 4px 12px;font-size:13px;color:#555;text-align:left;word-wrap:break-word;">${escapeHtml(label)}</td>`;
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
            return `<tr>${labelCell(taxLabel)}${amountCell(formatPlanPrice(taxAmount, currency))}</tr>`;
        })
        .join('');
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
    const { hex, rgb, tint } = theme;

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

    const addressLines = buildCompanyAddressLines(company);
    const ownerAddressLines = buildOwnerAddressLines(subscription);
    const ownerPhone = subscription?.ownerphone;

    const periodStart = `${subscription.purchasedAtFormatted || '—'} ${subscription.timezone || ''}`.trim();
    const periodEnd = `${subscription.expiredAtFormatted || '—'} ${subscription.timezone || ''}`.trim();

    const logoBlock = logoDataUrl
        ? `<img src="${logoDataUrl}" alt="" style="display:block;max-height:80px;max-width:260px;margin-bottom:4px;object-fit:contain;" />`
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
        addonDetails: translations.addondetails,
        addonAmount: translations.addonamount,
        limitAddon: translations.limitaddon,
        moduleAddon: translations.moduleaddon,
        quantity: translations.quantity,
        start: translations.startdate,
        end: translations.enddate,
        paymentMethod: translations.paymentmethod,
        transactionId: translations.transactionid,
        plan: translations.Plan ?? translations.Plan ?? translations.planname,
        duration: translations.duration,
        amount: translations.amount,
        price: translations.price ?? translations.planprice,
        discount: translations.discount,
        couponDiscount: translations.coupondiscount,
        referralDiscount: translations.referraldiscount,
        totaltax: translations.totaltax,
        total: translations.totalamount,
        notes: invoiceSettings?.notes || '',
    };

    const discountRow =
        discountAmount > 0
            ? `<tr>
                ${labelCell(lbl.discount)}
                <td style="padding:4px 12px 4px 4px;font-size:13px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:#c62828;">${escapeHtml(`-${formatMoney(discountAmount)}`)}</td>
            </tr>`
            : '';

    const couponDiscountRow =
        couponDiscountAmount > 0
            ? `<tr>
                ${labelCell(lbl.couponDiscount)}
                <td style="padding:4px 12px 4px 4px;font-size:13px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:#c62828;">${escapeHtml(`-${formatMoney(couponDiscountAmount)}`)}</td>
            </tr>`
            : '';

    const addonRow =
        addonAmount > 0
            ? `<tr>
                ${labelCell(lbl.addonAmount)}
                <td style="padding:4px 12px 4px 4px;font-size:13px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:${rgb};font-weight:600;">${escapeHtml(`+${formatMoney(addonAmount)}`)}</td>
            </tr>`
            : '';

    const referralDiscountRow =
        referralDiscountAmount > 0
            ? `<tr>
                ${labelCell(lbl.referralDiscount)}
                <td style="padding:4px 12px 4px 4px;font-size:13px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:#c62828;">${escapeHtml(`-${formatMoney(referralDiscountAmount)}`)}</td>
            </tr>`
            : '';

    const totalDiscountAmount = discountAmount + couponDiscountAmount + referralDiscountAmount;
    const amountRow =
        (totalDiscountAmount > 0 || addonAmount > 0)
            ? `<tr>${labelCell(lbl.amount)}${amountCell(formatMoney(amountAfterDiscount))}</tr>`
            : '';

    const detailCell = (label, value) => `
        <td style="padding:10px 12px;width:auto;vertical-align:top;word-wrap:break-word;overflow-wrap:break-word;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.6px;color:#888;margin-bottom:4px;">${escapeHtml(label)}</div>
            <div style="font-size:13px;font-weight:600;color:#222;line-height:1.35;">${escapeHtml(value)}</div>
        </td>
    `;

    const metaValueRow = (value) => {
        return `
            <tr>
                <td style="padding:2px 0;text-align:right;vertical-align:top;"><span style="font-size:12px;font-weight:600;color:#222;word-wrap:break-word;">${escapeHtml(value)}</span></td>
            </tr>
        `;
    };

    const pad = `padding:${INVOICE_PAD_PX}px;box-sizing:border-box;`;

    return `
        <div style="width:${INVOICE_WIDTH_PX}px;max-width:${INVOICE_WIDTH_PX}px;overflow:hidden;background:#fff;color:#1a1a1a;font-family:'Segoe UI',system-ui,-apple-system,BlinkMacSystemFont,'Noto Sans',Arial,sans-serif;font-size:14px;line-height:1.45;box-sizing:border-box;">
            <div style="height:5px;background:${hex};width:100%;"></div>
            <div style="${pad}">

            <table style="width:100%;border-collapse:collapse;table-layout:fixed;" cellpadding="0" cellspacing="0">
                <colgroup>
                    <col style="width:60%;" />
                    <col style="width:40%;" />
                </colgroup>
                <tr>
                    <td style="vertical-align:top;word-wrap:break-word;">
                        ${logoBlock}
                    </td>
                    <td style="vertical-align:top;padding-left:8px;text-align:right;">
                        <div style="font-size:24px;font-weight:800;color:${rgb};line-height:1.15;word-wrap:break-word;overflow-wrap:break-word;">${escapeHtml(lbl.invoice)}</div>
                        <table style="width:100%;margin-top:4px;border-collapse:collapse;table-layout:fixed;" cellpadding="0" cellspacing="0">
                            ${metaValueRow(invoiceNo)}
                            ${metaValueRow(generatedAt)}
                        </table>
                    </td>
                </tr>
            </table>

            <table style="width:100%;margin-top:8px;border-collapse:collapse;table-layout:fixed;" cellpadding="0" cellspacing="0">
                <colgroup>
                    <col style="width:50%;" />
                    <col style="width:50%;" />
                </colgroup>
                <tr>
                    <td style="vertical-align:top;padding-right:16px;word-wrap:break-word;">
                        <div style="font-size:15px;font-weight:700;color:#111;margin-bottom:4px;">${escapeHtml(softwareName)}</div>
                        ${addressLines.length ? `<div style="font-size:13px;color:#444;line-height:1.45;">${addressLines.map((l) => escapeHtml(l)).join('<br/>')}</div>` : ''}
                        ${company?.phone ? `<div style="font-size:13px;color:#444;line-height:1.45;">${escapeHtml(company.phone)}</div>` : ''}
                        ${company?.email ? `<div style="font-size:13px;color:#444;line-height:1.45;">${escapeHtml(company.email)}</div>` : ''}
                    </td>
                    <td style="vertical-align:top;padding-left:16px;word-wrap:break-word;">
                        <div style="font-size:13px;font-weight:700;color:#111;margin-bottom:4px;">${escapeHtml(lbl.billTo)}</div>
                        <div style="font-size:14px;font-weight:600;color:#222;line-height:1.4;">${escapeHtml(subscription.ownername || '—')}</div>
                        ${ownerAddressLines.length ? `<div style="font-size:13px;color:#444;line-height:1.45;">${ownerAddressLines.map((l) => escapeHtml(l)).join('<br/>')}</div>` : ''}
                        ${ownerPhone ? `<div style="font-size:13px;color:#444;line-height:1.45;">${escapeHtml(ownerPhone)}</div>` : ''}
                        ${subscription.owneremail ? `<div style="font-size:13px;color:#444;line-height:1.45;">${escapeHtml(subscription.owneremail)}</div>` : ''}
                    </td>
                </tr>
            </table>

            <div style="margin-top:22px;">
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:${rgb};font-weight:700;margin-bottom:10px;">${escapeHtml(lbl.subscriptionDetails)}</div>
                <table style="width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed;background:#fafafa;border:1px solid #e8e8e8;border-radius:8px;overflow:hidden;" cellpadding="0" cellspacing="0">
                    <colgroup>
                        ${subscription.transactionid
                            ? '<col style="width:25%;" /><col style="width:25%;" /><col style="width:25%;" /><col style="width:25%;" />'
                            : '<col style="width:33.33%;" /><col style="width:33.33%;" /><col style="width:33.33%;" />'
                        }
                    </colgroup>
                    <tr>
                        ${detailCell(lbl.start, periodStart)}
                        ${detailCell(lbl.end, periodEnd)}
                        ${detailCell(lbl.paymentMethod, subscription.paymentmethod || '—')}
                        ${subscription.transactionid ? detailCell(lbl.transactionId, subscription.transactionid) : ''}
                    </tr>
                </table>
            </div>

            ${(planLimitsList.length > 0 || activeModules.length > 0) ? `
            <div style="margin-top:16px;">
                <table style="width:100%;border-collapse:collapse;table-layout:fixed;" cellpadding="0" cellspacing="0">
                    <colgroup>
                        <col style="width:49%;" />
                        <col style="width:2%;" />
                        <col style="width:49%;" />
                    </colgroup>
                    <tr>
                        <td style="vertical-align:top;">
                            ${planLimitsList.length > 0 ? `
                                <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:${rgb};font-weight:700;margin-bottom:6px;">${escapeHtml(lbl.planLimits)}</div>
                                <table style="width:100%;border-collapse:separate;border-spacing:0;background:#fafafa;border:1px solid #e8e8e8;border-radius:8px;overflow:hidden;" cellpadding="0" cellspacing="0">
                                    ${planLimitsList.map((item, idx) => `
                                        <tr>
                                            <td style="padding:6px 10px;font-size:12px;font-weight:600;color:#333;${idx < planLimitsList.length - 1 ? 'border-bottom:1px solid #eee;' : ''}">
                                                ${escapeHtml(`${item.value} ${item.page}`)}
                                            </td>
                                        </tr>
                                    `).join('')}
                                </table>
                            ` : ''}
                        </td>
                        <td></td>
                        <td style="vertical-align:top;">
                            ${activeModules.length > 0 ? `
                                <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:${rgb};font-weight:700;margin-bottom:6px;">${escapeHtml(lbl.moduleDetails)}</div>
                                <table style="width:100%;border-collapse:separate;border-spacing:0;background:#fafafa;border:1px solid #e8e8e8;border-radius:8px;overflow:hidden;" cellpadding="0" cellspacing="0">
                                    ${activeModules.map((mod, idx) => `
                                        <tr>
                                            <td style="padding:6px 10px;font-size:12px;font-weight:600;color:#333;${idx < activeModules.length - 1 ? 'border-bottom:1px solid #eee;' : ''}">${escapeHtml(mod.name)}</td>
                                            <td style="padding:6px 10px;font-size:12px;font-weight:600;color:#16a34a;text-align:right;${idx < activeModules.length - 1 ? 'border-bottom:1px solid #eee;' : ''}">
                                                ✓ ${escapeHtml(translations.enabled)}
                                            </td>
                                        </tr>
                                    `).join('')}
                                </table>
                            ` : ''}
                        </td>
                    </tr>
                </table>
            </div>
            ` : ''}

            <div style="margin-top:22px;">
                <table style="width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed;border:1px solid #e0e0e0;border-radius:8px;overflow:hidden;" cellpadding="0" cellspacing="0">
                    <colgroup>
                        <col style="width:auto;" />
                        <col style="width:120px;" />
                        <col style="width:120px;" />
                    </colgroup>
                    <thead>
                        <tr style="background:${rgb};color:#fff;">
                            <th style="padding:11px 12px;font-size:11px;font-weight:600;text-align:left;text-transform:uppercase;">${escapeHtml(lbl.plan)}</th>
                            <th style="padding:11px 8px;font-size:11px;font-weight:600;text-align:left;text-transform:uppercase;">${escapeHtml(lbl.duration)}</th>
                            <th style="padding:11px 8px;font-size:11px;font-weight:600;text-align:right;text-transform:uppercase;">${escapeHtml(lbl.amount)}</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr style="background:#fff;">
                            <td style="padding:12px;border-bottom:1px solid #eee;vertical-align:top;word-wrap:break-word;">
                                <div style="font-weight:600;color:#222;">${lineItemTitle}</div>
                            </td>
                            <td style="padding:12px 8px;border-bottom:1px solid #eee;vertical-align:top;color:#444;">${escapeHtml(durationText)}</td>
                            <td style="padding:12px 8px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap;font-weight:600;font-variant-numeric:tabular-nums;color:#222;">${escapeHtml(formatMoney(subscription.price))}</td>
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
                                <tr style="background:#fff;">
                                    <td style="padding:12px;border-bottom:1px solid #eee;vertical-align:top;word-wrap:break-word;">
                                        <div style="font-weight:600;color:#222;">
                                            ${escapeHtml(addon.addonname || '—')}
                                            <span style="display:inline-block;margin-left:6px;padding:1px 6px;border-radius:10px;font-size:10px;font-weight:700;text-transform:uppercase;background:${isLimitAddon ? tint : '#eef2ff'};color:${isLimitAddon ? rgb : '#4f46e5'};">
                                                ${escapeHtml(isLimitAddon ? lbl.limitAddon : lbl.moduleAddon)}
                                            </span>
                                        </div>
                                        ${descText ? `<div style="font-size:11px;color:#666;margin-top:2px;">${escapeHtml(descText)}</div>` : ''}
                                    </td>
                                    <td style="padding:12px 8px;border-bottom:1px solid #eee;vertical-align:top;color:#444;font-size:12px;">${escapeHtml(durationCol || '—')}</td>
                                    <td style="padding:12px 8px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap;font-weight:600;font-variant-numeric:tabular-nums;color:#222;">${escapeHtml(formatMoney(lineTotal))}</td>
                                </tr>
                            `;
    }).join('')}
                    </tbody>
                </table>
            </div>

            <table style="width:100%;margin-top:18px;border-collapse:collapse;table-layout:fixed;" cellpadding="0" cellspacing="0">
                <colgroup>
                    <col style="width:52%;" />
                    <col style="width:48%;" />
                </colgroup>
                <tr>
                    <td style="vertical-align:top;">&nbsp;</td>
                    <td style="vertical-align:top;padding:0;">
                        <table style="width:100%;border-collapse:collapse;table-layout:fixed;background:#fafafa;border:1px solid #e8e8e8;border-radius:8px;" cellpadding="0" cellspacing="0">
                            <colgroup>
                                <col style="width:54%;" />
                                <col style="width:46%;" />
                            </colgroup>
                            <tr>
                                <td style="padding:10px 4px 4px 12px;font-size:13px;color:#555;text-align:left;word-wrap:break-word;">${escapeHtml(lbl.price)}</td>
                                <td style="padding:10px 12px 4px 4px;font-size:13px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:#222;">${escapeHtml(formatMoney(subscription.price))}</td>
                            </tr>
                            ${discountRow}
                            ${couponDiscountRow}
                            ${addonRow}
                            ${referralDiscountRow}
                            ${amountRow}
                            ${taxSummaryRows}
                            <tr>
                                <td style="padding:4px 4px 8px 12px;font-size:13px;color:#555;text-align:left;word-wrap:break-word;">${escapeHtml(lbl.totaltax)}</td>
                                <td style="padding:4px 12px 8px 4px;font-size:13px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:#222;">${escapeHtml(formatMoney(totalTaxAmount))}</td>
                            </tr>
                            <tr>
                                <td colspan="2" style="padding:0 12px;"><div style="border-top:2px solid ${hex};"></div></td>
                            </tr>
                            <tr>
                                <td style="padding:8px 4px 10px 12px;font-size:14px;font-weight:700;color:${rgb};vertical-align:middle;">${escapeHtml(lbl.total)}</td>
                                <td style="padding:8px 12px 10px 4px;font-size:16px;font-weight:800;text-align:right;color:${rgb};white-space:nowrap;font-variant-numeric:tabular-nums;vertical-align:middle;">${escapeHtml(formatMoney(totalAmount))}${currencyName ? ` ${escapeHtml(currencyName)}` : ''}</td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>

            <div style="margin-top:28px;padding-top:18px;border-top:1px solid #e5e5e5;text-align:center;">
                ${lbl.notes
            ? `<div style="margin:0 auto 12px;max-width:100%;padding:14px 16px;font-size:13px;color:#444;line-height:1.5;white-space:pre-wrap;background:#fafafa;border:1px solid #e8e8e8;border-radius:8px;box-sizing:border-box;">${escapeHtml(lbl.notes)}</div>`
            : ''}
                ${company?.copyright ? `<div style="font-size:11px;color:#aaa;">${escapeHtml(company.copyright)}</div>` : ''}
            </div>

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

    const container = document.createElement('div');
    container.style.cssText = `position:fixed;left:-9999px;top:0;width:${INVOICE_WIDTH_PX}px;max-width:${INVOICE_WIDTH_PX}px;background:#fff;box-sizing:border-box;`;

    container.innerHTML = buildInvoiceHtml({
        branding,
        logoDataUrl,
        subscription,
        currency,
        translations,
        theme,
        invoiceSettings,
    });

    document.body.appendChild(container);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const captureHeight = container.scrollHeight || container.offsetHeight;
    const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        height: captureHeight,
        windowHeight: captureHeight,
    });
    document.body.removeChild(container);

    const imgData = canvas.toDataURL('image/png', 1.0);
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 8;
    const maxW = pageW - margin * 2;
    const maxH = pageH - margin * 2;
    let imgW = maxW;
    let imgH = (canvas.height * imgW) / canvas.width;
    if (imgH > maxH) {
        imgH = maxH;
        imgW = (canvas.width * imgH) / canvas.height;
    }
    doc.addImage(imgData, 'PNG', margin + (maxW - imgW) / 2, margin, imgW, imgH);

    const safePlan = (subscription.planname).replace(/[^\w-]+/g, '_');
    const safeId = String(subscription._id || '').slice(-8);
    doc.save(`Subscription_Invoice_${safePlan}_${safeId}.pdf`);
}