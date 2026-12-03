import AddIcon from "@mui/icons-material/Add";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import CustomSwitch from "../../../Pages/Custom/CustomSwitch";
import DeleteButton from "../../../Pages/Custom/DeleteButton";
import FormSkeleton from "../../../Pages/Custom/FormSkeleton";
import WarningModal from "../../../Pages/Custom/WarningModal";
import { useLanguage } from "../../../Context/useLanguage";
import usePermissions from "../../../Hooks/usePermissions";
import { useAuth } from "../../../Middleware/Auth";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import {
    ORDERTYPE_OPTIONS,
    PLAN_ICON_OPTIONS,
    appendAllowanceRow,
    applyBillingCycleChange,
    applyBranchSelection,
    applyBusinessSelection,
    applyCurrencySelection,
    applyPlanTypeChange,
    buildCurrencyOptionKey,
    buildMembershipPlanPayload,
    buildMembershipTaxOptions,
    createInitialPlanFormState,
    getBusinessCurrencyOptions,
    getFilteredBranchesForBusiness,
    getFilteredItemsForBusiness,
    getMembershipSelectOptions,
    mapPlanToFormState,
    patchAllowanceRow,
    removeAllowanceRow,
    validateMembershipPlanForm,
} from "../../../utils/membershipFormUtils";
import Dropdown from "../../Dropdown/Dropdown";
import MultiDropdown from "../../Dropdown/MultiDropdown";
import MembershipPlanIcon from "./MembershipPlanIcon";
import "../../../Scss/Marketing/Membership/addmembershipplan.scss";

