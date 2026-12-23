import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../../Middleware/Auth";
import { useLanguage } from "../../../Context/useLanguage";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import usePermissions from "../../../Hooks/usePermissions";
import useSubscriptionModules from "../../../Hooks/useSubscriptionModules";
import PageSkeleton from "../../Custom/PageSkeleton";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import AlertMessage from "../../Custom/AlertMessage";
import WarningModal from "../../Custom/WarningModal";
import ExportButton from "../../Custom/ExportButton";
import SearchInput from "../../Custom/SearchInput";
import Dropdown from "../../../Components/Dropdown/Dropdown";
import ReportDateFilter from "../../../Components/Report/ReportDateFilter";
import GetCashbackWalletReport from "../../../Components/Report/Marketing/GetCashbackWalletReport";
import { exportTableData } from "../../../utils/exportTableData";
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from "../../../utils/FormatCurrency";
import { formatDisplayPhone } from "../../../utils/formatPhone";
import { formatGiftCardChannelLabel } from "../../../utils/giftCardChannel";
import "../../../Scss/Report/CashbackWalletReport/cashbackwalletreport.scss";

const WALLET_LEDGER_TYPES = [
    "all",
    "cashback_earn",
    "redeem",
    "refund_credit",
    "order_refund",
    "deposit_refund",
    "clawback",
    "release",
    "expire",
];

