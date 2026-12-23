import EventNoteIcon from '@mui/icons-material/EventNote';
import PersonIcon from '@mui/icons-material/Person';
import TableBarIcon from '@mui/icons-material/TableBar';
import BadgeIcon from '@mui/icons-material/Badge';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import WhatshotIcon from '@mui/icons-material/Whatshot';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import UndoIcon from '@mui/icons-material/Undo';
import TimerIcon from '@mui/icons-material/Timer';
import HistoryIcon from '@mui/icons-material/History';
import CancelIcon from '@mui/icons-material/Cancel';
import CloseIcon from '@mui/icons-material/Close';
import CheckBoxOutlinedIcon from '@mui/icons-material/CheckBoxOutlined';
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank';
import FilterListIcon from '@mui/icons-material/FilterList';
import CircularProgress from '@mui/material/CircularProgress';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from "react-router-dom";
import KotSkeleton from '../../../Pages/Custom/KotSkeleton';
import { useLanguage } from '../../../Context/useLanguage';
import { formatOrderItemQtyLabel } from '../../../utils/scaleBarcodeParser';
import { useAuth } from '../../../Middleware/Auth';
import WarningModal from '../../../Pages/Custom/WarningModal';
import {
    getNextKotStatus,
    getPrevKotStatus,
    getKotElapsedSeconds,
    formatElapsedTimer,
    getTimerUrgencyClass,
} from '../../../utils/kdsHelpers';
import "../../../Scss/Home/Kot/kotorder.scss";
import "../../../Scss/Public/public-kot-display.scss";
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import { formatDealItemsSummary } from '../../../utils/dealItemFormatter';

const STATUS_KEYS = ["Open", "Confirmed", "Running", "Ready to Serve"];

/** Maps itemtype (e.g. Veg / Non-Veg) to 'veg' | 'nonveg' | null */
const getItemDietKind = (item) => {
    if (!item) return null;
    if (item.isVeg === true || item.isveg === true) return "veg";
    if (item.isVeg === false || item.isveg === false) return "nonveg";
    if (item.isNonVeg === true || item.isnonveg === true) return "nonveg";

    const raw = item.itemtype ?? item.itemType ?? item.foodtype ?? item.foodType ?? item.type ?? item.dietKind ?? item.diet ?? "";
    const s = String(raw).trim().toLowerCase();
    const compact = s.replace(/-/g, "").replace(/\s+/g, "");
    if (compact === "nonveg" || compact === "nonvegetarian") return "nonveg";
    if (s === "vegetarian" || compact === "vegetarian" || compact === "veg") return "veg";
    return null;
};

