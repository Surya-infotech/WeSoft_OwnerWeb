import { formatCurrencyFromDetails } from "./FormatCurrency";

const DEFAULT_DURATION_MAP = {
    monthly: 30,
    quarterly: 90,
    yearly: 365,
    lifetime: 0,
    none: 0,
};

export const ORDERTYPE_OPTIONS = [
    { value: "Quick Order", label: "Quick Order" },
    { value: "Takeaway", label: "Takeaway" },
    { value: "Pickup", label: "Pickup" },
    { value: "Delivery", label: "Delivery" },
    { value: "Dine-in", label: "Dine-in" },
];

export const PLAN_ICON_OPTIONS = [
    { value: "crown", label: "Crown" },
    { value: "card_membership", label: "Card" },
    { value: "star", label: "Star" },
    { value: "diamond", label: "Diamond" },
    { value: "verified", label: "Verified" },
    { value: "loyalty", label: "Reward" },
    { value: "award", label: "Trophy" },
    { value: "bolt", label: "VIP Flash" },
];

const extractBranchCurrencyDetails = (source = {}) => ({
    country: String(source?.countryname || source?.country || "").trim(),
    currencyid:
        source?.currencyid != null && source?.currencyid !== "" && Number.isFinite(Number(source.currencyid))
            ? Number(source.currencyid)
            : null,
    currency: String(source?.currency || "").trim().toUpperCase(),
    currencysymbol: String(source?.currencysymbol || "").trim(),
    currencyposition: String(source?.currencyposition || "").trim(),
    decimal:
        source?.decimal != null && source?.decimal !== "" && Number.isFinite(Number(source.decimal))
            ? Number(source.decimal)
            : 2,
    thousandseparator: source?.thousandseparator ?? ",",
    decimalseparator: source?.decimalseparator ?? ".",
});

export const createInitialPlanFormState = () => ({
    businessid: "",
    planLevel: "business",
    country: "",
    currencyid: null,
    currency: "",
    currencysymbol: "",
    currencyposition: "",
    decimal: 2,
    thousandseparator: ",",
    decimalseparator: ".",
    planname: "",
    tagline: "",
    badgeText: "",
    badgeColor: "",
    icon: "crown",
    sortOrder: "",
    branchids: [],
    ordertypes: [],
    planType: "",
    billingCycle: "",
    durationDays: "",
    price: "",
    signupFee: "",
    taxIds: [],
    minSpend: "",
    minOrders: "",
    lookbackDays: "",
    tierRank: 1,
    benefits: {
        discountType: "percentage",
        discountValue: "",
        maxDiscountAmount: "",
        minOrderAmount: "",
        freeDelivery: false,
        freeDeliveryMinOrder: "",
        priorityReservation: false,
        allowCouponStacking: false,
        monthlyDiscountLimit: "",
    },
    itemAllowances: [],
    status: true,
    termsAndConditions: "",
});

export const buildCurrencyOptionKey = (currency = "", country = "") =>
    `${String(currency || "").trim().toUpperCase()}::${String(country || "").trim()}`;

export const getBusinessCurrencyOptions = (branches = []) => {
    const seen = new Map();
    branches.forEach((b) => {
        const details = extractBranchCurrencyDetails(b);
        if (!details.currency && !details.country) return;
        const key = buildCurrencyOptionKey(details.currency, details.country);
        if (!seen.has(key)) {
            seen.set(key, {
                key,
                ...details,
                label: `${details.currency}${details.currencysymbol ? ` (${details.currencysymbol})` : ""}${details.country ? ` - ${details.country}` : ""}`,
            });
        }
    });
    return Array.from(seen.values());
};

