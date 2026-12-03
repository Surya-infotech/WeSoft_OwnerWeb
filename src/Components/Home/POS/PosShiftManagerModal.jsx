import { useState, useEffect, useMemo, useCallback } from "react";
import CloseIcon from "@mui/icons-material/Close";
import PointOfSaleIcon from "@mui/icons-material/PointOfSale";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import PrintIcon from "@mui/icons-material/Print";
import CircularProgress from "@mui/material/CircularProgress";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import HistoryIcon from "@mui/icons-material/History";
import PaymentsIcon from "@mui/icons-material/Payments";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SyncAltIcon from "@mui/icons-material/SyncAlt";
import { formatCurrencyFromDetails } from "../../../utils/FormatCurrency";
import { useLanguage } from "../../../Context/useLanguage";
import Dropdown from "../../Dropdown/Dropdown";
import getTranslatedEmployeeRole from "../../../utils/getTranslatedEmployeeRole";
import "../../../Scss/Main/Branch/branch-stations.scss";
import "../../../Scss/Home/POS/pos-shift-modal.scss";

const PosShiftManagerModal = ({
    open,
    onClose,
    initialMode = "SUMMARY", // "OPEN", "SUMMARY", "MOVEMENT", "CLOSE", "Z_REPORT"
    station,
    activeShift,
    ownerId,
    branchId,
    isPublic = false,
    currencySymbol = "$",
    currencyDetails = null,
    onShiftUpdated,
}) => {
    const { translations = {} } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const resolvedCurrencyDetails = useMemo(() => {
        return {
            decimal: currencyDetails?.decimal ?? currencyDetails?.Decimal ?? 2,
            thousandseparator: currencyDetails?.thousandseparator ?? currencyDetails?.thousandSeparator ?? ",",
            decimalseparator: currencyDetails?.decimalseparator ?? currencyDetails?.decimalSeparator ?? ".",
            currencysymbol: currencyDetails?.currencysymbol ?? currencyDetails?.currencySymbol ?? currencySymbol ?? "$",
            currencyposition: currencyDetails?.currencyposition ?? currencyDetails?.currencyPosition ?? "left",
        };
    }, [currencyDetails, currencySymbol]);

    const formatMoney = useCallback((val) => {
        return formatCurrencyFromDetails(val ?? 0, resolvedCurrencyDetails);
    }, [resolvedCurrencyDetails]);

    const activeCurrencySymbol = resolvedCurrencyDetails.currencysymbol || currencySymbol || "$";

    const [mode, setMode] = useState(initialMode);
    const [actionLoading, setActionLoading] = useState(false);
    const [loadingSummary, setLoadingSummary] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [summaryMetrics, setSummaryMetrics] = useState(null);

    // Open Shift Form
    const [openingFloat, setOpeningFloat] = useState("");
    const [openingNotes, setOpeningNotes] = useState("");

    // Option B: Employee Selection
    const [branchEmployees, setBranchEmployees] = useState([]);
    const [loadingEmployees, setLoadingEmployees] = useState(false);
    const [selectedEmployeeId, setSelectedEmployeeId] = useState("");

    // Cash Movement Form
    const [movementType, setMovementType] = useState("CASH_IN"); // "CASH_IN" | "CASH_OUT"
    const [movementAmount, setMovementAmount] = useState("");
    const [movementReason, setMovementReason] = useState("");

    // Close Shift Form
    const [countedCash, setCountedCash] = useState("");
    const [closingNotes, setClosingNotes] = useState("");

    // Z-Report Result
    const [zReportData, setZReportData] = useState(null);

    // Shift History State
    const [previousMode, setPreviousMode] = useState(null);
    const [shiftHistory, setShiftHistory] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(false);

    const getHeaders = useCallback(() => {
        if (isPublic) {
            return { "Content-Type": "application/json" };
        }
        return {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "x-user": "admin",
        };
    }, [isPublic, token]);

    const fetchBranchEmployees = async () => {
        if (!ownerId || !branchId) return;
        try {
            setLoadingEmployees(true);
            const prefix = isPublic ? "PublicPosGetBranchEmployees" : "GetPosBranchEmployees";
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Home/${prefix}/${ownerId}/${branchId}`,
                { headers: getHeaders() }
            );
            const data = await res.json();
            if (res.ok && Array.isArray(data.employees)) {
                const posOperators = data.employees.filter((e) => {
                    const r = String(e.role || "").trim().toLowerCase().replace(/[\s_-]+/g, " ");
                    return r === "pos operator" || r === "cashier";
                });
                setBranchEmployees(posOperators);
                if (posOperators.length > 0) {
                    setSelectedEmployeeId(String(posOperators[0].employeeid));
                } else {
                    setSelectedEmployeeId("");
                }
            }
        } catch (err) {
            console.error("Error fetching branch employees:", err);
        } finally {
            setLoadingEmployees(false);
        }
    };

    const fetchShiftHistory = useCallback(async () => {
        if (!ownerId || !branchId) return;
        try {
            setLoadingHistory(true);
            const prefix = isPublic ? "PublicGetShiftHistory" : "GetShiftHistory";
            const stationParam = station?.posstationid ? `?posStationId=${station.posstationid}` : "";
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Home/${prefix}/${ownerId}/${branchId}${stationParam}`,
                { headers: getHeaders() }
            );
            const data = await res.json();
            if (res.ok && Array.isArray(data.shifts)) {
                setShiftHistory(data.shifts);
            }
        } catch (err) {
            console.error("Error fetching shift history:", err);
        } finally {
            setLoadingHistory(false);
        }
    }, [ownerId, branchId, station, isPublic, adminPanelBackendPath, getHeaders]);

    const handleViewHistoryZReport = (st) => {
        const payload = {
            shiftNo: st.shiftNo,
            stationName: st.posstationname || station?.posstationname || "POS Station",
            openedBy: st.openedByEmployeeName || "POS Operator",
            openedAt: st.openedAt,
            closedBy: st.closedByEmployeeName || st.openedByEmployeeName || "POS Operator",
            closedAt: st.closedAt || st.updatedAt || new Date(),
            openingFloat: st.openingFloat || 0,
            totalOrders: st.totalOrdersCount || 0,
            sales: {
                cash: st.totalCashSales || 0,
                card: st.totalCardSales || 0,
                online: st.totalOnlineSales || 0,
                other: st.totalOtherSales || 0,
                grossSales: Number(((st.totalCashSales || 0) + (st.totalCardSales || 0) + (st.totalOnlineSales || 0) + (st.totalOtherSales || 0)).toFixed(2)),
            },
            refunds: {
                totalRefunds: st.totalRefunds || 0,
                cashRefunds: st.totalCashRefunds || 0,
            },
            cashDrawer: {
                openingFloat: st.openingFloat || 0,
                cashSales: st.totalCashSales || 0,
                cashIn: (st.cashMovements || []).filter(cm => cm.type === "CASH_IN").reduce((sum, cm) => sum + (Number(cm.amount) || 0), 0),
                cashOut: (st.cashMovements || []).filter(cm => cm.type === "CASH_OUT").reduce((sum, cm) => sum + (Number(cm.amount) || 0), 0),
                cashRefunds: st.totalCashRefunds || 0,
                expectedCash: st.expectedCash || 0,
                actualCountedCash: st.actualCountedCash !== undefined ? st.actualCountedCash : 0,
            },
            discrepancy: st.discrepancy !== undefined ? st.discrepancy : 0,
            closingNotes: st.closingNotes || "",
        };
        setZReportData(payload);
        setPreviousMode("HISTORY");
        setMode("Z_REPORT");
    };

    useEffect(() => {
        if (open) {
            setMode(initialMode);
            setErrorMsg("");
            setActionLoading(false);
            if (initialMode === "OPEN") {
                setOpeningFloat("");
                setOpeningNotes("");
                void fetchBranchEmployees();
            } else if (initialMode === "HISTORY") {
                void fetchShiftHistory();
            } else if (activeShift?._id && (initialMode === "SUMMARY" || initialMode === "CLOSE")) {
                void fetchShiftSummary();
            }
        } else {
            setActionLoading(false);
            setLoadingSummary(false);
            setPreviousMode(null);
            setOpeningFloat("");
            setOpeningNotes("");
        }
    }, [open, initialMode, activeShift?._id, fetchShiftHistory]);

    useEffect(() => {
        if (open && mode === "OPEN" && branchEmployees.length === 0) {
            void fetchBranchEmployees();
        }
        if (open && mode === "HISTORY" && shiftHistory.length === 0) {
            void fetchShiftHistory();
        }
    }, [open, mode, fetchShiftHistory]);

    const fetchShiftSummary = async () => {
        if (!activeShift?._id) return;
        try {
            setLoadingSummary(true);
            const prefix = isPublic ? "PublicGetShiftSummary" : "GetShiftSummary";
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Home/${prefix}/${ownerId}/${branchId}/${activeShift._id}`,
                { headers: getHeaders() }
            );
            const data = await res.json();
            if (res.ok && data.metrics) {
                setSummaryMetrics(data.metrics);
            }
        } catch (err) {
            console.error("Error fetching shift summary:", err);
        } finally {
            setLoadingSummary(false);
        }
    };

    const handleOpenShift = async (e) => {
        e.preventDefault();
        setErrorMsg("");

        if (!selectedEmployeeId) {
            setErrorMsg("Please select a POS Operator to open the shift");
            return;
        }

        const floatVal = openingFloat === "" ? 0 : parseFloat(openingFloat);
        if (isNaN(floatVal) || floatVal < 0) {
            setErrorMsg("Please enter a valid opening float amount");
            return;
        }

        try {
            setActionLoading(true);
            const prefix = isPublic ? "PublicOpenRegisterShift" : "OpenRegisterShift";
            const stationId = station?.posstationid || station?.stationid;
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Home/${prefix}/${ownerId}/${branchId}/${stationId}`,
                {
                    method: "POST",
                    headers: getHeaders(),
                    body: JSON.stringify({
                        employeeId: Number(selectedEmployeeId),
                        openingFloat: floatVal,
                        openingNotes: openingNotes.trim(),
                    }),
                }
            );
            const data = await res.json();
            if (res.ok && data.shift) {
                onShiftUpdated && onShiftUpdated(data.shift);
                onClose();
            } else {
                setErrorMsg(data.message || "Failed to open shift");
            }
        } catch {
            setErrorMsg("Network error while opening shift");
        } finally {
            setActionLoading(false);
        }
    };

    const handleAddMovement = async (e) => {
        e.preventDefault();
        setErrorMsg("");
        const amt = parseFloat(movementAmount);
        if (isNaN(amt) || amt <= 0) {
            setErrorMsg("Please enter a valid positive cash amount");
            return;
        }
        if (!movementReason.trim()) {
            setErrorMsg("Please specify a reason for this cash movement");
            return;
        }

        try {
            setActionLoading(true);
            const prefix = isPublic ? "PublicAddCashMovement" : "AddCashMovement";
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Home/${prefix}/${ownerId}/${branchId}/${activeShift._id}`,
                {
                    method: "POST",
                    headers: getHeaders(),
                    body: JSON.stringify({
                        type: movementType,
                        amount: amt,
                        reason: movementReason.trim(),
                    }),
                }
            );
            const data = await res.json();
            if (res.ok && data.shift) {
                onShiftUpdated && onShiftUpdated(data.shift);
                setMovementAmount("");
                setMovementReason("");
                setSummaryMetrics(data.metrics);
                setMode("SUMMARY");
            } else {
                setErrorMsg(data.message || "Failed to record cash movement");
            }
        } catch {
            setErrorMsg("Network error while recording cash movement");
        } finally {
            setActionLoading(false);
        }
    };

    const handleCloseShift = async (e) => {
        e.preventDefault();
        setErrorMsg("");
        const counted = parseFloat(countedCash);
        if (isNaN(counted) || counted < 0) {
            setErrorMsg("Please enter the actual counted cash in the drawer");
            return;
        }

        try {
            setActionLoading(true);
            const prefix = isPublic ? "PublicCloseRegisterShift" : "CloseRegisterShift";
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Home/${prefix}/${ownerId}/${branchId}/${activeShift._id}`,
                {
                    method: "POST",
                    headers: getHeaders(),
                    body: JSON.stringify({
                        actualCountedCash: counted,
                        closingNotes: closingNotes.trim(),
                    }),
                }
            );
            const data = await res.json();
            if (res.ok) {
                onShiftUpdated && onShiftUpdated(null); // Shift is closed!
                onClose && onClose();
            } else {
                setErrorMsg(data.message || "Failed to close shift");
            }
        } catch {
            setErrorMsg("Network error while closing shift");
        } finally {
            setActionLoading(false);
        }
    };

    if (!open) return null;

    const employeeOptions = (branchEmployees || []).map((emp) => {
        const roleLabel = getTranslatedEmployeeRole(emp.role, translations);
        return {
            label: roleLabel ? `${emp.employeename} (${roleLabel})` : emp.employeename,
            value: String(emp.employeeid),
        };
    });

    const expectedCash = summaryMetrics?.expectedCash ?? activeShift?.expectedCash ?? 0;
    const parsedCountedCash = parseFloat(countedCash) || 0;
    const liveDiscrepancy = Number((parsedCountedCash - expectedCash).toFixed(2));

    const modeDialogClass =
        mode === "Z_REPORT"
            ? "mode-z-report"
            : mode === "HISTORY"
            ? "mode-history"
            : mode === "SUMMARY"
            ? "mode-summary"
            : "";

    return (
        <div className="pos-shift-modal-backdrop station-modal-backdrop" onClick={mode === "Z_REPORT" ? undefined : onClose}>
            <div
                className={`pos-shift-modal-dialog station-modal-dialog pos-shift-modal ${modeDialogClass}`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Modal Header */}
                <div className="pos-shift-modal-header modal-header">
                    <div className="header-left">
                        <div className="header-icon-box">
                            {mode === "HISTORY" ? <HistoryIcon /> : <PointOfSaleIcon />}
                        </div>
                        <div>
                            <h5 className="header-title">
                                {mode === "OPEN" && (translations.openregistershift)}
                                {mode === "SUMMARY" && `Shift #${activeShift?.shiftNo || 1} Overview`}
                                {mode === "MOVEMENT" && (translations.cashinout)}
                                {mode === "CLOSE" && (translations.closeregistershift)}
                                {mode === "Z_REPORT" && (translations.shiftzreport)}
                                {mode === "HISTORY" && (translations.shifthistory)}
                            </h5>
                            <p className="header-subtitle">
                                {station?.posstationname || "POS Station"}
                            </p>
                        </div>
                    </div>
                    <div className="header-actions">
                        {mode !== "Z_REPORT" && (
                            <button type="button" className="btn-close-modal" onClick={onClose}>
                                <CloseIcon fontSize="small" />
                            </button>
                        )}
                    </div>
                </div>

                {errorMsg && (
                    <div className="pos-shift-error-alert">
                        {errorMsg}
                    </div>
                )}

                {/* MODE 1: OPEN SHIFT */}
                {mode === "OPEN" && (
                    <form onSubmit={handleOpenShift} autoComplete="off" className="pos-shift-modal-content-wrapper">
                        <div className="modal-body form-body">
                            {/* Employee Selection with Dropdown */}
                            <div className="form-group">
                                <Dropdown
                                    label={<>{translations.posoperator} <span className="text-danger">*</span></>}
                                    options={employeeOptions}
                                    selectedValue={selectedEmployeeId}
                                    onValueChange={(val) => {
                                        setSelectedEmployeeId(String(val));
                                        setErrorMsg("");
                                    }}
                                    labelKey="label"
                                    valueKey="value"
                                    placeholder={
                                        loadingEmployees
                                            ? (translations.loading)
                                            : employeeOptions.length === 0
                                                ? (translations.noposoperatorfound)
                                                : (translations.selectposoperator)
                                    }
                                    disabled={loadingEmployees || employeeOptions.length === 0}
                                    showSearch={true}
                                />
                            </div>

                            {/* Opening Cash Float */}
                            <div className="form-group">
                                <label htmlFor="openingFloat">
                                    {translations.openingcashfloat} ({activeCurrencySymbol}) <span className="text-danger">*</span>
                                </label>
                                <input
                                    type="number"
                                    id="openingFloat"
                                    step="0.01"
                                    min="0"
                                    className="form-control"
                                    value={openingFloat}
                                    onChange={(e) => setOpeningFloat(e.target.value)}
                                    placeholder="0.00"
                                    autoFocus
                                    autoComplete="off"
                                />
                            </div>

                            {/* Opening Notes */}
                            <div className="form-group">
                                <label htmlFor="openingNotes">
                                    {translations.openingnotes} ({translations.optional})
                                </label>
                                <textarea
                                    id="openingNotes"
                                    className="form-control"
                                    rows="2"
                                    value={openingNotes}
                                    onChange={(e) => setOpeningNotes(e.target.value)}
                                    placeholder={translations.notesplaceholder}
                                />
                            </div>
                        </div>

                        <div className="modal-footer">
                            <button
                                type="button"
                                className="btn btn-secondary cancelbtn"
                                onClick={onClose}
                                disabled={actionLoading}
                            >
                                {translations.cancel}
                            </button>
                            <button
                                type="submit"
                                className="btn btn-success savebtn"
                                disabled={actionLoading}
                            >
                                {actionLoading && <CircularProgress size={16} color="inherit" />}
                                <span>{translations.openshift}</span>
                            </button>
                        </div>
                    </form>
                )}

                {/* MODE 2: DRAWER SUMMARY (X-REPORT) */}
                {mode === "SUMMARY" && (
                    <div className="pos-shift-modal-content-wrapper">
                        <div className="modal-body pos-shift-modal-body">
                            {loadingSummary ? (
                                <div className="pos-shift-spinner-box">
                                    <CircularProgress />
                                </div>
                            ) : (
                                <>
                                    {/* Active Cashier Card */}
                                    <div className="pos-shift-cashier-card">
                                        <div className="cashier-info">
                                            <div className="cashier-avatar">
                                                <PersonOutlineIcon className="avatar-icon" />
                                            </div>
                                            <div>
                                                <strong className="cashier-name">
                                                    {activeShift?.openedByEmployeeName || translations.posoperator}
                                                </strong>
                                            </div>
                                        </div>
                                        <div className="shift-pill">
                                            <span className="shift-pill-dot" />
                                            {translations.shift} #{activeShift?.shiftNo || 1}
                                        </div>
                                    </div>

                                    {/* Expected Drawer Cash Hero Card */}
                                    <div className="pos-shift-hero-card">
                                        <div className="hero-badge">
                                            <PointOfSaleIcon className="hero-badge-icon" />
                                            <span>{translations.currentexpectedcash}</span>
                                        </div>

                                        <div className="hero-amount">
                                            {formatMoney(expectedCash)}
                                        </div>

                                        {/* Calculation chips row */}
                                        <div className="hero-chips-row">
                                            <span>{translations.float} <strong>{formatMoney(summaryMetrics?.openingFloat ?? activeShift?.openingFloat ?? 0)}</strong></span>
                                            <span className="chip-plus">+</span>
                                            <span>{translations.sales} <strong>{formatMoney(summaryMetrics?.totalCashSales ?? 0)}</strong></span>
                                            <span className="chip-plus">+</span>
                                            <span>{translations.in} <strong>{formatMoney(summaryMetrics?.totalCashIn ?? 0)}</strong></span>
                                            <span className="chip-minus">-</span>
                                            <span>{translations.out} <strong>{formatMoney(summaryMetrics?.totalCashOut ?? 0)}</strong></span>
                                            {Number(summaryMetrics?.totalCashRefunds || 0) > 0 && (
                                                <>
                                                    <span className="chip-minus">-</span>
                                                    <span>{translations.refund} <strong>{formatMoney(summaryMetrics.totalCashRefunds)}</strong></span>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* Breakdown Grid */}
                                    <div className="pos-shift-breakdown-grid">
                                        {/* Total Cash Sales */}
                                        <div className="breakdown-card">
                                            <div className="card-icon-box icon-cash">
                                                <PaymentsIcon fontSize="small" />
                                            </div>
                                            <div className="card-text-box">
                                                <div className="card-label">
                                                    {translations.totalcashsales}
                                                </div>
                                                <div className="card-value">
                                                    {formatMoney(summaryMetrics?.totalCashSales ?? 0)}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Card / Online Sales */}
                                        <div className="breakdown-card">
                                            <div className="card-icon-box icon-card">
                                                <CreditCardIcon fontSize="small" />
                                            </div>
                                            <div className="card-text-box">
                                                <div className="card-label">
                                                    {translations.cardonlinesales}
                                                </div>
                                                <div className="card-value">
                                                    {formatMoney((summaryMetrics?.totalCardSales ?? 0) + (summaryMetrics?.totalOnlineSales ?? 0) + (summaryMetrics?.totalOtherSales ?? 0))}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Total Paid Orders */}
                                        <div className="breakdown-card">
                                            <div className="card-icon-box icon-orders">
                                                <ReceiptLongIcon fontSize="small" />
                                            </div>
                                            <div className="card-text-box">
                                                <div className="card-label">
                                                    {translations.totalpaidorders}
                                                </div>
                                                <div className="card-value">
                                                    {summaryMetrics?.totalOrdersCount ?? 0}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Cash In / Out Total */}
                                        <div className="breakdown-card">
                                            <div className="card-icon-box icon-movements">
                                                <SyncAltIcon fontSize="small" />
                                            </div>
                                            <div className="card-text-box">
                                                <div className="card-label">
                                                    {translations.cashinouttotal}
                                                </div>
                                                <div className="card-split-row">
                                                    <span className="split-in">+{formatMoney(summaryMetrics?.totalCashIn ?? 0)}</span>
                                                    <span className="split-slash">/</span>
                                                    <span className="split-out">-{formatMoney(summaryMetrics?.totalCashOut ?? 0)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Recent Cash Movements */}
                                    {activeShift?.cashMovements?.length > 0 && (
                                        <div className="pos-shift-movements-section">
                                            <div className="pos-shift-movements-header movements-header">
                                                <div className="movements-title">
                                                    {translations.recentcashmovements}
                                                </div>
                                                <span className="movements-count-badge">
                                                    {activeShift.cashMovements.length}
                                                </span>
                                            </div>
                                            <div className="movements-scroll-box">
                                                {activeShift.cashMovements.map((cm, i) => (
                                                    <div key={i} className="movement-row">
                                                        <div className="movement-left">
                                                            <span className={`movement-badge ${cm.type === "CASH_IN" ? "badge-in" : "badge-out"}`}>
                                                                {cm.type === "CASH_IN" ? "+" : "-"}
                                                            </span>
                                                            <span className="movement-reason" title={cm.reason}>
                                                                {cm.reason}
                                                            </span>
                                                        </div>
                                                        <span className={`movement-amount ${cm.type === "CASH_IN" ? "amount-in" : "amount-out"}`}>
                                                            {cm.type === "CASH_IN" ? `+${formatMoney(cm.amount)}` : `-${formatMoney(cm.amount)}`}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        <div className="modal-footer space-between">
                            <button
                                type="button"
                                className="btn btn-secondary cancelbtn"
                                onClick={() => setMode("MOVEMENT")}
                            >
                                {translations.cashinout}
                            </button>

                            <div className="footer-actions-right">
                                <button
                                    type="button"
                                    className="btn btn-danger deletebtn"
                                    onClick={() => setMode("CLOSE")}
                                >
                                    {translations.closeregistershift}
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-success savebtn"
                                    onClick={onClose}
                                >
                                    {translations.done}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* MODE 3: CASH IN / OUT MOVEMENT */}
                {mode === "MOVEMENT" && (
                    <form onSubmit={handleAddMovement} autoComplete="off" className="pos-shift-modal-content-wrapper">
                        <div className="modal-body form-body">
                            <div className="horizontal-tabs" role="tablist">
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={movementType === "CASH_IN"}
                                    className={`tab-button ${movementType === "CASH_IN" ? "active" : ""}`}
                                    onClick={() => setMovementType("CASH_IN")}
                                >
                                    {translations.cashin}
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={movementType === "CASH_OUT"}
                                    className={`tab-button ${movementType === "CASH_OUT" ? "active" : ""}`}
                                    onClick={() => setMovementType("CASH_OUT")}
                                >
                                    {translations.cashout}
                                </button>
                            </div>

                            <div className="form-group">
                                <label htmlFor="movementAmount">
                                    {translations.Amount} ({activeCurrencySymbol}) <span className="text-danger">*</span>
                                </label>
                                <input
                                    type="number"
                                    id="movementAmount"
                                    step="0.01"
                                    min="0.01"
                                    autoFocus
                                    className="form-control"
                                    value={movementAmount}
                                    onChange={(e) => setMovementAmount(e.target.value)}
                                    placeholder="0.00"
                                    required
                                    autoComplete="off"
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="movementReason">
                                    {translations.reason} <span className="text-danger">*</span>
                                </label>
                                <input
                                    type="text"
                                    id="movementReason"
                                    name="movementReason"
                                    className="form-control"
                                    value={movementReason}
                                    onChange={(e) => setMovementReason(e.target.value)}
                                    placeholder={movementType === "CASH_IN" ? "e.g. Additional float for change" : "e.g. Petty cash for vegetables/milk"}
                                    required
                                    autoComplete="off"
                                    spellCheck={false}
                                />
                            </div>
                        </div>

                        <div className="modal-footer">
                            <button type="button" className="btn btn-secondary cancelbtn" onClick={() => setMode("SUMMARY")}>
                                {translations.back}
                            </button>
                            <button type="submit" className="btn btn-success savebtn" disabled={actionLoading}>
                                {actionLoading && <CircularProgress size={16} color="inherit" />}
                                <span>{translations.recordmovement}</span>
                            </button>
                        </div>
                    </form>
                )}

                {/* MODE 4: CLOSE SHIFT (DAY-END RECONCILIATION) */}
                {mode === "CLOSE" && (
                    <form onSubmit={handleCloseShift} autoComplete="off" className="pos-shift-modal-content-wrapper">
                        <div className="modal-body form-body">
                            {/* Comparison summary */}
                            <div className="pos-shift-recon-card">
                                <div className="recon-row">
                                    <span className="recon-label">{translations.posoperator}:</span>
                                    <strong className="recon-value">
                                        {activeShift?.openedByEmployeeName || translations.posoperator}
                                    </strong>
                                </div>
                                <div className="recon-row">
                                    <span className="recon-label">{translations.expectedcashindrawer}:</span>
                                    <strong className="recon-value">
                                        {formatMoney(expectedCash)}
                                    </strong>
                                </div>
                                <div className="recon-row">
                                    <span className="recon-label">{translations.actualcountedcashlabel}:</span>
                                    <strong className="recon-value">
                                        {formatMoney(parsedCountedCash)}
                                    </strong>
                                </div>
                                <div className="recon-divider">
                                    <span className="discrepancy-label">{translations.discrepancy}:</span>
                                    <span
                                        className={`discrepancy-badge ${
                                            liveDiscrepancy === 0 ? "is-balanced" : liveDiscrepancy > 0 ? "is-surplus" : "is-deficit"
                                        }`}
                                    >
                                        {liveDiscrepancy === 0 && `${translations.exactmatch} (${formatMoney(0)})`}
                                        {liveDiscrepancy > 0 && `+ ${formatMoney(liveDiscrepancy)} (${translations.oversurplus})`}
                                        {liveDiscrepancy < 0 && `- ${formatMoney(Math.abs(liveDiscrepancy))} (${translations.shortdeficit})`}
                                    </span>
                                </div>
                            </div>

                            <div className="form-group">
                                <label htmlFor="countedCash">
                                    {translations.actualcountedcash} ({activeCurrencySymbol}) <span className="text-danger">*</span>
                                </label>
                                <input
                                    type="number"
                                    id="countedCash"
                                    step="0.01"
                                    min="0"
                                    autoFocus
                                    className="form-control"
                                    value={countedCash}
                                    onChange={(e) => setCountedCash(e.target.value)}
                                    placeholder="0.00"
                                    required
                                    autoComplete="off"
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="closingNotes">
                                    {translations.closingnotes} ({translations.optional})
                                </label>
                                <textarea
                                    id="closingNotes"
                                    className="form-control"
                                    rows="2"
                                    value={closingNotes}
                                    onChange={(e) => setClosingNotes(e.target.value)}
                                    placeholder={translations.closingnotesplaceholder}
                                />
                            </div>
                        </div>

                        <div className="modal-footer">
                            <button type="button" className="btn btn-secondary cancelbtn" onClick={() => setMode("SUMMARY")}>
                                {translations.back}
                            </button>
                            <button
                                type="submit"
                                className="btn btn-danger deletebtn"
                                disabled={actionLoading}
                            >
                                {actionLoading && <CircularProgress size={16} color="inherit" />}
                                <span>{translations.closeshiftandgeneratezreport}</span>
                            </button>
                        </div>
                    </form>
                )}

                {/* MODE 5: Z-REPORT DISPLAY */}
                {mode === "Z_REPORT" && zReportData && (
                    <div className="pos-shift-modal-content-wrapper">
                        <div className="modal-body slip-body">
                            {/* Printable Z-Report Slip Container */}
                            <div id="z-report-printable-slip" className="pos-shift-zreport-slip">
                                <div className="slip-header">
                                    <div className="slip-title">*** {translations.zreport} ***</div>
                                    <div className="slip-subtitle">{translations.endofdaycashreconciliation}</div>
                                    <div className="slip-station">{translations.station}: {zReportData.stationName}</div>
                                </div>

                                <div className="slip-row">
                                    <span>{translations.shift}:</span>
                                    <strong>#{zReportData.shiftNo}</strong>
                                </div>
                                <div className="slip-row">
                                    <span>{translations.opened}:</span>
                                    <span>{new Date(zReportData.openedAt).toLocaleTimeString()} ({zReportData.openedBy})</span>
                                </div>
                                <div className="slip-row">
                                    <span>{translations.closed}:</span>
                                    <span>{new Date(zReportData.closedAt).toLocaleTimeString()} ({zReportData.closedBy})</span>
                                </div>

                                <div className="slip-divider" />

                                <div className="slip-section-heading">{translations.salesbreakdown}:</div>
                                <div className="slip-row">
                                    <span>{translations.cashsales}:</span>
                                    <strong>{formatMoney(zReportData.sales?.cash ?? 0)}</strong>
                                </div>
                                <div className="slip-row">
                                    <span>{translations.cardsales}:</span>
                                    <strong>{formatMoney(zReportData.sales?.card ?? 0)}</strong>
                                </div>
                                <div className="slip-row">
                                    <span>{translations.onlinesales}:</span>
                                    <strong>{formatMoney(zReportData.sales?.online ?? 0)}</strong>
                                </div>
                                <div className="slip-row subtotal">
                                    <strong>{translations.grosssales}:</strong>
                                    <strong>{formatMoney(zReportData.sales?.grossSales ?? 0)}</strong>
                                </div>
                                {Number(zReportData.refunds?.totalRefunds || 0) > 0 && (
                                    <div className="slip-row">
                                        <span>(-) {translations.totalrefunds}:</span>
                                        <strong style={{ color: '#dc2626' }}>-{formatMoney(zReportData.refunds.totalRefunds)}</strong>
                                    </div>
                                )}
                                {Number(zReportData.refunds?.totalRefunds || 0) > 0 && (
                                    <div className="slip-row subtotal">
                                        <strong>{translations.netsales}:</strong>
                                        <strong>{formatMoney(Math.max(0, (zReportData.sales?.grossSales ?? 0) - (zReportData.refunds.totalRefunds || 0)))}</strong>
                                    </div>
                                )}
                                <div className="slip-row muted">
                                    <span>{translations.totalpaidorders}:</span>
                                    <span>{zReportData.totalOrders}</span>
                                </div>

                                <div className="slip-divider" />

                                <div className="slip-section-heading">{translations.cashdrawerreconciliation}:</div>
                                <div className="slip-row">
                                    <span>{translations.openingfloat}:</span>
                                    <span>{formatMoney(zReportData.cashDrawer?.openingFloat ?? 0)}</span>
                                </div>
                                <div className="slip-row">
                                    <span>(+) {translations.cashsales}:</span>
                                    <span>+{formatMoney(zReportData.cashDrawer?.cashSales ?? 0)}</span>
                                </div>
                                <div className="slip-row">
                                    <span>(+) {translations.cashin}:</span>
                                    <span>+{formatMoney(zReportData.cashDrawer?.cashIn ?? 0)}</span>
                                </div>
                                <div className="slip-row">
                                    <span>(-) {translations.cashout}:</span>
                                    <span>-{formatMoney(zReportData.cashDrawer?.cashOut ?? 0)}</span>
                                </div>
                                {Number(zReportData.cashDrawer?.cashRefunds || 0) > 0 && (
                                    <div className="slip-row">
                                        <span>(-) {translations.cashrefunds}:</span>
                                        <span>-{formatMoney(zReportData.cashDrawer.cashRefunds)}</span>
                                    </div>
                                )}
                                <div className="slip-row subtotal">
                                    <strong>{translations.expectedcash}:</strong>
                                    <strong>{formatMoney(zReportData.cashDrawer?.expectedCash ?? 0)}</strong>
                                </div>
                                <div className="slip-row">
                                    <strong>{translations.actualcountedcashlabel}:</strong>
                                    <strong>{formatMoney(zReportData.cashDrawer?.actualCountedCash ?? 0)}</strong>
                                </div>

                                <div className="slip-discrepancy-row">
                                    <span>{translations.discrepancy}:</span>
                                    <span className={zReportData.discrepancy === 0 ? "disc-balanced" : zReportData.discrepancy > 0 ? "disc-surplus" : "disc-short"}>
                                        {zReportData.discrepancy === 0 && `${formatMoney(0)} (${translations.balanced})`}
                                        {zReportData.discrepancy > 0 && `+${formatMoney(zReportData.discrepancy)} (${translations.surplus})`}
                                        {zReportData.discrepancy < 0 && `-${formatMoney(Math.abs(zReportData.discrepancy))} (${translations.shortage})`}
                                    </span>
                                </div>

                                <div className="slip-footer">
                                    {translations.shiftclosedsuccessfully}
                                </div>
                            </div>
                        </div>

                        <div className="modal-footer space-between">
                            <button
                                type="button"
                                className="btn btn-secondary cancelbtn"
                                onClick={() => window.print()}
                            >
                                <PrintIcon fontSize="small" />
                                <span>{translations.printzreport}</span>
                            </button>
                            {previousMode === "HISTORY" ? (
                                <button
                                    type="button"
                                    className="btn btn-success savebtn"
                                    onClick={() => {
                                        setMode("HISTORY");
                                        setPreviousMode(null);
                                    }}
                                >
                                    {translations.backtoshifthistory}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    className="btn btn-success savebtn"
                                    onClick={onClose}
                                >
                                    {translations.doneandreturntopos}
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* MODE 6: SHIFT HISTORY & Z-REPORTS */}
                {mode === "HISTORY" && (
                    <div className="pos-shift-modal-content-wrapper">
                        <div className="modal-body history-body">
                            {loadingHistory ? (
                                <div className="history-loading-box">
                                    <CircularProgress size={32} />
                                    <p className="empty-subtitle">
                                        {translations.loadingshifthistory}
                                    </p>
                                </div>
                            ) : shiftHistory.length === 0 ? (
                                <div className="history-empty-box">
                                    <HistoryIcon className="empty-icon" />
                                    <p className="empty-title">{translations.noshiftsfound}</p>
                                    <p className="empty-subtitle">{translations.pastclosedshiftsandzreports}</p>
                                </div>
                            ) : (
                                <div className="pos-shift-history-list">
                                    {shiftHistory.map((st) => {
                                        const disc = st.discrepancy !== undefined ? st.discrepancy : 0;
                                        const isClosed = String(st.status || "").toUpperCase() === "CLOSED";
                                        const openTime = st.openedAt ? new Date(st.openedAt).toLocaleString([], { dateStyle: "short", timeStyle: "short" }) : "—";
                                        const closeTime = st.closedAt ? new Date(st.closedAt).toLocaleTimeString([], { timeStyle: "short" }) : translations.inprogress;

                                        return (
                                            <div key={st._id} className="history-card">
                                                <div className="history-main-info">
                                                    <div className="history-title-row">
                                                        <span className="history-shift-no">
                                                            {translations.shift} #{st.shiftNo || 1}
                                                        </span>
                                                        <span className={`history-status-badge ${isClosed ? "status-closed" : "status-active"}`}>
                                                            {isClosed ? translations.closed : translations.open}
                                                        </span>
                                                    </div>
                                                    <div className="history-meta-row">
                                                        <span><strong>{translations.by}:</strong> {st.openedByEmployeeName || translations.shiftoperator}</span>
                                                        <span><strong>{translations.opened}:</strong> {openTime}</span>
                                                        {isClosed && <span><strong>{translations.closed}:</strong> {closeTime}</span>}
                                                    </div>
                                                    <div className="history-stats-row">
                                                        <span>{translations.cashsales}: <strong>{formatMoney(st.totalCashSales ?? 0)}</strong></span>
                                                        <span>{translations.countedcash}: <strong>{formatMoney(st.actualCountedCash ?? 0)}</strong></span>
                                                        {isClosed && (
                                                            <span className={disc === 0 ? "disc-balanced" : disc > 0 ? "disc-surplus" : "disc-short"}>
                                                                {disc === 0 ? translations.balanced : disc > 0 ? `+${formatMoney(disc)}` : `-${formatMoney(Math.abs(disc))}`}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="history-actions-col">
                                                    {isClosed ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleViewHistoryZReport(st)}
                                                            className="btn btn-outline-success btn-zreport"
                                                        >
                                                            <PrintIcon className="btn-icon" />
                                                            <span>{translations.zreport}</span>
                                                        </button>
                                                    ) : (
                                                        <span className="current-shift-label">{translations.currentshift}</span>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="modal-footer space-between">
                            <button
                                type="button"
                                className="btn btn-secondary cancelbtn"
                                onClick={() => {
                                    if (previousMode) {
                                        setMode(previousMode);
                                        setPreviousMode(null);
                                    } else if (activeShift) {
                                        setMode("SUMMARY");
                                    } else {
                                        onClose();
                                    }
                                }}
                            >
                                {translations.back}
                            </button>
                            <button
                                type="button"
                                className="btn btn-secondary cancelbtn"
                                onClick={() => fetchShiftHistory()}
                                disabled={loadingHistory}
                            >
                                {translations.refresh}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PosShiftManagerModal;