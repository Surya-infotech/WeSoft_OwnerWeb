import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDownward, ArrowUpward, UnfoldMore } from "@mui/icons-material";
import { Tooltip } from "@mui/material";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import CardGiftcardIcon from "@mui/icons-material/CardGiftcard";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import EventBusyIcon from "@mui/icons-material/EventBusy";
import Pagination from "../../../Pages/Custom/Pagination";
import TableSkeleton from "../../../Pages/Custom/TableSkeleton";
import WarningModal from "../../../Pages/Custom/WarningModal";
import ViewButton from "../../../Pages/Custom/ViewButton";
import GiftCardLedgerDetailModal from "../../Marketing/GiftCards/GiftCardLedgerDetailModal";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from "../../../utils/FormatCurrency";
import { formatGiftCardTypeLabel } from "../../../utils/giftCardChannel";
import useDebounce from "../../../Hooks/useDebounce";
import { useAuth } from "../../../Middleware/Auth";
import { useLanguage } from "../../../Context/useLanguage";

const DEFAULT_DATE_FILTER = { fromDate: null, toDate: null };

const DEFAULT_SUMMARY = {
    totalIssued: 0,
    totalRedeemed: 0,
    totalRefundCredited: 0,
    totalExpired: 0,
    branchIssuedLiability: 0,
    businessGiftCardLiability: 0,
    activeCardsCount: 0,
    ledgerCount: 0,
    matrixCount: 0,
    settlementsCount: 0,
};

