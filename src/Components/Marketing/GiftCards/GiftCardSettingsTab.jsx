import { useMemo, useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import CircularProgress from "@mui/material/CircularProgress";
import CustomSwitch from "../../../Pages/Custom/CustomSwitch";
import SearchInput from "../../../Pages/Custom/SearchInput";
import { useLanguage } from "../../../Context/useLanguage";
import { formatCurrencyFromDetails } from "../../../utils/FormatCurrency";
import "../../../Scss/Marketing/GiftCards/getgiftcards.scss";

const GiftCardSettingsTab = ({
    setting,
    onChangeSetting,
    currencyDetails = {},
    hasMultipleCurrencies = false,
    availableCurrencies = [],
    canEditSetting = false,
    saving = false,
    onSave,
}) => {
    const { translations } = useLanguage();
    const [newPresetInput, setNewPresetInput] = useState("");
    const [currencyPresetInputs, setCurrencyPresetInputs] = useState({});
    const [currencySearch, setCurrencySearch] = useState("");
    const [expandedCurrencies, setExpandedCurrencies] = useState(() => new Set());

    const filteredCurrencies = useMemo(() => {
        const list = Array.isArray(availableCurrencies) ? availableCurrencies : [];
        const q = currencySearch.trim().toLowerCase();
        if (!q) return list;
        return list.filter((currObj) => {
            const code = String(currObj?.currency || "").toLowerCase();
            const sym = String(currObj?.currencysymbol || "").toLowerCase();
            return code.includes(q) || sym.includes(q);
        });
    }, [availableCurrencies, currencySearch]);

    const toggleExpandCurrency = (code) => {
        const normalized = String(code || "").toUpperCase();
        if (!normalized) return;
        setExpandedCurrencies((prev) => {
            const next = new Set(prev);
            if (next.has(normalized)) next.delete(normalized);
            else next.add(normalized);
            return next;
        });
    };

    if (!setting) return null;

    const fmt = (val) => formatCurrencyFromDetails(val || 0, currencyDetails);
    const updateField = (field, val) => {
        onChangeSetting((prev) => ({ ...prev, [field]: val }));
    };

    const handleAddPreset = () => {
        const val = Number(newPresetInput);
        if (!Number.isFinite(val) || val <= 0) return;
        const current = Array.isArray(setting.presetAmounts) ? setting.presetAmounts : [];
        if (!current.includes(val)) {
            updateField("presetAmounts", [...current, val].sort((a, b) => a - b));
        }
        setNewPresetInput("");
    };

    const handleRemovePreset = (amt) => {
        const current = Array.isArray(setting.presetAmounts) ? setting.presetAmounts : [];
        updateField("presetAmounts", current.filter((n) => Number(n) !== Number(amt)));
    };

    const getCurrencyConfigEntry = (currObj) => {
        const code = String(currObj?.currency || "").trim().toUpperCase();
        const existingList = Array.isArray(setting?.currencyConfigs) ? setting.currencyConfigs : [];
        const match = existingList.find((c) => String(c?.currency || "").trim().toUpperCase() === code);
        return {
            currencyid: currObj?.currencyid ?? match?.currencyid ?? null,
            currency: code,
            currencysymbol: currObj?.currencysymbol ?? match?.currencysymbol ?? "",
            currencyposition: currObj?.currencyposition ?? match?.currencyposition ?? "left",
            decimal: currObj?.decimal ?? match?.decimal ?? 2,
            thousandseparator: currObj?.thousandseparator ?? match?.thousandseparator ?? ",",
            decimalseparator: currObj?.decimalseparator ?? match?.decimalseparator ?? ".",
            presetAmounts: Array.isArray(match?.presetAmounts) && match.presetAmounts.length > 0
                ? match.presetAmounts
                : (Array.isArray(setting?.presetAmounts) && setting.presetAmounts.length > 0 ? setting.presetAmounts : [25, 50, 100, 200]),
            minCustomAmount: match?.minCustomAmount ?? setting?.minCustomAmount ?? 10,
            maxCustomAmount: match?.maxCustomAmount ?? setting?.maxCustomAmount ?? 1000,
        };
    };

    const updateCurrencyConfigField = (currObj, field, value) => {
        const code = String(currObj?.currency || "").trim().toUpperCase();
        if (!code) return;
        const currMeta = {
            currencyid: currObj?.currencyid ?? null,
            currency: code,
            currencysymbol: currObj?.currencysymbol ?? "",
            currencyposition: currObj?.currencyposition ?? "left",
            decimal: currObj?.decimal ?? 2,
            thousandseparator: currObj?.thousandseparator ?? ",",
            decimalseparator: currObj?.decimalseparator ?? ".",
        };
        onChangeSetting((prev) => {
            const list = Array.isArray(prev?.currencyConfigs) ? [...prev.currencyConfigs] : [];
            const idx = list.findIndex((c) => String(c?.currency || "").trim().toUpperCase() === code);
            const currentEntry = idx >= 0
                ? list[idx]
                : {
                    ...currMeta,
                    presetAmounts: Array.isArray(prev?.presetAmounts) && prev.presetAmounts.length > 0 ? prev.presetAmounts : [25, 50, 100, 200],
                    minCustomAmount: prev?.minCustomAmount ?? 10,
                    maxCustomAmount: prev?.maxCustomAmount ?? 1000,
                };
            const updated = { ...currMeta, ...currentEntry, currency: code, [field]: value };
            if (idx >= 0) list[idx] = updated;
            else list.push(updated);
            return { ...prev, currencyConfigs: list };
        });
    };

    const handleAddCurrencyPreset = (currObj) => {
        const code = String(currObj?.currency || "").trim().toUpperCase();
        const val = Number(currencyPresetInputs[code]);
        if (!Number.isFinite(val) || val <= 0) return;
        const entry = getCurrencyConfigEntry(currObj);
        if (!entry.presetAmounts.some((n) => Number(n) === val)) {
            updateCurrencyConfigField(
                currObj,
                "presetAmounts",
                [...entry.presetAmounts, val].sort((a, b) => a - b)
            );
        }
        setCurrencyPresetInputs((prev) => ({ ...prev, [code]: "" }));
    };

    const handleRemoveCurrencyPreset = (currObj, amt) => {
        const entry = getCurrencyConfigEntry(currObj);
        updateCurrencyConfigField(
            currObj,
            "presetAmounts",
            entry.presetAmounts.filter((n) => Number(n) !== Number(amt))
        );
    };

    const handleFormSubmit = (e) => {
        e.preventDefault();
        if (onSave) onSave(setting);
    };

    return (
        <form onSubmit={handleFormSubmit} className="mw-sections-stack">
            <div className="mw-card">
                <div className="mw-card-head">
                    <div>
                        <h5>{translations.gcsettingsgeneral}</h5>
                        <p>{translations.gcsettingsgeneraldesc}</p>
                    </div>
                    <CustomSwitch
                        checked={setting.status !== false}
                        onChange={(e) => updateField("status", e.target.checked)}
                        disabled={!canEditSetting}
                    />
                </div>

                <div className="mw-form-grid">
                    <div className="mw-field">
                        <label>{translations.loyaltyexpirydays}</label>
                        <input
                            type="number"
                            min="0"
                            step="1"
                            value={setting.expiryDays ?? 0}
                            onChange={(e) => updateField("expiryDays", Number(e.target.value))}
                            disabled={!canEditSetting}
                        />
                        <span className="field-hint">{translations.gcexpiryzero}</span>
                    </div>
                </div>
            </div>

            <div className="mw-card">
                <div className="mw-card-head">
                    <div>
                        <h5>{translations.gcdenominations}</h5>
                        <p>{translations.gcdenominationsdesc}</p>
                    </div>
                </div>

                <div className="mw-sections-stack">
                    {!hasMultipleCurrencies && (
                        <div className="mw-field">
                            <label>{translations.gcpresetamounts}</label>
                            <div className="mw-chip-group">
                                {(Array.isArray(setting.presetAmounts) ? setting.presetAmounts : []).map((amt) => (
                                    <span key={amt} className="mw-chip active">
                                        <span>{fmt(amt)}</span>
                                        {canEditSetting && (
                                            <button type="button" onClick={() => handleRemovePreset(amt)}>
                                                <CloseIcon className="mw-chip-remove-icon" />
                                            </button>
                                        )}
                                    </span>
                                ))}
                            </div>
                            {canEditSetting && (
                                <div className="mw-preset-add-row">
                                    <input
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={newPresetInput}
                                        onChange={(e) => setNewPresetInput(e.target.value)}
                                        placeholder={translations.enteramount}
                                    />
                                    <button type="button" className="btn btn-outline-primary" onClick={handleAddPreset}>
                                        <AddIcon fontSize="small" />
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="mw-switch-row">
                        <div className="switch-text">
                            <strong>{translations.gcallowcustomamount}</strong>
                            <span>{translations.gcallowcustomamountdesc}</span>
                        </div>
                        <CustomSwitch
                            checked={setting.allowCustomAmount !== false}
                            onChange={(e) => updateField("allowCustomAmount", e.target.checked)}
                            disabled={!canEditSetting}
                        />
                    </div>

                    {!hasMultipleCurrencies && setting.allowCustomAmount !== false && (
                        <div className="mw-form-grid">
                            <div className="mw-field">
                                <label>{translations.gcminamount}</label>
                                <input
                                    type="number"
                                    min="1"
                                    value={setting.minCustomAmount ?? 10}
                                    onChange={(e) => updateField("minCustomAmount", Number(e.target.value))}
                                    disabled={!canEditSetting}
                                />
                            </div>
                            <div className="mw-field">
                                <label>{translations.gcmaxamount}</label>
                                <input
                                    type="number"
                                    min="1"
                                    value={setting.maxCustomAmount ?? 1000}
                                    onChange={(e) => updateField("maxCustomAmount", Number(e.target.value))}
                                    disabled={!canEditSetting}
                                />
                            </div>
                        </div>
                    )}

                    {hasMultipleCurrencies && availableCurrencies.length > 0 && (
                        <>
                            {availableCurrencies.length > 1 && (
                                <div className="mw-currency-toolbar">
                                    <SearchInput
                                        placeholder={translations.searchPlaceholder}
                                        value={currencySearch}
                                        onChange={(e) => setCurrencySearch(e.target.value)}
                                    />
                                    <span className="mw-currency-count">
                                        {filteredCurrencies.length} / {availableCurrencies.length}
                                    </span>
                                </div>
                            )}
                            <div className="mw-currency-list">
                                {filteredCurrencies.length === 0 ? (
                                    <div className="mw-currency-empty">{translations.norecordsfound}</div>
                                ) : (
                                    filteredCurrencies.map((currObj) => {
                                        const code = String(currObj.currency || "").toUpperCase();
                                        const cfg = getCurrencyConfigEntry(currObj);
                                        const sym = currObj.currencysymbol || code;
                                        const canToggleCurrency = availableCurrencies.length > 1;
                                        const isExpanded = !canToggleCurrency || expandedCurrencies.has(code);
                                        const fmtCurr = (val) => formatCurrencyFromDetails(val ?? 0, currObj);
                                        const limitsSummaryParts = setting.allowCustomAmount !== false
                                            ? [
                                                `${translations.gcminamount}: ${fmtCurr(cfg.minCustomAmount ?? 10)}`,
                                                `${translations.gcmaxamount}: ${fmtCurr(cfg.maxCustomAmount ?? 1000)}`,
                                            ]
                                            : [];

                                        return (
                                            <div key={code} className={`mw-currency-card ${isExpanded ? "is-expanded" : ""}`}>
                                                <div
                                                    className={`mw-currency-head ${canToggleCurrency ? "is-clickable" : ""}`}
                                                    onClick={() => {
                                                        if (canToggleCurrency) toggleExpandCurrency(code);
                                                    }}
                                                    role={canToggleCurrency ? "button" : undefined}
                                                    tabIndex={canToggleCurrency ? 0 : undefined}
                                                    onKeyDown={(e) => {
                                                        if (canToggleCurrency && (e.key === "Enter" || e.key === " ")) {
                                                            e.preventDefault();
                                                            toggleExpandCurrency(code);
                                                        }
                                                    }}
                                                >
                                                    <div className="mw-currency-title">
                                                        <span className="mw-currency-pill">{code} ({sym})</span>
                                                        {!isExpanded && limitsSummaryParts.length > 0 && (
                                                            <span className="mw-currency-inline-summary">
                                                                {limitsSummaryParts.join(" · ")}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {canToggleCurrency && (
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
                                                    )}
                                                </div>

                                                {isExpanded && (
                                                    <div className="mw-sections-stack">
                                                        <div className="mw-field">
                                                            <label>{translations.gcpresetamounts} ({sym})</label>
                                                            <div className="mw-chip-group">
                                                                {cfg.presetAmounts.map((amt) => (
                                                                    <span key={amt} className="mw-chip active">
                                                                        <span>{fmtCurr(amt)}</span>
                                                                        {canEditSetting && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleRemoveCurrencyPreset(currObj, amt)}
                                                                            >
                                                                                <CloseIcon className="mw-chip-remove-icon" />
                                                                            </button>
                                                                        )}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                            {canEditSetting && (
                                                                <div className="mw-preset-add-row">
                                                                    <input
                                                                        type="number"
                                                                        min="1"
                                                                        step="1"
                                                                        value={currencyPresetInputs[code] ?? ""}
                                                                        onChange={(e) =>
                                                                            setCurrencyPresetInputs((prev) => ({
                                                                                ...prev,
                                                                                [code]: e.target.value,
                                                                            }))
                                                                        }
                                                                        placeholder={translations.enteramount}
                                                                    />
                                                                    <button
                                                                        type="button"
                                                                        className="btn btn-outline-primary"
                                                                        onClick={() => handleAddCurrencyPreset(currObj)}
                                                                    >
                                                                        <AddIcon fontSize="small" />
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {setting.allowCustomAmount !== false && (
                                                            <div className="mw-form-grid">
                                                                <div className="mw-field">
                                                                    <label>{translations.gcminamount} ({sym})</label>
                                                                    <input
                                                                        type="number"
                                                                        min="1"
                                                                        value={cfg.minCustomAmount ?? 10}
                                                                        onChange={(e) =>
                                                                            updateCurrencyConfigField(currObj, "minCustomAmount", Number(e.target.value))
                                                                        }
                                                                        disabled={!canEditSetting}
                                                                    />
                                                                </div>
                                                                <div className="mw-field">
                                                                    <label>{translations.gcmaxamount} ({sym})</label>
                                                                    <input
                                                                        type="number"
                                                                        min="1"
                                                                        value={cfg.maxCustomAmount ?? 1000}
                                                                        onChange={(e) =>
                                                                            updateCurrencyConfigField(currObj, "maxCustomAmount", Number(e.target.value))
                                                                        }
                                                                        disabled={!canEditSetting}
                                                                    />
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>

            {canEditSetting && (
                <div className="mw-save-footer">
                    <button type="submit" className="save-btn" disabled={saving}>
                        {saving ? <CircularProgress size={18} color="inherit" /> : translations.savechanges}
                    </button>
                </div>
            )}
        </form>
    );
};

export default GiftCardSettingsTab;
