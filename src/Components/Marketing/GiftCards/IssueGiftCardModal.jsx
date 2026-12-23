import { useEffect, useState } from "react";
import moment from "moment";
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import "react-phone-number-input/style.css";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CircularProgress from "@mui/material/CircularProgress";
import Dropdown from "../../Dropdown/Dropdown";
import WarningModal from "../../../Pages/Custom/WarningModal";
import { useLanguage } from "../../../Context/useLanguage";
import { formatCurrencyFromDetails } from "../../../utils/FormatCurrency";

const IssueGiftCardModal = ({
    open,
    selectedBusinessId,
    branches = [],
    defaultBranchId = "",
    presetAmounts = [25, 50, 100, 200],
    allowCustomAmount = true,
    minCustomAmount = 10,
    maxCustomAmount = 1000,
    currencyConfigs = [],
    currencyDetails = {},
    ownerId,
    token,
    backendUrl,
    onClose,
    onSuccess,
    onWarning,
    onUnauthorized,
}) => {
    const { translations } = useLanguage();
    const [amount, setAmount] = useState("");
    const [branchId, setBranchId] = useState("");
    const [paymentMethod, setPaymentMethod] = useState("Cash");
    const [purchaserName, setPurchaserName] = useState("");
    const [purchaserPhone, setPurchaserPhone] = useState("");
    const [purchaserPhoneError, setPurchaserPhoneError] = useState("");
    const [purchaserEmail, setPurchaserEmail] = useState("");
    const [expiryDays, setExpiryDays] = useState("");
    const [reason, setReason] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [localWarning, setLocalWarning] = useState("");
    const [issuedResult, setIssuedResult] = useState(null);
    const [copiedField, setCopiedField] = useState("");

    const showWarningError = (msg) => {
        const cleanMsg = msg || translations.servererror;
        if (typeof onWarning === "function") {
            onWarning(cleanMsg);
        } else {
            setLocalWarning(cleanMsg);
        }
    };

    const selectedBranchObj = branches.find((b) => String(b.branchid) === String(branchId)) || null;
    const activeCurrencyDetails = selectedBranchObj || currencyDetails;
    const activeCurrCode = String(activeCurrencyDetails?.currency || "").trim().toUpperCase();
    const matchedCurrConfig = activeCurrCode
        ? (Array.isArray(currencyConfigs) ? currencyConfigs : []).find(
            (c) => String(c?.currency || "").trim().toUpperCase() === activeCurrCode
        )
        : null;
    const effectivePresetAmounts = Array.isArray(matchedCurrConfig?.presetAmounts) && matchedCurrConfig.presetAmounts.length > 0
        ? matchedCurrConfig.presetAmounts
        : presetAmounts;
    const effectiveMinCustomAmount = matchedCurrConfig?.minCustomAmount ?? minCustomAmount;
    const effectiveMaxCustomAmount = matchedCurrConfig?.maxCustomAmount ?? maxCustomAmount;

    useEffect(() => {
        if (!open) return;
        const initBranchId = (defaultBranchId && branches.some((b) => String(b.branchid) === String(defaultBranchId)))
            ? String(defaultBranchId)
            : branches[0]?.branchid != null
                ? String(branches[0].branchid)
                : "";
        const initBranchObj = branches.find((b) => String(b.branchid) === initBranchId) || null;
        const initCurrCode = String(initBranchObj?.currency || currencyDetails?.currency || "").trim().toUpperCase();
        const initCfg = initCurrCode
            ? (Array.isArray(currencyConfigs) ? currencyConfigs : []).find((c) => String(c?.currency || "").trim().toUpperCase() === initCurrCode)
            : null;
        const initPresets = Array.isArray(initCfg?.presetAmounts) && initCfg.presetAmounts.length > 0
            ? initCfg.presetAmounts
            : presetAmounts;
        const initMin = initCfg?.minCustomAmount ?? minCustomAmount;
        setAmount(String(initPresets[0] || initMin || 25));
        setBranchId(initBranchId);
        setPaymentMethod("Cash");
        setPurchaserName("");
        setPurchaserPhone("");
        setPurchaserPhoneError("");
        setPurchaserEmail("");
        setExpiryDays("");
        setReason("");
        setLocalWarning("");
        setIssuedResult(null);
        setCopiedField("");
    }, [open, branches, defaultBranchId, presetAmounts, minCustomAmount, currencyConfigs, currencyDetails]);

    if (!open) return null;

    const fmt = (val) => formatCurrencyFromDetails(val || 0, activeCurrencyDetails);

    const handleCopy = async (value, fieldName) => {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(String(value));
            setCopiedField(fieldName);
            setTimeout(() => setCopiedField(""), 1800);
        } catch {
            // Clipboard may be unavailable in restricted contexts
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const numericAmount = Number(amount);
        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
            showWarningError(translations.gcinvalidamount);
            return;
        }
        if (allowCustomAmount) {
            if (numericAmount < Number(effectiveMinCustomAmount || 1) || numericAmount > Number(effectiveMaxCustomAmount || 100000)) {
                showWarningError(`${translations.gcinvalidamount} (${fmt(effectiveMinCustomAmount)} - ${fmt(effectiveMaxCustomAmount)})`);
                return;
            }
        }
        if (purchaserPhone.trim()) {
            try {
                if (!isValidPhoneNumber(purchaserPhone)) {
                    setPurchaserPhoneError(translations.invalidphonenumber);
                    showWarningError(translations.invalidphonenumber);
                    return;
                }
            } catch {
                setPurchaserPhoneError(translations.invalidphonenumber);
                showWarningError(translations.invalidphonenumber);
                return;
            }
        }

        setSubmitting(true);
        try {
            const url = `${backendUrl}/Owner/Marketing/IssueGiftCard/${ownerId}`;

            const payload = {
                businessId: Number(selectedBusinessId),
                branchId: branchId ? Number(branchId) : undefined,
                amount: numericAmount,
                paymentMethod,
                purchaserName: purchaserName.trim() || undefined,
                purchaserPhone: purchaserPhone.trim() || undefined,
                purchaserEmail: purchaserEmail.trim() || undefined,
                ...(expiryDays !== "" && Number(expiryDays) >= 0 ? { expiryDays: Number(expiryDays) } : {}),
                reason: reason.trim() || undefined,
            };

            const res = await fetch(url, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify(payload),
            });
            const data = await res.json().catch(() => ({}));
            if (onUnauthorized && onUnauthorized(data)) return;
            if (!res.ok) {
                showWarningError(data.message || translations.servererror);
                return;
            }

            setIssuedResult({
                card: data.giftCard,
                formattedCode: data.formattedCode || data.plainCode || data.giftCard?.maskedCode,
                plainCode: data.plainCode || data.formattedCode,
            });
            if (onSuccess) onSuccess(data.message || translations.gcissuedsuccess, false);
        } catch {
            showWarningError(translations.servererror);
        } finally {
            setSubmitting(false);
        }
    };

    const validateOptionalPhone = (value, setField, setFieldError) => {
        const nextValue = value || "";
        setField(nextValue);
        if (!nextValue.trim()) {
            setFieldError("");
            return;
        }
        try {
            if (isValidPhoneNumber(nextValue)) {
                setFieldError("");
            } else if (nextValue.length >= 10) {
                setFieldError(translations.invalidphonenumber);
            } else {
                setFieldError("");
            }
        } catch {
            setFieldError(nextValue.length >= 10 ? translations.invalidphonenumber : "");
        }
    };

    const handleClose = () => {
        if (!submitting) onClose?.();
    };

    return (
        <>
            <div className="modal fade show mw-modal" tabIndex="-1" role="dialog" aria-modal="true" onClick={handleClose}>
                <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title">
                                {translations.gcissuecard}
                            </h5>
                            <button type="button" className="btn-close closebtn" onClick={handleClose} disabled={submitting} aria-label={translations.close} />
                        </div>

                        {issuedResult ? (
                            <>
                                <div className="modal-body mw-modal-body">
                                    <div className="mw-issued-reveal">
                                        <div className="mw-issued-success-title">
                                            <CheckCircleOutlineIcon />
                                            <span>{translations.gcissuedsuccess}</span>
                                        </div>
                                        <p className="mw-issued-sub">
                                            {translations.gconetimecredentialsnotice}
                                        </p>
                                        <div>
                                            <small className="mw-issued-field-label">{translations.gccardcode}</small>
                                            <div className="mw-code-row">
                                                <span>{issuedResult.formattedCode}</span>
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-primary"
                                                    onClick={() => handleCopy(issuedResult.plainCode || issuedResult.formattedCode, "code")}
                                                >
                                                    <ContentCopyIcon fontSize="small" />{" "}
                                                    {copiedField === "code" ? translations.copied : translations.copy}
                                                </button>
                                            </div>
                                        </div>
                                        <div className="mw-issued-meta-row">
                                            <span>{translations.currentbalance}: <strong>{fmt(issuedResult.card?.currentBalance)}</strong></span>
                                            {issuedResult.card?.expiresAt ? (
                                                <span>{translations.expirydate}: {issuedResult.card.expiresAtFormatted || moment(issuedResult.card.expiresAt).format("DD/MM/YYYY")}</span>
                                            ) : null}
                                        </div>
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-success submit-btn" onClick={onClose}>
                                        {translations.done}
                                    </button>
                                </div>
                            </>
                        ) : (
                            <form onSubmit={handleSubmit} noValidate>
                                <div className="modal-body mw-modal-body">
                                    <div className="mw-sections-stack">
                                        <div className="mw-field">
                                            <label>{translations.Amount}</label>
                                            <div className="mw-chip-group mw-chip-group--mb">
                                                {effectivePresetAmounts.map((preset) => (
                                                    <button
                                                        key={preset}
                                                        type="button"
                                                        className={`mw-chip ${Number(amount) === Number(preset) ? "active" : ""}`}
                                                        onClick={() => setAmount(String(preset))}
                                                    >
                                                        {fmt(preset)}
                                                    </button>
                                                ))}
                                            </div>
                                            {allowCustomAmount && (
                                                <input
                                                    type="number"
                                                    min="1"
                                                    step="0.01"
                                                    value={amount}
                                                    onChange={(e) => setAmount(e.target.value)}
                                                    placeholder={translations.enteramount}
                                                    required
                                                />
                                            )}
                                        </div>

                                        <div className="mw-form-grid">
                                            {branches.length > 0 && (
                                                <div className="mw-field">
                                                    <label>{translations.branch}</label>
                                                    <Dropdown
                                                        options={branches.map((b) => ({ label: b.branchname, value: String(b.branchid) }))}
                                                        selectedValue={selectedBranchObj ? String(selectedBranchObj.branchid) : ""}
                                                        onValueChange={(val) => {
                                                            const nextId = val || "";
                                                            setBranchId(nextId);
                                                            const nextBr = branches.find((b) => String(b.branchid) === String(nextId));
                                                            const nextCurr = String(nextBr?.currency || "").trim().toUpperCase();
                                                            const nextCfg = nextCurr
                                                                ? (Array.isArray(currencyConfigs) ? currencyConfigs : []).find(
                                                                    (c) => String(c?.currency || "").trim().toUpperCase() === nextCurr
                                                                )
                                                                : null;
                                                            const nextPresets = Array.isArray(nextCfg?.presetAmounts) && nextCfg.presetAmounts.length > 0
                                                                ? nextCfg.presetAmounts
                                                                : presetAmounts;
                                                            if (effectivePresetAmounts.some((p) => Number(p) === Number(amount))) {
                                                                setAmount(String(nextPresets[0] || nextCfg?.minCustomAmount || minCustomAmount || 25));
                                                            }
                                                        }}
                                                        labelKey="label"
                                                        valueKey="value"
                                                        placeholder={translations.selectbranch}
                                                    />
                                                </div>
                                            )}

                                            <div className="mw-field">
                                                <label>{translations.paymentmethod}</label>
                                                <Dropdown
                                                    options={[
                                                        { label: translations.cash, value: "Cash" },
                                                        { label: translations.online, value: "Online" },
                                                    ]}
                                                    selectedValue={paymentMethod}
                                                    onValueChange={(val) => setPaymentMethod(val || "Cash")}
                                                    labelKey="label"
                                                    valueKey="value"
                                                    showSearch={false}
                                                />
                                            </div>

                                            <div className="mw-field">
                                                <label>{translations.loyaltyexpirydays}</label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={expiryDays}
                                                    onChange={(e) => setExpiryDays(e.target.value)}
                                                    placeholder={translations.loyaltyexpirydaysplaceholder}
                                                />
                                            </div>
                                        </div>

                                        <div className="mw-form-grid">
                                            <div className="mw-field">
                                                <label>{translations.gcpurchasername}</label>
                                                <input
                                                    type="text"
                                                    value={purchaserName}
                                                    onChange={(e) => setPurchaserName(e.target.value)}
                                                    placeholder={translations.gcpurchasernameplaceholder}
                                                />
                                            </div>
                                            <div className="mw-field">
                                                <label>{translations.phone}</label>
                                                <div className={`phone-input-wrapper ${purchaserPhoneError ? "has-phone-error" : ""}`}>
                                                    <PhoneInput
                                                        international
                                                        defaultCountry="IN"
                                                        placeholder={translations.phonenumberplaceholder}
                                                        value={purchaserPhone}
                                                        onChange={(val) => validateOptionalPhone(val, setPurchaserPhone, setPurchaserPhoneError)}
                                                    />
                                                    {purchaserPhoneError ? <div className="phone-error-message">{purchaserPhoneError}</div> : null}
                                                </div>
                                            </div>
                                            <div className="mw-field">
                                                <label>{translations.email}</label>
                                                <input
                                                    type="email"
                                                    value={purchaserEmail}
                                                    onChange={(e) => setPurchaserEmail(e.target.value)}
                                                    placeholder={translations.emailidplaceholder}
                                                />
                                            </div>
                                        </div>

                                        <div className="mw-field">
                                            <label>{translations.note}</label>
                                            <input
                                                type="text"
                                                value={reason}
                                                onChange={(e) => setReason(e.target.value)}
                                                placeholder={translations.enternote}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="modal-footer">
                                    <button type="button" className="btn btn-secondary cancelbtn" onClick={handleClose} disabled={submitting}>
                                        {translations.cancel}
                                    </button>
                                    <button type="submit" className="btn btn-success submit-btn" disabled={submitting}>
                                        {submitting ? <CircularProgress size={18} color="inherit" /> : translations.gcissuecard}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            </div>
            <div className="modal-backdrop fade show modal-backdrop-top" onClick={handleClose} />
            {localWarning ? <WarningModal message={localWarning} onClose={() => setLocalWarning("")} /> : null}
        </>
    );
};

export default IssueGiftCardModal;
