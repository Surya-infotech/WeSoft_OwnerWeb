import { useCallback, useEffect, useMemo, useState } from "react";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import CurrencyExchangeIcon from "@mui/icons-material/CurrencyExchange";
import PaidIcon from "@mui/icons-material/Paid";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import Dropdown from "../../../Components/Dropdown/Dropdown";
import ReportDateFilter from "../../../Components/Report/ReportDateFilter";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import { useLanguage } from "../../../Context/useLanguage";
import useDebounce from "../../../Hooks/useDebounce";
import usePermissions from "../../../Hooks/usePermissions";
import { useAuth } from "../../../Middleware/Auth";
import CheckToken from "../../../utils/CheckToken";
import { exportTableData } from "../../../utils/exportTableData";
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from "../../../utils/FormatCurrency";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import AlertMessage from "../../Custom/AlertMessage";
import ExportButton from "../../Custom/ExportButton";
import Pagination from "../../Custom/Pagination";
import SearchInput from "../../Custom/SearchInput";
import TableSkeleton from "../../Custom/TableSkeleton";
import WarningModal from "../../Custom/WarningModal";
import { useNavigate } from "react-router-dom";
import "../../../Scss/Report/GatewayTransactions/gatewaytransactions.scss";
import "../../../Scss/Pages/Custom/deletemodal.scss";

const PROVIDER_FILTERS = ["all", "razorpay", "stripe", "paypal"];
const STATUS_FILTERS = ["all", "paid", "created", "failed", "refunded", "partially_refunded"];

