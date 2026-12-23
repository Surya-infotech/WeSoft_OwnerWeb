/** @returns {'left'|'right'|'left-space'|'right-space'|null} */
function normalizeCurrencyPosition(raw) {
    if (raw === undefined || raw === null || raw === "") return null;
    let v = String(raw).trim().toLowerCase().replace(/_/g, "-");
    if (v === "leftspace" || v === "left space") v = "left-space";
    if (v === "rightspace" || v === "right space") v = "right-space";
    if (v === "before") v = "left";
    if (v === "after") v = "right";
    const allowed = ["left", "right", "left-space", "right-space"];
    return allowed.includes(v) ? v : null;
}

/** When API omits currencyPosition, infer common display rules from the symbol. */
function inferPositionFromSymbol(symbol) {
    if (symbol === undefined || symbol === null) return null;
    const s = String(symbol).trim();
    if (!s) return null;
    // Euro is usually shown after the amount when position is not specified (e.g. 15,59 €)
    if (s === "€" || s === "\u20AC" || s.includes("\u20AC")) return "right-space";
    return null;
}

/** Report grid rows: require order/branch context; show N/A when amount or row is missing */
export const reportTableCurrencyOptions = Object.freeze({
    emptyAmountLabel: 'N/A',
    requireDetails: true,
});

/** PDF / exports: missing amounts show N/A; row object is optional */
export const reportExportAmountOptions = Object.freeze({
    emptyAmountLabel: 'N/A',
});

/**
 * Parses amounts that may be numbers or strings from the API (e.g. "$1,234.56").
 * @param {number|string|null|undefined} amount
 * @returns {number}
 */
function parseMoneyAmount(amount) {
    if (amount === undefined || amount === null) return 0;
    if (typeof amount === 'number') return Number.isFinite(amount) ? amount : 0;
    let s = String(amount).trim().replace(/,/g, '');
    if (!s) return 0;
    const cleaned = s.replace(/[^0-9.-]/g, '');
    if (cleaned === '' || cleaned === '-' || cleaned === '.') return 0;
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? n : 0;
}

function hasCurrencyDetailKeys(details) {
    return details && typeof details === 'object' && Object.keys(details).length > 0;
}

/**
 * Reads currency display options from API rows (supports camelCase or lowercase keys).
 * @param {object|null|undefined} details
 * @returns {{ decimal: number, thousandseparator: string, decimalseparator: string, currencysymbol: string, currencyposition: unknown }}
 */
function resolveCurrencyDetailFields(details) {
    const d = details || {};
    return {
        decimal: d.decimal ?? d.Decimal ?? 2,
        thousandseparator: d.thousandseparator ?? d.thousandSeparator ?? ',',
        decimalseparator: d.decimalseparator ?? d.decimalSeparator ?? '.',
        currencysymbol: d.currencysymbol ?? d.currencySymbol ?? '',
        currencyposition: d.currencyposition ?? d.currencyPosition,
    };
}

/**
 * Formats money using a currency/details object from the API (branch, order, dashboard, etc.).
 *
 * @param {number|string|null|undefined} amount
 * @param {object|null|undefined} details - Row or settings with optional decimal, separators, symbol, position
 * @param {object} [options]
 * @param {string} [options.emptyAmountLabel] - When set, null/undefined/'' amounts return this label
 * @param {boolean} [options.requireDetails] - When true, missing `details` returns `emptyAmountLabel` or `'N/A'`
 * @param {boolean} [options.parseMoneyString] - When true, parse string amounts with {@link parseMoneyAmount}
 * @param {boolean} [options.plainFixed2WhenNoConfig] - When true and `details` has no keys, return `toFixed(2)` without grouping (dashboard / legacy)
 */
export function formatCurrencyFromDetails(amount, details, options = {}) {
    const {
        emptyAmountLabel,
        requireDetails = false,
        parseMoneyString = false,
        plainFixed2WhenNoConfig = false,
    } = options;

    const amountIsEmpty =
        amount === undefined ||
        amount === null ||
        (typeof amount === 'string' && amount.trim() === '');

    if (amountIsEmpty && emptyAmountLabel !== undefined) {
        return emptyAmountLabel;
    }

    if (requireDetails && (details === undefined || details === null || typeof details !== 'object')) {
        return emptyAmountLabel ?? 'N/A';
    }

    const numeric = parseMoneyString ? parseMoneyAmount(amount) : Number(amount);
    if (!Number.isFinite(numeric)) {
        return emptyAmountLabel !== undefined ? emptyAmountLabel : '0';
    }

    if (!hasCurrencyDetailKeys(details)) {
        if (plainFixed2WhenNoConfig) {
            return numeric.toFixed(2);
        }
        return formatCurrency(numeric, 2, ',', '.', '', undefined);
    }

    const {
        decimal,
        thousandseparator,
        decimalseparator,
        currencysymbol,
        currencyposition,
    } = resolveCurrencyDetailFields(details);

    return formatCurrency(
        numeric,
        decimal,
        thousandseparator,
        decimalseparator,
        currencysymbol,
        currencyposition,
    );
}

function formatCurrency(amount, decimal = 2, thousandseparator = ',', decimalseparator = '.', currencysymbol = '', currencyposition) {
    if (amount === undefined || amount === null) {
        return amount || '0';
    }

    const position =
        normalizeCurrencyPosition(currencyposition) ??
        inferPositionFromSymbol(currencysymbol) ??
        "left";

    let formattedAmount;
    try {
        const formatter = new Intl.NumberFormat('en-US', {
            minimumFractionDigits: decimal,
            maximumFractionDigits: decimal,
            useGrouping: true
        });
        formattedAmount = formatter.format(amount);

        if (thousandseparator && thousandseparator !== ',') {
            formattedAmount = formattedAmount.replace(/,/g, thousandseparator);
        }

        if (decimalseparator && decimalseparator !== '.') {
            formattedAmount = formattedAmount.replace(/\./g, decimalseparator);
        }
    } catch {
        formattedAmount = parseFloat(amount).toFixed(decimal);
        if (decimalseparator && decimalseparator !== '.') {
            formattedAmount = formattedAmount.replace(/\./g, decimalseparator);
        }
    }

    if (currencysymbol) {
        switch (position) {
            case 'left':
                return `${currencysymbol}${formattedAmount}`;
            case 'left-space':
                return `${currencysymbol} ${formattedAmount}`;
            case 'right':
                return `${formattedAmount}${currencysymbol}`;
            case 'right-space':
                return `${formattedAmount} ${currencysymbol}`;
            default:
                return `${currencysymbol}${formattedAmount}`;
        }
    }

    return formattedAmount;
}

export default formatCurrency;