const KotOrder = () => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { selectedBranch } = useBranchFiscal();
    const [warningMessage, setWarningMessage] = useState("");
    const [loading, setLoading] = useState(false);
    const [showWarning, setShowWarning] = useState(false);
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [allKots, setAllKots] = useState([]);
    const [stations, setStations] = useState([]);
    const [selectedStationId, setSelectedStationId] = useState("All");

    // Interactive KDS States
    const [nowMs, setNowMs] = useState(Date.now());
    const [bumpingKotKey, setBumpingKotKey] = useState(null);
    const [checkedItems, setCheckedItems] = useState({});
    const [selectedOrderType, setSelectedOrderType] = useState("All");

    // Recall Modal States
    const [showRecallModal, setShowRecallModal] = useState(false);
    const [recentCompletedKots, setRecentCompletedKots] = useState([]);
    const [loadingCompleted, setLoadingCompleted] = useState(false);

    const renderDietIcon = (item) => {
        const dietKind = getItemDietKind(item);
        if (!dietKind) return null;

        const isVeg = dietKind === "veg";

        return (
            <span
                className={`item-diet-icon item-diet-icon--${dietKind}`}
                aria-label={isVeg ? translations.veg : translations.nonveg}
                title={isVeg ? translations.veg : translations.nonveg}
            >
                {isVeg ? (
                    <svg
                        width="14"
                        height="14"
                        viewBox="0 0 16 16"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="diet-svg"
                    >
                        <rect x="1" y="1" width="14" height="14" rx="3" stroke="#2e7d32" strokeWidth="1.6" fill="#ffffff" />
                        <circle cx="8" cy="8" r="3.75" fill="#2e7d32" />
                    </svg>
                ) : (
                    <svg
                        width="14"
                        height="14"
                        viewBox="0 0 16 16"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="diet-svg"
                    >
                        <rect x="1" y="1" width="14" height="14" rx="3" stroke="#c62828" strokeWidth="1.6" fill="#ffffff" />
                        <circle cx="8" cy="8" r="3.75" fill="#c62828" />
                    </svg>
                )}
            </span>
        );
    };
    const [restoringKotKey, setRestoringKotKey] = useState(null);

    // Cancelled Modal States
    const [showCancelledModal, setShowCancelledModal] = useState(false);
    const [recentCancelledKots, setRecentCancelledKots] = useState([]);
    const [loadingCancelled, setLoadingCancelled] = useState(false);

    // Live 1-second interval for elapsed timers
    useEffect(() => {
        const timerId = setInterval(() => {
            setNowMs(Date.now());
        }, 1000);
        return () => clearInterval(timerId);
    }, []);

    const statusColumns = useMemo(
        () => [
            { key: "Open", label: translations.open },
            { key: "Confirmed", label: translations.confirmed },
            { key: "Running", label: translations.running },
            { key: "Ready to Serve", label: translations.readytoserve },
        ],
        [translations.open, translations.confirmed, translations.running, translations.readytoserve],
    );

    const orderTypeTranslations = useMemo(() => ({
        'Delivery': translations.delivery,
        'Pickup': translations.pickup,
        'Takeaway': translations.takeaway,
        'Dine-in': translations.dinein,
        'Quick Order': translations.quickorder,
    }), [translations.delivery, translations.pickup, translations.takeaway, translations.dinein, translations.quickorder]);

    // Order type counts (active KOTs only)
    const orderTypeCounts = useMemo(() => {
        const counts = { All: 0 };
        allKots.forEach((k) => {
            const isCancelled = k.kotStatus === "Cancelled" || k.orderstatus === "Cancelled" || k.orderStatus === "Cancelled";
            if (isCancelled) return;
            counts.All = (counts.All || 0) + 1;
            const type = k.ordertype || "Other";
            counts[type] = (counts[type] || 0) + 1;
        });
        return counts;
    }, [allKots]);

    // Filter tickets by selected station and order type (active KOTs only)
    const filteredKots = useMemo(() => {
        const activeKots = allKots.filter((k) => {
            const isCancelled = k.kotStatus === "Cancelled" || k.orderstatus === "Cancelled" || k.orderStatus === "Cancelled";
            return !isCancelled;
        });
        let result = activeKots;
        if (selectedStationId && selectedStationId !== "All") {
            result = result.filter((k) => String(k.kotStationId) === String(selectedStationId));
        }
        if (selectedOrderType !== "All") {
            result = result.filter((k) => (k.ordertype || "") === selectedOrderType);
        }
        return result;
    }, [allKots, selectedStationId, selectedOrderType]);

    const groupedByStatus = useMemo(() => {
        const buckets = {};
        for (const k of STATUS_KEYS) buckets[k] = [];
        const other = [];

        for (const kot of filteredKots) {
            const isCancelled = kot.kotStatus === "Cancelled" || kot.orderstatus === "Cancelled" || kot.orderStatus === "Cancelled";
            if (isCancelled) continue;
            const s = kot.kotStatus || "";
            if (buckets[s]) buckets[s].push(kot);
            else if (s && s !== "Completed") other.push(kot);
        }
        return { buckets, other };
    }, [filteredKots]);

    const fetchPendingOrders = useCallback(async (branchId, isInitial = false) => {
        if (!branchId) {
            setAllKots([]);
            setLoading(false);
            return;
        }
        try {
            if (isInitial) setLoading(true);
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/GetKotDetails/${ownerId}/${branchId}`, {
                method: 'GET',
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                const kotData = result.kotDetails;
                setAllKots(Array.isArray(kotData) ? kotData : []);
                setStations(Array.isArray(result.stations) ? result.stations : []);
            } else {
                if (isInitial) {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[result.message] || result.message);
                    setShowWarning(true);
                }
                setAllKots([]);
            }
        } catch (error) {
            console.log("Error fetching pending orders:", error);
            if (isInitial) {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            }
            setAllKots([]);
        } finally {
            if (isInitial) setLoading(false);
        }
    }, [adminPanelBackendPath, ownerId, token, logoutUser, navigate, translations.ownernotfound, translations.servererror]);

    useEffect(() => {
        if (selectedBranch) {
            fetchPendingOrders(selectedBranch, true);
            const interval = setInterval(() => {
                fetchPendingOrders(selectedBranch, false);
            }, 10000);
            return () => clearInterval(interval);
        } else {
            setAllKots([]);
            setLoading(false);
        }
    }, [selectedBranch, fetchPendingOrders]);

    const cardKey = (kot) =>
        kot._id ? String(kot._id) : `${kot.orderNo ?? ""}-${kot.kotNo ?? ""}-${kot.kotGeneratedAt ?? ""}`;

    const columnStatusClassSuffix = (statusKey) =>
        statusKey.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");

    /**
     * Interactive Tap-to-Bump KOT status handler (Optimistic UI update + 2-Way API sync)
     */
    const handleBumpKot = async (kot, direction = "next", explicitTarget = null) => {
        const kKey = cardKey(kot);
        const currentStatus = kot.kotStatus || "Open";
        const targetStatus =
            explicitTarget ||
            (direction === "next" ? getNextKotStatus(currentStatus) : getPrevKotStatus(currentStatus));

        if (!targetStatus || !selectedBranch) return;

        setBumpingKotKey(kKey);

        // Optimistic UI update
        setAllKots((prev) => {
            if (targetStatus === "Completed") {
                return prev.filter((k) => cardKey(k) !== kKey);
            }
            return prev.map((k) => {
                if (cardKey(k) === kKey) {
                    return { ...k, kotStatus: targetStatus };
                }
                return k;
            });
        });

        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Home/BumpKotStatus/${ownerId}/${selectedBranch}`,
                {
                    method: "PUT",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                    body: JSON.stringify({
                        kotId: kot._id,
                        orderId: kot.orderId,
                        kotNo: kot.kotNo,
                        orderNo: kot.orderNo,
                        direction,
                        targetStatus,
                    }),
                }
            );
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (!response.ok || !result.success) {
                console.error("Bump failed:", result?.message);
                void fetchPendingOrders(selectedBranch, false);
            }
        } catch (err) {
            console.error("Bump error:", err);
            void fetchPendingOrders(selectedBranch, false);
        } finally {
            setBumpingKotKey(null);
        }
    };

    /**
     * Fetch recently completed KOTs for the Recall tray
     */
    const fetchRecentCompletedKots = useCallback(async () => {
        if (!ownerId || !selectedBranch) return;
        setLoadingCompleted(true);
        try {
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Home/RecentCompletedKots/${ownerId}/${selectedBranch}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok && data.completedKots) {
                setRecentCompletedKots(data.completedKots);
            } else {
                setRecentCompletedKots([]);
            }
        } catch (err) {
            console.error("Failed to fetch completed KOTs:", err);
            setRecentCompletedKots([]);
        } finally {
            setLoadingCompleted(false);
        }
    }, [adminPanelBackendPath, ownerId, selectedBranch, token, logoutUser, navigate]);

    /**
     * Fetch recently cancelled KOTs for the Cancelled modal
     */
    const fetchRecentCancelledKots = useCallback(async () => {
        if (!ownerId || !selectedBranch) return;
        setLoadingCancelled(true);
        try {
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Home/RecentCancelledKots/${ownerId}/${selectedBranch}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok && data.cancelledKots) {
                setRecentCancelledKots(data.cancelledKots);
            } else {
                setRecentCancelledKots([]);
            }
        } catch (err) {
            console.error("Failed to fetch cancelled KOTs:", err);
            setRecentCancelledKots([]);
        } finally {
            setLoadingCancelled(false);
        }
    }, [adminPanelBackendPath, ownerId, selectedBranch, token, logoutUser, navigate]);

    /**
     * Restore a completed KOT back to the active board
     */
    const handleRestoreKot = async (kot) => {
        const kKey = cardKey(kot);
        setRestoringKotKey(kKey);
        try {
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Home/BumpKotStatus/${ownerId}/${selectedBranch}`,
                {
                    method: "PUT",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                    body: JSON.stringify({
                        kotId: kot._id,
                        orderId: kot.orderId,
                        kotNo: kot.kotNo,
                        orderNo: kot.orderNo,
                        targetStatus: "Ready to Serve",
                    }),
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok) {
                setRecentCompletedKots((prev) => prev.filter((k) => cardKey(k) !== kKey));
                await fetchPendingOrders(selectedBranch, false);
            }
        } catch (err) {
            console.error("Failed to restore KOT:", err);
        } finally {
            setRestoringKotKey(null);
        }
    };

    /**
     * Toggle item checklist strike-through
     */
    const toggleItemChecked = (cardId, itemIndex) => {
        const key = `${cardId}_${itemIndex}`;
        setCheckedItems((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const renderKotCard = (order) => {
        const cKey = cardKey(order);
        const elapsedSecs = getKotElapsedSeconds(order, nowMs);
        const currentStatus = order.kotStatus || "Open";
        const urgencyClass = getTimerUrgencyClass(elapsedSecs, currentStatus);
        const isBumping = bumpingKotKey === cKey;

        return (
            <div className="order-card kds-interactive-card" key={cKey}>
                <div className="order-header">
                    <div className="order-header-top">
                        <span className="order-no">{translations.KOT} #{order.kotNo}</span>
                        <div className="status-badges">
                            {order.ordertype && (
                                <span className={`order-type-badge ${order.ordertype.replace(/\s+/g, '-').toLowerCase()}`}>
                                    {orderTypeTranslations[order.ordertype] || order.ordertype}
                                </span>
                            )}
                        </div>
                    </div>
                    {order.kotStationName && (
                        <div className="order-station-row">
                            <span
                                className="order-station-badge"
                                title={order.kotStationName}
                            >
                                {order.kotStationName}
                            </span>
                        </div>
                    )}
                    <div className="order-header-bottom">
                        <span className="order-sub-no">{translations.Order} #{order.orderNo}</span>
                        <span
                            className={`kds-timer-badge ${urgencyClass}`}
                            title={`${translations.elapsedtime}: ${formatElapsedTimer(elapsedSecs)}`}
                        >
                            <TimerIcon className="kds-timer-icon" />
                            <span className="kds-timer-text">{formatElapsedTimer(elapsedSecs)}</span>
                            {elapsedSecs >= 1200 && currentStatus !== "Cancelled" && (
                                <span className="kds-delayed-flag">{translations.delayed}</span>
                            )}
                        </span>
                    </div>
                </div>
                <div className="order-details-info">
                    {order.customername && (
                        <span>
                            <PersonIcon /> {order.customername}
                        </span>
                    )}
                    {order.employeename && (
                        <span>
                            <BadgeIcon /> {order.employeename}
                        </span>
                    )}
                    {order.kotGeneratedAtFormatted && (
                        <span>
                            <EventNoteIcon /> {order.kotGeneratedAtFormatted}
                        </span>
                    )}
                    {(order.areatabledetails?.length > 0 || (order.tableNo || order.areaname)) && (
                        <div className="area-wise-tables">
                            {order.areatabledetails && order.areatabledetails.length > 0 ? (
                                order.areatabledetails.map((areaTable, idx) => {
                                    const areaTables = Array.isArray(areaTable?.tables) ? areaTable.tables : [];
                                    return (
                                        <div key={idx} className="area-table-row">
                                            <div className="area-table-label">
                                                <TableBarIcon className="area-icon" />
                                                <span className="area-name">{areaTable.areaname || '-'}</span>
                                            </div>
                                            <div className="area-table-chips">
                                                {areaTables.length > 0 ? (
                                                    areaTables.map((t, tIdx) => {
                                                        const num = typeof t === 'object' && t !== null ? (t.tableno || t.tableNo || '-') : String(t || '-');
                                                        return (
                                                            <span key={tIdx} className="table-chip">
                                                                {num}
                                                            </span>
                                                        );
                                                    })
                                                ) : (
                                                    <span className="table-chip empty">-</span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="area-table-row">
                                    <div className="area-table-label">
                                        <TableBarIcon className="area-icon" />
                                        <span className="area-name">{order.areaname || '-'}</span>
                                    </div>
                                    {order.tableNo && (
                                        <div className="area-table-chips">
                                            {String(order.tableNo).split(',').map((num, tIdx) => (
                                                <span key={tIdx} className="table-chip">
                                                    {num.trim()}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Interactive Item Checklist (Tap to strike-through) */}
                <div className="order-items">
                    <div className="total-info">
                        <span>{order.kotItems?.length || 0} {translations.Item}{order.kotItems && order.kotItems.length !== 1 ? '(s)' : ''}</span>
                        <span>{order.kotItems?.reduce((acc, item) => acc + (item.qty || 0), 0) || 0} {translations.qty}{order.kotItems && order.kotItems.reduce((acc, item) => acc + (item.qty || 0), 0) !== 1 ? '(s)' : ''}</span>
                    </div>
                    <ul className="kds-items-checklist">
                        {order.kotItems && Array.isArray(order.kotItems) && order.kotItems.map((item, index) => {
                            const isCancelled = String(item?.itemStatus || item?.itemstatus || item?.status || '').toLowerCase() === 'cancelled';
                            const isChecked = !isCancelled && !!checkedItems[`${cKey}_${index}`];
                            return (
                                <li
                                    key={index}
                                    className={`kds-item-row ${isChecked ? "kds-item-row--checked" : ""} ${isCancelled ? "kds-item-row--cancelled" : ""}`}
                                    onClick={!isCancelled ? () => toggleItemChecked(cKey, index) : undefined}
                                    role={isCancelled ? "presentation" : "button"}
                                    tabIndex={isCancelled ? -1 : 0}
                                    aria-pressed={isCancelled ? undefined : isChecked}
                                    aria-disabled={isCancelled ? true : undefined}
                                    title={isCancelled ? translations.cancelled : translations.taptomarkprepared}
                                >
                                    <div className="kds-item-checkbox">
                                        {isCancelled ? (
                                            <CancelIcon className="check-icon cancelled" />
                                        ) : isChecked ? (
                                            <CheckBoxOutlinedIcon className="check-icon checked" />
                                        ) : (
                                            <CheckBoxOutlineBlankIcon className="check-icon unchecked" />
                                        )}
                                    </div>
                                    <div className="kds-item-content">
                                        <div className="item-details">
                                            {renderDietIcon(item)}
                                            <span className={`${isChecked ? "strikethrough-item" : ""} ${isCancelled ? "cancelled-item-text" : ""}`}>
                                                {item.itemname || item.itemName} ({formatOrderItemQtyLabel(item)})
                                            </span>
                                            {item.isDeal && (
                                                <span className="kds-addon-tag">
                                                    {item.bundletype || "Deal"}
                                                </span>
                                            )}
                                            {isCancelled && (
                                                <span className="kds-item-cancelled-badge">
                                                    {translations.cancelled}
                                                </span>
                                            )}
                                        </div>
                                        {item.bundleItems && Array.isArray(item.bundleItems) && item.bundleItems.length > 0 && (
                                            <div className="kds-item-instruction">
                                                <strong>{translations.includes}:</strong> {formatDealItemsSummary(item.bundleItems, item.bundletype, translations)}
                                            </div>
                                        )}
                                        {isCancelled && item.cancelreason && (
                                            <div className="kds-item-cancel-reason">
                                                <strong>{translations.cancelreason}:</strong> {item.cancelreason}
                                            </div>
                                        )}
                                        {item.addons && item.addons.length > 0 && (
                                            <div className="item-addons">
                                                <strong>{translations.AddOns}:</strong>
                                                <ul>
                                                    {item.addons.map((addon, addonIndex) => (
                                                        <li key={addonIndex}>
                                                            {addon.addonname}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                        {item.specialInstructions && (
                                            <div className="item-instructions">
                                                <strong>{translations.specialinstructions}:</strong> {item.specialInstructions}
                                            </div>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </div>

                {/* 2-Way Interactive Bump Action Bar */}
                <div className="kot-card-action-bar kds-card-action-bar">
                    <div className="kds-bump-group">
                        {/* Undo button */}
                        {currentStatus !== "Open" && (
                            <button
                                type="button"
                                className="kds-btn-undo"
                                onClick={() => handleBumpKot(order, "prev")}
                                disabled={isBumping}
                                title={translations.undo}
                            >
                                <UndoIcon />
                            </button>
                        )}

                        {/* Primary Forward Bump button */}
                        <button
                            type="button"
                            className={`kds-btn-bump ${currentStatus === "Open"
                                ? "kds-btn-bump--start"
                                : currentStatus === "Confirmed"
                                    ? "kds-btn-bump--cooking"
                                    : currentStatus === "Running"
                                        ? "kds-btn-bump--ready"
                                        : "kds-btn-bump--complete"
                                }`}
                            onClick={() => handleBumpKot(order, "next")}
                            disabled={isBumping}
                        >
                            {isBumping ? (
                                <CircularProgress size={16} color="inherit" />
                            ) : currentStatus === "Open" ? (
                                <>
                                    <PlayArrowIcon />
                                    <span>{translations.startprep}</span>
                                </>
                            ) : currentStatus === "Confirmed" ? (
                                <>
                                    <WhatshotIcon />
                                    <span>{translations.cooking}</span>
                                </>
                            ) : currentStatus === "Running" ? (
                                <>
                                    <CheckCircleIcon />
                                    <span>{translations.markready}</span>
                                </>
                            ) : (
                                <>
                                    <DoneAllIcon />
                                    <span>{translations.completeandclear}</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="kot-owner-board">
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* Kitchen Station Tabs (Chinese, Tandoor, Italian, etc.) */}
            {stations && stations.length > 0 && (
                <div className="kds-station-tabs-bar" role="tablist" aria-label={translations.kotstations}>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={selectedStationId === "All"}
                        className={`kds-station-chip ${selectedStationId === "All" ? "kds-station-chip--active" : ""}`}
                        onClick={() => setSelectedStationId("All")}
                    >
                        <span className="station-chip-title">{translations.allstations}</span>
                        <span className="station-chip-count">({allKots.filter((k) => k.kotStatus !== 'Cancelled' && k.orderstatus !== 'Cancelled').length})</span>
                    </button>
                    {stations.map((st) => {
                        const count = allKots.filter(
                            (k) => k.kotStatus !== 'Cancelled' && k.orderstatus !== 'Cancelled' && String(k.kotStationId) === String(st.stationid)
                        ).length;
                        const isSelected = String(selectedStationId) === String(st.stationid);
                        return (
                            <button
                                key={st.stationid}
                                type="button"
                                role="tab"
                                aria-selected={isSelected}
                                className={`kds-station-chip ${isSelected ? "kds-station-chip--active" : ""}`}
                                style={isSelected ? { borderColor: st.color || "#10b981", backgroundColor: st.color ? `${st.color}18` : "#ecfdf5" } : {}}
                                onClick={() => setSelectedStationId(String(st.stationid))}
                            >
                                <span className="station-dot" style={{ backgroundColor: st.color || "#10b981" }} />
                                <span className="station-chip-title">{st.stationname}</span>
                                {st.stationcode && <span className="station-chip-code">[{st.stationcode}]</span>}
                                <span className="station-chip-count">({count})</span>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Top Toolbar with Recall and Filter Chips */}
            <div className="kds-owner-toolbar">
                <div className="kds-filter-bar" role="tablist" aria-label={translations.ordertypefilters}>
                    <div className="kds-filter-scroll">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={selectedOrderType === "All"}
                            className={`kds-filter-chip ${selectedOrderType === "All" ? "kds-filter-chip--active" : ""}`}
                            onClick={() => setSelectedOrderType("All")}
                        >
                            <FilterListIcon className="chip-icon" />
                            <span>{translations.filterall}</span>
                            <span className="chip-count">({orderTypeCounts.All || 0})</span>
                        </button>
                        {["Dine-in", "Takeaway", "Delivery", "Quick Order"].map((typeKey) => {
                            const count = orderTypeCounts[typeKey] || 0;
                            return (
                                <button
                                    key={typeKey}
                                    type="button"
                                    role="tab"
                                    aria-selected={selectedOrderType === typeKey}
                                    className={`kds-filter-chip ${selectedOrderType === typeKey ? "kds-filter-chip--active" : ""}`}
                                    onClick={() => setSelectedOrderType(typeKey)}
                                >
                                    <span>{orderTypeTranslations[typeKey] || typeKey}</span>
                                    <span className="chip-count">({count})</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="kds-toolbar-actions">
                    <button
                        type="button"
                        className="kds-recall-btn"
                        onClick={() => {
                            setShowRecallModal(true);
                            void fetchRecentCompletedKots();
                        }}
                        title={translations.recentlycompleted}
                    >
                        <HistoryIcon />
                        <span>{translations.recall}</span>
                    </button>

                    <button
                        type="button"
                        className="kds-recall-btn kds-cancelled-btn"
                        onClick={() => {
                            setShowCancelledModal(true);
                            void fetchRecentCancelledKots();
                        }}
                        title={translations.cancelledkots}
                    >
                        <CancelIcon className="cancel-icon-red" />
                        <span>{translations.cancelledkots}</span>
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="kot-loading kot-loading--full">
                    <KotSkeleton />
                </div>
            ) : (
                <div className="public-kot-board" role="region" aria-label={translations.KOT}>
                    {statusColumns.map((col) => {
                        const items = groupedByStatus.buckets[col.key] || [];
                        return (
                            <section
                                key={col.key}
                                className={`public-kot-column public-kot-column--${columnStatusClassSuffix(col.key)}`}
                                aria-label={col.label}
                            >
                                <h2 className="public-kot-column-title">
                                    {col.label}
                                    <span className="public-kot-column-count"> ({items.length})</span>
                                </h2>
                                <div className="public-kot-column-scroll">
                                    {items.length > 0 ? (
                                        <div className="order-card-container public-kot-column-cards">
                                            {items.map((kot) => renderKotCard(kot))}
                                        </div>
                                    ) : (
                                        <p className="public-kot-column-empty">{translations.nodatafound}</p>
                                    )}
                                </div>
                            </section>
                        );
                    })}
                    {groupedByStatus.other.length > 0 && (
                        <section
                            className="public-kot-column public-kot-column--other"
                            aria-label={translations.publickotother}
                        >
                            <h2 className="public-kot-column-title">
                                {translations.publickotother}
                                <span className="public-kot-column-count"> ({groupedByStatus.other.length})</span>
                            </h2>
                            <div className="public-kot-column-scroll">
                                <div className="order-card-container public-kot-column-cards">
                                    {groupedByStatus.other.map((kot) => renderKotCard(kot))}
                                </div>
                            </div>
                        </section>
                    )}
                </div>
            )}

            {/* Recall Modal for Recently Completed KOTs */}
            {showRecallModal && (
                <div className="kds-modal-overlay" onClick={() => setShowRecallModal(false)}>
                    <div className="kds-modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="kds-modal-header">
                            <div className="modal-title-wrap">
                                <HistoryIcon className="modal-title-icon" />
                                <h3>{translations.recentlycompleted}</h3>
                            </div>
                            <button
                                type="button"
                                className="modal-close-btn"
                                onClick={() => setShowRecallModal(false)}
                                aria-label={translations.close}
                            >
                                <CloseIcon />
                            </button>
                        </div>
                        <div className="kds-modal-body">
                            {loadingCompleted ? (
                                <div className="kds-modal-loading">
                                    <CircularProgress size={28} />
                                </div>
                            ) : recentCompletedKots.length === 0 ? (
                                <p className="kds-modal-empty">{translations.norecentkots}</p>
                            ) : (
                                <div className="kds-recall-list">
                                    {recentCompletedKots.map((kot) => (
                                        <div className="kds-recall-item" key={cardKey(kot)}>
                                            <div className="kds-recall-item-header">
                                                <div className="kds-recall-item-title-group">
                                                    <strong className="kds-recall-kot-no">{translations.KOT} #{kot.kotNo}</strong>
                                                    <span className="kds-recall-order-no">{translations.Order} #{kot.orderNo}</span>
                                                    {kot.ordertype && (
                                                        <span className={`order-type-badge ${kot.ordertype.replace(/\s+/g, "-").toLowerCase()}`}>
                                                            {orderTypeTranslations[kot.ordertype] || kot.ordertype}
                                                        </span>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    className="kds-restore-btn"
                                                    onClick={() => handleRestoreKot(kot)}
                                                    disabled={restoringKotKey === cardKey(kot)}
                                                >
                                                    {restoringKotKey === cardKey(kot) ? (
                                                        <CircularProgress size={14} color="inherit" />
                                                    ) : (
                                                        <UndoIcon />
                                                    )}
                                                    <span>{translations.restorekot}</span>
                                                </button>
                                            </div>
                                            <div className="kds-recall-item-meta">
                                                {kot.customername && (
                                                    <span className="kds-recall-meta-item">
                                                        <PersonIcon className="meta-icon" />
                                                        {kot.customername}
                                                    </span>
                                                )}
                                                {kot.kotItems && (
                                                    <span className="kds-recall-meta-item">
                                                        <EventNoteIcon className="meta-icon" />
                                                        {kot.kotItems.length} {translations.Item}(s)
                                                    </span>
                                                )}
                                                {kot.kotGeneratedAtFormatted && (
                                                    <span className="kds-recall-meta-item time">
                                                        <TimerIcon className="meta-icon" />
                                                        {kot.kotGeneratedAtFormatted}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Cancelled Modal for Cancelled KOTs */}
            {showCancelledModal && (
                <div className="kds-modal-overlay" onClick={() => setShowCancelledModal(false)}>
                    <div className="kds-modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="kds-modal-header">
                            <div className="modal-title-wrap">
                                <CancelIcon className="modal-title-icon modal-title-icon--cancelled cancel-icon-red" />
                                <h3>{translations.cancelledkots}</h3>
                            </div>
                            <button
                                type="button"
                                className="modal-close-btn"
                                onClick={() => setShowCancelledModal(false)}
                                aria-label={translations.close}
                            >
                                <CloseIcon />
                            </button>
                        </div>
                        <div className="kds-modal-body">
                            {loadingCancelled ? (
                                <div className="kds-modal-loading">
                                    <CircularProgress size={28} />
                                </div>
                            ) : recentCancelledKots.length === 0 ? (
                                <p className="kds-modal-empty">{translations.nocancelledkots}</p>
                            ) : (
                                <div className="kds-recall-list">
                                    {recentCancelledKots.map((kot) => {
                                        const elapsedSecs = getKotElapsedSeconds(kot, nowMs);
                                        return (
                                            <div className="cancelled-order-card" key={cardKey(kot)}>
                                                <div className="order-header">
                                                    <div className="order-header-top">
                                                        <span className="order-no">{translations.KOT} #{kot.kotNo}</span>
                                                        <div className="status-badges">
                                                            {kot.ordertype && (
                                                                <span className={`order-type-badge ${kot.ordertype.replace(/\s+/g, '-').toLowerCase()}`}>
                                                                    {orderTypeTranslations[kot.ordertype] || kot.ordertype}
                                                                </span>
                                                            )}
                                                            <span className="status-badge cancelled">
                                                                {translations.cancelled}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className="order-header-bottom">
                                                        <span className="order-sub-no">{translations.Order} #{kot.orderNo}</span>
                                                        <span
                                                            className="kds-timer-badge urgency-cancelled"
                                                            title={`${translations.elapsedtime}: ${formatElapsedTimer(elapsedSecs)}`}
                                                        >
                                                            <TimerIcon className="kds-timer-icon" />
                                                            <span className="kds-timer-text">{formatElapsedTimer(elapsedSecs)}</span>
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="order-details-info">
                                                    {kot.customername && (
                                                        <span>
                                                            <PersonIcon /> {kot.customername}
                                                        </span>
                                                    )}
                                                    {kot.employeename && (
                                                        <span>
                                                            <BadgeIcon /> {kot.employeename}
                                                        </span>
                                                    )}
                                                    {kot.kotGeneratedAtFormatted && (
                                                        <span>
                                                            <EventNoteIcon /> {kot.kotGeneratedAtFormatted}
                                                        </span>
                                                    )}
                                                    {(kot.areatabledetails?.length > 0 || (kot.tableNo || kot.areaname)) && (
                                                        <div className="area-wise-tables">
                                                            {kot.areatabledetails && kot.areatabledetails.length > 0 ? (
                                                                kot.areatabledetails.map((areaTable, idx) => {
                                                                    const areaTables = Array.isArray(areaTable?.tables) ? areaTable.tables : [];
                                                                    return (
                                                                        <div key={idx} className="area-table-row">
                                                                            <div className="area-table-label">
                                                                                <TableBarIcon className="area-icon" />
                                                                                <span className="area-name">{areaTable.areaname || '-'}</span>
                                                                            </div>
                                                                            <div className="area-table-chips">
                                                                                {areaTables.length > 0 ? (
                                                                                    areaTables.map((t, tIdx) => {
                                                                                        const num = typeof t === 'object' && t !== null ? (t.tableno || t.tableNo || '-') : String(t || '-');
                                                                                        return (
                                                                                            <span key={tIdx} className="table-chip">
                                                                                                {num}
                                                                                            </span>
                                                                                        );
                                                                                    })
                                                                                ) : (
                                                                                    <span className="table-chip empty">-</span>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })
                                                            ) : (
                                                                <div className="area-table-row">
                                                                    <div className="area-table-label">
                                                                        <TableBarIcon className="area-icon" />
                                                                        <span className="area-name">{kot.areaname || '-'}</span>
                                                                    </div>
                                                                    {kot.tableNo && (
                                                                        <div className="area-table-chips">
                                                                            {String(kot.tableNo).split(',').map((num, tIdx) => (
                                                                                <span key={tIdx} className="table-chip">
                                                                                    {num.trim()}
                                                                                </span>
                                                                            ))}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}

                                                    {(kot.cancelledAtFormatted || kot.cancelledby || kot.cancelreason) && (
                                                        <div className="cancellation-meta-box">
                                                            {kot.cancelledAtFormatted && (
                                                                <div className="cancellation-meta-item">
                                                                    <EventNoteIcon />
                                                                    <span><strong>{translations.cancelledat}:</strong> {kot.cancelledAtFormatted}</span>
                                                                </div>
                                                            )}
                                                            {kot.cancelledby && (
                                                                <div className="cancellation-meta-item">
                                                                    <BadgeIcon />
                                                                    <span><strong>{translations.cancelledby}:</strong> {kot.cancelledby}</span>
                                                                </div>
                                                            )}
                                                            {kot.cancelreason && (
                                                                <div className="cancellation-reason-item">
                                                                    <strong>{translations.cancelreason}:</strong>
                                                                    <span className="cancellation-reason-text">{kot.cancelreason}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>

                                                {kot.kotItems && kot.kotItems.length > 0 && (
                                                    <div className="order-items">
                                                        <div className="total-info">
                                                            <span>{kot.kotItems.length} {translations.Item}{kot.kotItems.length !== 1 ? '(s)' : ''}</span>
                                                            <span>{kot.kotItems.reduce((acc, item) => acc + (item.qty || item.quantity || 0), 0)} {translations.qty}{kot.kotItems.reduce((acc, item) => acc + (item.qty || item.quantity || 0), 0) !== 1 ? '(s)' : ''}</span>
                                                        </div>
                                                        <ul className="cancelled-items-list">
                                                            {kot.kotItems.map((item, idx) => (
                                                                <li key={idx} className="cancelled-item-row">
                                                                    <div>
                                                                        <div className="cancelled-item-name">
                                                                            {renderDietIcon(item)}
                                                                            <span>{item.itemname || item.itemName}</span>
                                                                            {item.isDeal && (
                                                                                <span className="kds-addon-tag">
                                                                                    {item.bundletype || "Deal"}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        {item.bundleItems && Array.isArray(item.bundleItems) && item.bundleItems.length > 0 && (
                                                                            <div className="kds-item-instruction">
                                                                                {translations.includes}: {formatDealItemsSummary(item.bundleItems, item.bundletype, translations)}
                                                                            </div>
                                                                        )}
                                                                        {item.addons && item.addons.length > 0 && (
                                                                            <div className="cancelled-item-addons">
                                                                                + {item.addons.map(a => a.addonname || a.addonName).join(', ')}
                                                                            </div>
                                                                        )}
                                                                        {item.specialInstructions && (
                                                                            <div className="cancelled-item-notes">
                                                                                {item.specialInstructions}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                    <div className="cancelled-item-qty">
                                                                        {formatOrderItemQtyLabel(item)}
                                                                    </div>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default KotOrder;