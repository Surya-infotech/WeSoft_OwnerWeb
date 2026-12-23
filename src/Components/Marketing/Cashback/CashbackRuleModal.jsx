import { useCallback, useEffect, useMemo, useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import CircularProgress from "@mui/material/CircularProgress";
import CustomSwitch from "../../../Pages/Custom/CustomSwitch";
import WarningModal from "../../../Pages/Custom/WarningModal";
import SearchInput from "../../../Pages/Custom/SearchInput";
import Dropdown from "../../Dropdown/Dropdown";
import MultiDropdown from "../../Dropdown/MultiDropdown";
import { useLanguage } from "../../../Context/useLanguage";

const DAY_LABELS = [
    { id: 0, key: "sun" },
    { id: 1, key: "mon" },
    { id: 2, key: "tue" },
    { id: 3, key: "wed" },
    { id: 4, key: "thu" },
    { id: 5, key: "fri" },
    { id: 6, key: "sat" },
];

const parseYmdToDate = (ymd) => {
    const str = String(ymd || "").trim().slice(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(date.getTime()) ? null : date;
};

const formatDateToYmd = (date) => {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
};

const EMPTY_RULE = {
    title: "",
    status: true,
    level: "business",
    branchids: [],
    rewardType: "percentage",
    rewardValue: 5,
    maxCashbackPerOrder: 20,
    minOrderAmount: 0,
    currencyConfigs: [],
    firstOrderOnly: false,
    maxUsesPerCustomer: 0,
    validFromUtc: "",
    validUntilUtc: "",
    happyHours: {
        enabled: false,
        days: [],
        startTime: "14:00",
        endTime: "17:00",
    },
    cashbackExpiryDays: 90,
    priority: 100,
};

const CashbackRuleModal = ({
    open,
    rule = null,
    selectedBusinessId,
    branches = [],
    hasMultipleCurrencies = false,
    availableCurrencies = [],
    ownerId,
    token,
    backendUrl,
    onClose,
    onSuccess,
    onWarning,
    onUnauthorized,
}) => {
    const { translations } = useLanguage();
    const editingRuleId = rule ? (rule.ruleId || rule._id) : null;

    const [form, setForm] = useState(EMPTY_RULE);
    const [currencySearch, setCurrencySearch] = useState("");
    const [expandedCurrencies, setExpandedCurrencies] = useState(() => new Set());
    const [saving, setSaving] = useState(false);
    const [localWarning, setLocalWarning] = useState("");

    const showWarningError = useCallback((msg) => {
        const cleanMsg = msg || translations.servererror;
        if (typeof onWarning === "function") {
            onWarning(cleanMsg);
        } else {
            setLocalWarning(cleanMsg);
        }
    }, [onWarning, translations.servererror]);

    const buildNormalizedCurrencyConfigs = useCallback((existingConfigs = [], fallbackRule = {}) => {
        const list = Array.isArray(availableCurrencies) ? availableCurrencies : [];
        const existingMap = new Map(
            (Array.isArray(existingConfigs) ? existingConfigs : []).map((c) => [
                String(c.currency || "").trim().toUpperCase(),
                c,
            ])
        );
        return list.map((currObj) => {
            const code = String(currObj.currency || "").trim().toUpperCase();
            const found = existingMap.get(code);
            return {
                currencyid: currObj.currencyid ?? found?.currencyid ?? null,
                currency: code,
                currencysymbol: currObj.currencysymbol ?? found?.currencysymbol ?? "",
                currencyposition: currObj.currencyposition ?? found?.currencyposition ?? "left",
                decimal: currObj.decimal ?? found?.decimal ?? 2,
                thousandseparator: currObj.thousandseparator ?? found?.thousandseparator ?? ",",
                decimalseparator: currObj.decimalseparator ?? found?.decimalseparator ?? ".",
                rewardValue: found?.rewardValue ?? (fallbackRule.rewardType === "fixed" ? (fallbackRule.rewardValue ?? 5) : 0),
                maxCashbackPerOrder: found?.maxCashbackPerOrder ?? fallbackRule.maxCashbackPerOrder ?? 0,
                minOrderAmount: found?.minOrderAmount ?? fallbackRule.minOrderAmount ?? 0,
            };
        });
    }, [availableCurrencies]);

    useEffect(() => {
        if (!open) return;
        if (rule) {
            setForm({
                title: rule.title || "",
                status: rule.status !== false,
                level: rule.level === "branch" ? "branch" : "business",
                branchids: Array.isArray(rule.branchids) ? rule.branchids : [],
                rewardType: rule.rewardType === "fixed" ? "fixed" : "percentage",
                rewardValue: rule.rewardValue ?? 5,
                maxCashbackPerOrder: rule.maxCashbackPerOrder ?? 0,
                minOrderAmount: rule.minOrderAmount ?? 0,
                currencyConfigs: buildNormalizedCurrencyConfigs(rule.currencyConfigs, rule),
                firstOrderOnly: Boolean(rule.firstOrderOnly),
                maxUsesPerCustomer: rule.maxUsesPerCustomer ?? 0,
                validFromUtc: rule.validFromUtc ? String(rule.validFromUtc).slice(0, 10) : "",
                validUntilUtc: rule.validUntilUtc ? String(rule.validUntilUtc).slice(0, 10) : "",
                happyHours: {
                    enabled: Boolean(rule.happyHours?.enabled),
                    days: Array.isArray(rule.happyHours?.days) ? rule.happyHours.days : [],
                    startTime: rule.happyHours?.startTime || "14:00",
                    endTime: rule.happyHours?.endTime || "17:00",
                },
                cashbackExpiryDays: rule.cashbackExpiryDays ?? 90,
                priority: rule.priority ?? 100,
            });
        } else {
            setForm({
                ...EMPTY_RULE,
                currencyConfigs: buildNormalizedCurrencyConfigs([], EMPTY_RULE),
            });
        }
        setCurrencySearch("");
        setExpandedCurrencies(new Set());
        setLocalWarning("");
    }, [open, rule, buildNormalizedCurrencyConfigs]);

    const toggleExpandCurrency = (code) => {
        const cleanCode = String(code || "").toUpperCase();
        setExpandedCurrencies((prev) => {
            const next = new Set(prev);
            if (next.has(cleanCode)) next.delete(cleanCode);
            else next.add(cleanCode);
            return next;
        });
    };

    const updateCurrencyConfigField = (code, field, value) => {
        const cleanCode = String(code || "").toUpperCase();
        setForm((prev) => {
            const existing = Array.isArray(prev.currencyConfigs) ? prev.currencyConfigs : [];
            const exists = existing.some((c) => String(c.currency || "").toUpperCase() === cleanCode);
            const nextConfigs = exists
                ? existing.map((c) =>
                    String(c.currency || "").toUpperCase() === cleanCode ? { ...c, [field]: value } : c
                )
                : [
                    ...existing,
                    {
                        currency: cleanCode,
                        rewardValue: prev.rewardType === "fixed" ? prev.rewardValue ?? 5 : 0,
                        maxCashbackPerOrder: prev.maxCashbackPerOrder ?? 0,
                        minOrderAmount: prev.minOrderAmount ?? 0,
                        [field]: value,
                    },
                ];
            return { ...prev, currencyConfigs: nextConfigs };
        });
    };

    const getCurrencyConfigEntry = (currObj) => {
        const code = String(currObj?.currency || "").toUpperCase();
        const found = (form.currencyConfigs || []).find(
            (c) => String(c.currency || "").toUpperCase() === code
        );
        return (
            found || {
                currency: code,
                rewardValue: form.rewardType === "fixed" ? (form.rewardValue ?? 5) : 0,
                maxCashbackPerOrder: form.maxCashbackPerOrder ?? 0,
                minOrderAmount: form.minOrderAmount ?? 0,
            }
        );
    };

    const businessBranches = useMemo(() => {
        const list = Array.isArray(branches) ? branches : [];
        if (!selectedBusinessId) return list;
        return list.filter((b) => Number(b?.businessid) === Number(selectedBusinessId));
    }, [branches, selectedBusinessId]);

    const scopedAvailableCurrencies = useMemo(() => {
        const fallbackList = Array.isArray(availableCurrencies) ? availableCurrencies : [];
        if (form.level !== "branch") {
            if (fallbackList.length > 0) return fallbackList;
            const seen = new Set();
            const out = [];
            for (const br of businessBranches) {
                const code = String(br?.currency || "").trim().toUpperCase();
                if (!code || seen.has(code)) continue;
                seen.add(code);
                out.push({
                    currencyid: br?.currencyid ?? null,
                    currency: code,
                    currencysymbol: br?.currencysymbol || code,
                    currencyposition: br?.currencyposition || "left",
                    decimal: br?.decimal ?? 2,
                    thousandseparator: br?.thousandseparator || ",",
                    decimalseparator: br?.decimalseparator || ".",
                });
            }
            return out;
        }
        const selectedIds = new Set((Array.isArray(form.branchids) ? form.branchids : []).map(Number));
        if (selectedIds.size === 0) return [];
        const seen = new Set();
        const out = [];
        for (const br of businessBranches) {
            if (!selectedIds.has(Number(br?.branchid))) continue;
            const code = String(br?.currency || "").trim().toUpperCase();
            if (!code || seen.has(code)) continue;
            seen.add(code);
            const matched = fallbackList.find((c) => String(c?.currency || "").trim().toUpperCase() === code);
            out.push(matched || {
                currencyid: br?.currencyid ?? null,
                currency: code,
                currencysymbol: br?.currencysymbol || code,
                currencyposition: br?.currencyposition || "left",
                decimal: br?.decimal ?? 2,
                thousandseparator: br?.thousandseparator || ",",
                decimalseparator: br?.decimalseparator || ".",
            });
        }
        return out;
    }, [form.level, form.branchids, businessBranches, availableCurrencies]);

    const effectiveMultiCurrency =
        scopedAvailableCurrencies.length > 1 &&
        (form.level === "branch" || hasMultipleCurrencies || scopedAvailableCurrencies.length > 1);
    const singleScopedCurrency = scopedAvailableCurrencies.length === 1 ? scopedAvailableCurrencies[0] : null;
    const singleCurrencyCode = singleScopedCurrency ? String(singleScopedCurrency.currency || "").toUpperCase() : "";
    const singleCurrencySym = singleScopedCurrency?.currencysymbol || singleCurrencyCode;
    const singleCurrencyEntry = singleScopedCurrency ? getCurrencyConfigEntry(singleScopedCurrency) : null;

    const filteredCurrencies = useMemo(() => {
        const q = currencySearch.trim().toLowerCase();
        if (!q) return scopedAvailableCurrencies;
        return scopedAvailableCurrencies.filter(
            (c) =>
                String(c.currency || "").toLowerCase().includes(q) ||
                String(c.currencysymbol || "").toLowerCase().includes(q)
        );
    }, [scopedAvailableCurrencies, currencySearch]);

    const toggleHappyDay = (dayId) => {
        setForm((prev) => {
            const days = Array.isArray(prev.happyHours?.days) ? prev.happyHours.days : [];
            const exists = days.includes(dayId);
            return {
                ...prev,
                happyHours: {
                    ...prev.happyHours,
                    days: exists ? days.filter((d) => d !== dayId) : [...days, dayId],
                },
            };
        });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.title.trim()) {
            showWarningError(translations.entertitle);
            return;
        }
        if (form.level === "branch" && (!Array.isArray(form.branchids) || form.branchids.length === 0)) {
            showWarningError(translations.selectbranches);
            return;
        }

        const isMultiCurrencyFixed = effectiveMultiCurrency && form.rewardType === "fixed";
        const normalizedCurrencyConfigs = scopedAvailableCurrencies.length > 0
            ? scopedAvailableCurrencies.map((c) => {
                const entry = getCurrencyConfigEntry(c);
                return {
                    currencyid: c.currencyid ?? entry.currencyid ?? null,
                    currency: String(c.currency || "").toUpperCase(),
                    currencysymbol: c.currencysymbol ?? entry.currencysymbol ?? "",
                    currencyposition: c.currencyposition ?? entry.currencyposition ?? "left",
                    decimal: c.decimal ?? entry.decimal ?? 2,
                    thousandseparator: c.thousandseparator ?? entry.thousandseparator ?? ",",
                    decimalseparator: c.decimalseparator ?? entry.decimalseparator ?? ".",
                    rewardValue: form.rewardType === "fixed" ? Math.max(0, Number(entry.rewardValue || 0)) : 0,
                    maxCashbackPerOrder: form.rewardType === "fixed" ? 0 : Math.max(0, Number(entry.maxCashbackPerOrder || 0)),
                    minOrderAmount: Math.max(0, Number(entry.minOrderAmount || 0)),
                };
            })
            : [];

        let rv = singleCurrencyEntry && form.rewardType === "fixed"
            ? Number(singleCurrencyEntry.rewardValue)
            : Number(form.rewardValue);
        const topMaxCap = form.rewardType === "fixed"
            ? 0
            : (singleCurrencyEntry
                ? Number(singleCurrencyEntry.maxCashbackPerOrder || 0)
                : Number(form.maxCashbackPerOrder || 0));
        const topMinOrder = singleCurrencyEntry
            ? Number(singleCurrencyEntry.minOrderAmount || 0)
            : Number(form.minOrderAmount || 0);

        if (isMultiCurrencyFixed) {
            const invalidCodes = normalizedCurrencyConfigs
                .filter((c) => !Number.isFinite(c.rewardValue) || c.rewardValue <= 0)
                .map((c) => c.currency);
            if (invalidCodes.length > 0 || normalizedCurrencyConfigs.length === 0) {
                if (invalidCodes.length > 0) {
                    setCurrencySearch("");
                    setExpandedCurrencies(new Set(invalidCodes));
                }
                showWarningError(translations.gcinvalidamount);
                return;
            }
            rv = normalizedCurrencyConfigs[0].rewardValue;
        } else {
            if (!Number.isFinite(rv) || rv <= 0) {
                showWarningError(translations.gcinvalidamount);
                return;
            }
            if (form.rewardType === "percentage" && rv > 100) {
                showWarningError(translations.cberrorpercentover100);
                return;
            }
        }

        setSaving(true);
        try {
            const url = editingRuleId
                ? `${backendUrl}/Owner/Marketing/CashbackRules/${ownerId}/${editingRuleId}`
                : `${backendUrl}/Owner/Marketing/CashbackRules/${ownerId}`;

            const res = await fetch(url, {
                method: editingRuleId ? "PUT" : "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify({
                    ...form,
                    businessId: Number(selectedBusinessId),
                    rewardValue: rv,
                    maxCashbackPerOrder: topMaxCap,
                    minOrderAmount: topMinOrder,
                    currencyConfigs: normalizedCurrencyConfigs,
                    maxUsesPerCustomer: Number(form.maxUsesPerCustomer || 0),
                    cashbackExpiryDays: Number(form.cashbackExpiryDays || 0),
                    priority: Number(form.priority || 0),
                    validFromUtc: form.validFromUtc || null,
                    validUntilUtc: form.validUntilUtc || null,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (onUnauthorized && onUnauthorized(data)) return;
            if (!res.ok) {
                showWarningError(data.message || translations.servererror);
                return;
            }
            onSuccess?.(data.message || translations.savedsuccessfully);
            onClose?.();
        } catch {
            showWarningError(translations.servererror);
        } finally {
            setSaving(false);
        }
    };

    if (!open) return null;

    return (
        <>
            <div
                className="modal fade show mw-modal"
                tabIndex="-1"
                role="dialog"
                aria-modal="true"
                onClick={() => !saving && onClose?.()}
            >
                <div className="modal-dialog modal-dialog-centered modal-lg modal-lg-wide" onClick={(e) => e.stopPropagation()}>
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title">
                                {editingRuleId ? translations.cbeditrule : translations.cbaddrule}
                            </h5>
                            <button
                                type="button"
                                className="btn-close closebtn"
                                onClick={() => onClose?.()}
                                disabled={saving}
                                aria-label={translations.close}
                            />
                        </div>
                        <form onSubmit={handleSave} noValidate>
                            <div className="modal-body mw-modal-body">
                                <div className="mw-sections-stack">
                                    <div className="mw-switch-row">
                                        <div className="switch-text">
                                            <strong>{translations.status}</strong>
                                            <span>{translations.cbruleactivehint}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={form.status}
                                            onChange={(e) => setForm((p) => ({ ...p, status: e.target.checked }))}
                                        />
                                    </div>

                                    <div className="mw-form-grid mw-form-grid-2">
                                        <div className="mw-field">
                                            <label>{translations.title}</label>
                                            <input
                                                type="text"
                                                value={form.title}
                                                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                                                placeholder={translations.loyaltycatalogtitleplaceholder}
                                                required
                                            />
                                        </div>
                                        <div className="mw-field">
                                            <label>{translations.priority}</label>
                                            <input
                                                type="number"
                                                value={form.priority}
                                                onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                                                placeholder="100"
                                            />
                                        </div>
                                    </div>

                                    <div className="mw-form-grid mw-form-grid-2">
                                        <div className="mw-field">
                                            <label>{translations.scope}</label>
                                            <Dropdown
                                                options={[
                                                    { label: translations.allbranchesbusiness, value: "business" },
                                                    { label: translations.selectedbranches, value: "branch" },
                                                ]}
                                                selectedValue={form.level}
                                                onValueChange={(val) => setForm((p) => ({ ...p, level: val || "business" }))}
                                                labelKey="label"
                                                valueKey="value"
                                                showSearch={false}
                                            />
                                        </div>
                                        {form.level === "branch" && (
                                            <div className="mw-field">
                                                <label>{translations.selectbranches}</label>
                                                <MultiDropdown
                                                    options={businessBranches}
                                                    selectedValue={form.branchids.map((id) => businessBranches.find((b) => Number(b.branchid) === Number(id))).filter(Boolean)}
                                                    onValueChange={(items) =>
                                                        setForm((p) => ({ ...p, branchids: (items || []).map((b) => Number(b.branchid)) }))
                                                    }
                                                    labelKey="branchname"
                                                    valueKey="branchid"
                                                    placeholder={translations.selectbranches}
                                                />
                                            </div>
                                        )}
                                    </div>

                                    <div className="mw-form-grid">
                                        <div className="mw-field">
                                            <label>{translations.cbrewardtype}</label>
                                            <Dropdown
                                                options={[
                                                    { label: translations.percentage, value: "percentage" },
                                                    { label: translations.fixedamount, value: "fixed" },
                                                ]}
                                                selectedValue={form.rewardType}
                                                onValueChange={(val) => {
                                                    const nextType = val || "percentage";
                                                    setForm((p) => {
                                                        const fallbackFixed = Number(p.rewardValue) > 0 ? Number(p.rewardValue) : 5;
                                                        const nextConfigs = nextType === "fixed" && Array.isArray(p.currencyConfigs)
                                                            ? p.currencyConfigs.map((cfg) => ({
                                                                ...cfg,
                                                                rewardValue: Number(cfg.rewardValue) > 0 ? cfg.rewardValue : fallbackFixed,
                                                            }))
                                                            : p.currencyConfigs;
                                                        return { ...p, rewardType: nextType, currencyConfigs: nextConfigs };
                                                    });
                                                }}
                                                labelKey="label"
                                                valueKey="value"
                                                showSearch={false}
                                            />
                                        </div>
                                        {(!effectiveMultiCurrency || form.rewardType === "percentage") && (
                                            <div className="mw-field">
                                                <label>
                                                    {translations.cbrewardvalue}
                                                    {form.rewardType === "percentage" ? " (%)" : (singleCurrencySym ? ` (${singleCurrencySym})` : "")}
                                                </label>
                                                <input
                                                    type="number"
                                                    min="0.01"
                                                    step="0.01"
                                                    value={
                                                        singleCurrencyEntry && form.rewardType === "fixed"
                                                            ? singleCurrencyEntry.rewardValue
                                                            : form.rewardValue
                                                    }
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        setForm((p) => ({ ...p, rewardValue: val }));
                                                        if (singleCurrencyCode && form.rewardType === "fixed") {
                                                            updateCurrencyConfigField(singleCurrencyCode, "rewardValue", val);
                                                        }
                                                    }}
                                                    placeholder={translations.enteramount}
                                                    required
                                                />
                                            </div>
                                        )}
                                        <div className="mw-field">
                                            <label>{translations.loyaltyexpirydays}</label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="1"
                                                value={form.cashbackExpiryDays}
                                                onChange={(e) => setForm((p) => ({ ...p, cashbackExpiryDays: e.target.value }))}
                                                placeholder={translations.loyaltyexpirydaysplaceholder}
                                            />
                                        </div>
                                    </div>

                                    {!effectiveMultiCurrency && (form.level !== "branch" || scopedAvailableCurrencies.length === 1) && (
                                        <div className={`mw-form-grid ${form.rewardType === "fixed" ? "" : "mw-form-grid-2"}`.trim()}>
                                            {form.rewardType !== "fixed" && (
                                                <div className="mw-field">
                                                    <label>
                                                        {translations.cbmaxcap}{singleCurrencySym ? ` (${singleCurrencySym})` : ""}
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={singleCurrencyEntry ? singleCurrencyEntry.maxCashbackPerOrder : form.maxCashbackPerOrder}
                                                        onChange={(e) => {
                                                            const val = e.target.value;
                                                            setForm((p) => ({ ...p, maxCashbackPerOrder: val }));
                                                            if (singleCurrencyCode) {
                                                                updateCurrencyConfigField(singleCurrencyCode, "maxCashbackPerOrder", val);
                                                            }
                                                        }}
                                                        placeholder="0"
                                                    />
                                                </div>
                                            )}
                                            <div className="mw-field">
                                                <label>
                                                    {translations.cbminorder}{singleCurrencySym ? ` (${singleCurrencySym})` : ""}
                                                </label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    value={singleCurrencyEntry ? singleCurrencyEntry.minOrderAmount : form.minOrderAmount}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        setForm((p) => ({ ...p, minOrderAmount: val }));
                                                        if (singleCurrencyCode) {
                                                            updateCurrencyConfigField(singleCurrencyCode, "minOrderAmount", val);
                                                        }
                                                    }}
                                                    placeholder="0"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {effectiveMultiCurrency && (
                                        <div className="mw-sections-stack">
                                            <div className="mw-currency-toolbar">
                                                <SearchInput
                                                    placeholder={translations.searchPlaceholder}
                                                    value={currencySearch}
                                                    onChange={(e) => setCurrencySearch(e.target.value)}
                                                />
                                                <span className="mw-currency-count">
                                                    {filteredCurrencies.length} / {scopedAvailableCurrencies.length}
                                                </span>
                                            </div>
                                            <div className="mw-currency-list">
                                                {filteredCurrencies.length === 0 ? (
                                                    <div className="mw-currency-empty">{translations.norecordsfound}</div>
                                                ) : (
                                                    filteredCurrencies.map((currObj) => {
                                                        const code = String(currObj.currency || "").toUpperCase();
                                                        const sym = currObj.currencysymbol || code;
                                                        const cfg = getCurrencyConfigEntry(currObj);
                                                        const isExpanded = expandedCurrencies.has(code);
                                                        return (
                                                            <div
                                                                key={code}
                                                                className={`mw-currency-card ${isExpanded ? "is-expanded" : ""}`}
                                                            >
                                                                <div
                                                                    className="mw-currency-head is-clickable"
                                                                    onClick={() => toggleExpandCurrency(code)}
                                                                    role="button"
                                                                    tabIndex={0}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === "Enter" || e.key === " ") {
                                                                            e.preventDefault();
                                                                            toggleExpandCurrency(code);
                                                                        }
                                                                    }}
                                                                >
                                                                    <div className="mw-currency-title">
                                                                        <span className="mw-currency-pill">{code} ({sym})</span>
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        className="mw-currency-expand-btn"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            toggleExpandCurrency(code);
                                                                        }}
                                                                        aria-expanded={isExpanded}
                                                                        aria-label={code}
                                                                    >
                                                                        {isExpanded ? (
                                                                            <KeyboardArrowUpIcon fontSize="small" />
                                                                        ) : (
                                                                            <KeyboardArrowDownIcon fontSize="small" />
                                                                        )}
                                                                    </button>
                                                                </div>
                                                                {isExpanded && (
                                                                    <div className="mw-form-grid mw-form-grid-2">
                                                                        {form.rewardType === "fixed" && (
                                                                            <div className="mw-field">
                                                                                <label>{translations.cbrewardvalue} ({sym})</label>
                                                                                <input
                                                                                    type="number"
                                                                                    min="0.01"
                                                                                    step="0.01"
                                                                                    value={cfg.rewardValue}
                                                                                    onChange={(e) => updateCurrencyConfigField(code, "rewardValue", e.target.value)}
                                                                                    placeholder={translations.enteramount}
                                                                                />
                                                                            </div>
                                                                        )}
                                                                        {form.rewardType !== "fixed" && (
                                                                            <div className="mw-field">
                                                                                <label>{translations.cbmaxcap} ({sym})</label>
                                                                                <input
                                                                                    type="number"
                                                                                    min="0"
                                                                                    step="0.01"
                                                                                    value={cfg.maxCashbackPerOrder}
                                                                                    onChange={(e) => updateCurrencyConfigField(code, "maxCashbackPerOrder", e.target.value)}
                                                                                    placeholder="0"
                                                                                />
                                                                            </div>
                                                                        )}
                                                                        <div className="mw-field">
                                                                            <label>{translations.cbminorder} ({sym})</label>
                                                                            <input
                                                                                type="number"
                                                                                min="0"
                                                                                step="0.01"
                                                                                value={cfg.minOrderAmount}
                                                                                onChange={(e) => updateCurrencyConfigField(code, "minOrderAmount", e.target.value)}
                                                                                placeholder="0"
                                                                            />
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    <div className="mw-form-grid">
                                        <div className="mw-field">
                                            <label>{translations.cbmaxusescustomer}</label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="1"
                                                value={form.maxUsesPerCustomer}
                                                onChange={(e) => setForm((p) => ({ ...p, maxUsesPerCustomer: e.target.value }))}
                                                placeholder="0"
                                            />
                                        </div>
                                        <div className="mw-field">
                                            <label htmlFor="cashbackValidFrom">{translations.validfrom}</label>
                                            <DatePicker
                                                id="cashbackValidFrom"
                                                selected={parseYmdToDate(form.validFromUtc)}
                                                onChange={(date) =>
                                                    setForm((p) => ({
                                                        ...p,
                                                        validFromUtc: formatDateToYmd(date),
                                                    }))
                                                }
                                                dateFormat="dd/MM/yyyy"
                                                placeholderText={translations.selectdate}
                                                autoComplete="off"
                                                onKeyDown={(e) => e.preventDefault()}
                                                popperPlacement="bottom-start"
                                                popperClassName="mw-datepicker-popper"
                                                portalId="react-datepicker-portal"
                                                isClearable
                                            />
                                        </div>
                                        <div className="mw-field">
                                            <label htmlFor="cashbackValidUntil">{translations.validuntil}</label>
                                            <DatePicker
                                                id="cashbackValidUntil"
                                                selected={parseYmdToDate(form.validUntilUtc)}
                                                onChange={(date) =>
                                                    setForm((p) => ({
                                                        ...p,
                                                        validUntilUtc: formatDateToYmd(date),
                                                    }))
                                                }
                                                dateFormat="dd/MM/yyyy"
                                                placeholderText={translations.selectdate}
                                                minDate={parseYmdToDate(form.validFromUtc)}
                                                autoComplete="off"
                                                onKeyDown={(e) => e.preventDefault()}
                                                popperPlacement="bottom-start"
                                                popperClassName="mw-datepicker-popper"
                                                portalId="react-datepicker-portal"
                                                isClearable
                                            />
                                        </div>
                                    </div>

                                    <div className={`mw-card is-flush ${!form.happyHours.enabled ? "is-collapsed" : ""}`}>
                                        <div className="mw-card-head">
                                            <div>
                                                <h5>{translations.cbhappyhours}</h5>
                                            </div>
                                            <CustomSwitch
                                                checked={form.happyHours.enabled}
                                                onChange={(e) =>
                                                    setForm((p) => ({
                                                        ...p,
                                                        happyHours: { ...p.happyHours, enabled: e.target.checked },
                                                    }))
                                                }
                                            />
                                        </div>
                                        {form.happyHours.enabled && (
                                            <div className="mw-sections-stack">
                                                <div className="mw-chip-group">
                                                    {DAY_LABELS.map((d) => (
                                                        <button
                                                            key={d.id}
                                                            type="button"
                                                            className={`mw-chip ${form.happyHours.days.includes(d.id) ? "active" : ""}`}
                                                            onClick={() => toggleHappyDay(d.id)}
                                                        >
                                                            {translations[d.key]}
                                                        </button>
                                                    ))}
                                                </div>
                                                <div className="mw-form-grid">
                                                    <div className="mw-field">
                                                        <label>{translations.starttime}</label>
                                                        <input
                                                            type="time"
                                                            value={form.happyHours.startTime}
                                                            onChange={(e) =>
                                                                setForm((p) => ({
                                                                    ...p,
                                                                    happyHours: { ...p.happyHours, startTime: e.target.value },
                                                                }))
                                                            }
                                                        />
                                                    </div>
                                                    <div className="mw-field">
                                                        <label>{translations.endtime}</label>
                                                        <input
                                                            type="time"
                                                            value={form.happyHours.endTime}
                                                            onChange={(e) =>
                                                                setForm((p) => ({
                                                                    ...p,
                                                                    happyHours: { ...p.happyHours, endTime: e.target.value },
                                                                }))
                                                            }
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className="mw-switch-row">
                                        <div className="switch-text">
                                            <strong>{translations.cbfirstorderonly}</strong>
                                        </div>
                                        <CustomSwitch
                                            checked={form.firstOrderOnly}
                                            onChange={(e) => setForm((p) => ({ ...p, firstOrderOnly: e.target.checked }))}
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-secondary cancelbtn" onClick={() => onClose?.()} disabled={saving}>
                                    {translations.cancel}
                                </button>
                                <button type="submit" className="btn btn-success submit-btn" disabled={saving}>
                                    {saving ? <CircularProgress size={18} color="inherit" /> : translations.savechanges}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
            <div className="modal-backdrop fade show modal-backdrop-top" onClick={() => !saving && onClose?.()} />
            {localWarning ? <WarningModal message={localWarning} onClose={() => setLocalWarning("")} /> : null}
        </>
    );
};

export default CashbackRuleModal;
