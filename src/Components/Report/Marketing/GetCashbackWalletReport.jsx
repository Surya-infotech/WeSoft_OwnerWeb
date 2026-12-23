import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDownward, ArrowUpward, UnfoldMore } from "@mui/icons-material";
import { Tooltip } from "@mui/material";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import SplitscreenIcon from "@mui/icons-material/Splitscreen";
import Pagination from "../../../Pages/Custom/Pagination";
import TableSkeleton from "../../../Pages/Custom/TableSkeleton";
import WarningModal from "../../../Pages/Custom/WarningModal";
import ViewButton from "../../../Pages/Custom/ViewButton";
import WalletLedgerDetailModal from "../../Marketing/Cashback/WalletLedgerDetailModal";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from "../../../utils/FormatCurrency";
import { formatDisplayPhone } from "../../../utils/formatPhone";
import { formatGiftCardChannelLabel } from "../../../utils/giftCardChannel";
import useDebounce from "../../../Hooks/useDebounce";
import { useAuth } from "../../../Middleware/Auth";
import { useLanguage } from "../../../Context/useLanguage";

const DEFAULT_DATE_FILTER = { fromDate: null, toDate: null };

const DEFAULT_CASHBACK_SUMMARY = {
    totalCashbackEarned: 0,
    totalWalletRedeemed: 0,
    totalWalletRefundCredited: 0,
    totalCashbackClawedBack: 0,
    totalWalletExpired: 0,
    activeWalletLiability: 0,
    walletHoldersCount: 0,
    ledgerCount: 0,
};

const DEFAULT_SPLIT_SUMMARY = {
    splitOrderCount: 0,
    splitOrderWalletTotal: 0,
};