export const mapPlanToFormState = (plan, defaultBusinessId = "", branches = []) => {
    const businessid = plan.businessid ?? defaultBusinessId;
    const branchids = plan.branchids || [];
    const bizBranches = branches.filter((b) => Number(b.businessid) === Number(businessid));
    const matchedBranch =
        branchids.length > 0
            ? bizBranches.find((b) => Number(b.branchid) === Number(branchids[0]))
            : getBusinessCurrencyOptions(bizBranches).length === 1
                ? bizBranches[0]
                : bizBranches.find(
                    (b) =>
                        buildCurrencyOptionKey(b.currency, b.countryname) ===
                        buildCurrencyOptionKey(plan.currency, plan.country)
                ) || null;
    const currencyDetails = extractBranchCurrencyDetails({
        ...matchedBranch,
        country: plan.country || matchedBranch?.countryname || "",
        currencyid: plan.currencyid ?? matchedBranch?.currencyid ?? null,
        currency: plan.currency || matchedBranch?.currency || "",
        currencysymbol: plan.currencysymbol || matchedBranch?.currencysymbol || "",
        currencyposition: plan.currencyposition || matchedBranch?.currencyposition || "",
        decimal: plan.decimal ?? matchedBranch?.decimal ?? 2,
        thousandseparator: plan.thousandseparator ?? matchedBranch?.thousandseparator ?? ",",
        decimalseparator: plan.decimalseparator ?? matchedBranch?.decimalseparator ?? ".",
    });

    return {
        businessid,
        planLevel: branchids.length > 0 ? "branch" : "business",
        ...currencyDetails,
        planname: plan.planname || "",
        tagline: plan.tagline || "",
        badgeText: plan.badgeText || "",
        badgeColor: plan.badgeColor || "",
        icon: plan.icon || "crown",
        sortOrder: plan.sortOrder ?? "",
        branchids: plan.branchids || [],
        ordertypes: Array.isArray(plan.ordertypes) ? plan.ordertypes : [],
        planType: plan.planType || "paid",
        billingCycle: plan.billingCycle || "monthly",
        durationDays: plan.durationDays ?? "",
        price: plan.price ?? "",
        signupFee: plan.signupFee ?? "",
        taxIds: plan.taxIds || [],
        minSpend: plan.minSpend ?? "",
        minOrders: plan.minOrders ?? "",
        lookbackDays: plan.lookbackDays ?? "",
        tierRank: plan.tierRank ?? 1,
        benefits: {
            discountType: plan.benefits?.discountType === "fixed" ? "fixed" : "percentage",
            discountValue: plan.benefits?.discountValue ?? "",
            maxDiscountAmount: plan.benefits?.maxDiscountAmount ?? "",
            minOrderAmount: plan.benefits?.minOrderAmount ?? "",
            freeDelivery: Boolean(plan.benefits?.freeDelivery),
            freeDeliveryMinOrder: plan.benefits?.freeDeliveryMinOrder ?? "",
            priorityReservation: Boolean(plan.benefits?.priorityReservation),
            allowCouponStacking: Boolean(plan.benefits?.allowCouponStacking),
            monthlyDiscountLimit: plan.benefits?.monthlyDiscountLimit ?? "",
        },
        itemAllowances: Array.isArray(plan.itemAllowances) ? plan.itemAllowances : [],
        status: Boolean(plan.status),
        termsAndConditions: plan.termsAndConditions || "",
    };
};

export const validateMembershipPlanForm = (formData, translations, currencyOptions = []) => {
    if (!formData.planLevel || !formData.businessid || !String(formData.planname).trim() || !formData.planType) {
        return translations.fillrequiredfields ;
    }
    if (currencyOptions.length > 0 && (!formData.currency || !formData.country)) {
        return translations.selectcurrency ;
    }
    if (formData.planLevel === "branch" && formData.branchids.length === 0) {
        return translations.selectbranch ;
    }
    if (formData.planType === "paid" && (!formData.billingCycle || formData.price === "")) {
        return translations.fillrequiredfields ;
    }
    return "";
};

const toNumOrDefault = (val, fallback = 0) => (val === "" || val == null ? fallback : Number(val));

