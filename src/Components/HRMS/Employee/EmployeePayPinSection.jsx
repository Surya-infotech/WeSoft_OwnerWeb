import { useCallback, useEffect, useState } from "react";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import CasinoIcon from "@mui/icons-material/Casino";
import LockIcon from "@mui/icons-material/Lock";
import PaymentsIcon from "@mui/icons-material/Payments";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import { IconButton, Tooltip } from "@mui/material";
import CustomSwitch from "../../../Pages/Custom/CustomSwitch";
import Dropdown from "../../Dropdown/Dropdown";
import LoadingSpinner from "../../../Pages/Custom/LoadingSpinner";
import AlertMessage from "../../../Pages/Custom/AlertMessage";
import WarningModal from "../../../Pages/Custom/WarningModal";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import { formatStaffDate } from "../../../utils/staffDateTimeFormat";
import { useNavigate } from "react-router-dom";

const DEFAULT_PAY_PROFILE_STATE = {
    payType: "hourly",
    payFrequency: "weekly",
    baseRate: "",
    overtimeMultiplier: "1.5",
    standardDailyHours: "8",
    standardWeeklyHours: "40",
    overtimeEligible: true,
    taxDeductionPercent: "0",
    bankAccountMeta: {
        accountHolder: "",
        ibanOrAccountNo: "",
        bankName: "",
    },
    clockPin: "",
    confirmPin: "",
};

const inferDefaultPayFrequency = (payType) => {
    if (payType === "monthly_salary") return "monthly";
    if (payType === "daily_wage") return "daily";
    return "weekly";
};

const normalizePayProfileToForm = (profile = {}) => ({
    payType: profile.payType || "hourly",
    payFrequency: profile.payFrequency || inferDefaultPayFrequency(profile.payType),
    baseRate: profile.baseRate !== undefined && profile.baseRate !== null ? String(profile.baseRate) : "",
    overtimeMultiplier: profile.overtimeMultiplier !== undefined && profile.overtimeMultiplier !== null ? String(profile.overtimeMultiplier) : "1.5",
    standardDailyHours: profile.standardDailyMinutes ? String(Math.round((profile.standardDailyMinutes / 60) * 100) / 100) : "8",
    standardWeeklyHours: profile.standardWeeklyMinutes ? String(Math.round((profile.standardWeeklyMinutes / 60) * 100) / 100) : "40",
    overtimeEligible: profile.overtimeEligible !== undefined ? Boolean(profile.overtimeEligible) : true,
    taxDeductionPercent: profile.taxDeductionPercent !== undefined && profile.taxDeductionPercent !== null ? String(profile.taxDeductionPercent) : "0",
    bankAccountMeta: {
        accountHolder: profile.bankAccountMeta?.accountHolder || "",
        ibanOrAccountNo: profile.bankAccountMeta?.ibanOrAccountNo || "",
        bankName: profile.bankAccountMeta?.bankName || "",
    },
    clockPin: "",
    confirmPin: "",
});

const buildPayProfilePayload = (state = {}) => {
    const dailyHrs = Math.max(1, Math.min(24, Number(state.standardDailyHours) || 8));
    const weeklyHrs = Math.max(1, Math.min(168, Number(state.standardWeeklyHours) || 40));
    return {
        payType: state.payType || "hourly",
        payFrequency: state.payFrequency || inferDefaultPayFrequency(state.payType),
        baseRate: Math.max(0, Number(state.baseRate) || 0),
        overtimeMultiplier: Math.max(1, Math.min(5, Number(state.overtimeMultiplier) || 1.5)),
        standardDailyMinutes: Math.round(dailyHrs * 60),
        standardWeeklyMinutes: Math.round(weeklyHrs * 60),
        overtimeEligible: Boolean(state.overtimeEligible),
        taxDeductionPercent: Math.max(0, Math.min(100, Number(state.taxDeductionPercent) || 0)),
        bankAccountMeta: {
            accountHolder: String(state.bankAccountMeta?.accountHolder || "").trim(),
            ibanOrAccountNo: String(state.bankAccountMeta?.ibanOrAccountNo || "").trim(),
            bankName: String(state.bankAccountMeta?.bankName || "").trim(),
        },
    };
};

