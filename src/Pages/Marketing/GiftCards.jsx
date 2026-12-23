import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import CardGiftcardIcon from "@mui/icons-material/CardGiftcard";
import TuneIcon from "@mui/icons-material/Tune";
import WorkspacePremiumIcon from "@mui/icons-material/WorkspacePremium";
import AlertMessage from "../Custom/AlertMessage";
import WarningModal from "../Custom/WarningModal";
import PageSkeleton from "../Custom/PageSkeleton";
import IssuedCardsTab from "../../Components/Marketing/GiftCards/IssuedCardsTab";
import GiftCardSettingsTab from "../../Components/Marketing/GiftCards/GiftCardSettingsTab";
import { useAuth } from "../../Middleware/Auth";
import { useLanguage } from "../../Context/useLanguage";
import { useBranchFiscal } from "../../Context/BranchFiscalContext";
import usePermissions from "../../Hooks/usePermissions";
import useSubscriptionModules from "../../Hooks/useSubscriptionModules";
import CheckToken from "../../utils/CheckToken";
import HandleUnauthorized from "../../utils/HandleUnauthorized";
import "../../Scss/Marketing/GiftCards/giftcards.scss";

const GiftCards = () => {
    const navigate = useNavigate();
    const { ownerId, logoutUser, token: authToken } = useAuth();
    const { translations } = useLanguage();
    const { canView, canAdd, canEdit, canExport, isManager } = usePermissions();
    const { hasGiftCardsAccess, loading: moduleLoading } = useSubscriptionModules();
    const { selectedBusiness, loading: contextLoading } = useBranchFiscal();

    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const token =
        authToken ||
        localStorage.getItem(import.meta.env.VITE_OWNERTOKEN_NAME) ||
        localStorage.getItem(import.meta.env.VITE_MANAGERTOKEN_NAME);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const selectedBusinessId =
        selectedBusiness !== undefined && selectedBusiness !== null && selectedBusiness !== ""
            ? String(selectedBusiness)
            : "";

    const [activeTab, setActiveTab] = useState("cards");
    const [settingLoading, setSettingLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [setting, setSetting] = useState(null);
    const [branches, setBranches] = useState([]);
    const [hasMultipleCurrencies, setHasMultipleCurrencies] = useState(false);
    const [availableCurrencies, setAvailableCurrencies] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");

    const canViewGiftCards = canView("giftCards");
    const canAddGiftCards = canAdd("giftCards");
    const canEditGiftCards = canEdit("giftCards");
    const canExportGiftCards = canExport("giftCards");
    const canViewGiftCardReport = canView("giftCardLiabilityReport") || canView("giftCardCashbackReport") || canView("giftCards");

    useEffect(() => {
        if (translations.giftcards) {
            document.title = `${translations.giftcards} | ${softwareName}`;
        }
    }, [translations.giftcards, softwareName]);

    const handleUnauthorized = useCallback(
        (data) => HandleUnauthorized(data, logoutUser, navigate),
        [logoutUser, navigate]
    );

    const fetchSettingsForBusiness = useCallback(async (bizId, signal) => {
        if (!bizId || !ownerId || !hasGiftCardsAccess || !canViewGiftCards) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        setSettingLoading(true);
        try {
            const res = await fetch(`${backendUrl}/Owner/Marketing/GiftCardSettings/${ownerId}/${bizId}`, {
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
            const loadedSetting = data.setting || {
                status: true,
                presetAmounts: [25, 50, 100, 200],
                allowCustomAmount: true,
                minCustomAmount: 10,
                maxCustomAmount: 1000,
                expiryDays: 0,
                currencyConfigs: [],
            };
            const loadedBranches = Array.isArray(data.branches) ? data.branches : [];
            let loadedCurrencies = Array.isArray(data.availableCurrencies) ? data.availableCurrencies : [];
            if (loadedCurrencies.length === 0 && loadedBranches.length > 0) {
                const cMap = new Map();
                for (const br of loadedBranches) {
                    const code = String(br?.currency || "USD").trim().toUpperCase();
                    if (!code) continue;
                    if (!cMap.has(code)) {
                        cMap.set(code, {
                            currency: code,
                            currencysymbol: br.currencysymbol || "$",
                            currencyposition: br.currencyposition || "left",
                            decimal: br.decimal ?? 2,
                            thousandseparator: br.thousandseparator || ",",
                            decimalseparator: br.decimalseparator || ".",
                        });
                    }
                }
                loadedCurrencies = Array.from(cMap.values());
            }
            const multiCurr = data.hasMultipleCurrencies !== undefined
                ? Boolean(data.hasMultipleCurrencies)
                : loadedCurrencies.length > 1;
            setSetting(loadedSetting);
            setBranches(loadedBranches);
            setHasMultipleCurrencies(multiCurr);
            setAvailableCurrencies(loadedCurrencies);
            setCurrencyDetails(data.currencyDetails || {});
        } catch (err) {
            if (err?.name !== "AbortError") {
                setWarningMessage(translations.servererror);
            }
        } finally {
            if (!signal?.aborted) setSettingLoading(false);
        }
    }, [ownerId, hasGiftCardsAccess, canViewGiftCards, token, logoutUser, navigate, backendUrl, translations.servererror]);

    useEffect(() => {
        setSetting(null);
        setBranches([]);
        setHasMultipleCurrencies(false);
        setAvailableCurrencies([]);
        if (!selectedBusinessId || !hasGiftCardsAccess || !canViewGiftCards) return undefined;
        const controller = new AbortController();
        fetchSettingsForBusiness(selectedBusinessId, controller.signal);
        return () => controller.abort();
    }, [selectedBusinessId, hasGiftCardsAccess, canViewGiftCards, fetchSettingsForBusiness]);

    const handleSaveSettings = async (payload) => {
        if (!selectedBusinessId || !ownerId || !(canEditGiftCards || canAddGiftCards)) return;
        let finalPayload = payload;
        if (hasMultipleCurrencies && availableCurrencies.length > 0 && finalPayload) {
            const existing = Array.isArray(payload.currencyConfigs) ? payload.currencyConfigs : [];
            const normalizedConfigs = availableCurrencies.map((currObj) => {
                const code = String(currObj.currency || "").toUpperCase();
                const match = existing.find((c) => String(c?.currency || "").toUpperCase() === code);
                const minAmt = Math.max(1, Number(match?.minCustomAmount ?? payload.minCustomAmount ?? 10));
                const maxAmt = Math.max(minAmt, Number(match?.maxCustomAmount ?? payload.maxCustomAmount ?? 1000));
                const presets = Array.isArray(match?.presetAmounts) && match.presetAmounts.length > 0
                    ? match.presetAmounts
                    : (Array.isArray(payload.presetAmounts) && payload.presetAmounts.length > 0 ? payload.presetAmounts : [25, 50, 100, 200]);
                return {
                    currency: code,
                    presetAmounts: presets,
                    minCustomAmount: minAmt,
                    maxCustomAmount: maxAmt,
                };
            });
            finalPayload = { ...payload, currencyConfigs: normalizedConfigs };
        }
        setSaving(true);
        try {
            const res = await fetch(`${backendUrl}/Owner/Marketing/GiftCardSettings/${ownerId}/${selectedBusinessId}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify(finalPayload),
            });
            const data = await res.json().catch(() => ({}));
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (!res.ok) {
                setWarningMessage(data.message || translations.servererror);
                return false;
            }
            if (data.setting) setSetting(data.setting);
            setAlertMessage(data.message || translations.updatedsuccessfully);
            return true;
        } catch {
            setWarningMessage(translations.servererror);
            return false;
        } finally {
            setSaving(false);
        }
    };

    if (moduleLoading || contextLoading) {
        return <PageSkeleton />;
    }

    return (
        <div className="GiftCards-container">
            <div className="giftcards-container">
                <h6 className="giftcards-headingname">{translations.giftcards}</h6>

                {alertMessage ? <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} /> : null}
                {warningMessage ? <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} /> : null}

                {!canViewGiftCards ? (
                    <div className="giftcards-form-container">
                        <div className="giftcards-locked-card">
                            <h4>{translations.permissiondenied}</h4>
                        </div>
                    </div>
                ) : !hasGiftCardsAccess ? (
                    <div className="giftcards-form-container">
                        <div className="giftcards-locked-card">
                            <div className="locked-icon-circle">
                                <WorkspacePremiumIcon />
                            </div>
                            <h4>{translations.premiumfeature}</h4>
                            <p>{translations.gcmodulelockeddesc}</p>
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
                    </div>
                ) : !selectedBusinessId ? (
                    <div className="giftcards-form-container">
                        <div className="giftcards-locked-card">
                            <p>{translations.norecordsfound}</p>
                        </div>
                    </div>
                ) : (
                    <div className="tabs-container">
                        <div className="horizontal-tabs" role="tablist">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeTab === "cards"}
                                className={`tab-button ${activeTab === "cards" ? "active" : ""}`}
                                onClick={() => setActiveTab("cards")}
                            >
                                <CardGiftcardIcon fontSize="small" />
                                <span>{translations.gcissuedcards}</span>
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeTab === "settings"}
                                className={`tab-button ${activeTab === "settings" ? "active" : ""}`}
                                onClick={() => setActiveTab("settings")}
                            >
                                <TuneIcon fontSize="small" />
                                <span>{translations.gcsettings}</span>
                            </button>
                        </div>

                        <div className="tab-content">
                            <div className="tab-content-body">
                                {settingLoading && activeTab === "settings" ? (
                                    <PageSkeleton />
                                ) : (
                                    <>
                                        {activeTab === "cards" && (
                                            <IssuedCardsTab
                                                selectedBusinessId={selectedBusinessId}
                                                branches={branches}
                                                setting={setting}
                                                currencyDetails={currencyDetails}
                                                canAddCard={canAddGiftCards}
                                                canEditCard={canEditGiftCards}
                                                canExportCard={canExportGiftCards}
                                                canViewReport={canViewGiftCardReport}
                                                onOpenReport={() => navigate("/Report/GiftCardLiabilityReport")}
                                                ownerId={ownerId}
                                                token={token}
                                                backendUrl={backendUrl}
                                                onAlert={setAlertMessage}
                                                onWarning={setWarningMessage}
                                                onUnauthorized={handleUnauthorized}
                                            />
                                        )}
                                        {activeTab === "settings" && (
                                            <GiftCardSettingsTab
                                                setting={setting}
                                                onChangeSetting={setSetting}
                                                currencyDetails={currencyDetails}
                                                hasMultipleCurrencies={hasMultipleCurrencies}
                                                availableCurrencies={availableCurrencies}
                                                canEditSetting={canEditGiftCards || canAddGiftCards}
                                                saving={saving}
                                                onSave={handleSaveSettings}
                                            />
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default GiftCards;