export const buildMembershipPlanPayload = (formData) => ({
    ...formData,
    planLevel: formData.planLevel || "business",
    ...extractBranchCurrencyDetails(formData),
    badgeText: String(formData.badgeText || "").trim() || "VIP",
    badgeColor: /^#[0-9a-fA-F]{6}$/.test(String(formData.badgeColor || "").trim())
        ? formData.badgeColor.trim()
        : "#0d9488",
    icon: String(formData.icon || "").trim() || "crown",
    sortOrder: toNumOrDefault(formData.sortOrder, 1),
    branchids: formData.planLevel === "branch" ? formData.branchids : [],
    billingCycle: formData.planType === "paid" ? (formData.billingCycle || "monthly") : "none",
    durationDays: formData.planType === "paid" ? toNumOrDefault(formData.durationDays, 30) : 0,
    price: formData.planType === "paid" ? toNumOrDefault(formData.price, 0) : 0,
    signupFee: formData.planType === "paid" ? toNumOrDefault(formData.signupFee, 0) : 0,
    minSpend: formData.planType === "tier_spend" ? toNumOrDefault(formData.minSpend, 0) : 0,
    minOrders: formData.planType === "tier_visits" ? toNumOrDefault(formData.minOrders, 0) : 0,
    lookbackDays: toNumOrDefault(formData.lookbackDays, 365),
    benefits: {
        ...formData.benefits,
        discountType: formData.benefits?.discountType === "fixed" ? "fixed" : "percentage",
        discountValue: toNumOrDefault(formData.benefits?.discountValue, 0),
        minOrderAmount: toNumOrDefault(formData.benefits?.minOrderAmount, 0),
        freeDeliveryMinOrder: toNumOrDefault(formData.benefits?.freeDeliveryMinOrder, 0),
        maxDiscountAmount:
            formData.benefits?.discountType === "fixed"
                ? 0
                : formData.benefits?.maxDiscountAmount === ""
                    ? null
                    : Number(formData.benefits.maxDiscountAmount),
        monthlyDiscountLimit: formData.benefits?.monthlyDiscountLimit === "" ? null : Number(formData.benefits.monthlyDiscountLimit),
    },
});

export const getFilteredBranchesForBusiness = (branches = [], businessid) =>
    branches.filter((b) => Number(b.businessid) === Number(businessid));

export const getFilteredItemsForBusiness = (items = [], businessid) =>
    items.filter(
        (item) =>
            !businessid ||
            !Array.isArray(item.branches) ||
            item.branches.length === 0 ||
            item.branches.some((b) => Number(b.businessid) === Number(businessid))
    );

export const buildMembershipTaxOptions = ({
    taxes = [],
    filteredBranches = [],
    allBranches = [],
    selectedBranchIds = [],
    selectedCountry = "",
    translations = {},
}) => {
    const cleanCountry = String(selectedCountry || "").trim().toLowerCase();
    if (!cleanCountry) return [];

    const fallbackBranch =
        filteredBranches.find((b) => selectedBranchIds.includes(Number(b.branchid))) ||
        filteredBranches.find((b) => String(b.countryname || "").trim().toLowerCase() === cleanCountry) ||
        filteredBranches[0] ||
        allBranches[0] ||
        null;

    return taxes
        .filter((tax) => String(tax.country || "").trim().toLowerCase() === cleanCountry)
        .map((tax) => {
            const currencyCode = tax.currency || fallbackBranch?.currency;
            const taxValue =
                tax.taxtype === "percentage"
                    ? `${tax.price ?? 0}%`
                    : `${currencyCode ? `${currencyCode} ` : ""}${formatCurrencyFromDetails(
                        tax.price ?? 0,
                        tax.currencysymbol ? tax : fallbackBranch
                    )}`;
            const computationLabel = tax.taxcomputation
                ? ` (${translations[tax.taxcomputation] || tax.taxcomputation})`
                : "";
            return {
                ...tax,
                taxid: Number(tax.taxid),
                label: `${tax.taxname} (${taxValue})${computationLabel}`,
            };
        });
};