const validateClockPinInputs = (clockPin, confirmPin, translations) => {
    const pin = String(clockPin || "").trim();
    const confirm = String(confirmPin || "").trim();
    if (!pin && !confirm) return { ok: true, hasPin: false };
    if (!/^\d{4}$/.test(pin)) {
        return { ok: false, message: translations.invalidclockpin };
    }
    if (pin !== confirm) {
        return { ok: false, message: translations.pinmismatch };
    }
    return { ok: true, hasPin: true, pin };
};

const EmployeePayPinSection = ({
    employeeId = null,
    canManage = true,
}) => {
    const { translations } = useLanguage();
    const { ownerId, logoutUser, token } = useAuth();
    const navigate = useNavigate();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [current, setCurrent] = useState(DEFAULT_PAY_PROFILE_STATE);
    const [hasClockPin, setHasClockPin] = useState(false);
    const [pinUpdatedAt, setPinUpdatedAt] = useState(null);
    const [activeCurrency, setActiveCurrency] = useState("");
    const [activeDateFormat, setActiveDateFormat] = useState("DD/MM/YYYY");
    const [loading, setLoading] = useState(true);
    const [savingProfile, setSavingProfile] = useState(false);
    const [savingPin, setSavingPin] = useState(false);
    const [showPin, setShowPin] = useState(false);
    const [alertMsg, setAlertMsg] = useState("");
    const [warningMsg, setWarningMsg] = useState("");
    const [showWarning, setShowWarning] = useState(false);

    const updateState = (updater) => {
        setCurrent((prev) => (typeof updater === "function" ? updater(prev) : { ...prev, ...updater }));
    };

    const fetchPayProfile = useCallback(async () => {
        if (!employeeId || !ownerId) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        setLoading(true);
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/HRMS/GetPayProfile/${ownerId}/${employeeId}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok && data?.payProfile) {
                setCurrent(normalizePayProfileToForm(data.payProfile));
                setHasClockPin(Boolean(data.payProfile.hasClockPin));
                setPinUpdatedAt(data.payProfile.pinUpdatedAt || null);
                setActiveCurrency(data.currencysymbol || "");
                setActiveDateFormat(data.dateFormat || "DD/MM/YYYY");
            } else if (!response.ok) {
                setWarningMsg(data?.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMsg(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [employeeId, ownerId, token, logoutUser, navigate, adminPanelBackendPath, translations.servererror]);

    useEffect(() => {
        fetchPayProfile();
    }, [fetchPayProfile]);

    const handleGeneratePin = () => {
        const randomPin = String(Math.floor(1000 + Math.random() * 9000));
        updateState((prev) => ({
            ...prev,
            clockPin: randomPin,
            confirmPin: randomPin,
        }));
        setShowPin(true);
    };

    const handleSavePayProfile = async () => {
        if (!employeeId) return;
        if (!CheckToken(token, logoutUser, navigate)) return;

        setSavingProfile(true);
        setAlertMsg("");
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/HRMS/UpdatePayProfile/${ownerId}/${employeeId}`,
                {
                    method: "PUT",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                    body: JSON.stringify(buildPayProfilePayload(current)),
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                if (data?.payProfile) {
                    setCurrent((prev) => ({
                        ...normalizePayProfileToForm(data.payProfile),
                        clockPin: prev.clockPin,
                        confirmPin: prev.confirmPin,
                    }));
                    setHasClockPin(Boolean(data.payProfile.hasClockPin));
                    setPinUpdatedAt(data.payProfile.pinUpdatedAt || null);
                }
                setAlertMsg(translations.payprofilesaved);
            } else {
                setWarningMsg(data?.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMsg(translations.servererror);
            setShowWarning(true);
        } finally {
            setSavingProfile(false);
        }
    };

    const handleSaveClockPin = async () => {
        if (!employeeId) return;
        const pinCheck = validateClockPinInputs(current.clockPin, current.confirmPin, translations);
        if (!pinCheck.ok) {
            setWarningMsg(pinCheck.message);
            setShowWarning(true);
            return;
        }
        if (!pinCheck.hasPin) {
            setWarningMsg(translations.invalidclockpin);
            setShowWarning(true);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;

        setSavingPin(true);
        setAlertMsg("");
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/HRMS/SetClockPin/${ownerId}/${employeeId}`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                    body: JSON.stringify({ clockPin: pinCheck.pin }),
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setHasClockPin(true);
                setPinUpdatedAt(data?.payProfile?.pinUpdatedAt || new Date().toISOString());
                updateState((prev) => ({ ...prev, clockPin: "", confirmPin: "" }));
                setAlertMsg(translations.clockpinsaved);
            } else {
                const msg =
                    response.status === 409
                        ? translations.pinduplicatebranch
                        : data?.message || translations.servererror;
                setWarningMsg(msg);
                setShowWarning(true);
            }
        } catch {
            setWarningMsg(translations.servererror);
            setShowWarning(true);
        } finally {
            setSavingPin(false);
        }
    };

    const handleClearClockPin = async () => {
        if (!employeeId) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        setSavingPin(true);
        setAlertMsg("");
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/HRMS/ClearClockPin/${ownerId}/${employeeId}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setHasClockPin(false);
                setPinUpdatedAt(null);
                updateState((prev) => ({ ...prev, clockPin: "", confirmPin: "" }));
                setAlertMsg(translations.clockpincleared);
            } else {
                setWarningMsg(data?.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMsg(translations.servererror);
            setShowWarning(true);
        } finally {
            setSavingPin(false);
        }
    };

    const payTypeOptions = [
        { id: "hourly", name: translations.hourly },
        { id: "monthly_salary", name: translations.monthlysalary },
        { id: "daily_wage", name: translations.dailywage },
    ];

    const payFrequencyOptions = [
        { id: "daily", name: translations.daily },
        { id: "weekly", name: translations.weekly },
        { id: "biweekly", name: translations.biweekly },
        { id: "monthly", name: translations.monthly },
    ];

    if (loading) {
        return <LoadingSpinner type="form" fields={6} />;
    }

    return (
        <div className="employee-pay-pin-section">
            {alertMsg && <AlertMessage message={alertMsg} type="success" onClose={() => setAlertMsg("")} />}
            {showWarning && <WarningModal message={warningMsg} onClose={() => setShowWarning(false)} />}

            {/* Card 1: Pay & Overtime Rules */}
            <div className="pay-pin-card">
                <div className="pay-pin-card-head">
                    <div className="pay-pin-card-title">
                        <PaymentsIcon fontSize="small" />
                        <h4>{translations.payconfiguration}</h4>
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <Dropdown
                            label={translations.paytype}
                            options={payTypeOptions}
                            selectedValue={current.payType}
                            onValueChange={(val) =>
                                updateState((prev) => ({
                                    ...prev,
                                    payType: val,
                                    overtimeEligible: val === "hourly" ? true : prev.overtimeEligible,
                                }))
                            }
                            labelKey="name"
                            valueKey="id"
                            showSearch={false}
                            disabled={!canManage}
                        />
                    </div>
                    <div className="form-group">
                        <label htmlFor="baseRate">
                            {translations.baserate} {activeCurrency ? `(${activeCurrency})` : ""}
                        </label>
                        <input
                            type="number"
                            id="baseRate"
                            min="0"
                            step="0.01"
                            placeholder={translations.baserateplaceholder}
                            value={current.baseRate}
                            disabled={!canManage}
                            onChange={(e) => updateState((prev) => ({ ...prev, baseRate: e.target.value }))}
                        />
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="standardDailyHours">{translations.standarddailyhours}</label>
                        <input
                            type="number"
                            id="standardDailyHours"
                            min="1"
                            max="24"
                            step="0.5"
                            placeholder={translations.standarddailyhoursplaceholder}
                            value={current.standardDailyHours}
                            disabled={!canManage}
                            onChange={(e) => updateState((prev) => ({ ...prev, standardDailyHours: e.target.value }))}
                        />
                    </div>
                    <div className="form-group">
                        <label htmlFor="standardWeeklyHours">{translations.standardweeklyhours}</label>
                        <input
                            type="number"
                            id="standardWeeklyHours"
                            min="1"
                            max="168"
                            step="0.5"
                            placeholder={translations.standardweeklyhoursplaceholder}
                            value={current.standardWeeklyHours}
                            disabled={!canManage}
                            onChange={(e) => updateState((prev) => ({ ...prev, standardWeeklyHours: e.target.value }))}
                        />
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label>{translations.overtimeeligible}</label>
                        <div className="switch-wrapper">
                            <CustomSwitch
                                checked={Boolean(current.overtimeEligible)}
                                disabled={!canManage}
                                onChange={(e) =>
                                    updateState((prev) => ({ ...prev, overtimeEligible: e.target.checked }))
                                }
                            />
                        </div>
                    </div>
                    <div className="form-group">
                        <label htmlFor="overtimeMultiplier">{translations.overtimemultiplier}</label>
                        <input
                            type="number"
                            id="overtimeMultiplier"
                            min="1"
                            max="5"
                            step="0.1"
                            placeholder={translations.overtimemultiplierplaceholder}
                            value={current.overtimeMultiplier}
                            disabled={!canManage || !current.overtimeEligible}
                            onChange={(e) =>
                                updateState((prev) => ({ ...prev, overtimeMultiplier: e.target.value }))
                            }
                        />
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="taxDeductionPercent">{translations.taxdeductionpercent}</label>
                        <input
                            type="number"
                            id="taxDeductionPercent"
                            min="0"
                            max="100"
                            step="0.1"
                            placeholder={translations.taxdeductionpercentplaceholder}
                            value={current.taxDeductionPercent}
                            disabled={!canManage}
                            onChange={(e) =>
                                updateState((prev) => ({ ...prev, taxDeductionPercent: e.target.value }))
                            }
                        />
                    </div>
                    <div className="form-group">
                        <Dropdown
                            label={translations.payfrequency}
                            options={payFrequencyOptions}
                            selectedValue={current.payFrequency}
                            onValueChange={(val) =>
                                updateState((prev) => ({
                                    ...prev,
                                    payFrequency: val || "weekly",
                                }))
                            }
                            labelKey="name"
                            valueKey="id"
                            showSearch={false}
                            disabled={!canManage}
                        />
                    </div>
                </div>

                <div className="pay-sub-heading">
                    <AccountBalanceIcon fontSize="small" />
                    <h5>{translations.bankdetails}</h5>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="bankAccountHolder">{translations.accountholder}</label>
                        <input
                            type="text"
                            id="bankAccountHolder"
                            autoComplete="off"
                            placeholder={translations.accountholderplaceholder}
                            value={current.bankAccountMeta?.accountHolder || ""}
                            disabled={!canManage}
                            onChange={(e) =>
                                updateState((prev) => ({
                                    ...prev,
                                    bankAccountMeta: {
                                        ...(prev.bankAccountMeta || {}),
                                        accountHolder: e.target.value,
                                    },
                                }))
                            }
                        />
                    </div>
                    <div className="form-group">
                        <label htmlFor="bankName">{translations.bankname}</label>
                        <input
                            type="text"
                            id="bankName"
                            autoComplete="off"
                            placeholder={translations.banknameplaceholder}
                            value={current.bankAccountMeta?.bankName || ""}
                            disabled={!canManage}
                            onChange={(e) =>
                                updateState((prev) => ({
                                    ...prev,
                                    bankAccountMeta: {
                                        ...(prev.bankAccountMeta || {}),
                                        bankName: e.target.value,
                                    },
                                }))
                            }
                        />
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="ibanOrAccountNo">{translations.ibanoraccountno}</label>
                        <input
                            type="text"
                            id="ibanOrAccountNo"
                            autoComplete="off"
                            placeholder={translations.ibanoraccountnoplaceholder}
                            value={current.bankAccountMeta?.ibanOrAccountNo || ""}
                            disabled={!canManage}
                            onChange={(e) =>
                                updateState((prev) => ({
                                    ...prev,
                                    bankAccountMeta: {
                                        ...(prev.bankAccountMeta || {}),
                                        ibanOrAccountNo: e.target.value,
                                    },
                                }))
                            }
                        />
                    </div>
                </div>

                {canManage && (
                    <div className="pay-card-actions">
                        <button
                            type="button"
                            className="btn btn-success submit-btn"
                            disabled={savingProfile}
                            onClick={handleSavePayProfile}
                        >
                            {savingProfile ? translations.saving : translations.savepayprofile}
                        </button>
                    </div>
                )}
            </div>

            {/* Card 2: Quick Time-Clock PIN (4 digits) */}
            <div className="pay-pin-card">
                <div className="pay-pin-card-head">
                    <div className="pay-pin-card-title">
                        <LockIcon fontSize="small" />
                        <h4>{translations.timeclockpin}</h4>
                    </div>
                    <span className={`pin-status-badge ${hasClockPin ? "configured" : "unset"}`}>
                        {hasClockPin ? translations.pinconfigured : translations.pinnotset}
                        {hasClockPin && pinUpdatedAt ? ` · ${formatStaffDate(pinUpdatedAt, activeDateFormat)}` : ""}
                    </span>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="clockPinInput">{translations.newpin}</label>
                        <div className="pin-input-with-actions">
                            <input
                                type={showPin ? "text" : "password"}
                                id="clockPinInput"
                                inputMode="numeric"
                                autoComplete="new-password"
                                maxLength={4}
                                placeholder={translations.newpinplaceholder}
                                value={current.clockPin || ""}
                                disabled={!canManage}
                                onChange={(e) => {
                                    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 4);
                                    updateState((prev) => ({ ...prev, clockPin: digitsOnly }));
                                }}
                            />
                            <Tooltip title={showPin ? translations.hide : translations.view}>
                                <IconButton
                                    type="button"
                                    size="small"
                                    onClick={() => setShowPin((s) => !s)}
                                    disabled={!canManage}
                                >
                                    {showPin ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                                </IconButton>
                            </Tooltip>
                            <Tooltip title={translations.generatepin}>
                                <IconButton
                                    type="button"
                                    size="small"
                                    onClick={handleGeneratePin}
                                    disabled={!canManage}
                                >
                                    <CasinoIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        </div>
                    </div>

                    <div className="form-group">
                        <label htmlFor="confirmClockPinInput">{translations.confirmpin}</label>
                        <input
                            type={showPin ? "text" : "password"}
                            id="confirmClockPinInput"
                            inputMode="numeric"
                            autoComplete="new-password"
                            maxLength={4}
                            placeholder={translations.confirmpinplaceholder}
                            value={current.confirmPin || ""}
                            disabled={!canManage}
                            onChange={(e) => {
                                const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 4);
                                updateState((prev) => ({ ...prev, confirmPin: digitsOnly }));
                            }}
                        />
                    </div>
                </div>

                {canManage && (
                    <div className="pay-card-actions">
                        {hasClockPin && (
                            <button
                                type="button"
                                className="btn btn-secondary cancelbtn"
                                disabled={savingPin}
                                onClick={handleClearClockPin}
                            >
                                {translations.clearpin}
                            </button>
                        )}
                        <button
                            type="button"
                            className="btn btn-success submit-btn"
                            disabled={savingPin || (!current.clockPin && !current.confirmPin)}
                            onClick={handleSaveClockPin}
                        >
                            {savingPin ? translations.saving : translations.savepin}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default EmployeePayPinSection;
