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
import GetGiftCardLiabilityReport from "../../../Components/Report/Marketing/GetGiftCardLiabilityReport";
import { exportTableData } from "../../../utils/exportTableData";
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from "../../../utils/FormatCurrency";
import "../../../Scss/Report/GiftCardLiabilityReport/giftcardliabilityreport.scss";

const GC_LEDGER_TYPES = [
    "all",
    "issue",
    "redeem",
    "refund_credit",
    "freeze",
    "unfreeze",
    "cancel",
    "expire",
    "manual_adjust",
];

const GiftCardLiabilityReport = () => {
    const { translations } = useLanguage();
    const { logoutUser, ownerId, token: authToken } = useAuth();
    const { canView, canExport } = usePermissions();
    const { hasGiftCardsAccess, loading: moduleLoading } = useSubscriptionModules();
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
        if (translations.gcliabilityreport) {
            document.title = `${translations.gcliabilityreport} | ${softwareName}`;
        }
    }, [translations.gcliabilityreport, softwareName]);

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
        return tp.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    };

    const ledgerTypeOptions = useMemo(
        () =>
            GC_LEDGER_TYPES.map((tp) => ({
                value: tp,
                label: tp === "all" ? translations.all : tp.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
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

            const url = `${backendUrl}/Owner/Report/GetGiftCardLiabilityReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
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

            if (activeTab === "matrix") {
                exportTableData({
                    format,
                    title: `${translations.gcliabilityreport} - ${translations.gccrossbranchmatrix}`,
                    filename: "gift_card_cross_branch_matrix",
                    headers: [
                        translations.branch,
                        translations.gctotalissued,
                        translations.gctotalredeemed,
                        translations.gccrosssent,
                        translations.gccrossreceived,
                        translations.gcnetsettlement,
                    ],
                    rows: records.map((r) => [
                        r.branchname || "-",
                        fmt(r.issuedAmount || 0),
                        fmt(r.redeemedAmount || 0),
                        fmt(r.crossRedemptionsSent || 0),
                        fmt(r.crossRedemptionsReceived || 0),
                        fmt(r.netSettlement || 0),
                    ]),
                });
                return;
            }

            if (activeTab === "settlements") {
                exportTableData({
                    format,
                    title: `${translations.gcliabilityreport} - ${translations.gcsettlementpairs}`,
                    filename: "gift_card_inter_branch_settlements",
                    headers: [
                        translations.gcissuedbranch,
                        translations.gcredeemedbranch,
                        translations.gctransferamount,
                        translations.count,
                    ],
                    rows: records.map((p) => [
                        p.fromBranchName || "-",
                        p.toBranchName || "-",
                        fmt(p.transferAmount || 0),
                        p.redemptionsCount || 0,
                    ]),
                });
                return;
            }

            exportTableData({
                format,
                title: translations.gcliabilityreport,
                filename: "gift_card_liability_ledger",
                headers: [
                    translations.datetime,
                    translations.gccardcode,
                    translations.type,
                    translations.Amount,
                    translations.balanceafter,
                    translations.orderno,
                    translations.note,
                ],
                rows: records.map((r) => [
                    r.createdAtFormatted || r.createdAt || "-",
                    r.maskedCode || `#${r.giftCardId}`,
                    formatTypeLabel(r.transactionType || "-"),
                    fmt(r.amount || 0),
                    fmt(r.balanceAfter || 0),
                    r.orderno ? `#${r.orderno}` : "-",
                    r.reason || "-",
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

    const canViewReport = canView("giftCardLiabilityReport") || canView("giftCardCashbackReport") || canView("giftCards");
    const hasExportPermission = canExport("giftCardLiabilityReport") || canExport("giftCardCashbackReport") || canExport("giftCards");

    if (moduleLoading) {
        return <PageSkeleton />;
    }

    if (!canViewReport) {
        return (
            <div className="GiftCardLiabilityReport-container">
                <div className="giftcardliabilityreport-container">
                    <h6 className="giftcardliabilityreport-headingname">{translations.gcliabilityreport}</h6>
                    <div className="giftcardliabilityreport-form-container">
                        <p>{translations.permissiondenied}</p>
                    </div>
                </div>
            </div>
        );
    }

    if (!hasGiftCardsAccess) {
        return (
            <div className="GiftCardLiabilityReport-container">
                <div className="giftcardliabilityreport-container">
                    <h6 className="giftcardliabilityreport-headingname">{translations.gcliabilityreport}</h6>
                    <div className="giftcardliabilityreport-form-container">
                        <p>{translations.gcmodulelockeddesc}</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="GiftCardLiabilityReport-container">
            <div className="giftcardliabilityreport-container">
                <h6 className="giftcardliabilityreport-headingname">{translations.gcliabilityreport}</h6>

                <div className="giftcardliabilityreport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && showWarning && (
                        <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />
                    )}

                    <div className="giftcardliabilityreport-header">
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

                    <GetGiftCardLiabilityReport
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

export default GiftCardLiabilityReport;
