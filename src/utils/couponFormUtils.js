export const MAX_DESCRIPTION_LENGTH = 200;

const sanitizeIntegerInput = (value) => String(value ?? '').replace(/\D/g, '');

export const handleIntegerKeyDown = (e) => {
    if (['.', ',', '-', '+', 'e', 'E'].includes(e.key)) {
        e.preventDefault();
    }
};
    
export const handleDecimalKeyDown = (e) => {
    if (['-', '+', 'e', 'E'].includes(e.key)) {
        e.preventDefault();
    }
};

const sanitizeDiscountInput = (rawValue, discounttype, previousValue = '') => {
    const val = String(rawValue ?? '');
    if (val === '') return '';
    const num = Number(val);
    if (!Number.isFinite(num) || num < 0) {
        return previousValue;
    }
    if (discounttype === 'percentage' && num > 100) {
        const prevNum = Number(previousValue);
        if (previousValue !== '' && Number.isFinite(prevNum) && prevNum >= 0 && prevNum <= 100) {
            return previousValue;
        }
        return '100';
    }
    return val;
};

export const handleIntegerInputChange = (e, setter) => {
    const next = sanitizeIntegerInput(e.target.value);
    if (next !== e.target.value) e.target.value = next;
    setter(next);
};

export const handleDiscountInputChange = (e, discounttype, currentValue, setter) => {
    const next = sanitizeDiscountInput(e.target.value, discounttype, currentValue);
    if (next !== e.target.value) e.target.value = next;
    setter(next);
};

export const parseIsoDate = (dateStr) => {
    if (!dateStr) return null;
    const parts = String(dateStr).slice(0, 10).split('-');
    if (parts.length === 3) {
        const y = Number(parts[0]);
        const m = Number(parts[1]);
        const d = Number(parts[2]);
        if (y && m && d) return new Date(y, m - 1, d);
    }
    return null;
};

