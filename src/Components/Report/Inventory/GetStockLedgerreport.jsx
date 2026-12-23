import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import HistoryIcon from "@mui/icons-material/History";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import InventoryIcon from "@mui/icons-material/Inventory2";
import { ArrowDownward, ArrowUpward, UnfoldMore } from "@mui/icons-material";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from "../../../Pages/Custom/Pagination";
import ViewButton from "../../../Pages/Custom/ViewButton";
import moment from "moment-timezone";
import "../../../Scss/Report/StockLedgerReport/getstockledgerreport.scss";
import useDebounce from "../../../Hooks/useDebounce";

const GetStockLedgerreport = ({
    searchValue = "",
    selectedBranch,
    selectedFiscalYear,
    selectedTxType = "",
    dateRangeFilter = "all",
    fromDate = "",
    toDate = "",
    onDataLoaded
}) => {
    const { ownerId, token, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const debouncedSearch = useDebounce(searchValue, 350);
    const [loading, setLoading] = useState(true);
    const [ledgerReport, setLedgerReport] = useState([]);
    const [ledgerCurrentPage, setLedgerCurrentPage] = useState(1);
    const [ledgerPageSize, setLedgerPageSize] = useState(10);
    const [serverTotalRecords, setServerTotalRecords] = useState(0);
    const [serverTotalPages, setServerTotalPages] = useState(1);
    const [ledgerSortCol, setLedgerSortCol] = useState(null);
    const [ledgerSortDir, setLedgerSortDir] = useState("asc");
    const [selectedLedgerForView, setSelectedLedgerForView] = useState(null);
    const [miscSettings, setMiscSettings] = useState({
        dateFormat: "DD/MM/YYYY",
        timeFormat: "hh:mm A",
        timeZone: "Asia/Kolkata"
    });

    useEffect(() => {
        const fetchMisc = async () => {
            try {
                const res = await fetch(`${backendUrl}/Owner/System/GetMiscSetting/${ownerId}`, {
                    headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
                });
                const data = await res.json();
                if (res.ok && data) {
                    setMiscSettings({
                        dateFormat: data.dateFormat || data.dateformat || "DD/MM/YYYY",
                        timeFormat: data.timeFormat || data.timeformat || "hh:mm A",
                        timeZone: data.timeZone || data.timezone || "Asia/Kolkata"
                    });
                }
            } catch {
                /* ignore */
            }
        };
        if (ownerId && token) fetchMisc();
    }, [ownerId, token, backendUrl]);

    const formatDateTime = (rawDate, preformatted) => {
        if (preformatted) return preformatted;
        if (!rawDate) return "-";
        try {
            const m = moment(rawDate);
            if (m.isValid()) {
                return m.tz(miscSettings.timeZone).format(`${miscSettings.dateFormat} ${miscSettings.timeFormat}`);
            }
        } catch {
            /* ignore */
        }
        return String(rawDate).replace("T", " ").slice(0, 19);
    };

    const fetchLedgerReport = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedBranch || !selectedFiscalYear) {
            setLedgerReport([]);
            setServerTotalRecords(0);
            setServerTotalPages(1);
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: String(ledgerCurrentPage),
                limit: String(ledgerPageSize),
            });
            if (debouncedSearch && debouncedSearch.trim()) params.append("search", debouncedSearch.trim());
            if (selectedTxType) params.append("type", selectedTxType);

            if (ledgerSortCol) {
                const sortBy = ledgerSortCol === "date" ? "createdat" : (ledgerSortCol === "name" ? "ingredientname" : (ledgerSortCol === "type" ? "transactiontype" : ledgerSortCol));
                params.append("sortBy", sortBy);
                params.append("order", ledgerSortDir);
            }

            if (dateRangeFilter === "today") {
                const today = new Date().toISOString().slice(0, 10);
                params.append("fromDate", today);
                params.append("toDate", today);
            } else if (dateRangeFilter === "week") {
                const d = new Date();
                d.setDate(d.getDate() - 7);
                params.append("fromDate", d.toISOString().slice(0, 10));
            } else if (dateRangeFilter === "month") {
                const d = new Date();
                d.setDate(d.getDate() - 30);
                params.append("fromDate", d.toISOString().slice(0, 10));
            } else if (dateRangeFilter === "custom") {
                if (fromDate) params.append("fromDate", fromDate);
                if (toDate) params.append("toDate", toDate);
            }

            const url = `${backendUrl}/Owner/Report/GetStockLedgerReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
            const res = await fetch(url, {
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (res.ok) {
                if (data && typeof data.totalRecords === "number") {
                    const list = Array.isArray(data.data) ? data.data : [];
                    setLedgerReport(list);
                    setServerTotalRecords(data.totalRecords);
                    setServerTotalPages(data.totalPages || 1);
                    if (onDataLoaded) onDataLoaded(list);
                } else if (Array.isArray(data)) {
                    setLedgerReport(data);
                    setServerTotalRecords(data.length);
                    setServerTotalPages(Math.ceil(data.length / ledgerPageSize) || 1);
                    if (onDataLoaded) onDataLoaded(data);
                }
            } else {
                setLedgerReport([]);
                setServerTotalRecords(0);
                setServerTotalPages(1);
                if (onDataLoaded) onDataLoaded([]);
            }
        } catch {
            setLedgerReport([]);
            setServerTotalRecords(0);
            setServerTotalPages(1);
            if (onDataLoaded) onDataLoaded([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLedgerReport();
    }, [ownerId, token, backendUrl, selectedBranch, selectedFiscalYear, selectedTxType, dateRangeFilter, fromDate, toDate, ledgerCurrentPage, ledgerPageSize, debouncedSearch, ledgerSortCol, ledgerSortDir]);

    useEffect(() => {
        setLedgerCurrentPage(1);
    }, [debouncedSearch, selectedBranch, selectedFiscalYear, selectedTxType, dateRangeFilter, fromDate, toDate]);

    const filteredLedger = ledgerReport;

    const totalTransactions = filteredLedger.length;

    const stockInCount = useMemo(() => {
        return filteredLedger.filter(r => Number(r.quantitychange || 0) > 0).length;
    }, [filteredLedger]);

    const stockOutCount = useMemo(() => {
        return filteredLedger.filter(r => Number(r.quantitychange || 0) < 0).length;
    }, [filteredLedger]);

    const uniqueItemsMovedCount = useMemo(() => {
        const set = new Set();
        filteredLedger.forEach(r => {
            if (r.ingredientid || r.ingredientname) {
                set.add(r.ingredientid || r.ingredientname);
            }
        });
        return set.size;
    }, [filteredLedger]);

    const handleSortLedger = (col) => {
        const direction = ledgerSortCol === col && ledgerSortDir === "asc" ? "desc" : "asc";
        setLedgerSortCol(col);
        setLedgerSortDir(direction);
    };

    const renderSortIcon = (col) => {
        if (ledgerSortCol !== col) return <UnfoldMore fontSize="small" />;
        return ledgerSortDir === "asc" ? (
            <ArrowUpward fontSize="small" />
        ) : (
            <ArrowDownward fontSize="small" />
        );
    };

    const totalRecordsLedger = serverTotalRecords;
    const totalPagesLedger = serverTotalPages;
    const visibleLedger = ledgerReport;

    const getTxTypeBadge = (type) => {
        switch (type) {
            case "PURCHASE":
                return <span className="inv-badge badge-success">{translations.purchase}</span>;
            case "PURCHASE_UPDATE":
                return <span className="inv-badge badge-info">{translations.purchaseupdate}</span>;
            case "PURCHASE_CANCELLED":
                return <span className="inv-badge badge-danger">{translations.purchasecancelled}</span>;
            case "KOT_DEDUCTION":
                return <span className="inv-badge badge-danger">{translations.kotdeduction}</span>;
            case "KOT_CANCEL_RETURN":
                return <span className="inv-badge badge-info">{translations.kotcancelreturn}</span>;
            case "TRANSFER_OUT":
                return <span className="inv-badge badge-warning">{translations.transferout}</span>;
            case "TRANSFER_IN":
                return <span className="inv-badge badge-primary">{translations.transferin}</span>;
            case "WASTAGE":
                return <span className="inv-badge badge-danger">{translations.wastage}</span>;
            case "ADJUSTMENT":
                return <span className="inv-badge badge-secondary">{translations.adjustment}</span>;
            default:
                return <span className="inv-badge badge-secondary">{type}</span>;
        }
    };

    const cleanReferenceNo = (ref) => {
        if (!ref) return "-";
        const trimmed = String(ref).trim();
        const stripped = trimmed.replace(/^Adjustment\s*:\s*/i, "").trim();
        const upper = stripped.toUpperCase();

        if (upper === "COUNT_CORRECTION_SUB") {
            const text = translations.countcorrectionsub;
            return text.includes("(-)") ? text : `${text} (-)`;
        }
        if (upper === "COUNT_CORRECTION_ADD") {
            const text = translations.countcorrectionadd;
            return text.includes("(+)") ? text : `${text} (+)`;
        }
        if (upper === "WASTAGE") {
            return `${translations.wastage} (-)`;
        }
        if (upper === "EXPIRED") {
            return `${translations.expired} (-)`;
        }
        if (upper === "DAMAGE" || upper === "DAMAGED") {
            return `${translations.damaged} (-)`;
        }
        if (upper === "COUNT_CORRECTION") {
            return translations.countcorrection;
        }

        return trimmed.replace(/^Transfer\s*:?\s*/i, "").trim() || "-";
    };

    return (
        <>
            {/* KPI Summary Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totaltransactions}</span>
                        <span className="kpi-value">{totalTransactions}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <HistoryIcon />
                    </div>
                </div>

                <div className="kpi-card revenue">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.stockin}</span>
                        <span className="kpi-value">{stockInCount}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>

                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.stockout}</span>
                        <span className="kpi-value">{stockOutCount}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingDownIcon />
                    </div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.itemsmoved}</span>
                        <span className="kpi-value">{uniqueItemsMovedCount}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <InventoryIcon />
                    </div>
                </div>
            </div>

            {/* Table */}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={6} rows={8} />
            ) : (
                    <table className="stockledgertable">
                        <thead>
                            <tr>
                                <th onClick={() => handleSortLedger("date")}>
                                    {translations.date} {renderSortIcon("date")}
                                </th>
                                <th onClick={() => handleSortLedger("name")}>
                                    {translations.ingredient} {renderSortIcon("name")}
                                </th>
                                <th onClick={() => handleSortLedger("type")}>
                                    {translations.transactiontype} {renderSortIcon("type")}
                                </th>
                                <th onClick={() => handleSortLedger("qty")}>
                                    {translations.quantitychange} {renderSortIcon("qty")}
                                </th>
                                <th onClick={() => handleSortLedger("balance")}>
                                    {translations.balanceafter} {renderSortIcon("balance")}
                                </th>
                                <th>{translations.action}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleLedger.length > 0 ? (
                                visibleLedger.map((row, idx) => (
                                    <tr key={idx}>
                                        <td>
                                            {formatDateTime(row.createdat, row.dateFormatted || row.createdatFormatted)}
                                        </td>
                                        <td className="font-semibold">{row.ingredientname}</td>
                                        <td>{getTxTypeBadge(row.transactiontype)}</td>
                                        <td className={`font-bold ${row.quantitychange >= 0 ? 'text-success-color' : 'text-danger-color'}`}>
                                            {row.quantitychange > 0 ? `+${row.quantitychange}` : row.quantitychange} {row.baseunit}
                                        </td>
                                        <td className="font-semibold">
                                            {row.balanceafter} {row.baseunit}
                                        </td>
                                        <td>
                                            <div className="action-buttons-cell">
                                                <ViewButton onClick={() => setSelectedLedgerForView(row)} />
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={6}>{translations.norecordsfound}</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            <Pagination
                currentPage={ledgerCurrentPage}
                totalPages={totalPagesLedger}
                onPageChange={(page) => setLedgerCurrentPage(page)}
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={ledgerPageSize}
                onPageSizeChange={(size) => setLedgerPageSize(size)}
                totalRecords={totalRecordsLedger}
            />

            {/* Stock Movement Ledger Detail Modal */}
            {selectedLedgerForView && (
                <>
                    <div className="modal fade show stock-ledger-modal" tabIndex="-1">
                        <div className="modal-dialog modal-dialog-centered">
                            <div className="modal-content">
                                <div className="modal-header">
                                    <h5 className="modal-title">
                                        {translations.stockledgermovement}
                                    </h5>
                                    <button
                                        type="button"
                                        className="btn-close closebtn"
                                        onClick={() => setSelectedLedgerForView(null)}
                                        aria-label={translations.close}
                                    />
                                </div>
                                <div className="modal-body stock-ledger-modal-body">
                                    <div className="ledger-summary-box">
                                        <div className="ledger-summary-item">
                                            <span className="summary-label">{translations.date}</span>
                                            <span className="summary-value font-semibold">
                                                {formatDateTime(selectedLedgerForView.createdat, selectedLedgerForView.dateFormatted || selectedLedgerForView.createdatFormatted)}
                                            </span>
                                        </div>
                                        <div className="ledger-summary-item">
                                            <span className="summary-label">{translations.branch}</span>
                                            <span className="summary-value">
                                                {selectedLedgerForView.branchname || "—"}
                                            </span>
                                        </div>
                                        <div className="ledger-summary-item">
                                            <span className="summary-label">{translations.ingredient}</span>
                                            <span className="summary-value font-semibold">
                                                {selectedLedgerForView.ingredientname || "—"}
                                            </span>
                                        </div>
                                        <div className="ledger-summary-item">
                                            <span className="summary-label">{translations.transactiontype}</span>
                                            <span className="summary-value">
                                                {getTxTypeBadge(selectedLedgerForView.transactiontype)}
                                            </span>
                                        </div>
                                        <div className="ledger-summary-item">
                                            <span className="summary-label">{translations.quantitychange}</span>
                                            <span className={`summary-value font-bold ${selectedLedgerForView.quantitychange >= 0 ? 'text-success-color' : 'text-danger-color'}`}>
                                                {selectedLedgerForView.quantitychange > 0 ? `+${selectedLedgerForView.quantitychange}` : selectedLedgerForView.quantitychange} {selectedLedgerForView.baseunit}
                                            </span>
                                        </div>
                                        <div className="ledger-summary-item">
                                            <span className="summary-label">{translations.balanceafter}</span>
                                            <span className="summary-value font-semibold">
                                                {selectedLedgerForView.balanceafter} {selectedLedgerForView.baseunit}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="ledger-detail-box">
                                        <div className="detail-label-row">
                                            <span className="detail-title">{translations.referenceno}</span>
                                        </div>
                                        <div className="detail-text-content">
                                            {cleanReferenceNo(selectedLedgerForView.referenceno)}
                                        </div>
                                    </div>

                                    <div className="ledger-detail-box mt-3">
                                        <div className="detail-label-row">
                                            <span className="detail-title">{translations.reason}</span>
                                        </div>
                                        <div className="detail-text-content">
                                            {selectedLedgerForView.reason || "—"}
                                        </div>
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        onClick={() => setSelectedLedgerForView(null)}
                                    >
                                        {translations.close}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="modal-backdrop fade show modal-backdrop-top" onClick={() => setSelectedLedgerForView(null)}></div>
                </>
            )}
        </>
    );
};

export default GetStockLedgerreport;