export const getMembershipSelectOptions = (translations = {}) => ({
    planTypeOptions: [
        { value: "paid", label: translations.paidplan  },
        { value: "tier_spend", label: translations.tierspendplan  },
        { value: "tier_visits", label: translations.tiervisitsplan  },
    ],
    billingOptions: [
        { value: "monthly", label: translations.monthly  },
        { value: "quarterly", label: translations.quarterly  },
        { value: "yearly", label: translations.yearly  },
        { value: "lifetime", label: translations.lifetime  },
    ],
    allowancePeriodOptions: [
        { value: "daily", label: translations.daily  },
        { value: "weekly", label: translations.weekly  },
        { value: "monthly", label: translations.monthly  },
        { value: "per_visit", label: translations.pervisit  },
    ],
    discountTypeOptions: [
        { value: "percentage", label: translations.percentage  },
        { value: "fixed", label: translations.fixed  },
    ],
});

export const formatAllowancePeriod = (period, translations = {}) => {
    const map = {
        daily: translations.daily ,
        weekly: translations.weekly ,
        monthly: translations.monthly ,
        per_visit: translations.pervisit ,
    };
    const key = String(period || "monthly").trim().toLowerCase();
    return map[key] || String(period || "Monthly").replace(/_/g, " ");
};

export const applyPlanTypeChange = (prev, nextType) => ({
    ...prev,
    planType: nextType,
    billingCycle: nextType === "paid" ? (prev.billingCycle === "none" ? "" : prev.billingCycle) : "none",
    durationDays: nextType === "paid" ? prev.durationDays : "",
});

export const applyBillingCycleChange = (prev, nextCycle) => ({
    ...prev,
    billingCycle: nextCycle,
    durationDays: DEFAULT_DURATION_MAP[nextCycle] ?? 30,
});

export const appendAllowanceRow = (prev, filteredItems) => {
    const firstItem = filteredItems[0];
    if (!firstItem) return prev;
    return {
        ...prev,
        itemAllowances: [
            ...prev.itemAllowances,
            {
                itemid: Number(firstItem.itemid),
                itemname: firstItem.itemname,
                maxQtyPerPeriod: 1,
                period: "monthly",
            },
        ],
    };
};

export const patchAllowanceRow = (prev, idx, key, val, filteredItems) => {
    const next = [...prev.itemAllowances];
    const row = { ...next[idx], [key]: val };
    if (key === "itemid") {
        const matched = filteredItems.find((i) => Number(i.itemid) === Number(val));
        if (matched) row.itemname = matched.itemname;
    }
    next[idx] = row;
    return { ...prev, itemAllowances: next };
};

export const removeAllowanceRow = (prev, idx) => ({
    ...prev,
    itemAllowances: prev.itemAllowances.filter((_, i) => i !== idx),
});

const filterTaxIdsByCountry = (taxIds = [], taxes = [], country = "") => {
    const cleanCountry = String(country || "").trim().toLowerCase();
    if (!cleanCountry) return [];
    const allowedIds = new Set(
        taxes
            .filter((t) => String(t.country || "").trim().toLowerCase() === cleanCountry)
            .map((t) => Number(t.taxid))
    );
    return taxIds.filter((id) => allowedIds.has(Number(id)));
};

export const applyBusinessSelection = (prev, businessid, branches = [], taxes = []) => {
    const bizBranches = getFilteredBranchesForBusiness(branches, businessid);
    const currencyOpts = getBusinessCurrencyOptions(bizBranches);
    const autoCurrency = currencyOpts.length === 1 ? currencyOpts[0] : null;
    const details = extractBranchCurrencyDetails(autoCurrency || {});
    return {
        ...prev,
        businessid,
        branchids: [],
        ...details,
        taxIds: filterTaxIdsByCountry(prev.taxIds, taxes, details.country),
    };
};