export const formatDateToIso = (date) => {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const getCurrentDateIsoInTimeZone = (timeZone = 'UTC') => {
    try {
        const tz = String(timeZone || '').trim() || undefined;
        return new Intl.DateTimeFormat('en-CA', {
            timeZone: tz,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).format(new Date());
    } catch {
        return formatDateToIso(new Date());
    }
};

const isCouponExpiredInTimeZone = (endDate, timeZone = 'UTC') => {
    if (!endDate) return false;
    const trimmed = String(endDate).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
        const dateOnly = trimmed.slice(0, 10);
        return dateOnly < getCurrentDateIsoInTimeZone(timeZone);
    }
    const ts = Date.parse(trimmed);
    return Number.isFinite(ts) && ts < Date.now();
};

const isCouponUsageLimitReached = ({ usageLimitType, usageLimit, usedCount }) => {
    if (String(usageLimitType || '').toLowerCase() !== 'limited') return false;
    const limit = Number(usageLimit);
    if (!Number.isFinite(limit) || limit <= 0) return false;
    return Number(usedCount || 0) >= limit;
};

export const getCouponActivationError = ({
    endDate,
    usageLimitType,
    usageLimit,
    usedCount,
    status,
    timeZone = 'UTC',
    translations = {},
}) => {
    if (!status) return '';
    const expired = isCouponExpiredInTimeZone(endDate, timeZone);
    const usageReached = isCouponUsageLimitReached({ usageLimitType, usageLimit, usedCount });

    if (expired && usageReached) {
        return translations.couponexpiredandlimitactivationerror;
    }
    if (expired) {
        return translations.couponexpiredactivationerror;
    }
    if (usageReached) {
        return translations.couponusagelimitactivationerror;
    }
    return '';
};

export const formatBranchOptions = (brList = [], bList = []) =>
    brList.map((b) => {
        const bizName =
            b.businessname ||
            bList.find((biz) => Number(biz.businessid) === Number(b.businessid))?.businessname ||
            '';
        return {
            ...b,
            displayLabel: bizName ? `${b.branchname} (${bizName})` : b.branchname,
        };
    });

export const getChannelOptions = (translations) => [
    { id: 'website', label: translations.website },
    { id: 'user_app', label: translations.userapp },
    { id: 'pos', label: translations.POS },
    { id: 'employee_app', label: translations.employeeapp },
];

export const getOrderTypeOptions = (translations) => [
    { id: 'Dine-in', label: translations.dinein },
    { id: 'Delivery', label: translations.delivery },
    { id: 'Pickup', label: translations.pickup },
    { id: 'Takeaway', label: translations.takeaway },
    { id: 'Quick Order', label: translations.quickorder },
];

export const validateCouponForm = ({
    couponcode,
    couponname,
    selectedBusinessId,
    couponLevel,
    selectedBranchIds,
    discounttype,
    discountvalue,
    startDateObj,
    endDateObj,
    translations,
}) => {
    const cleanCode = String(couponcode || '').trim().toUpperCase();
    if (!cleanCode || cleanCode.length < 2 || !/^[A-Z0-9_-]+$/.test(cleanCode)) {
        return { valid: false, error: translations.invalidcouponcode };
    }
    if (!String(couponname || '').trim()) {
        return { valid: false, error: translations.entercouponname };
    }
    if (!selectedBusinessId) {
        return { valid: false, error: translations.selectbusiness };
    }
    if (couponLevel === 'branch' && (!selectedBranchIds || selectedBranchIds.length === 0)) {
        return { valid: false, error: translations.selectbranch };
    }
    const numericVal = Number(discountvalue);
    if (!Number.isFinite(numericVal) || numericVal <= 0) {
        return { valid: false, error: translations.entercouponamount };
    }
    if (discounttype === 'percentage' && numericVal > 100) {
        return { valid: false, error: translations.percentagemax100 };
    }
    const formattedStartDate = formatDateToIso(startDateObj);
    const formattedEndDate = formatDateToIso(endDateObj);
    if (!formattedStartDate || !formattedEndDate || formattedEndDate < formattedStartDate) {
        return { valid: false, error: translations.invaliddatewindow };
    }
    return {
        valid: true,
        cleanCode,
        numericVal,
        formattedStartDate,
        formattedEndDate,
    };
};

export const buildCouponPayload = ({
    selectedBusinessId,
    cleanCode,
    couponname,
    description,
    couponLevel,
    selectedBranchIds,
    selectedOrderTypes,
    selectedChannels,
    discounttype,
    numericVal,
    maxdiscountamount,
    minorderamount,
    formattedStartDate,
    formattedEndDate,
    usageLimitType,
    usageLimit,
    perCustomerLimit,
    showOnFrontend,
    status,
}) => ({
    businessid: Number(selectedBusinessId),
    couponcode: cleanCode,
    couponname: String(couponname || '').trim(),
    description: String(description || '').trim(),
    couponLevel,
    branchids: couponLevel === 'branch' ? selectedBranchIds : [],
    ordertypes: selectedOrderTypes,
    channels: selectedChannels,
    discounttype,
    discountvalue: numericVal,
    maxdiscountamount: discounttype === 'percentage' ? (Number(maxdiscountamount) || 0) : 0,
    minorderamount: Number(minorderamount) || 0,
    startDate: formattedStartDate,
    endDate: formattedEndDate,
    usageLimitType,
    usageLimit: usageLimitType === 'limited' ? Math.max(1, parseInt(usageLimit, 10) || 1) : 0,
    perCustomerLimit:
        perCustomerLimit === '' || perCustomerLimit === null || perCustomerLimit === undefined
            ? 0
            : Math.max(0, parseInt(perCustomerLimit, 10) || 0),
    showOnFrontend: Boolean(showOnFrontend),
    ...(status !== undefined ? { status: Boolean(status) } : {}),
});
