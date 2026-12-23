import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import TuneIcon from "@mui/icons-material/Tune";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import WorkspacePremiumIcon from "@mui/icons-material/WorkspacePremium";
import AlertMessage from "../Custom/AlertMessage";
import WarningModal from "../Custom/WarningModal";
import PageSkeleton from "../Custom/PageSkeleton";
import CashbackRulesTab from "../../Components/Marketing/Cashback/CashbackRulesTab";
import CustomerWalletsTab from "../../Components/Marketing/Cashback/CustomerWalletsTab";
import { useAuth } from "../../Middleware/Auth";
import { useLanguage } from "../../Context/useLanguage";
import { useBranchFiscal } from "../../Context/BranchFiscalContext";
import usePermissions from "../../Hooks/usePermissions";
import useSubscriptionModules from "../../Hooks/useSubscriptionModules";
import CheckToken from "../../utils/CheckToken";
import HandleUnauthorized from "../../utils/HandleUnauthorized";
import "../../Scss/Marketing/Cashback/cashback.scss";

const Cashback = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const { ownerId, logoutUser, token: authToken } = useAuth();
    const { translations } = useLanguage();
    const { canView, canAdd, canEdit, canDelete, canExport, isManager } = usePermissions();
    const { hasCashbackAccess, loading: moduleLoading } = useSubscriptionModules();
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

    const initialTab =
        location.state?.activeTab === "wallets" || searchParams.get("tab") === "wallets"
            ? "wallets"
            : "rules";
    const [activeTab, setActiveTab] = useState(initialTab);

    const handleTabChange = useCallback((nextTab) => {
        setActiveTab(nextTab);
    }, []);
    const [branches, setBranches] = useState([]);
    const [hasMultipleCurrencies, setHasMultipleCurrencies] = useState(false);
    const [availableCurrencies, setAvailableCurrencies] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");

    const canViewCashback = canView("cashback");
    const canAddCashback = canAdd("cashback");
    const canEditCashback = canEdit("cashback") || canAdd("cashback");
    const canDeleteCashback = canDelete("cashback");
    const canExportCashback = canExport("cashback");
    const canViewCashbackReport = canView("cashbackWalletReport") || canView("cashback");

    useEffect(() => {
        if (translations.cashback) {
            document.title = `${translations.cashback} | ${softwareName}`;
        }
    }, [translations.cashback, softwareName]);

    const handleUnauthorized = useCallback(
        (data) => HandleUnauthorized(data, logoutUser, navigate),
        [logoutUser, navigate]
    );

    const handleMetaLoaded = useCallback((data) => {
        if (!data || typeof data !== "object") return;
        if (Array.isArray(data.branches)) {
            const scopedBranches = selectedBusinessId
                ? data.branches.filter((b) => Number(b.businessid) === Number(selectedBusinessId))
                : data.branches;
            setBranches(scopedBranches);
        }
        if (data.hasMultipleCurrencies !== undefined) {
            setHasMultipleCurrencies(Boolean(data.hasMultipleCurrencies));
        }
        if (Array.isArray(data.availableCurrencies)) {
            setAvailableCurrencies(data.availableCurrencies);
        }
        if (data.currencyDetails) {
            setCurrencyDetails(data.currencyDetails);
        }
    }, [selectedBusinessId]);

    useEffect(() => {
        if (!selectedBusinessId || !ownerId || !hasCashbackAccess || !canViewCashback) return;
        CheckToken(token, logoutUser, navigate);
    }, [selectedBusinessId, ownerId, hasCashbackAccess, canViewCashback, token, logoutUser, navigate]);

    if (moduleLoading || contextLoading) {
        return <PageSkeleton />;
    }

    return (
        <div className="Cashback-container">
            <div className="cashback-container">
                <h6 className="cashback-headingname">{translations.cashback}</h6>

                {alertMessage ? <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} /> : null}
                {warningMessage ? <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} /> : null}

                {!canViewCashback ? (
                    <div className="cashback-form-container">
                        <div className="cashback-locked-card">
                            <h4>{translations.permissiondenied}</h4>
                        </div>
                    </div>
                ) : !hasCashbackAccess ? (
                    <div className="cashback-form-container">
                        <div className="cashback-locked-card">
                            <div className="locked-icon-circle">
                                <WorkspacePremiumIcon />
                            </div>
                            <h4>{translations.premiumfeature}</h4>
                            <p>{translations.cbmodulelockeddesc}</p>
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
                    <div className="cashback-form-container">
                        <div className="cashback-locked-card">
                            <p>{translations.norecordsfound}</p>
                        </div>
                    </div>
                ) : (
                    <div className="tabs-container">
                        <div className="horizontal-tabs" role="tablist">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeTab === "rules"}
                                className={`tab-button ${activeTab === "rules" ? "active" : ""}`}
                                onClick={() => handleTabChange("rules")}
                            >
                                <TuneIcon fontSize="small" />
                                <span>{translations.cbrules}</span>
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeTab === "wallets"}
                                className={`tab-button ${activeTab === "wallets" ? "active" : ""}`}
                                onClick={() => handleTabChange("wallets")}
                            >
                                <AccountBalanceWalletOutlinedIcon fontSize="small" />
                                <span>{translations.cbcustomerwallets}</span>
                            </button>
                        </div>

                        <div className="tab-content">
                            <div className="tab-content-body">
                                {activeTab === "rules" && (
                                    <CashbackRulesTab
                                        selectedBusinessId={selectedBusinessId}
                                        branches={branches}
                                        hasMultipleCurrencies={hasMultipleCurrencies}
                                        availableCurrencies={availableCurrencies}
                                        canAddRule={canAddCashback}
                                        canEditRule={canEditCashback}
                                        canDeleteRule={canDeleteCashback}
                                        canExportRules={canExportCashback}
                                        canViewReport={canViewCashbackReport}
                                        onOpenReport={() => navigate("/Report/CashbackWalletReport")}
                                        ownerId={ownerId}
                                        token={token}
                                        backendUrl={backendUrl}
                                        onAlert={setAlertMessage}
                                        onWarning={setWarningMessage}
                                        onUnauthorized={handleUnauthorized}
                                        onMetaLoaded={handleMetaLoaded}
                                    />
                                )}
                                {activeTab === "wallets" && (
                                    <CustomerWalletsTab
                                        selectedBusinessId={selectedBusinessId}
                                        hasMultipleCurrencies={hasMultipleCurrencies}
                                        availableCurrencies={availableCurrencies}
                                        currencyDetails={currencyDetails}
                                        canExportWallets={canExportCashback}
                                        canViewReport={canViewCashbackReport}
                                        onOpenReport={() => navigate("/Report/CashbackWalletReport")}
                                        ownerId={ownerId}
                                        token={token}
                                        backendUrl={backendUrl}
                                        onWarning={setWarningMessage}
                                        onUnauthorized={handleUnauthorized}
                                        onMetaLoaded={handleMetaLoaded}
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Cashback;
