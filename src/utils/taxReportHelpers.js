import { formatCurrencyFromDetails, reportTableCurrencyOptions } from './FormatCurrency';

const getMonthTaxes = (row) => (Array.isArray(row.taxes) ? row.taxes : []);

const resolveLineTaxAmount = (tax) => tax.taxAmount ?? tax.taxamount ?? 0;

export const buildTaxColumns = (taxWiseRows, monthlyRows) => {
    const seen = new Map();
    const addTax = (tax) => {
        const taxid = tax.taxid ?? tax.taxId;
        const taxname = tax.taxname ?? tax.taxName ?? '—';
        const key = taxid != null ? `id-${taxid}` : `name-${taxname}`;
        if (!seen.has(key)) seen.set(key, { key, taxid, taxname });
    };
    taxWiseRows.forEach((row) => addTax(row));
    monthlyRows.forEach((month) => getMonthTaxes(month).forEach(addTax));
    return Array.from(seen.values());
};

export const getMonthTaxAmountByColumn = (row, taxColumn) => {
    const tax = getMonthTaxes(row).find((item) => {
        const itemId = item.taxid ?? item.taxId;
        if (taxColumn.taxid != null && itemId != null) return String(itemId) === String(taxColumn.taxid);
        return (item.taxname ?? item.taxName) === taxColumn.taxname;
    });
    return tax ? resolveLineTaxAmount(tax) : null;
};

export const resolveTaxAmount = (row) => row.totalTaxAmount ?? row.totaltaxamount ?? row.taxAmount ?? 0;

export const resolveSubscriptionCount = (row) =>
    row.subscriptionCount ?? row.subscriptioncount ?? row.orderCount ?? row.ordercount ?? 0;

/** Rows use either subscription-style or order-style counts from the API. */
export const resolveTaxReportCountLabels = (taxWiseRows, monthlyRows, translations) => {
    const rows = [...(taxWiseRows ?? []), ...(monthlyRows ?? [])];
    const hasSubscription =
        rows.some((r) => r.subscriptionCount != null || r.subscriptioncount != null);
    if (hasSubscription) {
        return {
            monthlyTableHeader: translations.Subscription,
            pdfMonthlyHeader: translations.Subscription,
            pdfTaxWiseSummaryCountHeader: translations.subscriptioncount,
        };
    }
    return {
        monthlyTableHeader: translations.totalorders,
        pdfMonthlyHeader: translations.totalorders,
        pdfTaxWiseSummaryCountHeader: translations.totalorders,
    };
};

export const resolveMonthLabel = (row, translations) => {
    if (row.monthName) return row.monthName;
    const monthIndex = (row.month ?? 0) - 1;
    const monthKeys = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    if (monthIndex >= 0 && monthIndex < 12) return translations[monthKeys[monthIndex]] || monthKeys[monthIndex];
    return '—';
};

export const formatTaxCellValue = (amount, currencyDetails) => {
    if (amount == null) return '—';
    return formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);
};

export const buildMonthlyTaxPdfRows = (monthlyRows, taxColumns, currencyDetails, translations) =>
    monthlyRows.map((row) => [
        resolveMonthLabel(row, translations),
        ...taxColumns.map((col) => formatTaxCellValue(getMonthTaxAmountByColumn(row, col), currencyDetails)),
        formatTaxCellValue(resolveTaxAmount(row), currencyDetails),
        String(resolveSubscriptionCount(row)),
    ]);

export const buildMonthlyTaxPdfHeaders = (taxColumns, translations, countColumnLabel) => [
    translations.Month,
    ...taxColumns.map((col) => col.taxname),
    translations.totaltax,
    countColumnLabel ?? translations.Subscription,
];