export const applyCurrencySelection = (prev, currencyKey, currencyOptions = [], filteredBranches = [], taxes = []) => {
    const matched = currencyOptions.find((opt) => opt.key === currencyKey);
    if (!matched) return prev;
    const details = extractBranchCurrencyDetails(matched);
    const matchingBranchIds = new Set(
        filteredBranches
            .filter((b) => buildCurrencyOptionKey(b.currency, b.countryname) === matched.key)
            .map((b) => Number(b.branchid))
    );
    return {
        ...prev,
        ...details,
        branchids: prev.branchids.filter((id) => matchingBranchIds.has(Number(id))),
        taxIds: filterTaxIdsByCountry(prev.taxIds, taxes, details.country),
    };
};

export const applyBranchSelection = (prev, nextBranchIds = [], filteredBranches = [], taxes = []) => {
    const cleanIds = nextBranchIds.map(Number);
    if (cleanIds.length === 0) {
        return { ...prev, branchids: [] };
    }
    const firstBranch = filteredBranches.find((b) => Number(b.branchid) === cleanIds[0]);
    if (!firstBranch) {
        return { ...prev, branchids: cleanIds };
    }
    const targetKey = buildCurrencyOptionKey(firstBranch.currency, firstBranch.countryname);
    const sameCountryIds = cleanIds.filter((id) => {
        const branch = filteredBranches.find((b) => Number(b.branchid) === id);
        return branch && buildCurrencyOptionKey(branch.currency, branch.countryname) === targetKey;
    });
    const details = extractBranchCurrencyDetails(firstBranch);
    return {
        ...prev,
        branchids: sameCountryIds,
        ...details,
        taxIds: filterTaxIdsByCountry(prev.taxIds, taxes, details.country),
    };
};

export const resolvePlanCurrencyDetails = (plan = {}, branches = [], fallbackCurrencySymbol = "$") => {
    const bizBranches = (branches || []).filter(
        (b) => plan?.businessid == null || Number(b.businessid) === Number(plan.businessid)
    );
    const planBranchIds = Array.isArray(plan?.branchids) ? plan.branchids.map(Number) : [];
    const matchedBranch =
        planBranchIds.length > 0
            ? bizBranches.find((b) => Number(b.branchid) === planBranchIds[0])
            : bizBranches.find(
                  (b) =>
                      plan?.currency &&
                      buildCurrencyOptionKey(b.currency, b.countryname) ===
                          buildCurrencyOptionKey(plan.currency, plan.country)
              ) ||
              bizBranches.find(
                  (b) => plan?.currencysymbol && String(b.currencysymbol || "").trim() === String(plan.currencysymbol).trim()
              ) ||
              (bizBranches.length === 1 ? bizBranches[0] : null);

    return {
        currency: plan?.currency || matchedBranch?.currency || "",
        currencysymbol: plan?.currencysymbol || matchedBranch?.currencysymbol || fallbackCurrencySymbol || "$",
        currencyposition:
            plan?.currencyposition !== undefined && plan?.currencyposition !== ""
                ? plan.currencyposition
                : matchedBranch?.currencyposition || "",
        decimal:
            plan?.decimal !== undefined && plan?.decimal !== "" && Number.isFinite(Number(plan.decimal))
                ? Number(plan.decimal)
                : Number.isFinite(Number(matchedBranch?.decimal))
                  ? Number(matchedBranch.decimal)
                  : 2,
        thousandseparator: plan?.thousandseparator ?? matchedBranch?.thousandseparator ?? ",",
        decimalseparator: plan?.decimalseparator ?? matchedBranch?.decimalseparator ?? ".",
    };
};

export const formatPlanMoney = (amount, plan = {}, branches = [], fallbackCurrencySymbol = "$", overrides = {}) => {
    const details = {
        ...resolvePlanCurrencyDetails(plan, branches, fallbackCurrencySymbol),
        ...overrides,
    };
    return formatCurrencyFromDetails(amount, details);
};