const GetCashbackWalletReport = ({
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
    const [cashbackSummary, setCashbackSummary] = useState(DEFAULT_CASHBACK_SUMMARY);
    const [splitSummary, setSplitSummary] = useState(DEFAULT_SPLIT_SUMMARY);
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
        setSortBy(activeTab === "holders" ? "availableBalance" : "rawDate");
        setSortDirection("desc");
    }, [activeTab]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const controller = new AbortController();

        const fetchReportData = async () => {
            if (!selectedBranch || !selectedFiscalYear) {
                setRows([]);
                setCashbackSummary(DEFAULT_CASHBACK_SUMMARY);
                setSplitSummary(DEFAULT_SPLIT_SUMMARY);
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

                const url = `${backendUrl}/Owner/Report/GetCashbackWalletReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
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
                    setCashbackSummary(result.cashbackSummary || result.summary || DEFAULT_CASHBACK_SUMMARY);
                    setSplitSummary(result.splitOrderSummary || DEFAULT_SPLIT_SUMMARY);
                    setCurrencyDetails(result.currencyDetails || {});
                    setTotalRecords(result.totalRecords || 0);
                    setTotalPages(result.totalPages || 1);
                } else {
                    setRows([]);
                    setCashbackSummary(DEFAULT_CASHBACK_SUMMARY);
                    setSplitSummary(DEFAULT_SPLIT_SUMMARY);
                    setTotalRecords(0);
                    setTotalPages(1);
                    setWarningMessage(
                        response.status === 403 && result?.code === "MODULE_LOCKED"
                            ? (translations.cbmodulelockeddesc || result.message)
                            : (result?.message || translations.servererror)
                    );
                    setShowWarning(true);
                }
            } catch (err) {
                if (err?.name === "AbortError") return;
                setRows([]);
                setCashbackSummary(DEFAULT_CASHBACK_SUMMARY);
                setSplitSummary(DEFAULT_SPLIT_SUMMARY);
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
        translations.cbmodulelockeddesc,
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

    const formatTypeLabel = (tp) =>
        translations[`loyaltytype_${tp}`] || String(tp || "-").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

    const colSpanCount = activeTab === "holders" ? 6 : 8;

    return (
        <div>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            <div className="kpi-summary-cards">
                <div className="kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.cbwalletliability}</span>
                        <span className="kpi-value">{fmt(cashbackSummary.activeWalletLiability || 0)}</span>
                        <span className="kpi-sub">
                            {translations.cbwalletaccounts}: {cashbackSummary.walletHoldersCount || 0}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <AccountBalanceWalletOutlinedIcon />
                    </div>
                </div>

                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.cbtotalearned}</span>
                        <span className="kpi-value">{fmt(cashbackSummary.totalCashbackEarned || 0)}</span>
                        <span className="kpi-sub">
                            {translations.cbclawback}: {fmt(cashbackSummary.totalCashbackClawedBack || 0)}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>

                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.gctotalredeemed}</span>
                        <span className="kpi-value">{fmt(cashbackSummary.totalWalletRedeemed || 0)}</span>
                        <span className="kpi-sub">
                            {translations.expired}: {fmt(cashbackSummary.totalWalletExpired || 0)}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <CheckCircleOutlineIcon />
                    </div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.cbsplitorders}</span>
                        <span className="kpi-value">{splitSummary.splitOrderCount || 0}</span>
                        <span className="kpi-sub">
                            {translations.wallet}: {fmt(splitSummary.splitOrderWalletTotal || 0)}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <SplitscreenIcon />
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
                        <span>{translations.cbwalletledger}</span>
                        <span className="tab-count-badge">{cashbackSummary.ledgerCount || 0}</span>
                    </button>
                    <button
                        type="button"
                        className={`report-tab-pill ${activeTab === "holders" ? "active" : ""}`}
                        onClick={() => onTabChange("holders")}
                    >
                        <span>{translations.cbcustomerwallets}</span>
                        <span className="tab-count-badge">{cashbackSummary.walletHoldersCount || 0}</span>
                    </button>
                </div>
            )}

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton rows={6} columns={colSpanCount} />
                ) : (
                    <table className="cashbackwalletreporttable">
                        <thead>
                            {activeTab === "holders" ? (
                                <tr>
                                    <th onClick={() => handleSort("customername")}>
                                        {translations.customer} {renderSortIcon("customername")}
                                    </th>
                                    <th onClick={() => handleSort("customerphone")}>
                                        {translations.phonenumber} {renderSortIcon("customerphone")}
                                    </th>
                                    <th onClick={() => handleSort("availableBalance")}>
                                        {translations.walletbalance} {renderSortIcon("availableBalance")}
                                    </th>
                                    <th onClick={() => handleSort("lifetimeCashbackEarned")}>
                                        {translations.cbtotalearned} {renderSortIcon("lifetimeCashbackEarned")}
                                    </th>
                                    <th onClick={() => handleSort("lifetimeRedeemed")}>
                                        {translations.gctotalredeemed} {renderSortIcon("lifetimeRedeemed")}
                                    </th>
                                    <th onClick={() => handleSort("lifetimeExpired")}>
                                        {translations.expired} {renderSortIcon("lifetimeExpired")}
                                    </th>
                                </tr>
                            ) : (
                                <tr>
                                    <th onClick={() => handleSort("rawDate")}>
                                        {translations.datetime} {renderSortIcon("rawDate")}
                                    </th>
                                    <th onClick={() => handleSort("customername")}>
                                        {translations.customer} {renderSortIcon("customername")}
                                    </th>
                                    <th onClick={() => handleSort("type")}>
                                        {translations.type} {renderSortIcon("type")}
                                    </th>
                                    <th onClick={() => handleSort("amountDelta")}>
                                        {translations.Amount} {renderSortIcon("amountDelta")}
                                    </th>
                                    <th onClick={() => handleSort("balanceAfter")}>
                                        {translations.balanceafter} {renderSortIcon("balanceAfter")}
                                    </th>
                                    <th onClick={() => handleSort("channel")}>
                                        {translations.channel} {renderSortIcon("channel")}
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
                            ) : activeTab === "holders" ? (
                                rows.map((h) => (
                                    <tr key={h._id || h.accountId || h.customerphone}>
                                        <td className="cell-primary-text">{h.customername || formatDisplayPhone(h.customerphone)}</td>
                                        <td>{formatDisplayPhone(h.customerphone)}</td>
                                        <td><strong>{fmt(h.availableBalance || 0)}</strong></td>
                                        <td className="delta-positive">{fmt(h.lifetimeCashbackEarned || 0)}</td>
                                        <td>{fmt(h.lifetimeRedeemed || 0)}</td>
                                        <td>{fmt(h.lifetimeExpired || 0)}</td>
                                    </tr>
                                ))
                            ) : (
                                rows.map((row) => {
                                    const txType = row.type || row.transactionType || "-";
                                    const delta = Number(row.amountDelta ?? row.amount ?? 0);
                                    return (
                                        <tr key={row._id || row.ledgerId}>
                                            <td>{row.createdAtFormatted || (row.createdAt ? new Date(row.createdAt).toLocaleString() : "-")}</td>
                                            <td>
                                                <div className="cell-primary-text">
                                                    {row.customername || formatDisplayPhone(row.customerphone)}
                                                </div>
                                                {row.customerphone && row.customerphone !== "-" ? (
                                                    <div className="cell-subtext">{formatDisplayPhone(row.customerphone)}</div>
                                                ) : null}
                                            </td>
                                            <td>
                                                <span className={`badge-pill ${txType}`}>
                                                    {formatTypeLabel(txType)}
                                                </span>
                                            </td>
                                            <td className={delta >= 0 ? "delta-positive" : "delta-negative"}>
                                                {delta > 0 ? `+${fmt(delta)}` : delta < 0 ? `-${fmt(Math.abs(delta))}` : fmt(0)}
                                            </td>
                                            <td>{fmt(row.balanceAfter)}</td>
                                            <td>{formatGiftCardChannelLabel(row.channel, translations)}</td>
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
                                                ) : row.reservationno ? (
                                                    `Res #${row.reservationno}`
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
                                    );
                                })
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

            <WalletLedgerDetailModal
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

export default GetCashbackWalletReport;