const GatewayTransactionsReport = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear } = useBranchFiscal();
    const { logoutUser, ownerId, isManager } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const [rows, setRows] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState(null);
    const [summary, setSummary] = useState({
        totalCount: 0,
        paidCount: 0,
        refundedCount: 0,
        failedCount: 0,
        grossAmount: 0,
        refundedAmount: 0,
        netAmount: 0,
    });
    const [loading, setLoading] = useState(true);
    const [exportLoading, setExportLoading] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState("");
    const [providerFilter, setProviderFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [dateFilter, setDateFilter] = useState({ fromDate: null, toDate: null });
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [refundTarget, setRefundTarget] = useState(null);
    const [refundReason, setRefundReason] = useState("");
    const [refundSubmitting, setRefundSubmitting] = useState(false);

    const debouncedSearch = useDebounce(searchValue, 300);

    useEffect(() => {
        if (translations.gatewaytransactions) {
            document.title = `${translations.gatewaytransactions} | ${softwareName}`;
        }
    }, [translations.gatewaytransactions, softwareName]);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, providerFilter, statusFilter, dateFilter, selectedBranch, selectedFiscalYear]);

    const buildQueryString = useCallback(
        (extra = {}) => {
            const params = new URLSearchParams();
            if (selectedBranch && selectedBranch !== "all") {
                params.set("branchid", selectedBranch);
            }
            if (selectedFiscalYear && selectedFiscalYear !== "all") {
                params.set("fiscalyearid", selectedFiscalYear);
            }
            if (providerFilter !== "all") params.set("provider", providerFilter);
            if (statusFilter !== "all") params.set("status", statusFilter);
            if (dateFilter?.fromDate) params.set("fromDate", dateFilter.fromDate);
            if (dateFilter?.toDate) params.set("toDate", dateFilter.toDate);
            if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
            Object.entries(extra).forEach(([k, v]) => {
                if (v !== undefined && v !== null) params.set(k, String(v));
            });
            return params.toString();
        },
        [selectedBranch, selectedFiscalYear, providerFilter, statusFilter, dateFilter, debouncedSearch]
    );

    const fetchTransactions = useCallback(async () => {
        if (!ownerId || !selectedBranch || !selectedFiscalYear || !CheckToken(token, logoutUser, navigate)) return;
        setLoading(true);
        try {
            const qs = buildQueryString({ page: currentPage, limit: pageSize });
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Finance/GetPaymentTransactions/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${qs}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                }
            );
            const result = await res.json().catch(() => ({}));
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (res.ok) {
                const list = Array.isArray(result?.data) ? result.data : Array.isArray(result) ? result : [];
                setRows(list);
                setCurrencyDetails(result?.currencyDetails || list[0]?.currencyDetails || null);
                setSummary(
                    result?.summary || {
                        totalCount: list.length,
                        paidCount: 0,
                        refundedCount: 0,
                        failedCount: 0,
                        grossAmount: 0,
                        refundedAmount: 0,
                        netAmount: 0,
                    }
                );
                setTotalRecords(result?.totalRecords ?? result?.pagination?.totalRecords ?? list.length);
                setTotalPages(result?.totalPages ?? result?.pagination?.totalPages ?? 1);
            } else {
                setWarningMessage(result?.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [ownerId, selectedBranch, selectedFiscalYear, token, logoutUser, navigate, adminPanelBackendPath, buildQueryString, currentPage, pageSize, translations.servererror]);

    useEffect(() => {
        fetchTransactions();
    }, [fetchTransactions]);

    const formatMoney = (amount, rowCurrencyOrDetails) => {
        const meta = (rowCurrencyOrDetails && typeof rowCurrencyOrDetails === "object")
            ? rowCurrencyOrDetails
            : (currencyDetails || { currency: rowCurrencyOrDetails || rows[0]?.currency || "USD" });
        return formatCurrencyFromDetails(Number(amount || 0), meta, reportTableCurrencyOptions);
    };

    const formatTimestamp = (iso) => {
        if (!iso) return "-";
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return String(iso);
        return d.toLocaleString();
    };

    const getStatusLabel = useCallback(
        (status) => {
            const key = String(status || "").toLowerCase();
            return translations[key] || status || "-";
        },
        [translations]
    );

    const providerOptions = useMemo(
        () =>
            PROVIDER_FILTERS.map((p) => ({
                value: p,
                label: p === "all" ? translations.allproviders : (translations[p] || p),
            })),
        [translations]
    );

    const statusOptions = useMemo(
        () =>
            STATUS_FILTERS.map((s) => ({
                value: s,
                label: s === "all" ? translations.allstatuses : getStatusLabel(s),
            })),
        [translations.allstatuses, getStatusLabel]
    );

    const handleExport = async (format) => {
        if (!ownerId || !CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const qs = buildQueryString({ all: "true" });
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Finance/GetPaymentTransactions/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${qs}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                }
            );
            const result = await res.json().catch(() => ({}));
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (!res.ok) {
                setWarningMessage(result?.message || translations.servererror);
                setShowWarning(true);
                return;
            }
            const exportRows = Array.isArray(result) ? result : Array.isArray(result?.data) ? result.data : [];
            exportTableData({
                format,
                title: translations.gatewaytransactions,
                headers: [
                    translations.transactionref,
                    translations.date,
                    translations.customer,
                    translations.orderno,
                    translations.provider,
                    translations.channel,
                    translations.status,
                    translations.Amount,
                    translations.refundedamount,
                ],
                rows: exportRows.map((row) => [
                    row.transactionRef || "-",
                    formatTimestamp(row.createdAt),
                    row.customername || row.customerphone || "-",
                    row.targetEntityId ? `#${row.targetEntityId}` : "-",
                    translations[String(row.provider || "").toLowerCase()] || row.provider || "-",
                    row.channel || "-",
                    getStatusLabel(row.status),
                    formatMoney(row.amount, row.currencyDetails || row.currency),
                    formatMoney(row.refundedTotal || 0, row.currencyDetails || row.currency),
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setExportLoading(false);
        }
    };

    const isRefundableMembershipTxn = (row) => {
        const isMembership = row?.purpose === "membership" || row?.purpose === "membership_renewal";
        const refundable = Number(row?.amount || 0) - Number(row?.refundedTotal || 0);
        return !isManager && isMembership && ["paid", "partially_refunded"].includes(row?.status) && refundable > 0.009;
    };

    const handleConfirmMembershipRefund = async () => {
        if (!refundTarget?.transactionRef || !ownerId || !CheckToken(token, logoutUser, navigate)) return;
        setRefundSubmitting(true);
        try {
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Finance/RefundMembershipTransaction/${ownerId}/${encodeURIComponent(refundTarget.transactionRef)}`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                    body: JSON.stringify({
                        reason: refundReason.trim() || "Membership gateway refund",
                    }),
                }
            );
            const result = await res.json().catch(() => ({}));
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (!res.ok) {
                setWarningMessage(result?.message || translations.gatewayrefundfailed || translations.servererror);
                setShowWarning(true);
                return;
            }
            setAlertMessage(translations.gatewayrefundsuccess );
            setRefundTarget(null);
            setRefundReason("");
            fetchTransactions();
        } catch {
            setWarningMessage(translations.gatewayrefundfailed || translations.servererror);
            setShowWarning(true);
        } finally {
            setRefundSubmitting(false);
        }
    };

    return (
        <div className="GatewayTransactions-container">
            <div className="gateway-transactions-container">
                <h6 className="gateway-transactions-headingname">{translations.gatewaytransactions}</h6>
                <div className="gateway-transactions-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

                    <div className="gateway-kpi-grid">
                        <div className="kpi-card">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.totaltransactions}</span>
                                <span className="kpi-value">{summary.totalCount}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <ReceiptLongIcon />
                            </div>
                        </div>
                        <div className="kpi-card positive">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.grossrevenue}</span>
                                <span className="kpi-value">{formatMoney(summary.grossAmount)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <PaidIcon />
                            </div>
                        </div>
                        <div className="kpi-card danger">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.refundedamount}</span>
                                <span className="kpi-value">{formatMoney(summary.refundedAmount)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <CurrencyExchangeIcon />
                            </div>
                        </div>
                        <div className="kpi-card revenue">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.netbalance}</span>
                                <span className="kpi-value">{formatMoney(summary.netAmount)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <AccountBalanceWalletIcon />
                            </div>
                        </div>
                    </div>

                    <div className="gateway-transactions-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />
                            <ReportDateFilter onDateChange={(df) => setDateFilter(df)} />
                            <div className="report-filter-bar">
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={providerOptions}
                                        selectedValue={providerFilter}
                                        onValueChange={(val) => setProviderFilter(val || "all")}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allproviders}
                                        showSearch={false}
                                    />
                                </div>
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={statusOptions}
                                        selectedValue={statusFilter}
                                        onValueChange={(val) => setStatusFilter(val || "all")}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allstatuses}
                                        showSearch={false}
                                    />
                                </div>
                            </div>
                        </div>
                        {canExport("paymentModeReport") && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>

                    <div className="tablediv">
                        {loading ? (
                            <TableSkeleton columns={isManager ? 8 : 9} rows={8} />
                        ) : (
                            <table className="gatewaytransactionstable">
                                <thead>
                                    <tr>
                                        <th>{translations.transactionref}</th>
                                        <th>{translations.date}</th>
                                        <th>{translations.customer}</th>
                                        <th>{translations.orderno}</th>
                                        <th>{translations.provider}</th>
                                        <th>{translations.status}</th>
                                        <th className="text-end">{translations.Amount}</th>
                                        <th className="text-end">{translations.refundedamount}</th>
                                        {!isManager ? <th>{translations.action || translations.Action}</th> : null}
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.length > 0 ? (
                                        rows.map((row) => (
                                            <tr key={row._id || row.transactionRef}>
                                                <td>
                                                    <div className="txn-ref-cell">
                                                        <span className="txn-ref-code">{row.transactionRef}</span>
                                                        {row.providerPaymentId ? (
                                                            <span className="txn-provider-id">{row.providerPaymentId}</span>
                                                        ) : null}
                                                    </div>
                                                </td>
                                                <td>{formatTimestamp(row.createdAt)}</td>
                                                <td>{row.customername || row.customerphone || "-"}</td>
                                                <td>{row.targetEntityId ? `#${row.targetEntityId}` : "-"}</td>
                                                <td>
                                                    <span className={`provider-pill ${String(row.provider || "").toLowerCase()}`}>
                                                        {translations[String(row.provider || "").toLowerCase()] || row.provider}
                                                    </span>
                                                </td>
                                                <td>
                                                    <span className={`txn-status-pill ${String(row.status || "").toLowerCase()}`}>
                                                        {getStatusLabel(row.status)}
                                                    </span>
                                                </td>
                                                <td className="text-end font-semibold">
                                                    {formatMoney(row.amount, row.currencyDetails || row.currency)}
                                                </td>
                                                <td className="text-end text-danger-color">
                                                    {Number(row.refundedTotal || 0) > 0
                                                        ? formatMoney(row.refundedTotal, row.currencyDetails || row.currency)
                                                        : "-"}
                                                </td>
                                                {!isManager ? (
                                                    <td>
                                                        {isRefundableMembershipTxn(row) ? (
                                                            <button
                                                                type="button"
                                                                className="refund-action-btn"
                                                                onClick={() => {
                                                                    setRefundTarget(row);
                                                                    setRefundReason("");
                                                                }}
                                                            >
                                                                {translations.issuerefund }
                                                            </button>
                                                        ) : (
                                                            "-"
                                                        )}
                                                    </td>
                                                ) : null}
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={isManager ? 8 : 9} className="text-center">
                                                {translations.norecordsfound}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        )}
                    </div>

                    {refundTarget ? (
                        <div className="modal fade show delete-modal" tabIndex="-1" onClick={() => !refundSubmitting && setRefundTarget(null)}>
                            <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
                                <div className="modal-content">
                                    <div className="modal-header">
                                        <h5 className="modal-title">{translations.issuerefund }</h5>
                                        <button
                                            type="button"
                                            className="btn-close closebtn"
                                            onClick={() => !refundSubmitting && setRefundTarget(null)}
                                            aria-label={translations.close}
                                        />
                                    </div>
                                    <div className="modal-body">
                                        <p style={{ fontSize: "13.5px", marginBottom: "10px" }}>
                                            {refundTarget.customername || refundTarget.customerphone || "Member"} ·{" "}
                                            <strong>{formatMoney(Number(refundTarget.amount || 0) - Number(refundTarget.refundedTotal || 0), refundTarget.currencyDetails || refundTarget.currency)}</strong>{" "}
                                            ({refundTarget.transactionRef})
                                        </p>
                                        <div className="form-group">
                                            <label>{translations.reason }</label>
                                            <input
                                                type="text"
                                                value={refundReason}
                                                onChange={(e) => setRefundReason(e.target.value)}
                                                placeholder={translations.optionalreason }
                                                disabled={refundSubmitting}
                                            />
                                        </div>
                                    </div>
                                    <div className="modal-footer">
                                        <button
                                            type="button"
                                            className="btn btn-secondary"
                                            onClick={() => setRefundTarget(null)}
                                            disabled={refundSubmitting}
                                        >
                                            {translations.cancel}
                                        </button>
                                        <button
                                            type="button"
                                            className="btn btn-danger"
                                            onClick={handleConfirmMembershipRefund}
                                            disabled={refundSubmitting}
                                        >
                                            {refundSubmitting ? translations.processing  : translations.issuerefund }
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : null}

                    <Pagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        onPageChange={(page) => setCurrentPage(page)}
                        pageSizeOptions={[10, 15, 20, 50]}
                        selectedPageSize={pageSize}
                        onPageSizeChange={(size) => {
                            setPageSize(size);
                            setCurrentPage(1);
                        }}
                        totalRecords={totalRecords}
                    />
                </div>
            </div>
        </div>
    );
};

export default GatewayTransactionsReport;