import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ExportButton from "../../Custom/ExportButton";
import SearchInput from "../../Custom/SearchInput";
import Dropdown from "../../../Components/Dropdown/Dropdown";
import DatePicker from "react-datepicker";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CloseIcon from "@mui/icons-material/Close";
import AlertMessage from "../../Custom/AlertMessage";
import WarningModal from "../../Custom/WarningModal";
import GetStockLedgerreport from "../../../Components/Report/Inventory/GetStockLedgerreport";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import usePermissions from "../../../Hooks/usePermissions";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import { exportTableData } from "../../../utils/exportTableData";
import "../../../Scss/Report/StockLedgerReport/stockledgerreport.scss";
import "../../../Scss/Report/ReportDateFilter.scss";

const StockLedger = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const { logoutUser, ownerId, token } = useAuth();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);
    const [selectedTxType, setSelectedTxType] = useState("");
    const [dateRangeFilter, setDateRangeFilter] = useState("all");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.stockledgermovement) document.title = translations.stockledgermovement + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true, state: { ...location.state, message: undefined } });
        }
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true, state: { ...location.state, warning: undefined } });
        }

        if (location.state) {
            let newState = { ...location.state };
            let branchToSet = undefined;
            let fiscalYearToSet = undefined;

            if (location.state.selectedBranchId) {
                branchToSet = location.state.selectedBranchId;
                newState.selectedBranchId = undefined;
            }
            if (location.state.selectedFiscalYearId) {
                fiscalYearToSet = location.state.selectedFiscalYearId;
                newState.selectedFiscalYearId = undefined;
            }

            if (branchToSet !== undefined) setSelectedBranch(branchToSet);
            if (fiscalYearToSet !== undefined) setSelectedFiscalYear(fiscalYearToSet);
            if (branchToSet !== undefined || fiscalYearToSet !== undefined) navigate(location.pathname, { replace: true, state: newState });
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);


    const getTxTypeLabel = (type) => {
        switch (type) {
            case "PURCHASE":
                return translations.purchase;
            case "PURCHASE_UPDATE":
                return translations.purchaseupdate;
            case "PURCHASE_CANCELLED":
                return translations.purchasecancelled;
            case "TRANSFER_IN":
                return translations.transferin;
            case "TRANSFER_OUT":
                return translations.transferout;
            case "KOT_DEDUCTION":
                return translations.kotdeduction;
            case "KOT_CANCEL_RETURN":
                return translations.kotcancelreturn;
            case "WASTAGE":
                return translations.wastage;
            case "ADJUSTMENT":
                return translations.adjustment;
            default:
                if (!type) return "-";
                return String(type)
                    .split("_")
                    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
                    .join(" ");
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

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const params = new URLSearchParams();
            if (selectedTxType) params.append("type", selectedTxType);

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

            params.append("all", "true");

            const url = `${backendUrl}/Owner/Report/GetStockLedgerReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}${params.toString() ? `?${params.toString()}` : ""}`;
            const res = await fetch(url, {
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }

            const rows = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            const filtered = rows.filter(row => {
                const name = (row.ingredientname || "").toLowerCase();
                const branch = (row.branchname || "").toLowerCase();
                const ref = (row.referenceno || "").toLowerCase();
                const reason = (row.reason || "").toLowerCase();
                const s = searchValue.toLowerCase();

                const dateStr = (row.createdat || "").slice(0, 10);
                if (dateRangeFilter === "today") {
                    const today = new Date().toISOString().slice(0, 10);
                    if (dateStr !== today) return false;
                } else if (dateRangeFilter === "week") {
                    const d = new Date();
                    d.setDate(d.getDate() - 7);
                    if (dateStr < d.toISOString().slice(0, 10)) return false;
                } else if (dateRangeFilter === "month") {
                    const d = new Date();
                    d.setDate(d.getDate() - 30);
                    if (dateStr < d.toISOString().slice(0, 10)) return false;
                } else if (dateRangeFilter === "custom") {
                    if (fromDate && dateStr < fromDate) return false;
                    if (toDate && dateStr > toDate) return false;
                }

                return !s || name.includes(s) || branch.includes(s) || ref.includes(s) || reason.includes(s);
            });

            exportTableData({
                format,
                title: translations.stockledgermovement,
                headers: [
                    translations.date,
                    translations.ingredient,
                    translations.transactiontype,
                    translations.quantitychange,
                    translations.balanceafter,
                    translations.referenceno,
                    translations.reason
                ],
                rows: filtered.map(r => [
                    r.dateFormatted || r.createdatFormatted || (r.createdat || "").replace("T", " ").slice(0, 19),
                    r.ingredientname || "-",
                    getTxTypeLabel(r.transactiontype),
                    `${Number(r.quantitychange ?? 0)} ${r.baseunit || ""}`,
                    `${Number(r.balanceafter ?? 0)} ${r.baseunit || ""}`,
                    cleanReferenceNo(r.referenceno),
                    r.reason || "-"
                ])
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="StockLedgerReport-container">
            <div className="stockledgerreport-container">
                <h6 className="stockledgerreport-headingname">
                    {translations.stockledgermovement}
                </h6>
                <div className="stockledgerreport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

                    <div className="stockledgerreport-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />

                            <div className="report-filter-bar">
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={[
                                            { label: translations.alltransactions, value: "" },
                                            { label: translations.purchase, value: "PURCHASE" },
                                            { label: translations.purchaseupdate, value: "PURCHASE_UPDATE" },
                                            { label: translations.purchasecancelled, value: "PURCHASE_CANCELLED" },
                                            { label: translations.transferin, value: "TRANSFER_IN" },
                                            { label: translations.transferout, value: "TRANSFER_OUT" },
                                            { label: translations.kotdeduction, value: "KOT_DEDUCTION" },
                                            { label: translations.kotcancelreturn, value: "KOT_CANCEL_RETURN" },
                                            { label: translations.wastage, value: "WASTAGE" },
                                            { label: translations.adjustment, value: "ADJUSTMENT" },
                                        ]}
                                        selectedValue={selectedTxType}
                                        onValueChange={(val) => setSelectedTxType(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.alltransactions}
                                        showSearch={false}
                                    />
                                </div>

                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={[
                                            { label: translations.alltime, value: "all" },
                                            { label: translations.today, value: "today" },
                                            { label: translations.last7days, value: "week" },
                                            { label: translations.last30days, value: "month" },
                                            { label: translations.customrange, value: "custom" },
                                        ]}
                                        selectedValue={dateRangeFilter}
                                        onValueChange={(val) => {
                                            setDateRangeFilter(val);
                                            if (val !== "custom") {
                                                setFromDate("");
                                                setToDate("");
                                            }
                                        }}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.alltime}
                                        showSearch={false}
                                    />
                                </div>

                                {dateRangeFilter === "custom" && (
                                    <div className="filter-date-range">
                                        <div className="filter-date-wrapper">
                                            <DatePicker
                                                selected={fromDate ? new Date(fromDate) : null}
                                                onChange={(date) => {
                                                    if (date) {
                                                        const y = date.getFullYear();
                                                        const m = String(date.getMonth() + 1).padStart(2, "0");
                                                        const d = String(date.getDate()).padStart(2, "0");
                                                        setFromDate(`${y}-${m}-${d}`);
                                                    } else {
                                                        setFromDate("");
                                                    }
                                                }}
                                                dateFormat="yyyy-MM-dd"
                                                className="filter-date-input"
                                                placeholderText={translations.fromdate}
                                                autoComplete="off"
                                            />
                                            {fromDate ? (
                                                <button
                                                    type="button"
                                                    className="date-clear-btn"
                                                    onClick={() => setFromDate("")}
                                                    title={translations.clear}
                                                >
                                                    <CloseIcon fontSize="small" />
                                                </button>
                                            ) : (
                                                <CalendarTodayIcon className="calendar-icon" />
                                            )}
                                        </div>
                                        <div className="filter-date-wrapper">
                                            <DatePicker
                                                selected={toDate ? new Date(toDate) : null}
                                                onChange={(date) => {
                                                    if (date) {
                                                        const y = date.getFullYear();
                                                        const m = String(date.getMonth() + 1).padStart(2, "0");
                                                        const d = String(date.getDate()).padStart(2, "0");
                                                        setToDate(`${y}-${m}-${d}`);
                                                    } else {
                                                        setToDate("");
                                                    }
                                                }}
                                                dateFormat="yyyy-MM-dd"
                                                className="filter-date-input"
                                                placeholderText={translations.todate}
                                                autoComplete="off"
                                            />
                                            {toDate ? (
                                                <button
                                                    type="button"
                                                    className="date-clear-btn"
                                                    onClick={() => setToDate("")}
                                                    title={translations.clear}
                                                >
                                                    <CloseIcon fontSize="small" />
                                                </button>
                                            ) : (
                                                <CalendarTodayIcon className="calendar-icon" />
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {(canExport('stockLedgerReport')) && (
                            <ExportButton
                                onExport={handleExport}
                                disabled={exportLoading}
                            />
                        )}
                    </div>

                    <GetStockLedgerreport
                        searchValue={searchValue}
                        selectedBranch={selectedBranch}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedTxType={selectedTxType}
                        setSelectedTxType={setSelectedTxType}
                        dateRangeFilter={dateRangeFilter}
                        setDateRangeFilter={setDateRangeFilter}
                        fromDate={fromDate}
                        setFromDate={setFromDate}
                        toDate={toDate}
                        setToDate={setToDate}
                    />
                </div>
            </div>
        </div>
    );
};

export default StockLedger;