const CashbackWalletReport = () => {
    const { translations } = useLanguage();
    const { logoutUser, ownerId, token: authToken } = useAuth();
    const { canView, canExport } = usePermissions();
    const { hasCashbackAccess, loading: moduleLoading } = useSubscriptionModules();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const navigate = useNavigate();
    const location = useLocation();

    const [searchQuery, setSearchQuery] = useState("");
    const [dateFilter, setDateFilter] = useState({ fromDate: null, toDate: null });
    const [selectedType, setSelectedType] = useState("all");
    const [activeTab, setActiveTab] = useState("ledger");
    const [exportLoading, setExportLoading] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);

    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token =
        authToken ||
        localStorage.getItem(tokenname) ||
        localStorage.getItem(import.meta.env.VITE_MANAGERTOKEN_NAME);
    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.cbwalletreport) {
            document.title = `${translations.cbwalletreport} | ${softwareName}`;
        }
    }, [translations.cbwalletreport, softwareName]);

    useEffect(() => {
        if (location.state) {
            const newState = { ...location.state };
            let stateChanged = false;

            if (location.state.message) {
                setAlertMessage(location.state.message);
                newState.message = undefined;
                stateChanged = true;
            }
            if (location.state.warning) {
                setWarningMessage(location.state.warning);
                setShowWarning(true);
                newState.warning = undefined;
                stateChanged = true;
            }
            if (location.state.selectedBranchId) {
                setSelectedBranch(location.state.selectedBranchId);
                newState.selectedBranchId = undefined;
                stateChanged = true;
            }
            if (location.state.selectedFiscalYearId) {
                setSelectedFiscalYear(location.state.selectedFiscalYearId);
                newState.selectedFiscalYearId = undefined;
                stateChanged = true;
            }

            if (stateChanged) {
                navigate(`${location.pathname}${location.search}`, { replace: true, state: newState });
            }
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);

    const formatTypeLabel = (tp) => {
        if (tp === "all") return translations.all;
        return translations[`loyaltytype_${tp}`] || tp.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    };

    const ledgerTypeOptions = useMemo(
        () =>
            WALLET_LEDGER_TYPES.map((tp) => ({
                value: tp,
                label: tp === "all"
                    ? translations.all
                    : (translations[`loyaltytype_${tp}`] || tp.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())),
            })),
        [translations]
    );

    const handleExport = async (format) => {
        if (!selectedFiscalYear || !selectedBranch) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            setShowWarning(true);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setExportLoading(true);
            const params = new URLSearchParams({ tab: activeTab, all: "true" });
            if (dateFilter.fromDate) params.append("fromDate", dateFilter.fromDate);
            if (dateFilter.toDate) params.append("toDate", dateFilter.toDate);
            if (activeTab === "ledger" && selectedType && selectedType !== "all") {
                params.append("type", selectedType);
            }
            if (searchQuery.trim()) params.append("search", searchQuery.trim());

            const url = `${backendUrl}/Owner/Report/GetCashbackWalletReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
            const response = await fetch(url, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
            });

            const result = await response.json().catch(() => ({}));
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (!response.ok) {
                setWarningMessage(result?.message || translations.servererror);
                setShowWarning(true);
                return;
            }

            const records = Array.isArray(result.rows) ? result.rows : [];
            if (records.length === 0) {
                setWarningMessage(translations.norecordsfound);
                setShowWarning(true);
                return;
            }

            const curDetails = result.currencyDetails || {};
            const fmt = (val) =>
                formatCurrencyFromDetails(val || 0, curDetails, reportTableCurrencyOptions);

            if (activeTab === "holders") {
                exportTableData({
                    format,
                    title: `${translations.cbwalletreport} - ${translations.cbcustomerwallets}`,
                    filename: "cashback_wallet_holders",
                    headers: [
                        translations.customer,
                        translations.phonenumber,
                        translations.walletbalance,
                        translations.cbtotalearned,
                        translations.gctotalredeemed,
                        translations.expired,
                    ],
                    rows: records.map((h) => [
                        h.customername || formatDisplayPhone(h.customerphone),
                        formatDisplayPhone(h.customerphone),
                        fmt(h.availableBalance || 0),
                        fmt(h.lifetimeCashbackEarned || 0),
                        fmt(h.lifetimeRedeemed || 0),
                        fmt(h.lifetimeExpired || 0),
                    ]),
                });
                return;
            }

            exportTableData({
                format,
                title: translations.cbwalletreport,
                filename: "cashback_wallet_ledger",
                headers: [
                    translations.datetime,
                    translations.customer,
                    translations.phonenumber,
                    translations.type,
                    translations.Amount,
                    translations.balanceafter,
                    translations.channel,
                    translations.orderno,
                    translations.note,
                ],
                rows: records.map((r) => [
                    r.createdAtFormatted || r.createdAt || "-",
                    r.customername || formatDisplayPhone(r.customerphone),
                    formatDisplayPhone(r.customerphone),
                    formatTypeLabel(r.type || r.transactionType || "-"),
                    fmt(r.amountDelta ?? r.amount ?? 0),
                    fmt(r.balanceAfter || 0),
                    formatGiftCardChannelLabel(r.channel, translations),
                    r.orderno ? `#${r.orderno}` : (r.reservationno ? `Res #${r.reservationno}` : "-"),
                    r.ruleTitle ? `${r.ruleTitle} - ${r.reason || ""}` : (r.reason || "-"),
                ]),
            });
        } catch (err) {
            console.error("Export failed:", err);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setExportLoading(false);
        }
    };

    const canViewReport = canView("cashbackWalletReport") || canView("cashback");
    const hasExportPermission = canExport("cashbackWalletReport") || canExport("cashback");

    if (moduleLoading) {
        return <PageSkeleton />;
    }

    if (!canViewReport) {
        return (
            <div className="CashbackWalletReport-container">
                <div className="cashbackwalletreport-container">
                    <h6 className="cashbackwalletreport-headingname">{translations.cbwalletreport}</h6>
                    <div className="cashbackwalletreport-form-container">
                        <p>{translations.permissiondenied}</p>
                    </div>
                </div>
            </div>
        );
    }

    if (!hasCashbackAccess) {
        return (
            <div className="CashbackWalletReport-container">
                <div className="cashbackwalletreport-container">
                    <h6 className="cashbackwalletreport-headingname">{translations.cbwalletreport}</h6>
                    <div className="cashbackwalletreport-form-container">
                        <p>{translations.cbmodulelockeddesc}</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="CashbackWalletReport-container">
            <div className="cashbackwalletreport-container">
                <h6 className="cashbackwalletreport-headingname">{translations.cbwalletreport}</h6>

                <div className="cashbackwalletreport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && showWarning && (
                        <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />
                    )}

                    <div className="cashbackwalletreport-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            {activeTab === "ledger" && (
                                <div className="report-filter-bar">
                                    <div className="filter-dropdown-wrapper">
                                        <Dropdown
                                            options={ledgerTypeOptions}
                                            selectedValue={selectedType}
                                            onValueChange={(val) => setSelectedType(val || "all")}
                                            labelKey="label"
                                            valueKey="value"
                                            placeholder={translations.all}
                                            showSearch={false}
                                        />
                                    </div>
                                </div>
                            )}
                            <ReportDateFilter onDateChange={(df) => setDateFilter(df)} />
                        </div>
                        {hasExportPermission && (
                            <ExportButton
                                onExport={handleExport}
                                disabled={exportLoading}
                            />
                        )}
                    </div>

                    <GetCashbackWalletReport
                        searchValue={searchQuery}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        dateFilter={dateFilter}
                        selectedType={selectedType}
                        activeTab={activeTab}
                        onTabChange={setActiveTab}
                    />
                </div>
            </div>
        </div>
    );
};

export default CashbackWalletReport;