const EditMembershipPlan = () => {
    const { id: planId } = useParams();
    const { translations } = useLanguage();
    const { token, ownerId, logoutUser } = useAuth();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME || "SavoryOps";
    const { canEdit } = usePermissions();
    const navigate = useNavigate();

    useEffect(() => {
        const title = translations.editmembershipplan ;
        if (title) document.title = `${title} | ${softwareName}`;
    }, [translations.editmembershipplan, softwareName]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [warningMessage, setWarningMessage] = useState("");
    const [dependencies, setDependencies] = useState({
        businesses: [],
        branches: [],
        taxes: [],
        items: [],
    });
    const [formData, setFormData] = useState(() => createInitialPlanFormState());

    useEffect(() => {
        if (!canEdit("membership")) {
            navigate("/Marketing/Membership", { replace: true });
            return;
        }
        if (!CheckToken(token, logoutUser, navigate) || !ownerId || !backendUrl || !planId) {
            setLoading(false);
            return;
        }

        let cancelled = false;
        const loadPlanAndDependencies = async () => {
            setLoading(true);
            try {
                const headers = {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                };
                const [depRes, planRes] = await Promise.all([
                    fetch(`${backendUrl}/Owner/Marketing/GetMembershipFormDependencies/${ownerId}`, { headers }),
                    fetch(`${backendUrl}/Owner/Marketing/GetMembershipPlan/${ownerId}/${planId}`, { headers }),
                ]);

                const [depData, planData] = await Promise.all([
                    depRes.json().catch(() => ({})),
                    planRes.json().catch(() => ({})),
                ]);

                if (HandleUnauthorized(depData, logoutUser, navigate) || HandleUnauthorized(planData, logoutUser, navigate)) {
                    return;
                }
                if (!depRes.ok || !planRes.ok || !planData.plan) {
                    if (!cancelled) {
                        setWarningMessage(planData.message || depData.message || translations.servererror);
                    }
                    return;
                }

                if (!cancelled) {
                    const businesses = depData.businesses || [];
                    const defaultBizId = businesses[0]?.businessid ?? "";
                    setDependencies({
                        businesses,
                        branches: depData.branches || [],
                        taxes: depData.taxes || [],
                        items: depData.items || [],
                    });
                    setFormData(mapPlanToFormState(planData.plan, defaultBizId, depData.branches || []));
                }
            } catch {
                if (!cancelled) setWarningMessage(translations.servererror);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        loadPlanAndDependencies();
        return () => {
            cancelled = true;
        };
    }, [canEdit, token, ownerId, backendUrl, planId, logoutUser, navigate, translations.servererror]);

    const filteredBranches = useMemo(
        () => getFilteredBranchesForBusiness(dependencies.branches, formData.businessid),
        [dependencies.branches, formData.businessid]
    );

    const currencyOptions = useMemo(
        () => getBusinessCurrencyOptions(filteredBranches),
        [filteredBranches]
    );

    const selectedCurrencyKey =
        formData.currency || formData.country
            ? buildCurrencyOptionKey(formData.currency, formData.country)
            : "";

    const branchOptionsForCurrency = useMemo(() => {
        const list = selectedCurrencyKey
            ? filteredBranches.filter(
                (b) => buildCurrencyOptionKey(b.currency, b.countryname) === selectedCurrencyKey
            )
            : filteredBranches;
        return list.map((b) => ({
            ...b,
            displayLabel: `${b.branchname} (${b.currency} - ${b.countryname})`,
        }));
    }, [filteredBranches, selectedCurrencyKey]);

    const filteredItems = useMemo(
        () => getFilteredItemsForBusiness(dependencies.items, formData.businessid),
        [dependencies.items, formData.businessid]
    );

    const taxOptions = useMemo(
        () =>
            buildMembershipTaxOptions({
                taxes: dependencies.taxes,
                filteredBranches,
                allBranches: dependencies.branches,
                selectedBranchIds: formData.branchids,
                selectedCountry: formData.country,
                translations,
            }),
        [dependencies.taxes, dependencies.branches, filteredBranches, formData.branchids, formData.country, translations]
    );

    const currencySuffix = formData.currency ? ` (${formData.currency})` : "";

    const { planTypeOptions, billingOptions, allowancePeriodOptions, discountTypeOptions } = useMemo(
        () => getMembershipSelectOptions(translations),
        [translations]
    );

    const updateField = (key, value) => setFormData((prev) => ({ ...prev, [key]: value }));
    const updateBenefit = (key, value) =>
        setFormData((prev) => ({ ...prev, benefits: { ...prev.benefits, [key]: value } }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!CheckToken(token, logoutUser, navigate)) return;

        const validationError = validateMembershipPlanForm(formData, translations, currencyOptions);
        if (validationError) {
            setWarningMessage(validationError);
            return;
        }

        setSaving(true);
        try {
            const res = await fetch(`${backendUrl}/Owner/Marketing/UpdateMembershipPlan/${ownerId}/${planId}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify(buildMembershipPlanPayload(formData)),
            });
            const data = await res.json().catch(() => ({}));
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (!res.ok) {
                setWarningMessage(data.message || translations.servererror);
                return;
            }
            navigate("/Marketing/Membership", { state: { message: data.message } });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            {warningMessage ? (
                <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />
            ) : null}
            <div className="AddMembership-container">
                <div className="Addmembership-container">
                    <h6 className="Addmembership-headingname">
                        {translations.editmembershipplan }
                    </h6>

                    <div className="Addmembership-form-container">
                        {loading ? (
                            <FormSkeleton fields={10} />
                        ) : (
                            <form onSubmit={handleSubmit} autoComplete="off">
                                <div className="form-row">
                                    <div className="form-group">
                                        <label>
                                            {translations.planscope } <span className="text-danger">*</span>
                                        </label>
                                        <div className="radio-group">
                                            <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="planLevel"
                                                    value="business"
                                                    checked={formData.planLevel === "business"}
                                                    onChange={() => {
                                                        updateField("planLevel", "business");
                                                        updateField("branchids", []);
                                                    }}
                                                />
                                                {translations.businesslevel }
                                            </label>
                                            <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="planLevel"
                                                    value="branch"
                                                    checked={formData.planLevel === "branch"}
                                                    onChange={() => updateField("planLevel", "branch")}
                                                />
                                                {translations.branchlevel }
                                            </label>
                                        </div>
                                    </div>

                                    <div className="form-group">
                                        <Dropdown
                                            label={<>{translations.businessname || translations.Business} <span className="text-danger">*</span></>}
                                            options={dependencies.businesses}
                                            selectedValue={formData.businessid}
                                            onValueChange={(val) =>
                                                setFormData((prev) =>
                                                    applyBusinessSelection(prev, val, dependencies.branches, dependencies.taxes)
                                                )
                                            }
                                            labelKey="businessname"
                                            valueKey="businessid"
                                            placeholder={translations.selectbusiness}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <Dropdown
                                            label={<>{translations.currency } <span className="text-danger">*</span></>}
                                            options={currencyOptions}
                                            selectedValue={selectedCurrencyKey}
                                            onValueChange={(val) =>
                                                setFormData((prev) =>
                                                    applyCurrencySelection(
                                                        prev,
                                                        val,
                                                        currencyOptions,
                                                        filteredBranches,
                                                        dependencies.taxes
                                                    )
                                                )
                                            }
                                            labelKey="label"
                                            valueKey="key"
                                            placeholder={translations.selectcurrency }
                                            disabled={!formData.businessid || currencyOptions.length === 0}
                                            showSearch={currencyOptions.length > 5}
                                        />
                                    </div>
                                    {formData.planLevel === "branch" ? (
                                        <div className="form-group">
                                            <MultiDropdown
                                                label={<>{translations.Branches} <span className="text-danger">*</span></>}
                                                options={branchOptionsForCurrency}
                                                selectedValue={branchOptionsForCurrency.filter((b) =>
                                                    formData.branchids.includes(Number(b.branchid))
                                                )}
                                                onValueChange={(selected) =>
                                                    setFormData((prev) =>
                                                        applyBranchSelection(
                                                            prev,
                                                            selected.map((s) => Number(s.branchid)),
                                                            filteredBranches,
                                                            dependencies.taxes
                                                        )
                                                    )
                                                }
                                                labelKey="displayLabel"
                                                valueKey="branchid"
                                                placeholder={translations.selectbranch || translations.allbranches}
                                            />
                                        </div>
                                    ) : (
                                        <div className="form-group">
                                            <label>{translations.Branches }</label>
                                            <input
                                                type="text"
                                                className="form-control"
                                                readOnly
                                                disabled
                                                value={
                                                    formData.currency
                                                        ? branchOptionsForCurrency.length > 0
                                                            ? `${translations.all } ${formData.currency} (${branchOptionsForCurrency.map((b) => b.branchname).join(", ")})`
                                                            : `${translations.all } ${formData.currency} ${translations.Branches }`
                                                        : translations.allbranches 
                                                }
                                            />
                                        </div>
                                    )}
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="membershipPlanName">
                                            {translations.planname } <span className="text-danger">*</span>
                                        </label>
                                        <input
                                            id="membershipPlanName"
                                            type="text"
                                            className="form-control"
                                            value={formData.planname}
                                            onChange={(e) => updateField("planname", e.target.value)}
                                            placeholder="e.g. Gold VIP Club"
                                            required
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="membershipTagline">{translations.tagline }</label>
                                        <input
                                            id="membershipTagline"
                                            type="text"
                                            className="form-control"
                                            value={formData.tagline}
                                            onChange={(e) => updateField("tagline", e.target.value)}
                                            placeholder="e.g. 15% off every dine-in & free delivery"
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="membershipBadgeText">{translations.badgetext }</label>
                                        <input
                                            id="membershipBadgeText"
                                            type="text"
                                            className="form-control"
                                            value={formData.badgeText}
                                            onChange={(e) => updateField("badgeText", e.target.value)}
                                            placeholder="e.g. VIP"
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="membershipBadgeColor">{translations.badgecolor }</label>
                                        <div className="color-input-wrapper">
                                            <input
                                                id="membershipBadgeColor"
                                                type="color"
                                                value={/^#[0-9a-fA-F]{6}$/.test(formData.badgeColor) ? formData.badgeColor : "#0d9488"}
                                                onChange={(e) => updateField("badgeColor", e.target.value)}
                                            />
                                            <input
                                                type="text"
                                                className="color-hex-input"
                                                value={formData.badgeColor}
                                                onChange={(e) => updateField("badgeColor", e.target.value)}
                                                placeholder="#0d9488"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.planicon }</label>
                                        <div className="icon-picker-grid">
                                            {PLAN_ICON_OPTIONS.map((opt) => {
                                                const isSelected = (formData.icon || "crown") === opt.value;
                                                return (
                                                    <button
                                                        key={opt.value}
                                                        type="button"
                                                        className={`icon-picker-option ${isSelected ? "selected" : ""}`}
                                                        onClick={() => updateField("icon", opt.value)}
                                                        title={opt.label}
                                                    >
                                                        <span
                                                            className="icon-picker-glyph"
                                                            style={isSelected && formData.badgeColor ? { color: formData.badgeColor } : undefined}
                                                        >
                                                            <MembershipPlanIcon icon={opt.value} fontSize="small" />
                                                        </span>
                                                        <span>{opt.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    <div className="form-group">
                                        <MultiDropdown
                                            label={translations.ordertypes }
                                            options={ORDERTYPE_OPTIONS}
                                            selectedValue={ORDERTYPE_OPTIONS.filter((o) => formData.ordertypes.includes(o.value))}
                                            onValueChange={(selected) => updateField("ordertypes", selected.map((s) => s.value))}
                                            labelKey="label"
                                            valueKey="value"
                                            placeholder={translations.all }
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group full-width">
                                        <label htmlFor="membershipTerms">{translations.termsandconditions }</label>
                                        <textarea
                                            id="membershipTerms"
                                            className="form-control"
                                            rows={3}
                                            value={formData.termsAndConditions}
                                            onChange={(e) => updateField("termsAndConditions", e.target.value)}
                                            placeholder={translations.termsandconditionsplaceholder }
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <Dropdown
                                            label={<>{translations.plantype } <span className="text-danger">*</span></>}
                                            options={planTypeOptions}
                                            selectedValue={formData.planType}
                                            onValueChange={(nextType) => setFormData((prev) => applyPlanTypeChange(prev, nextType))}
                                            labelKey="label"
                                            valueKey="value"
                                            placeholder={translations.selectplantype }
                                            showSearch={false}
                                        />
                                    </div>

                                    {formData.planType === "paid" ? (
                                        <div className="form-group">
                                            <Dropdown
                                                label={<>{translations.billingcycle } <span className="text-danger">*</span></>}
                                                options={billingOptions}
                                                selectedValue={formData.billingCycle}
                                                onValueChange={(nextCycle) => setFormData((prev) => applyBillingCycleChange(prev, nextCycle))}
                                                labelKey="label"
                                                valueKey="value"
                                                placeholder={translations.selectbillingcycle }
                                                showSearch={false}
                                            />
                                        </div>
                                    ) : formData.planType ? (
                                        <div className="form-group">
                                            <label htmlFor="membershipMilestone">
                                                {formData.planType === "tier_spend"
                                                    ? `${translations.minspendrequired }${currencySuffix}`
                                                    : translations.minordersrequired }
                                            </label>
                                            <input
                                                id="membershipMilestone"
                                                type="number"
                                                className="form-control"
                                                min="0"
                                                step={formData.planType === "tier_spend" ? "0.01" : "1"}
                                                value={formData.planType === "tier_spend" ? formData.minSpend : formData.minOrders}
                                                onChange={(e) =>
                                                    updateField(formData.planType === "tier_spend" ? "minSpend" : "minOrders", e.target.value)
                                                }
                                                placeholder={
                                                    formData.planType === "tier_spend"
                                                        ? translations.enterminspend 
                                                        : translations.enterminorders 
                                                }
                                            />
                                        </div>
                                    ) : (
                                        <div className="form-group empty-group" />
                                    )}
                                </div>

                                {formData.planType === "paid" ? (
                                    <>
                                        <div className="form-row">
                                            <div className="form-group">
                                                <label htmlFor="membershipDurationDays">
                                                    {translations.durationdays }
                                                </label>
                                                <input
                                                    id="membershipDurationDays"
                                                    type="number"
                                                    className="form-control"
                                                    min="0"
                                                    value={formData.durationDays}
                                                    onChange={(e) => updateField("durationDays", e.target.value)}
                                                    placeholder={translations.durationdaysplaceholder }
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label htmlFor="membershipPrice">
                                                    {translations.Price }{currencySuffix} <span className="text-danger">*</span>
                                                </label>
                                                <input
                                                    id="membershipPrice"
                                                    type="number"
                                                    className="form-control"
                                                    min="0"
                                                    step="0.01"
                                                    value={formData.price}
                                                    onChange={(e) => updateField("price", e.target.value)}
                                                    placeholder={translations.enterprice }
                                                />
                                            </div>
                                        </div>

                                        <div className="form-row">
                                            <div className="form-group">
                                                <label htmlFor="membershipSignupFee">
                                                    {translations.signupfee }{currencySuffix}
                                                </label>
                                                <input
                                                    id="membershipSignupFee"
                                                    type="number"
                                                    className="form-control"
                                                    min="0"
                                                    step="0.01"
                                                    value={formData.signupFee}
                                                    onChange={(e) => updateField("signupFee", e.target.value)}
                                                    placeholder={translations.entersignupfee }
                                                />
                                            </div>
                                            <div className="form-group">
                                                <MultiDropdown
                                                    label={translations.taxes }
                                                    options={taxOptions}
                                                    selectedValue={taxOptions.filter((t) => formData.taxIds.includes(Number(t.taxid)))}
                                                    onValueChange={(selected) => updateField("taxIds", selected.map((s) => Number(s.taxid)))}
                                                    labelKey="label"
                                                    valueKey="taxid"
                                                    placeholder={
                                                        !formData.country
                                                            ? translations.selectcurrencyfirst 
                                                            : translations.selecttax 
                                                    }
                                                    disabled={!formData.country}
                                                />
                                            </div>
                                        </div>
                                    </>
                                ) : formData.planType ? (
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label htmlFor="membershipLookbackDays">{translations.lookbackdays }</label>
                                            <input
                                                id="membershipLookbackDays"
                                                type="number"
                                                className="form-control"
                                                min="1"
                                                value={formData.lookbackDays}
                                                onChange={(e) => updateField("lookbackDays", e.target.value)}
                                                placeholder={translations.enterlookbackdays }
                                            />
                                        </div>
                                        <div className="form-group empty-group" />
                                    </div>
                                ) : null}

                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.discounttype }</label>
                                        <div className="radio-group">
                                            {discountTypeOptions.map((opt) => (
                                                <label key={opt.value} className="radio-label">
                                                    <input
                                                        type="radio"
                                                        name="membershipDiscountType"
                                                        value={opt.value}
                                                        checked={formData.benefits.discountType === opt.value}
                                                        onChange={() =>
                                                            setFormData((prev) => ({
                                                                ...prev,
                                                                benefits: {
                                                                    ...prev.benefits,
                                                                    discountType: opt.value,
                                                                    ...(opt.value === "fixed" ? { maxDiscountAmount: "" } : {}),
                                                                },
                                                            }))
                                                        }
                                                    />
                                                    {opt.label}
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="membershipDiscountValue">
                                            {translations.discountvalue }
                                            {formData.benefits.discountType === "fixed" ? (
                                                currencySuffix
                                            ) : (
                                                <span className="percentage-sign"> (%)</span>
                                            )}
                                        </label>
                                        <input
                                            id="membershipDiscountValue"
                                            type="number"
                                            className="form-control"
                                            min="0"
                                            step="0.01"
                                            value={formData.benefits.discountValue}
                                            onChange={(e) => updateBenefit("discountValue", e.target.value)}
                                            placeholder={translations.enterdiscountvalue }
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    {formData.benefits.discountType === "percentage" ? (
                                        <>
                                            <div className="form-group">
                                                <label htmlFor="membershipMaxDiscount">
                                                    {translations.maxdiscountcap }{currencySuffix}
                                                </label>
                                                <input
                                                    id="membershipMaxDiscount"
                                                    type="number"
                                                    className="form-control"
                                                    min="0"
                                                    step="0.01"
                                                    value={formData.benefits.maxDiscountAmount}
                                                    onChange={(e) => updateBenefit("maxDiscountAmount", e.target.value)}
                                                    placeholder={translations.maxdiscountplaceholder }
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label htmlFor="membershipMinOrder">
                                                    {translations.minorderamount }{currencySuffix}
                                                </label>
                                                <input
                                                    id="membershipMinOrder"
                                                    type="number"
                                                    className="form-control"
                                                    min="0"
                                                    step="0.01"
                                                    value={formData.benefits.minOrderAmount}
                                                    onChange={(e) => updateBenefit("minOrderAmount", e.target.value)}
                                                    placeholder={translations.minorderplaceholder }
                                                />
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <div className="form-group">
                                                <label htmlFor="membershipMinOrder">
                                                    {translations.minorderamount }{currencySuffix}
                                                </label>
                                                <input
                                                    id="membershipMinOrder"
                                                    type="number"
                                                    className="form-control"
                                                    min="0"
                                                    step="0.01"
                                                    value={formData.benefits.minOrderAmount}
                                                    onChange={(e) => updateBenefit("minOrderAmount", e.target.value)}
                                                    placeholder={translations.minorderplaceholder }
                                                />
                                            </div>
                                            <div className="form-group empty-group" />
                                        </>
                                    )}
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="membershipMonthlyCap">
                                            {translations.monthlydiscountcap }{currencySuffix}
                                        </label>
                                        <input
                                            id="membershipMonthlyCap"
                                            type="number"
                                            className="form-control"
                                            min="0"
                                            step="0.01"
                                            value={formData.benefits.monthlyDiscountLimit}
                                            onChange={(e) => updateBenefit("monthlyDiscountLimit", e.target.value)}
                                            placeholder={translations.monthlydiscountcapplaceholder }
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>{translations.allowcouponstacking }</label>
                                        <div className="switch-wrapper">
                                            <CustomSwitch
                                                checked={formData.benefits.allowCouponStacking}
                                                onChange={(e) => updateBenefit("allowCouponStacking", e.target.checked)}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.freedelivery }</label>
                                        <div className="switch-wrapper">
                                            <CustomSwitch
                                                checked={formData.benefits.freeDelivery}
                                                onChange={(e) => updateBenefit("freeDelivery", e.target.checked)}
                                            />
                                        </div>
                                    </div>
                                    <div className="form-group">
                                        <label>{translations.priorityreservation }</label>
                                        <div className="switch-wrapper">
                                            <CustomSwitch
                                                checked={formData.benefits.priorityReservation}
                                                onChange={(e) => updateBenefit("priorityReservation", e.target.checked)}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="membershipSortOrder">{translations.sortorder }</label>
                                        <input
                                            id="membershipSortOrder"
                                            type="number"
                                            className="form-control"
                                            min="0"
                                            value={formData.sortOrder}
                                            onChange={(e) => updateField("sortOrder", e.target.value)}
                                            placeholder={translations.sortorderplaceholder }
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>{translations.status }</label>
                                        <div className="switch-wrapper">
                                            <CustomSwitch
                                                checked={Boolean(formData.status)}
                                                onChange={(e) => updateField("status", e.target.checked)}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group full-width">
                                        <label>{translations.itemallowances }</label>
                                        {formData.itemAllowances.length > 0 ? (
                                            <div className="allowance-table">
                                                <div className="allowance-head">
                                                    <div>{translations.Item }</div>
                                                    <div>{translations.quantity }</div>
                                                    <div>{translations.period }</div>
                                                    <div className="col-action" />
                                                </div>
                                                <div className="allowance-rows">
                                                    {formData.itemAllowances.map((row, idx) => (
                                                        <div className="allowance-row" key={`${row.itemid}-${idx}`}>
                                                            <Dropdown
                                                                options={filteredItems}
                                                                selectedValue={row.itemid}
                                                                onValueChange={(val) =>
                                                                    setFormData((prev) =>
                                                                        patchAllowanceRow(prev, idx, "itemid", Number(val), filteredItems)
                                                                    )
                                                                }
                                                                labelKey="itemname"
                                                                valueKey="itemid"
                                                                placeholder={translations.selectitem }
                                                            />
                                                            <input
                                                                type="number"
                                                                className="form-control allowance-qty-input"
                                                                min="1"
                                                                value={row.maxQtyPerPeriod}
                                                                onChange={(e) =>
                                                                    setFormData((prev) =>
                                                                        patchAllowanceRow(prev, idx, "maxQtyPerPeriod", Number(e.target.value), filteredItems)
                                                                    )
                                                                }
                                                                placeholder={translations.quantity }
                                                            />
                                                            <Dropdown
                                                                options={allowancePeriodOptions}
                                                                selectedValue={row.period}
                                                                onValueChange={(val) =>
                                                                    setFormData((prev) => patchAllowanceRow(prev, idx, "period", val, filteredItems))
                                                                }
                                                                labelKey="label"
                                                                valueKey="value"
                                                                showSearch={false}
                                                            />
                                                            <div className="col-action">
                                                                <DeleteButton
                                                                    onClick={() => setFormData((prev) => removeAllowanceRow(prev, idx))}
                                                                />
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : null}
                                        <button
                                            type="button"
                                            className="add-allowance-inline-btn"
                                            onClick={() => setFormData((prev) => appendAllowanceRow(prev, filteredItems))}
                                            disabled={filteredItems.length === 0}
                                        >
                                            <AddIcon fontSize="small" />
                                            <span>{translations.additemallowance }</span>
                                        </button>
                                    </div>
                                </div>

                                <div className="button-group">
                                    <button
                                        type="button"
                                        className="btn btn-secondary cancelbtn"
                                        onClick={() => navigate("/Marketing/Membership")}
                                        disabled={saving}
                                    >
                                        {translations.cancel}
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn btn-success submit-btn"
                                        disabled={saving}
                                    >
                                        {translations.update}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
};

export default EditMembershipPlan;
