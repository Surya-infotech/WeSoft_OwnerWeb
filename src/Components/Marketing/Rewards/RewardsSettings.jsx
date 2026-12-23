import { useMemo, useState } from "react";
import CalculateOutlinedIcon from "@mui/icons-material/CalculateOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import CustomSwitch from "../../../Pages/Custom/CustomSwitch";
import SearchInput from "../../../Pages/Custom/SearchInput";
import Dropdown from "../../Dropdown/Dropdown";
import { useLanguage } from "../../../Context/useLanguage";
import { formatCurrencyFromDetails } from "../../../utils/FormatCurrency";

const RewardsSettings = ({
    program,
    onChangeProgram,
    branches = [],
    currencyDetails = {},
    hasMultipleCurrencies = false,
    canEditProgram = false,
    saving = false,
    onSave,
}) => {
    const { translations } = useLanguage();
    const [branchSearch, setBranchSearch] = useState("");
    const [branchCurrencyFilter, setBranchCurrencyFilter] = useState("all");
    const [expandedBranchIds, setExpandedBranchIds] = useState(() => new Set());

    const fmt = (val) => formatCurrencyFromDetails(val || 0, currencyDetails);

    const toggleExpandBranch = (branchId) => {
        const idNum = Number(branchId);
        setExpandedBranchIds((prev) => {
            const next = new Set(prev);
            if (next.has(idNum)) next.delete(idNum);
            else next.add(idNum);
            return next;
        });
    };

    const expandBranch = (branchId) => {
        const idNum = Number(branchId);
        setExpandedBranchIds((prev) => {
            if (prev.has(idNum)) return prev;
            const next = new Set(prev);
            next.add(idNum);
            return next;
        });
    };

    const branchCurrencyOptions = useMemo(() => {
        const codes = [...new Set((branches || []).map((b) => String(b?.currency || "").trim().toUpperCase()).filter(Boolean))];
        return [
            { value: "all", label: translations.all },
            ...codes.map((c) => ({ value: c, label: c })),
        ];
    }, [branches, translations.all]);

    const filteredBranches = useMemo(() => {
        const q = String(branchSearch || "").trim().toLowerCase();
        return (branches || []).filter((br) => {
            const curr = String(br?.currency || "").trim().toUpperCase();
            if (branchCurrencyFilter !== "all" && curr !== branchCurrencyFilter) return false;
            if (!q) return true;
            return (
                String(br?.branchname || "").toLowerCase().includes(q) ||
                curr.toLowerCase().includes(q)
            );
        });
    }, [branches, branchSearch, branchCurrencyFilter]);

    const updateField = (field, value) => {
        onChangeProgram((prev) => ({ ...prev, [field]: value }));
    };

    const getBranchOverride = (branchId) => {
        const list = Array.isArray(program.branchRateOverrides) ? program.branchRateOverrides : [];
        return list.find((ov) => Number(ov?.branchid) === Number(branchId)) || null;
    };

    const toggleBranchOverride = (branchId, isEnabled) => {
        onChangeProgram((prev) => {
            const list = Array.isArray(prev.branchRateOverrides) ? [...prev.branchRateOverrides] : [];
            const idx = list.findIndex((ov) => Number(ov?.branchid) === Number(branchId));
            if (idx >= 0) {
                const existing = list[idx];
                list[idx] = {
                    ...existing,
                    enabled: Boolean(isEnabled),
                    ...(isEnabled
                        ? {
                            pointsPerCurrencyUnit: existing.pointsPerCurrencyUnit ?? prev.pointsPerCurrencyUnit ?? 1,
                            currencyUnitAmount: existing.currencyUnitAmount ?? prev.currencyUnitAmount ?? 1,
                            minOrderAmountToEarn: existing.minOrderAmountToEarn ?? prev.minOrderAmountToEarn ?? 0,
                            pointsPerDiscountUnit: existing.pointsPerDiscountUnit ?? prev.pointsPerDiscountUnit ?? 100,
                            discountValuePerUnit: existing.discountValuePerUnit ?? prev.discountValuePerUnit ?? 5,
                        }
                        : {}),
                };
            } else if (isEnabled) {
                list.push({
                    branchid: Number(branchId),
                    enabled: true,
                    pointsPerCurrencyUnit: prev.pointsPerCurrencyUnit ?? 1,
                    currencyUnitAmount: prev.currencyUnitAmount ?? 1,
                    minOrderAmountToEarn: prev.minOrderAmountToEarn ?? 0,
                    pointsPerDiscountUnit: prev.pointsPerDiscountUnit ?? 100,
                    discountValuePerUnit: prev.discountValuePerUnit ?? 5,
                });
            }
            return { ...prev, branchRateOverrides: list };
        });
    };

    const updateBranchOverrideField = (branchId, field, value) => {
        onChangeProgram((prev) => {
            const list = Array.isArray(prev.branchRateOverrides) ? [...prev.branchRateOverrides] : [];
            const idx = list.findIndex((ov) => Number(ov?.branchid) === Number(branchId));
            if (idx >= 0) {
                list[idx] = { ...list[idx], [field]: value };
            } else {
                list.push({
                    branchid: Number(branchId),
                    enabled: true,
                    pointsPerCurrencyUnit: prev.pointsPerCurrencyUnit ?? 1,
                    currencyUnitAmount: prev.currencyUnitAmount ?? 1,
                    minOrderAmountToEarn: prev.minOrderAmountToEarn ?? 0,
                    pointsPerDiscountUnit: prev.pointsPerDiscountUnit ?? 100,
                    discountValuePerUnit: prev.discountValuePerUnit ?? 5,
                    [field]: value,
                });
            }
            return { ...prev, branchRateOverrides: list };
        });
    };

    const earnPreviewText = useMemo(() => {
        const pts = Math.max(0, Number(program.pointsPerCurrencyUnit || 0));
        const unit = Math.max(0.01, Number(program.currencyUnitAmount || 1));
        return `${translations.loyaltyearnpreviewprefix} ${pts} ${translations.loyaltypointsabbr} ${translations.loyaltyper} ${fmt(unit)} ${translations.loyaltyspent}`;
    }, [program.pointsPerCurrencyUnit, program.currencyUnitAmount, currencyDetails, translations]);

    const burnPreviewText = useMemo(() => {
        const pts = Math.max(1, Number(program.pointsPerDiscountUnit || 100));
        const val = Math.max(0, Number(program.discountValuePerUnit || 0));
        const perPoint = val / pts;
        return `${pts} ${translations.loyaltypointsabbr} = ${fmt(val)} (1 ${translations.loyaltypointunit} = ${fmt(perPoint)})`;
    }, [program.pointsPerDiscountUnit, program.discountValuePerUnit, currencyDetails, translations]);

    const earnRoundingOptions = [
        { value: "floor", label: translations.loyaltyroundingfloor },
        { value: "round", label: translations.loyaltyroundingnearest },
        { value: "ceil", label: translations.loyaltyroundingceil },
    ];

    const earnBasisOptions = [
        { value: "subtotal_after_discount", label: translations.loyaltybasissubtotalafter },
        { value: "subtotal", label: translations.loyaltybasissubtotal },
        { value: "grand_total", label: translations.loyaltybasisgrandtotal },
    ];

    const expiryModeOptions = [
        { value: "per_earn_batch", label: translations.loyaltyexpiryperearn },
        { value: "inactivity", label: translations.loyaltyexpiryinactivity },
    ];

    return (
        <div className="rewards-sections-stack">
            {/* 1. Program Activation */}
            <div className="rewards-card">
                <div className="rewards-card-head">
                    <div className="rewards-card-title-group">
                        <h5>{translations.loyaltyprogramscope}</h5>
                        <p>{translations.loyaltyprogramscopedesc}</p>
                    </div>
                </div>

                <div className="rewards-sections-stack">
                    <div className="rewards-switch-row">
                        <div className="switch-text">
                            <strong>{translations.loyaltyenableprogram}</strong>
                            <span>{translations.loyaltyenableprogramdesc}</span>
                        </div>
                        <CustomSwitch
                            checked={Boolean(program.status)}
                            disabled={!canEditProgram}
                            onChange={(e) => updateField("status", e.target.checked)}
                        />
                    </div>
                </div>
            </div>

            {/* 2. Earn Rules */}
            <div className="rewards-card">
                <div className="rewards-card-head">
                    <div className="rewards-card-title-group">
                        <h5>{translations.loyaltyearnrules}</h5>
                        <p>{translations.loyaltyearnrulesdesc}</p>
                    </div>
                </div>

                <div className="rewards-form-grid">
                    {!hasMultipleCurrencies && (
                        <>
                            <div className="rewards-field">
                                <label htmlFor="earn-points-unit">{translations.loyaltypointsperunit}</label>
                                <input
                                    id="earn-points-unit"
                                    type="number"
                                    min="0"
                                    step="1"
                                    disabled={!canEditProgram}
                                    placeholder={translations.loyaltypointsperunitplaceholder}
                                    value={program.pointsPerCurrencyUnit ?? 1}
                                    onChange={(e) => updateField("pointsPerCurrencyUnit", e.target.value)}
                                />
                            </div>

                            <div className="rewards-field">
                                <label htmlFor="earn-currency-unit">{translations.loyaltycurrencyunitamount}</label>
                                <input
                                    id="earn-currency-unit"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    disabled={!canEditProgram}
                                    placeholder={translations.loyaltycurrencyunitamountplaceholder}
                                    value={program.currencyUnitAmount ?? 1}
                                    onChange={(e) => updateField("currencyUnitAmount", e.target.value)}
                                />
                            </div>
                        </>
                    )}

                    <div className="rewards-field">
                        <Dropdown
                            label={translations.loyaltyearnrounding}
                            options={earnRoundingOptions}
                            selectedValue={program.earnRounding || "floor"}
                            onValueChange={(val) => updateField("earnRounding", val)}
                            labelKey="label"
                            valueKey="value"
                            placeholder={translations.loyaltyearnrounding}
                            disabled={!canEditProgram}
                            showSearch={false}
                        />
                    </div>

                    <div className="rewards-field">
                        <Dropdown
                            label={translations.loyaltyearnbasis}
                            options={earnBasisOptions}
                            selectedValue={program.earnBasis || "subtotal_after_discount"}
                            onValueChange={(val) => updateField("earnBasis", val)}
                            labelKey="label"
                            valueKey="value"
                            placeholder={translations.loyaltyearnbasis}
                            disabled={!canEditProgram}
                            showSearch={false}
                        />
                    </div>

                    {!hasMultipleCurrencies && (
                        <div className="rewards-field">
                            <label htmlFor="earn-min-spend">{translations.loyaltyminspendtoearn}</label>
                            <input
                                id="earn-min-spend"
                                type="number"
                                min="0"
                                step="0.01"
                                disabled={!canEditProgram}
                                placeholder={translations.loyaltyminspendtoearnplaceholder}
                                value={program.minOrderAmountToEarn ?? 0}
                                onChange={(e) => updateField("minOrderAmountToEarn", e.target.value)}
                            />
                        </div>
                    )}
                </div>

                {!hasMultipleCurrencies && (
                    <div className="rewards-calc-banner">
                        <CalculateOutlinedIcon fontSize="small" />
                        <span>{earnPreviewText}</span>
                    </div>
                )}
            </div>

            {/* 3. Milestone & Bonus Rules */}
            <div className="rewards-card">
                <div className="rewards-card-head">
                    <div className="rewards-card-title-group">
                        <h5>{translations.loyaltybonusrules}</h5>
                        <p>{translations.loyaltybonusrulesdesc}</p>
                    </div>
                </div>

                <div className="rewards-form-grid">
                    <div className="rewards-field">
                        <label htmlFor="bonus-signup">{translations.loyaltysignupbonus}</label>
                        <input
                            id="bonus-signup"
                            type="number"
                            min="0"
                            step="1"
                            disabled={!canEditProgram}
                            placeholder={translations.loyaltysignupbonusplaceholder}
                            value={program.signupBonusPoints ?? 0}
                            onChange={(e) => updateField("signupBonusPoints", e.target.value)}
                        />
                    </div>

                    <div className="rewards-field">
                        <label htmlFor="bonus-first-order">{translations.loyaltyfirstorderbonus}</label>
                        <input
                            id="bonus-first-order"
                            type="number"
                            min="0"
                            step="1"
                            disabled={!canEditProgram}
                            placeholder={translations.loyaltyfirstorderbonusplaceholder}
                            value={program.firstOrderBonusPoints ?? 0}
                            onChange={(e) => updateField("firstOrderBonusPoints", e.target.value)}
                        />
                    </div>

                    <div className="rewards-field">
                        <label htmlFor="bonus-birthday">{translations.loyaltybirthdaybonus}</label>
                        <input
                            id="bonus-birthday"
                            type="number"
                            min="0"
                            step="1"
                            disabled={!canEditProgram}
                            placeholder={translations.loyaltybirthdaybonusplaceholder}
                            value={program.birthdayBonusPoints ?? 0}
                            onChange={(e) => updateField("birthdayBonusPoints", e.target.value)}
                        />
                    </div>

                    <div className="rewards-field">
                        <label htmlFor="milestone-n-orders">{translations.loyaltymilestoneeveryorders}</label>
                        <input
                            id="milestone-n-orders"
                            type="number"
                            min="0"
                            step="1"
                            disabled={!canEditProgram}
                            placeholder={translations.loyaltymilestoneeveryordersplaceholder}
                            value={program.visitMilestoneEveryNOrders ?? 0}
                            onChange={(e) => updateField("visitMilestoneEveryNOrders", e.target.value)}
                        />
                    </div>

                    <div className="rewards-field">
                        <label htmlFor="milestone-bonus">{translations.loyaltymilestonebonuspoints}</label>
                        <input
                            id="milestone-bonus"
                            type="number"
                            min="0"
                            step="1"
                            disabled={!canEditProgram}
                            placeholder={translations.loyaltymilestonebonuspointsplaceholder}
                            value={program.visitMilestoneBonusPoints ?? 0}
                            onChange={(e) => updateField("visitMilestoneBonusPoints", e.target.value)}
                        />
                    </div>
                </div>
            </div>

            {/* 4. Redemption & Stacking Rules */}
            <div className="rewards-card">
                <div className="rewards-card-head">
                    <div className="rewards-card-title-group">
                        <h5>{translations.loyaltyredemptionrules}</h5>
                        <p>{translations.loyaltyredemptionrulesdesc}</p>
                    </div>
                </div>

                <div className="rewards-sections-stack">
                    <div className="rewards-form-grid">
                        {!hasMultipleCurrencies && (
                            <>
                                <div className="rewards-field">
                                    <label htmlFor="burn-points-unit">{translations.loyaltypointsperdiscountunit}</label>
                                    <input
                                        id="burn-points-unit"
                                        type="number"
                                        min="1"
                                        step="1"
                                        disabled={!canEditProgram}
                                        placeholder={translations.loyaltypointsperdiscountunitplaceholder}
                                        value={program.pointsPerDiscountUnit ?? 100}
                                        onChange={(e) => updateField("pointsPerDiscountUnit", e.target.value)}
                                    />
                                </div>

                                <div className="rewards-field">
                                    <label htmlFor="burn-discount-value">{translations.loyaltydiscountvalueperunit}</label>
                                    <input
                                        id="burn-discount-value"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        disabled={!canEditProgram}
                                        placeholder={translations.loyaltydiscountvalueperunitplaceholder}
                                        value={program.discountValuePerUnit ?? 5}
                                        onChange={(e) => updateField("discountValuePerUnit", e.target.value)}
                                    />
                                </div>
                            </>
                        )}

                        <div className="rewards-field">
                            <label htmlFor="min-points-redeem">{translations.loyaltyminpointstoredeem}</label>
                            <input
                                id="min-points-redeem"
                                type="number"
                                min="0"
                                step="1"
                                disabled={!canEditProgram}
                                placeholder={translations.loyaltyminpointstoredeemplaceholder}
                                value={program.minPointsToRedeem ?? 0}
                                onChange={(e) => updateField("minPointsToRedeem", e.target.value)}
                            />
                        </div>

                        <div className="rewards-field">
                            <label htmlFor="max-points-order">{translations.loyaltymaxpointsperorder}</label>
                            <input
                                id="max-points-order"
                                type="number"
                                min="0"
                                step="1"
                                disabled={!canEditProgram}
                                placeholder={translations.loyaltymaxpointsperorderplaceholder}
                                value={program.maxPointsPerOrder ?? 0}
                                onChange={(e) => updateField("maxPointsPerOrder", e.target.value)}
                            />
                        </div>

                        <div className="rewards-field">
                            <label htmlFor="max-pct-subtotal">{translations.loyaltymaxdiscountpercent}</label>
                            <input
                                id="max-pct-subtotal"
                                type="number"
                                min="0"
                                max="100"
                                step="1"
                                disabled={!canEditProgram}
                                placeholder={translations.loyaltymaxdiscountpercentplaceholder}
                                value={program.maxDiscountPercentOfSubtotal ?? 50}
                                onChange={(e) => updateField("maxDiscountPercentOfSubtotal", e.target.value)}
                            />
                        </div>
                    </div>

                    {!hasMultipleCurrencies && (
                        <div className="rewards-calc-banner">
                            <CalculateOutlinedIcon fontSize="small" />
                            <span>{burnPreviewText}</span>
                        </div>
                    )}

                    <div className="rewards-form-grid">
                        <div className="rewards-switch-row">
                            <div className="switch-text">
                                <strong>{translations.loyaltyallowstackcoupon}</strong>
                                <span>{translations.loyaltyallowstackcoupondesc}</span>
                            </div>
                            <CustomSwitch
                                checked={Boolean(program.allowStackWithCoupon)}
                                disabled={!canEditProgram}
                                onChange={(e) => updateField("allowStackWithCoupon", e.target.checked)}
                            />
                        </div>

                        <div className="rewards-switch-row">
                            <div className="switch-text">
                                <strong>{translations.loyaltyallowstackmembership}</strong>
                                <span>{translations.loyaltyallowstackmembershipdesc}</span>
                            </div>
                            <CustomSwitch
                                checked={program.allowStackWithMembership !== false}
                                disabled={!canEditProgram}
                                onChange={(e) => updateField("allowStackWithMembership", e.target.checked)}
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* 4b. Branch-Wise Currency Rates (Earn & Redeem) */}
            {Array.isArray(branches) && branches.length > 0 && (
                <div className="rewards-card">
                    <div className="rewards-card-head">
                        <div className="rewards-card-title-group">
                            <h5>
                                {translations.loyaltybranchrates} ({branches.length})
                            </h5>
                            <p>{translations.loyaltybranchratesdesc}</p>
                        </div>

                        {branches.length > 1 && (
                            <div className="branch-rates-toolbar">
                                <SearchInput
                                    placeholder={translations.searchPlaceholder}
                                    value={branchSearch}
                                    onChange={(e) => setBranchSearch(e.target.value)}
                                />
                                {hasMultipleCurrencies && branchCurrencyOptions.length > 2 && (
                                    <div className="branch-currency-filter">
                                        <Dropdown
                                            options={branchCurrencyOptions}
                                            selectedValue={branchCurrencyFilter}
                                            onValueChange={(val) => setBranchCurrencyFilter(val || "all")}
                                            labelKey="label"
                                            valueKey="value"
                                            placeholder={translations.currency}
                                        />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="rewards-branch-rates-list">
                        {filteredBranches.length === 0 ? (
                            <div className="branch-rate-empty">{translations.norecordsfound}</div>
                        ) : (
                            filteredBranches.map((br) => {
                                const brOverride = getBranchOverride(br.branchid);
                                const isCustomized = hasMultipleCurrencies
                                    ? true
                                    : Boolean(brOverride && brOverride.enabled !== false);
                                const isExpanded = branches.length <= 1 || expandedBranchIds.has(Number(br.branchid));
                                const brSymbol = br.currencysymbol || currencyDetails.currencysymbol || "$";
                                const brCode = br.currency || "";
                                const fmtBr = (val) => formatCurrencyFromDetails(val || 0, {
                                    currency: br.currency || currencyDetails.currency,
                                    currencysymbol: brSymbol,
                                    currencyposition: br.currencyposition || currencyDetails.currencyposition || "left",
                                    decimal: br.decimal ?? currencyDetails.decimal ?? 2,
                                    thousandseparator: br.thousandseparator || currencyDetails.thousandseparator || ",",
                                    decimalseparator: br.decimalseparator || currencyDetails.decimalseparator || ".",
                                });

                                const effEarnPts = Math.max(0, Number(isCustomized ? (brOverride?.pointsPerCurrencyUnit ?? program.pointsPerCurrencyUnit ?? 1) : (program.pointsPerCurrencyUnit ?? 1)));
                                const effEarnSpend = Math.max(0.01, Number(isCustomized ? (brOverride?.currencyUnitAmount ?? program.currencyUnitAmount ?? 1) : (program.currencyUnitAmount ?? 1)));
                                const effBurnPts = Math.max(1, Number(isCustomized ? (brOverride?.pointsPerDiscountUnit ?? program.pointsPerDiscountUnit ?? 100) : (program.pointsPerDiscountUnit ?? 100)));
                                const effBurnVal = Math.max(0, Number(isCustomized ? (brOverride?.discountValuePerUnit ?? program.discountValuePerUnit ?? 5) : (program.discountValuePerUnit ?? 5)));
                                const effPerPoint = effBurnVal / effBurnPts;

                                return (
                                    <div key={br.branchid} className={`rewards-branch-rate-card ${isCustomized ? "is-customized" : ""} ${isExpanded ? "is-expanded" : ""}`}>
                                        <div
                                            className={`branch-rate-head ${branches.length > 1 ? "is-clickable" : ""}`}
                                            onClick={() => {
                                                if (branches.length > 1) toggleExpandBranch(br.branchid);
                                            }}
                                            role={branches.length > 1 ? "button" : undefined}
                                            tabIndex={branches.length > 1 ? 0 : undefined}
                                            onKeyDown={(e) => {
                                                if (branches.length > 1 && (e.key === "Enter" || e.key === " ")) {
                                                    e.preventDefault();
                                                    toggleExpandBranch(br.branchid);
                                                }
                                            }}
                                        >
                                            <div className="branch-rate-title">
                                                <strong>{br.branchname}</strong>
                                                <span className="branch-currency-pill">
                                                    {brCode ? `${brCode} (${brSymbol})` : brSymbol}
                                                </span>
                                                {!isExpanded && (
                                                    <span className="branch-rate-inline-summary">
                                                        {translations.loyaltyearnrate}: {effEarnPts} {translations.loyaltypointsabbr} / {fmtBr(effEarnSpend)}
                                                        {" · "}
                                                        {translations.loyaltyredeemrate}: {effBurnPts} {translations.loyaltypointsabbr} = {fmtBr(effBurnVal)}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="branch-rate-actions" onClick={(e) => e.stopPropagation()}>
                                                {!hasMultipleCurrencies && (
                                                    <div className="branch-rate-toggle">
                                                        <span>{translations.loyaltycustomizerates}</span>
                                                        <CustomSwitch
                                                            checked={isCustomized}
                                                            disabled={!canEditProgram}
                                                            onChange={(e) => {
                                                                const nextOn = e.target.checked;
                                                                toggleBranchOverride(br.branchid, nextOn);
                                                                if (nextOn) expandBranch(br.branchid);
                                                            }}
                                                        />
                                                    </div>
                                                )}
                                                {branches.length > 1 && (
                                                    <button
                                                        type="button"
                                                        className="branch-rate-expand-btn"
                                                        onClick={() => toggleExpandBranch(br.branchid)}
                                                        aria-expanded={isExpanded}
                                                        aria-label={br.branchname}
                                                    >
                                                        {isExpanded ? (
                                                            <KeyboardArrowUpIcon fontSize="small" />
                                                        ) : (
                                                            <KeyboardArrowDownIcon fontSize="small" />
                                                        )}
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {isExpanded && (
                                            isCustomized ? (
                                                <div className="rewards-sections-stack">
                                                    <div className="rewards-form-grid branch-rate-grid">
                                                        <div className="rewards-field">
                                                            <label htmlFor={`br-earn-pts-${br.branchid}`}>{translations.loyaltypointsperunit}</label>
                                                            <input
                                                                id={`br-earn-pts-${br.branchid}`}
                                                                type="number"
                                                                min="0"
                                                                step="1"
                                                                disabled={!canEditProgram}
                                                                placeholder={translations.loyaltypointsperunitplaceholder}
                                                                value={brOverride?.pointsPerCurrencyUnit ?? (hasMultipleCurrencies ? (program.pointsPerCurrencyUnit ?? 1) : "")}
                                                                onChange={(e) => updateBranchOverrideField(br.branchid, "pointsPerCurrencyUnit", e.target.value)}
                                                            />
                                                        </div>

                                                        <div className="rewards-field">
                                                            <label htmlFor={`br-earn-spend-${br.branchid}`}>
                                                                {translations.loyaltycurrencyunitamount} ({brSymbol})
                                                            </label>
                                                            <input
                                                                id={`br-earn-spend-${br.branchid}`}
                                                                type="number"
                                                                min="0.01"
                                                                step="0.01"
                                                                disabled={!canEditProgram}
                                                                placeholder={translations.loyaltycurrencyunitamountplaceholder}
                                                                value={brOverride?.currencyUnitAmount ?? (hasMultipleCurrencies ? (program.currencyUnitAmount ?? 1) : "")}
                                                                onChange={(e) => updateBranchOverrideField(br.branchid, "currencyUnitAmount", e.target.value)}
                                                            />
                                                        </div>

                                                        <div className="rewards-field">
                                                            <label htmlFor={`br-earn-min-${br.branchid}`}>
                                                                {translations.loyaltyminspendtoearn} ({brSymbol})
                                                            </label>
                                                            <input
                                                                id={`br-earn-min-${br.branchid}`}
                                                                type="number"
                                                                min="0"
                                                                step="0.01"
                                                                disabled={!canEditProgram}
                                                                placeholder={translations.loyaltyminspendtoearnplaceholder}
                                                                value={brOverride?.minOrderAmountToEarn ?? (hasMultipleCurrencies ? (program.minOrderAmountToEarn ?? 0) : "")}
                                                                onChange={(e) => updateBranchOverrideField(br.branchid, "minOrderAmountToEarn", e.target.value)}
                                                            />
                                                        </div>

                                                        <div className="rewards-field">
                                                            <label htmlFor={`br-burn-pts-${br.branchid}`}>{translations.loyaltypointsperdiscountunit}</label>
                                                            <input
                                                                id={`br-burn-pts-${br.branchid}`}
                                                                type="number"
                                                                min="1"
                                                                step="1"
                                                                disabled={!canEditProgram}
                                                                placeholder={translations.loyaltypointsperdiscountunitplaceholder}
                                                                value={brOverride?.pointsPerDiscountUnit ?? (hasMultipleCurrencies ? (program.pointsPerDiscountUnit ?? 100) : "")}
                                                                onChange={(e) => updateBranchOverrideField(br.branchid, "pointsPerDiscountUnit", e.target.value)}
                                                            />
                                                        </div>

                                                        <div className="rewards-field">
                                                            <label htmlFor={`br-burn-val-${br.branchid}`}>
                                                                {translations.loyaltydiscountvalueperunit} ({brSymbol})
                                                            </label>
                                                            <input
                                                                id={`br-burn-val-${br.branchid}`}
                                                                type="number"
                                                                min="0"
                                                                step="0.01"
                                                                disabled={!canEditProgram}
                                                                placeholder={translations.loyaltydiscountvalueperunitplaceholder}
                                                                value={brOverride?.discountValuePerUnit ?? (hasMultipleCurrencies ? (program.discountValuePerUnit ?? 5) : "")}
                                                                onChange={(e) => updateBranchOverrideField(br.branchid, "discountValuePerUnit", e.target.value)}
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="rewards-calc-banner branch-rate-previews">
                                                        <CalculateOutlinedIcon fontSize="small" />
                                                        <span>
                                                            <strong>{translations.loyaltyearnrate}:</strong> {effEarnPts} {translations.loyaltypointsabbr} / {fmtBr(effEarnSpend)} {translations.loyaltyspent}
                                                            {"  ·  "}
                                                            <strong>{translations.loyaltyredeemrate}:</strong> {effBurnPts} {translations.loyaltypointsabbr} = {fmtBr(effBurnVal)} (1 {translations.loyaltypointunit} = {fmtBr(effPerPoint)})
                                                        </span>
                                                    </div>
                                                </div>
                                            ) : (
                                                <p className="branch-rate-default-note">
                                                    {translations.loyaltyusingbusinessdefault} ({translations.loyaltyearnrate}: {effEarnPts} {translations.loyaltypointsabbr} / {fmtBr(effEarnSpend)} {" · "} {translations.loyaltyredeemrate}: {effBurnPts} {translations.loyaltypointsabbr} = {fmtBr(effBurnVal)})
                                                </p>
                                            )
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}

            {/* 5. Points Expiry */}
            <div className={`rewards-card ${!program.expiryEnabled ? "is-collapsed" : ""}`}>
                <div className="rewards-card-head">
                    <div className="rewards-card-title-group">
                        <h5>{translations.loyaltyenableexpiry}</h5>
                        <p>{translations.loyaltyenableexpirydesc}</p>
                    </div>
                    <CustomSwitch
                        checked={Boolean(program.expiryEnabled)}
                        disabled={!canEditProgram}
                        onChange={(e) => updateField("expiryEnabled", e.target.checked)}
                    />
                </div>

                {program.expiryEnabled && (
                    <div className="rewards-sections-stack">
                        <div className="rewards-form-grid">
                            <div className="rewards-field">
                                <Dropdown
                                    label={translations.loyaltyexpirymode}
                                    options={expiryModeOptions}
                                    selectedValue={program.expiryMode || "per_earn_batch"}
                                    onValueChange={(val) => updateField("expiryMode", val)}
                                    labelKey="label"
                                    valueKey="value"
                                    placeholder={translations.loyaltyexpirymode}
                                    disabled={!canEditProgram}
                                    showSearch={false}
                                />
                            </div>

                            <div className="rewards-field">
                                <label htmlFor="expiry-days">{translations.loyaltyexpirydays}</label>
                                <input
                                    id="expiry-days"
                                    type="number"
                                    min="1"
                                    step="1"
                                    disabled={!canEditProgram}
                                    placeholder={translations.loyaltyexpirydaysplaceholder}
                                    value={program.expiryDaysFromEarnOrActivity ?? 365}
                                    onChange={(e) => updateField("expiryDaysFromEarnOrActivity", e.target.value)}
                                />
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {canEditProgram && (
                <div className="rewards-save-footer">
                    <button
                        type="button"
                        className="save-btn"
                        disabled={saving}
                        onClick={onSave}
                    >
                        {saving ? translations.saving : translations.savechanges}
                    </button>
                </div>
            )}
        </div>
    );
};

export default RewardsSettings;