const GetGiftCardLiabilityReport = ({
    searchValue = "",
    selectedFiscalYear,
    selectedBranch,
    dateFilter: externalDateFilter,
    selectedType = "all",
    activeTab = "ledger",
    onTabChange,
}) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId, token: authToken } = useAuth();
    const debouncedSearch = useDebounce(searchValue, 350);

    const [rows, setRows] = useState([]);
    const [summary, setSummary] = useState(DEFAULT_SUMMARY);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortBy, setSortBy] = useState("rawDate");
    const [sortDirection, setSortDirection] = useState("desc");
    const [loading, setLoading] = useState(true);
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState("");
    const [selectedLedgerRow, setSelectedLedgerRow] = useState(null);

    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token =
        authToken ||
        localStorage.getItem(tokenname) ||
        localStorage.getItem(import.meta.env.VITE_MANAGERTOKEN_NAME);
    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const dateFilter = externalDateFilter || DEFAULT_DATE_FILTER;

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, dateFilter, selectedBranch, selectedFiscalYear, selectedType, activeTab]);

    useEffect(() => {
        if (activeTab === "matrix") setSortBy("netSettlement");
        else if (activeTab === "settlements") setSortBy("transferAmount");
        else setSortBy("rawDate");
        setSortDirection("desc");
    }, [activeTab]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const controller = new AbortController();

        const fetchReportData = async () => {
            if (!selectedBranch || !selectedFiscalYear) {
                setRows([]);
                setSummary(DEFAULT_SUMMARY);
                setTotalRecords(0);
                setTotalPages(1);
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                const params = new URLSearchParams({
                    page: String(currentPage),
                    limit: String(pageSize),
                    sortBy,
                    order: sortDirection,
                    tab: activeTab,
                });

                if (dateFilter.fromDate) params.append("fromDate", dateFilter.fromDate);
                if (dateFilter.toDate) params.append("toDate", dateFilter.toDate);
                if (activeTab === "ledger" && selectedType && selectedType !== "all") {
                    params.append("type", selectedType);
                }
                if (debouncedSearch && debouncedSearch.trim()) {
                    params.append("search", debouncedSearch.trim());
                }

                const url = `${backendUrl}/Owner/Report/GetGiftCardLiabilityReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
                const response = await fetch(url, {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                    signal: controller.signal,
                });

                const result = await response.json().catch(() => ({}));
                if (controller.signal.aborted) return;
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    setRows(Array.isArray(result.rows) ? result.rows : []);
                    setSummary(result.summary || result.giftCardSummary || DEFAULT_SUMMARY);
                    setCurrencyDetails(result.currencyDetails || {});
                    setTotalRecords(result.totalRecords || 0);
                    setTotalPages(result.totalPages || 1);
                } else {
                    setRows([]);
                    setSummary(DEFAULT_SUMMARY);
                    setTotalRecords(0);
                    setTotalPages(1);
                    setWarningMessage(
                        response.status === 403 && result?.code === "MODULE_LOCKED"
                            ? (translations.gcmodulelockeddesc || result.message)
                            : (result?.message || translations.servererror)
                    );
                    setShowWarning(true);
                }
            } catch (err) {
                if (err?.name === "AbortError") return;
                setRows([]);
                setSummary(DEFAULT_SUMMARY);
                setTotalRecords(0);
                setTotalPages(1);
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        fetchReportData();
        return () => controller.abort();
    }, [
        backendUrl,
        ownerId,
        token,
        logoutUser,
        navigate,
        selectedFiscalYear,
        selectedBranch,
        dateFilter,
        selectedType,
        activeTab,
        debouncedSearch,
        currentPage,
        pageSize,
        sortBy,
        sortDirection,
        translations.servererror,
        translations.gcmodulelockeddesc,
    ]);

    const handleSort = (column) => {
        if (sortBy === column) {
            setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
        } else {
            setSortBy(column);
            setSortDirection("desc");
        }
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortBy !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const fmt = (val) => formatCurrencyFromDetails(val || 0, currencyDetails, reportTableCurrencyOptions);

    const formatTypeLabel = (tp) => formatGiftCardTypeLabel(tp, translations);

    const colSpanCount = activeTab === "matrix" ? 6 : activeTab === "settlements" ? 4 : 7;

    return (
        <div>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            <div className="kpi-summary-cards">
                <div className="kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.gcbusinessliability}</span>
                        <span className="kpi-value">{fmt(summary.businessGiftCardLiability || 0)}</span>
                        <span className="kpi-sub">
                            {translations.gcbranchliability}: {fmt(summary.branchIssuedLiability || 0)}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <AccountBalanceWalletOutlinedIcon />
                    </div>
                </div>

                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.gctotalissued}</span>
                        <span className="kpi-value">{fmt(summary.totalIssued || 0)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CardGiftcardIcon />
                    </div>
                </div>

                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.gctotalredeemed}</span>
                        <span className="kpi-value">{fmt(summary.totalRedeemed || 0)}</span>
                        <span className="kpi-sub">
                            {translations.refunded}: {fmt(summary.totalRefundCredited || 0)}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <SwapHorizIcon />
                    </div>
                </div>

                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.expired}</span>
                        <span className="kpi-value">{fmt(summary.totalExpired || 0)}</span>
                        <span className="kpi-sub">
                            {translations.active}: {summary.activeCardsCount || 0}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <EventBusyIcon />
                    </div>
                </div>
            </div>

            {typeof onTabChange === "function" && (
                <div className="marketingreport-tabs">
                    <button
                        type="button"
                        className={`report-tab-pill ${activeTab === "ledger" ? "active" : ""}`}
                        onClick={() => onTabChange("ledger")}
                    >
                        <span>{translations.gccardledger}</span>
                        <span className="tab-count-badge">{summary.ledgerCount || 0}</span>
                    </button>
                    <button
                        type="button"
                        className={`report-tab-pill ${activeTab === "matrix" ? "active" : ""}`}
                        onClick={() => onTabChange("matrix")}
                    >
                        <span>{translations.gccrossbranchmatrix}</span>
                        <span className="tab-count-badge">{summary.matrixCount || 0}</span>
                    </button>
                    <button
                        type="button"
                        className={`report-tab-pill ${activeTab === "settlements" ? "active" : ""}`}
                        onClick={() => onTabChange("settlements")}
                    >
                        <span>{translations.gcsettlementpairs}</span>
                        <span className="tab-count-badge">{summary.settlementsCount || 0}</span>
                    </button>
                </div>
            )}

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton rows={6} columns={colSpanCount} />
                ) : (
                    <table className="giftcardliabilityreporttable">
                        <thead>
                            {activeTab === "matrix" ? (
                                <tr>
                                    <th onClick={() => handleSort("branchname")}>
                                        {translations.branch} {renderSortIcon("branchname")}
                                    </th>
                                    <th onClick={() => handleSort("issuedAmount")}>
                                        {translations.gctotalissued} {renderSortIcon("issuedAmount")}
                                    </th>
                                    <th onClick={() => handleSort("redeemedAmount")}>
                                        {translations.gctotalredeemed} {renderSortIcon("redeemedAmount")}
                                    </th>
                                    <th onClick={() => handleSort("crossRedemptionsSent")}>
                                        {translations.gccrosssent} {renderSortIcon("crossRedemptionsSent")}
                                    </th>
                                    <th onClick={() => handleSort("crossRedemptionsReceived")}>
                                        {translations.gccrossreceived} {renderSortIcon("crossRedemptionsReceived")}
                                    </th>
                                    <th onClick={() => handleSort("netSettlement")}>
                                        {translations.gcnetsettlement} {renderSortIcon("netSettlement")}
                                    </th>
                                </tr>
                            ) : activeTab === "settlements" ? (
                                <tr>
                                    <th onClick={() => handleSort("fromBranchName")}>
                                        {translations.gcissuedbranch} {renderSortIcon("fromBranchName")}
                                    </th>
                                    <th onClick={() => handleSort("toBranchName")}>
                                        {translations.gcredeemedbranch} {renderSortIcon("toBranchName")}
                                    </th>
                                    <th onClick={() => handleSort("transferAmount")}>
                                        {translations.gctransferamount} {renderSortIcon("transferAmount")}
                                    </th>
                                    <th onClick={() => handleSort("redemptionsCount")}>
                                        {translations.count} {renderSortIcon("redemptionsCount")}
                                    </th>
                                </tr>
                            ) : (
                                <tr>
                                    <th onClick={() => handleSort("rawDate")}>
                                        {translations.datetime} {renderSortIcon("rawDate")}
                                    </th>
                                    <th onClick={() => handleSort("maskedCode")}>
                                        {translations.gccardcode} {renderSortIcon("maskedCode")}
                                    </th>
                                    <th onClick={() => handleSort("transactionType")}>
                                        {translations.type} {renderSortIcon("transactionType")}
                                    </th>
                                    <th onClick={() => handleSort("amount")}>
                                        {translations.Amount} {renderSortIcon("amount")}
                                    </th>
                                    <th onClick={() => handleSort("balanceAfter")}>
                                        {translations.balanceafter} {renderSortIcon("balanceAfter")}
                                    </th>
                                    <th onClick={() => handleSort("orderno")}>
                                        {translations.orderno} {renderSortIcon("orderno")}
                                    </th>
                                    <th>{translations.note}</th>
                                </tr>
                            )}
                        </thead>
                        <tbody>
                            {rows.length === 0 ? (
                                <tr>
                                    <td colSpan={colSpanCount} className="marketingreport-empty-cell">
                                        {translations.norecordsfound}
                                    </td>
                                </tr>
                            ) : activeTab === "matrix" ? (
                                rows.map((row) => (
                                    <tr key={row.branchid}>
                                        <td className="cell-primary-text">{row.branchname || "-"}</td>
                                        <td>{fmt(row.issuedAmount)}</td>
                                        <td>{fmt(row.redeemedAmount)}</td>
                                        <td>{fmt(row.crossRedemptionsSent)}</td>
                                        <td>{fmt(row.crossRedemptionsReceived)}</td>
                                        <td className={Number(row.netSettlement || 0) >= 0 ? "delta-positive" : "delta-negative"}>
                                            {fmt(row.netSettlement)}
                                        </td>
                                    </tr>
                                ))
                            ) : activeTab === "settlements" ? (
                                rows.map((pair, idx) => (
                                    <tr key={`${pair.fromBranchId}-${pair.toBranchId}-${idx}`}>
                                        <td className="cell-primary-text">{pair.fromBranchName || "-"}</td>
                                        <td>{pair.toBranchName || "-"}</td>
                                        <td className="delta-positive">{fmt(pair.transferAmount)}</td>
                                        <td>{pair.redemptionsCount || 0}</td>
                                    </tr>
                                ))
                            ) : (
                                rows.map((row) => (
                                    <tr key={row._id || row.ledgerId}>
                                        <td>{row.createdAtFormatted || (row.createdAt ? new Date(row.createdAt).toLocaleString() : "-")}</td>
                                        <td className="cell-primary-text">{row.maskedCode || `#${row.giftCardId}`}</td>
                                        <td>
                                            <span className={`badge-pill ${row.transactionType}`}>
                                                {formatTypeLabel(row.transactionType)}
                                            </span>
                                        </td>
                                        <td className={row.transactionType === "redeem" || row.transactionType === "expire" ? "delta-negative" : "delta-positive"}>
                                            {fmt(row.amount)}
                                        </td>
                                        <td>{fmt(row.balanceAfter)}</td>
                                        <td>
                                            {row.orderno ? (
                                                row.orderId ? (
                                                    <Tooltip title={translations.vieworderdetails} arrow>
                                                        <button
                                                            type="button"
                                                            className="order-link-btn"
                                                            onClick={() => navigate(`/Home/OrderDetail/${row.orderId}`)}
                                                        >
                                                            #{row.orderno}
                                                        </button>
                                                    </Tooltip>
                                                ) : (
                                                    `#${row.orderno}`
                                                )
                                            ) : (
                                                "-"
                                            )}
                                        </td>
                                        <td>
                                            <div className="action-buttons-cell">
                                                <ViewButton onClick={() => setSelectedLedgerRow(row)} />
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(page) => setCurrentPage(page)}
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={pageSize}
                onPageSizeChange={(newSize) => {
                    setPageSize(newSize);
                    setCurrentPage(1);
                }}
                totalRecords={totalRecords}
            />

            <GiftCardLedgerDetailModal
                open={Boolean(selectedLedgerRow)}
                onClose={() => setSelectedLedgerRow(null)}
                row={selectedLedgerRow}
                formatAmount={fmt}
                onNavigateOrder={(orderId) => {
                    setSelectedLedgerRow(null);
                    navigate(`/Home/OrderDetail/${orderId}`);
                }}
            />
        </div>
    );
};

export default GetGiftCardLiabilityReport;
