import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import WorkspacePremiumIcon from "@mui/icons-material/WorkspacePremium";
import AlertMessage from "../Custom/AlertMessage";
import WarningModal from "../Custom/WarningModal";
import PageSkeleton from "../Custom/PageSkeleton";
import FormSkeleton from "../Custom/FormSkeleton";
import RewardsSettings from "../../Components/Marketing/Rewards/RewardsSettings";
import { useAuth } from "../../Middleware/Auth";
import { useLanguage } from "../../Context/useLanguage";
import { useBranchFiscal } from "../../Context/BranchFiscalContext";
import usePermissions from "../../Hooks/usePermissions";
import useSubscriptionModules from "../../Hooks/useSubscriptionModules";
import CheckToken from "../../utils/CheckToken";
import HandleUnauthorized from "../../utils/HandleUnauthorized";
import "../../Scss/Marketing/Rewards/rewards.scss";

const Rewards = () => {
    const navigate = useNavigate();
    const { ownerId, logoutUser, token: authToken } = useAuth();
    const { translations } = useLanguage();
    const { canView, canAdd, canEdit, isManager } = usePermissions();
    const { hasRewardsAccess, loading: moduleLoading } = useSubscriptionModules();

    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const token =
        authToken ||
        localStorage.getItem(import.meta.env.VITE_OWNERTOKEN_NAME) ||
        localStorage.getItem(import.meta.env.VITE_MANAGERTOKEN_NAME);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const { selectedBusiness, loading: contextLoading } = useBranchFiscal();
    const selectedBusinessId = selectedBusiness !== undefined && selectedBusiness !== null && selectedBusiness !== ""
        ? String(selectedBusiness)
        : "";
    const [programLoading, setProgramLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");

    const [program, setProgram] = useState(null);
    const savedProgramRef = useRef(null);
    const [branches, setBranches] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [hasMultipleCurrencies, setHasMultipleCurrencies] = useState(false);

    const canViewProgram = canView("rewards");
    const canEditProgram = canEdit("rewards") || canAdd("rewards");

    useEffect(() => {
        if (translations.loyaltyrewards) {
            document.title = `${translations.loyaltyrewards} | ${softwareName}`;
        }
    }, [translations.loyaltyrewards, softwareName]);

    const fetchProgramForBusiness = useCallback(async (bizId, signal) => {
        if (!bizId || !ownerId || !hasRewardsAccess || !canViewProgram) return;
        if (!CheckToken(token, logoutUser, navigate)) return;

        setProgramLoading(true);
        try {
            const res = await fetch(`${backendUrl}/Owner/Marketing/RewardProgram/${ownerId}/${bizId}`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                signal,
            });
            const data = await res.json().catch(() => ({}));
            if (signal?.aborted) return;
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (!res.ok) {
                setWarningMessage(data.message || translations.servererror);
                return;
            }
            const loadedProgram = data.program || null;
            const loadedBranches = data.branches || [];
            const multiCurr =
                data.hasMultipleCurrencies !== undefined
                    ? Boolean(data.hasMultipleCurrencies)
                    : new Set(
                        loadedBranches
                            .map((b) => String(b?.currency || "").trim().toUpperCase())
                            .filter(Boolean)
                    ).size > 1;
            savedProgramRef.current = loadedProgram;
            setProgram(loadedProgram);
            setBranches(loadedBranches);
            setCurrencyDetails(data.currencyDetails || {});
            setHasMultipleCurrencies(multiCurr);
        } catch (err) {
            if (err?.name === "AbortError") return;
            setWarningMessage(translations.servererror);
        } finally {
            if (!signal?.aborted) {
                setProgramLoading(false);
            }
        }
    }, [ownerId, hasRewardsAccess, canViewProgram, token, logoutUser, navigate, backendUrl, translations.servererror]);

    useEffect(() => {
        savedProgramRef.current = null;
        setProgram(null);
        setBranches([]);
        setCurrencyDetails({});
        setHasMultipleCurrencies(false);
        if (!selectedBusinessId || !hasRewardsAccess || !canViewProgram) return undefined;

        const controller = new AbortController();
        fetchProgramForBusiness(selectedBusinessId, controller.signal);
        return () => controller.abort();
    }, [selectedBusinessId, hasRewardsAccess, canViewProgram, fetchProgramForBusiness]);

    const persistProgram = useCallback(async (programPayload) => {
        if (!selectedBusinessId || !ownerId) return false;
        if (!CheckToken(token, logoutUser, navigate)) return false;

        setSaving(true);
        try {
            const res = await fetch(
                `${backendUrl}/Owner/Marketing/RewardProgram/${ownerId}/${selectedBusinessId}`,
                {
                    method: "PUT",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                    body: JSON.stringify(programPayload),
                }
            );
            const data = await res.json().catch(() => ({}));
            if (HandleUnauthorized(data, logoutUser, navigate)) return false;
            if (!res.ok) {
                setWarningMessage(data.message || translations.servererror);
                return false;
            }
            if (data.program) {
                savedProgramRef.current = data.program;
                setProgram(data.program);
            }
            setAlertMessage(data.message || translations.loyaltyprogramsaved);
            return true;
        } catch {
            setWarningMessage(translations.servererror);
            return false;
        } finally {
            setSaving(false);
        }
    }, [selectedBusinessId, ownerId, token, logoutUser, navigate, backendUrl, translations.servererror, translations.loyaltyprogramsaved]);

    const validateAndPersistSettings = useCallback(async (settingsProgram) => {
        if (!settingsProgram) return false;

        let payloadToSave = settingsProgram;
        if (hasMultipleCurrencies && Array.isArray(branches) && branches.length > 0) {
            const existingOverrides = Array.isArray(settingsProgram.branchRateOverrides)
                ? settingsProgram.branchRateOverrides
                : [];
            const normalizedOverrides = branches.map((br) => {
                const match = existingOverrides.find((ov) => Number(ov?.branchid) === Number(br.branchid));
                return {
                    branchid: Number(br.branchid),
                    enabled: true,
                    pointsPerCurrencyUnit: match?.pointsPerCurrencyUnit ?? settingsProgram.pointsPerCurrencyUnit ?? 1,
                    currencyUnitAmount: match?.currencyUnitAmount ?? settingsProgram.currencyUnitAmount ?? 1,
                    minOrderAmountToEarn: match?.minOrderAmountToEarn ?? settingsProgram.minOrderAmountToEarn ?? 0,
                    pointsPerDiscountUnit: match?.pointsPerDiscountUnit ?? settingsProgram.pointsPerDiscountUnit ?? 100,
                    discountValuePerUnit: match?.discountValuePerUnit ?? settingsProgram.discountValuePerUnit ?? 5,
                };
            });
            for (const ov of normalizedOverrides) {
                if (Number(ov.currencyUnitAmount) < 0.01) {
                    setWarningMessage(translations.loyaltydiscountvaluerequired);
                    return false;
                }
                if (Number(ov.pointsPerDiscountUnit) < 1) {
                    setWarningMessage(translations.loyaltypointscostrequired);
                    return false;
                }
            }
            payloadToSave = { ...settingsProgram, branchRateOverrides: normalizedOverrides };
        } else {
            if (Number(settingsProgram.currencyUnitAmount) < 0.01) {
                setWarningMessage(translations.loyaltydiscountvaluerequired);
                return false;
            }
            if (Number(settingsProgram.pointsPerDiscountUnit) < 1) {
                setWarningMessage(translations.loyaltypointscostrequired);
                return false;
            }
        }
        if (Number(settingsProgram.maxDiscountPercentOfSubtotal) < 0 || Number(settingsProgram.maxDiscountPercentOfSubtotal) > 100) {
            setWarningMessage(translations.percentagecannotexceed99 || translations.loyaltydiscountvaluerequired);
            return false;
        }
        const minPts = Math.max(0, Number(settingsProgram.minPointsToRedeem || 0));
        const maxPts = Math.max(0, Number(settingsProgram.maxPointsPerOrder || 0));
        if (maxPts > 0 && minPts > maxPts) {
            setWarningMessage(`${translations.loyaltyminpointstoredeem} (${minPts}) > ${translations.loyaltymaxpointsperorder} (${maxPts})`);
            return false;
        }
        if (settingsProgram.expiryEnabled && Number(settingsProgram.expiryDaysFromEarnOrActivity) < 1) {
            setWarningMessage(translations.loyaltyexpirydays);
            return false;
        }
        return persistProgram(payloadToSave);
    }, [persistProgram, translations, hasMultipleCurrencies, branches]);

    if (moduleLoading || contextLoading) {
        return <PageSkeleton type="form" fields={8} />;
    }

    return (
        <div className="Rewards-container">
            <div className="rewards-container">
                <h6 className="rewards-headingname">{translations.loyaltyrewards}</h6>

                <div className="rewards-form-container">
                    {alertMessage ? <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} /> : null}
                    {warningMessage ? <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} /> : null}

                    {!canViewProgram ? (
                        <div className="rewards-locked-card">
                            <h4>{translations.permissiondenied}</h4>
                        </div>
                    ) : !hasRewardsAccess ? (
                        <div className="rewards-locked-card">
                            <div className="locked-icon-circle">
                                <WorkspacePremiumIcon />
                            </div>
                            <h4>{translations.premiumfeature}</h4>
                            <p>{translations.loyaltymodulelockeddesc}</p>
                            {!isManager && (
                                <button
                                    type="button"
                                    className="upgrade-plan-btn"
                                    onClick={() => navigate("/System/PlanList")}
                                >
                                    {translations.upgradeplan}
                                </button>
                            )}
                        </div>
                    ) : !selectedBusinessId ? (
                        <div className="rewards-locked-card">
                            <p>{translations.norecordsfound}</p>
                        </div>
                    ) : programLoading || !program ? (
                        <FormSkeleton fields={8} />
                    ) : (
                        <RewardsSettings
                            program={program}
                            onChangeProgram={setProgram}
                            branches={branches}
                            currencyDetails={currencyDetails}
                            hasMultipleCurrencies={hasMultipleCurrencies}
                            canEditProgram={canEditProgram}
                            saving={saving}
                            onSave={() => validateAndPersistSettings(program)}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

export default Rewards;
