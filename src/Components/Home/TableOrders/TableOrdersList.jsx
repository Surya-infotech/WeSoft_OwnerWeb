import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Tooltip from '@mui/material/Tooltip';
import TableBarIcon from '@mui/icons-material/TableBar';
import TableRestaurantIcon from '@mui/icons-material/TableRestaurant';
import PrintIcon from '@mui/icons-material/Print';
import FastfoodIcon from '@mui/icons-material/Fastfood';
import CurrencyExchangeIcon from '@mui/icons-material/CurrencyExchange';
import EventSeatIcon from '@mui/icons-material/EventSeat';
import VisibilityIcon from '@mui/icons-material/Visibility';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import formatCurrency from '../../../utils/FormatCurrency';
import { printOrderReceipt, DEFAULT_ORDER_PRINT_SETTINGS, formatFullBranchAddress } from '../../../utils/bluetoothPrinter';
import { computeOrderFinancials } from '../../../utils/orderFinancials';
import OrderReceiptModal from './OrderReceiptModal';

const prepareReceiptOrderData = (order, branchInfo = {}) => {
    let items = [];
    if (Array.isArray(order.items) && order.items.length > 0) {
        items = order.items.map(it => ({
            name: it.itemname || it.name || "Item",
            quantity: it.qty || it.quantity || 1,
            price: Number(it.price || 0),
            pricingMode: it.pricingMode === "weight" ? "weight" : "fixed",
            weightUnit: it.weightUnit || "kg",
            scannedBarcode: it.scannedBarcode || "",
            scaleEmbeddedPrice: it.scaleEmbeddedPrice ?? null,
            amount: it.amount,
            addons: (it.addons || []).map(a => ({
                name: a.addonname || a.name || "",
                price: Number(a.addonprice || a.price || 0)
            })),
            specialInstructions: it.specialInstructions || it.specialRequest || ""
        }));
    } else if (Array.isArray(order.kotDetails) && order.kotDetails.length > 0) {
        items = order.kotDetails.flatMap(kot =>
            (kot.kotItems || []).map(it => ({
                name: it.itemname || it.name || "Item",
                quantity: it.qty || it.quantity || 1,
                price: Number(it.price || 0),
                pricingMode: it.pricingMode === "weight" ? "weight" : "fixed",
                weightUnit: it.weightUnit || "kg",
                scannedBarcode: it.scannedBarcode || "",
                scaleEmbeddedPrice: it.scaleEmbeddedPrice ?? null,
                amount: it.amount,
                addons: (it.addons || []).map(a => ({
                    name: a.addonname || a.name || "",
                    price: Number(a.addonprice || a.price || 0)
                })),
                specialInstructions: it.specialInstructions || it.specialRequest || ""
            }))
        );
    }

    let tableNo = "";
    if (order.areatabledetails && order.areatabledetails.length > 0) {
        tableNo = order.areatabledetails
            .flatMap(area => (area.tables || []).map(t => (typeof t === "object" ? (t.tableno || t.tableNo) : t)))
            .filter(Boolean)
            .join(", ");
    }
    if (!tableNo && order.tableno) {
        tableNo = String(order.tableno);
    }
    tableNo = String(tableNo).replace(/^T-T-/i, "T-").replace(/,\s*T-T-/gi, ", T-");

    const areaName = order.areatabledetails?.[0]?.areaname || order.areaname || "";
    const kotNo = Array.isArray(order.kotDetails) && order.kotDetails.length > 0
        ? order.kotDetails.map(k => k.kotno || k.kotNo).filter(Boolean).map(n => `#${n}`).join(", ")
        : (order.kotno ? `#${order.kotno}` : "");
    const invoiceNo = order.invoiceno || order.invoiceNo || order.invoiceNumber || (order.orderno ? `INV-${order.orderno}` : "");

    const financials = computeOrderFinancials(order);

    return {
        _id: order._id,
        orderno: order.orderno,
        orderNo: order.orderno,
        invoiceNo,
        kotNo,
        orderStatus: order.orderstatus || order.orderStatus || "Completed",
        paymentStatus: order.paymentstatus || order.paymentStatus || "Paid",
        paymentMethod: order.paymentmethod || order.paymentMethod || "Cash",
        orderType: order.ordertype || order.orderType || "Dine-in",
        customerName: order.customername || order.customerName || "Guest",
        customerPhone: order.customerphone || order.customerPhone || order.phoneNumber || "",
        employeeName: order.employeename || order.employeeName || "-",
        cashierName: order.cashiername || order.cashierName || order.createdByName || "Cashier",
        tableNo,
        tableno: tableNo,
        areaName,
        items,
        subtotal: financials.subtotal,
        extraCharges: order.extraCharges ?? order.extracharges ?? 0,
        taxes: financials.displayTaxes,
        displayTaxes: financials.displayTaxes,
        beforeTaxCharges: financials.beforeTaxCharges,
        afterTaxCharges: financials.afterTaxCharges,
        calculatedTotalTax: financials.calculatedTotalTax,
        additionalCharges: (order.additionalCharges || []).concat(order.specialDayCharges || []),
        discountAmount: order.discountAmount ?? order.coupon?.discountamount ?? financials.discountAmount ?? 0,
        coupon: order.coupon || null,
        discount: financials.discountAmount || order.discount || 0,
        roundoff: financials.hasRoundoff
            ? { status: true, roundedAmount: financials.roundoffAmount }
            : (order.roundoff || (order.roundoffAmount ? { status: true, roundedAmount: order.roundoffAmount } : null)),
        roundoffAmount: financials.roundoffAmount,
        grandTotal: financials.totalPrice,
        totalPrice: financials.totalPrice,
        linkedReservationId: financials.linkedReservationId,
        reservationDepositApplied: financials.reservationDepositApplied,
        balanceDue: financials.balanceDue,
        financials,
        createdAt: order.createdAt || order.orderDateFormatted || new Date().toISOString(),
        currencySymbol: order.currencysymbol || order.currencySymbol || branchInfo?.currencysymbol || "$",
        currencyPosition: order.currencyposition || order.currencyPosition || branchInfo?.currencyposition || "left",
        decimal: order.decimal ?? branchInfo?.decimal ?? 2,
        thousandSeparator: order.thousandseparator ?? branchInfo?.thousandseparator ?? ",",
        decimalSeparator: order.decimalseparator ?? branchInfo?.decimalseparator ?? ".",
        rawOrder: order,
    };
};

const getOrderStartTime = (order) => {
    if (!order) return null;
    const candidates = [
        order.createdAt,
        order.created_at,
        order.orderDate,
        order.orderdate,
        order.orderDateFormatted,
        order.orderdateformatted,
        order.kotDetails?.[0]?.kotGeneratedAt,
        order.kotDetails?.[0]?.created_at,
        order.kotDetails?.[0]?.createdAt,
        order.updatedAt,
    ];

    for (const c of candidates) {
        if (!c) continue;
        const time = new Date(c).getTime();
        if (!isNaN(time) && time > 0) {
            return time;
        }
    }
    return null;
};

const getOrderTableNos = (order) => {
    if (!order) return [];
    const tableNos = [];
    if (order.areatabledetails && Array.isArray(order.areatabledetails) && order.areatabledetails.length > 0) {
        order.areatabledetails.forEach((area) => {
            (area.tables || []).forEach((t) => {
                if (t.tableno) {
                    const trimmed = String(t.tableno).trim();
                    if (trimmed && !tableNos.some((tn) => tn.toLowerCase() === trimmed.toLowerCase())) {
                        tableNos.push(trimmed);
                    }
                }
            });
        });
    } else if (order.tableno) {
        String(order.tableno).split(",").forEach((part) => {
            const trimmed = part.trim();
            if (trimmed && !tableNos.some((tn) => tn.toLowerCase() === trimmed.toLowerCase())) {
                tableNos.push(trimmed);
            }
        });
    }
    return tableNos;
};

const formatRunningTime = (seconds) => {
    if (seconds == null || isNaN(seconds) || seconds < 0) return "0m 00s";
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    const paddedSecs = secs < 10 ? `0${secs}` : secs;

    if (hrs > 0) {
        const paddedMins = mins < 10 ? `0${mins}` : mins;
        return `${hrs}h ${paddedMins}m`;
    }
    return `${mins}m ${paddedSecs}s`;
};

const formatDetailedRunningTime = (seconds, startTime) => {
    if (!seconds || seconds <= 0) return "0m 00s";
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    const paddedSecs = secs < 10 ? `0${secs}` : secs;
    let durationStr = `${mins}m ${paddedSecs}s`;
    if (hrs > 0) {
        const paddedMins = mins < 10 ? `0${mins}` : mins;
        durationStr = `${hrs}h ${paddedMins}m ${paddedSecs}s`;
    }

    if (startTime) {
        try {
            const timeStr = new Date(startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            return `${durationStr} (${timeStr})`;
        } catch {
            return durationStr;
        }
    }
    return durationStr;
};

const getRunningUrgencyClass = (seconds) => {
    if (seconds >= 1800) return "urgency-delayed"; // > 30 mins
    if (seconds >= 900) return "urgency-warning";  // 15 - 30 mins
    return "urgency-normal";                      // < 15 mins
};

const TableOrdersList = ({
    searchValue = "",
    selectedBranch,
    selectedArea = "all",
    selectedStatus = "all",
    btPrinter = null,
    activeBranch = null,
    onAreasLoaded = null,
}) => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();

    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");

    const [tables, setTables] = useState([]);
    const [orders, setOrders] = useState([]);
    const [branchData, setBranchData] = useState(null);

    const [printingOrderId, setPrintingOrderId] = useState(null);
    const [receiptModalOrder, setReceiptModalOrder] = useState(null);
    const [nowMs, setNowMs] = useState(Date.now());

    // Live 1-second interval to update order running times in real-time
    useEffect(() => {
        const timerId = setInterval(() => {
            setNowMs(Date.now());
        }, 1000);
        return () => clearInterval(timerId);
    }, []);

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    // Currency formatting helper
    const formatMoney = useCallback((amount) => {
        const cur = branchData || (orders.length > 0 ? orders[0] : {});
        return formatCurrency(
            amount ?? 0,
            cur.decimal ?? 2,
            cur.thousandseparator ?? cur.thousandSeparator ?? ',',
            cur.decimalseparator ?? cur.decimalSeparator ?? '.',
            cur.currencysymbol ?? cur.currencySymbol ?? '$',
            cur.currencyposition ?? cur.currencyPosition ?? 'left'
        );
    }, [branchData, orders]);

    // Fetch Tables and Orders from dedicated API using ownerId and branchId
    const fetchData = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        if (!selectedBranch) {
            setTables([]);
            setOrders([]);
            setLoading(false);
            return;
        }

        setLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/GetTableOrders/${ownerId}/${selectedBranch}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });

            const data = await response.json();

            if (HandleUnauthorized(data, logoutUser, navigate)) {
                return;
            }

            if (response.ok) {
                setTables(data.tables || []);
                setOrders(data.orders || []);
                if (data.branch) {
                    setBranchData(data.branch);
                }

                if (onAreasLoaded) {
                    const areaMap = new Map();

                    // 1. First add areas from tables of this branch (these are the active areas in this branch)
                    (data.tables || []).forEach(t => {
                        const name = t.areaname ? String(t.areaname).trim() : "";
                        if (name && !areaMap.has(name.toLowerCase())) {
                            areaMap.set(name.toLowerCase(), {
                                areaid: t.areaid,
                                areaname: name
                            });
                        }
                    });

                    // 2. Also include any other areas defined for the owner
                    (data.areas || []).forEach(a => {
                        const name = a.areaname ? String(a.areaname).trim() : "";
                        if (name && !areaMap.has(name.toLowerCase())) {
                            areaMap.set(name.toLowerCase(), {
                                areaid: a.areaid || a._id,
                                areaname: name
                            });
                        }
                    });

                    const areaList = Array.from(areaMap.values()).sort((a, b) =>
                        a.areaname.localeCompare(b.areaname, undefined, { sensitivity: 'base' })
                    );
                    onAreasLoaded(areaList);
                }
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch (err) {
            console.error("Error fetching table orders data:", err);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [adminPanelBackendPath, logoutUser, navigate, ownerId, selectedBranch, token, translations]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // Group orders by table number (merging tables sharing the same running order into joint tables)
    const tableWiseData = useMemo(() => {
        // 1. Filter out completed, cancelled, or delivered orders
        const activeOrders = orders.filter((order) => {
            const rawStatus = String(order.orderstatus || order.orderStatus || order.status || "").trim().toLowerCase();
            return ![
                "completed",
                "complete",
                "cancelled",
                "canceled",
                "delivered"
            ].includes(rawStatus);
        });

        // 2. Build initial physical tables registry
        const physicalTablesMap = new Map();
        tables.forEach((tbl) => {
            const key = String(tbl.tableno).trim().toLowerCase();
            physicalTablesMap.set(key, {
                tableid: tbl.tableid || tbl._id,
                tableno: String(tbl.tableno).trim(),
                areaname: tbl.areaname || "Main Area",
                areaid: tbl.areaid,
                capacity: Number(tbl.capacity) || 4,
                status: tbl.status || "Active",
                upcomingReservations: Array.isArray(tbl.upcomingReservations) ? tbl.upcomingReservations : [],
                upcomingReservationWarning: tbl.upcomingReservationWarning || null,
                seatedReservation: tbl.seatedReservation || null,
            });
        });

        // Also register any table from active orders if not already in physicalTablesMap
        activeOrders.forEach((order) => {
            const orderTableNos = getOrderTableNos(order);
            orderTableNos.forEach((tableno) => {
                const key = tableno.toLowerCase();
                if (!physicalTablesMap.has(key)) {
                    let matchedAreaName = order.areaname || "General Area";
                    let matchedAreaId = null;
                    if (order.areatabledetails && Array.isArray(order.areatabledetails)) {
                        for (const a of order.areatabledetails) {
                            if ((a.tables || []).some(t => String(t.tableno).trim().toLowerCase() === key)) {
                                matchedAreaName = a.areaname || matchedAreaName;
                                matchedAreaId = a.areaid;
                                break;
                            }
                        }
                    }
                    physicalTablesMap.set(key, {
                        tableid: null,
                        tableno: tableno,
                        areaname: matchedAreaName,
                        areaid: matchedAreaId,
                        capacity: 4,
                        status: "Active",
                    });
                }
            });
        });

        // 3. Disjoint Set Union (Union-Find) to connect tables that share active running orders
        const parent = new Map();
        const find = (i) => {
            if (!parent.has(i)) parent.set(i, i);
            if (parent.get(i) === i) return i;
            const root = find(parent.get(i));
            parent.set(i, root);
            return root;
        };
        const union = (i, j) => {
            const rootI = find(i);
            const rootJ = find(j);
            if (rootI !== rootJ) {
                parent.set(rootI, rootJ);
            }
        };

        // Initialize every physical table
        Array.from(physicalTablesMap.keys()).forEach((key) => {
            find(key);
        });

        // Union tables linked by the same active running order
        activeOrders.forEach((order) => {
            const orderTableNos = getOrderTableNos(order);
            if (orderTableNos.length > 1) {
                const firstKey = orderTableNos[0].toLowerCase();
                for (let i = 1; i < orderTableNos.length; i++) {
                    union(firstKey, orderTableNos[i].toLowerCase());
                }
            }
        });

        // 4. Group physical tables by connected component root
        const groupsByRoot = new Map();
        Array.from(physicalTablesMap.entries()).forEach(([key, tblObj]) => {
            const root = find(key);
            if (!groupsByRoot.has(root)) {
                groupsByRoot.set(root, []);
            }
            groupsByRoot.get(root).push(tblObj);
        });

        // 5. Construct final card data for each group
        const result = [];
        groupsByRoot.forEach((tableList) => {
            // Sort tables naturally (e.g. T-1, T-2, T-3)
            const sortedGroupTables = [...tableList].sort((a, b) =>
                a.tableno.localeCompare(b.tableno, undefined, { numeric: true, sensitivity: 'base' })
            );

            const groupKeys = new Set(sortedGroupTables.map(t => t.tableno.toLowerCase()));
            const isJoint = sortedGroupTables.length > 1;

            // Find all active orders belonging to this group (no duplicates)
            const groupOrdersMap = new Map();
            activeOrders.forEach((order) => {
                const orderTableNos = getOrderTableNos(order);
                const matches = orderTableNos.some(t => groupKeys.has(t.toLowerCase()));
                if (matches) {
                    const orderKey = String(order._id || order.orderno);
                    if (!groupOrdersMap.has(orderKey)) {
                        groupOrdersMap.set(orderKey, order);
                    }
                }
            });

            const groupOrders = Array.from(groupOrdersMap.values());
            const totalAmount = groupOrders.reduce((acc, o) => acc + Number(o.totalprice || 0), 0);
            const totalCapacity = sortedGroupTables.reduce((acc, t) => acc + (Number(t.capacity) || 0), 0);

            // Combined table string: "T-3, T-4, T-5"
            const combinedTableNo = sortedGroupTables.map(t => t.tableno).join(", ");

            // Combined area names (unique)
            const uniqueAreaNames = Array.from(new Set(sortedGroupTables.map(t => t.areaname).filter(Boolean)));
            const combinedAreaName = uniqueAreaNames.join(", ") || "Main Area";

            // Area IDs
            const areaIds = Array.from(new Set(sortedGroupTables.map(t => String(t.areaid)).filter(Boolean)));
            const primaryAreaId = sortedGroupTables[0]?.areaid || null;

            // Timestamps
            let firstOrderDate = null;
            let latestOrderDate = null;
            groupOrders.forEach((order) => {
                const orderTimestamp = getOrderStartTime(order);
                if (orderTimestamp) {
                    const orderIso = new Date(orderTimestamp).toISOString();
                    if (!firstOrderDate || orderTimestamp < new Date(firstOrderDate).getTime()) {
                        firstOrderDate = orderIso;
                    }
                    if (!latestOrderDate || orderTimestamp > new Date(latestOrderDate).getTime()) {
                        latestOrderDate = orderIso;
                    }
                } else if (order.createdAt) {
                    if (!firstOrderDate) firstOrderDate = order.createdAt;
                    if (!latestOrderDate) latestOrderDate = order.createdAt;
                }
            });

            const combinedUpcoming = sortedGroupTables
                .flatMap((t) => t.upcomingReservations || [])
                .filter((r, idx, arr) => arr.findIndex((x) => String(x._id || x.reservationid) === String(r._id || r.reservationid)) === idx)
                .sort((a, b) => new Date(a.slotStartUtc || 0) - new Date(b.slotStartUtc || 0));
            const groupWarning = sortedGroupTables.map((t) => t.upcomingReservationWarning).find(Boolean)
                || combinedUpcoming.find((r) => r.isWithinWarningWindow)
                || null;
            const groupSeatedReservation = sortedGroupTables.map((t) => t.seatedReservation).find(Boolean) || null;

            result.push({
                tableid: sortedGroupTables[0]?.tableid || null,
                tableids: sortedGroupTables.map(t => t.tableid).filter(Boolean),
                tableno: combinedTableNo,
                tablenos: sortedGroupTables.map(t => t.tableno),
                areaname: combinedAreaName,
                areaid: primaryAreaId,
                areaids: areaIds,
                capacity: totalCapacity,
                physicalTableCount: sortedGroupTables.length,
                isJoint,
                status: sortedGroupTables.some(t => t.status === "Active") ? "Active" : "Inactive",
                orders: groupOrders,
                totalAmount,
                activeOrdersCount: groupOrders.length,
                completedOrdersCount: 0,
                latestOrderDate,
                firstOrderDate,
                upcomingReservations: combinedUpcoming,
                upcomingReservationWarning: groupWarning,
                seatedReservation: groupSeatedReservation,
            });
        });

        return result;
    }, [tables, orders]);

    // Summary KPIs
    const metrics = useMemo(() => {
        const targetTables = (selectedArea && selectedArea !== "all")
            ? tableWiseData.filter(table => {
                return (table.areaids && table.areaids.includes(String(selectedArea))) ||
                    String(table.areaid) === String(selectedArea) ||
                    table.areaname === selectedArea ||
                    (table.areaname && table.areaname.split(", ").includes(selectedArea));
            })
            : tableWiseData;

        let totalTables = targetTables.reduce((acc, t) => acc + (t.physicalTableCount || 1), 0);
        if (!selectedArea || selectedArea === "all") {
            totalTables = Math.max(tables.length, totalTables);
        } else {
            const matchingPhysical = tables.filter(t =>
                String(t.areaid) === String(selectedArea) ||
                t.areaname === selectedArea
            ).length;
            totalTables = Math.max(matchingPhysical, totalTables);
        }

        const tablesWithOrders = targetTables.filter(t => t.orders.length > 0).length;
        const occupiedTables = targetTables.reduce((acc, t) => {
            if (t.activeOrdersCount > 0) {
                return acc + (t.physicalTableCount || 1);
            }
            return acc;
        }, 0);
        const totalOrders = targetTables.reduce((acc, t) => acc + t.orders.length, 0);
        const totalRevenue = targetTables.reduce((acc, t) => acc + t.totalAmount, 0);

        return {
            totalTables,
            tablesWithOrders,
            occupiedTables,
            totalOrders,
            totalRevenue,
        };
    }, [tableWiseData, tables, selectedArea]);

    // Filter and search
    const filteredTables = useMemo(() => {
        const query = searchValue.toLowerCase().trim();

        return tableWiseData.filter(table => {
            if (selectedArea && selectedArea !== "all") {
                const areaMatch = (table.areaids && table.areaids.includes(String(selectedArea))) ||
                    String(table.areaid) === String(selectedArea) ||
                    table.areaname === selectedArea ||
                    (table.areaname && table.areaname.split(", ").includes(selectedArea));
                if (!areaMatch) return false;
            }

            if (selectedStatus === "occupied" && table.activeOrdersCount === 0) return false;
            if (selectedStatus === "available" && table.activeOrdersCount > 0) return false;
            if (selectedStatus === "has_orders" && table.orders.length === 0) return false;
            if (selectedStatus === "no_orders" && table.orders.length > 0) return false;

            if (!query) return true;

            const tableNoMatch = String(table.tableno).toLowerCase().includes(query) ||
                (table.tablenos && table.tablenos.some(tn => String(tn).toLowerCase().includes(query)));
            const areaMatch = String(table.areaname).toLowerCase().includes(query);

            const orderMatch = table.orders.some(o =>
                String(o.orderno).toLowerCase().includes(query) ||
                String(o.customername || "").toLowerCase().includes(query) ||
                String(o.employeename || "").toLowerCase().includes(query) ||
                String(o.orderstatus || "").toLowerCase().includes(query)
            );

            return tableNoMatch || areaMatch || orderMatch;
        });
    }, [tableWiseData, searchValue, selectedArea, selectedStatus]);

    // Sort by occupied / has orders first, then total amount descending
    const sortedTables = useMemo(() => {
        return [...filteredTables].sort((a, b) => {
            if (b.activeOrdersCount !== a.activeOrdersCount) {
                return b.activeOrdersCount - a.activeOrdersCount;
            }
            if (b.totalAmount !== a.totalAmount) {
                return b.totalAmount - a.totalAmount;
            }
            return b.orders.length - a.orders.length;
        });
    }, [filteredTables]);

    // Print Order Receipt handler
    const handlePrintOrder = async (order, tableInfo, customSettings = null) => {
        if (!order) return;
        setPrintingOrderId(order._id);
        setAlertMessage(`${translations.generatingorderreceipt}${order.orderno}`);

        try {
            let fullOrder = order;
            if (order?._id) {
                try {
                    const res = await fetch(`${adminPanelBackendPath}/Owner/Home/GetOrderDetail/${ownerId}/${order._id}`, {
                        method: 'GET',
                        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                    });
                    if (res.ok) {
                        const data = await res.json();
                        if (data?.order) fullOrder = { ...order, ...data.order };
                    }
                } catch {
                    // Fall back to existing order
                }
            }

            const effectiveBranch = {
                ...(activeBranch || {}),
                ...(branchData || {}),
            };

            const receiptData = prepareReceiptOrderData(fullOrder, effectiveBranch);
            if (tableInfo?.tableno) {
                const cleanTNo = String(tableInfo.tableno).replace(/^T-T-/i, "T-").replace(/,\s*T-T-/gi, ", T-");
                receiptData.tableno = cleanTNo;
                receiptData.tableNo = cleanTNo;
            }
            if (tableInfo?.areaname) {
                receiptData.areaName = tableInfo.areaname;
            }
            if (tableInfo?.tableno) {
                const cleanTNo = String(tableInfo.tableno).replace(/^T-T-/i, "T-").replace(/,\s*T-T-/gi, ", T-");
                receiptData.tableDetails = tableInfo.areaname
                    ? `${tableInfo.areaname} - ${cleanTNo}`
                    : cleanTNo;
            }

            // Merge activeBranch with branchData to ensure businessname, address, phone, logo are full
            const completeBranchInfo = {
                businessname:
                    activeBranch?.businessname ||
                    branchData?.businessname ||
                    branchData?.branchSetting?.businessname ||
                    effectiveBranch?.businessname ||
                    "",
                branchname:
                    activeBranch?.branchname ||
                    branchData?.branchname ||
                    effectiveBranch?.branchname ||
                    "SavoryOps",
                address:
                    formatFullBranchAddress(activeBranch) ||
                    formatFullBranchAddress(branchData) ||
                    activeBranch?.address ||
                    branchData?.address ||
                    "",
                phone:
                    activeBranch?.phone ||
                    branchData?.phone ||
                    "",
                businessLogo:
                    activeBranch?.businessimageUrl ||
                    activeBranch?.businessImageUrl ||
                    branchData?.businessimageUrl ||
                    branchData?.imageUrl ||
                    activeBranch?.imageUrl ||
                    "",
                currencysymbol:
                    activeBranch?.currencysymbol ||
                    activeBranch?.currencySymbol ||
                    branchData?.currencysymbol ||
                    "₹",
                currencySymbol:
                    activeBranch?.currencysymbol ||
                    activeBranch?.currencySymbol ||
                    branchData?.currencysymbol ||
                    "₹",
                currency:
                    activeBranch?.currency ||
                    branchData?.currency ||
                    "",
                decimal:
                    activeBranch?.decimal ??
                    branchData?.decimal ??
                    2,
                thousandseparator:
                    activeBranch?.thousandseparator ??
                    branchData?.thousandseparator ??
                    ",",
                decimalseparator:
                    activeBranch?.decimalseparator ??
                    branchData?.decimalseparator ??
                    ".",
                currencyposition:
                    activeBranch?.currencyposition ??
                    branchData?.currencyposition ??
                    "left",
            };

            // Resolve print settings with exact precedence (customSettings -> localStorage -> branchData -> DEFAULT)
            let resolvedSettings = customSettings;
            if (!resolvedSettings) {
                resolvedSettings =
                    branchData?.orderPrintSettings ||
                    branchData?.orderPrintSetting ||
                    branchData?.branchSetting?.orderPrintSetting ||
                    branchData?.printSettings?.order ||
                    DEFAULT_ORDER_PRINT_SETTINGS;
            }
            const printSettings = {
                ...DEFAULT_ORDER_PRINT_SETTINGS,
                ...resolvedSettings,
            };

            // Attempt Bluetooth printer session or reconnect
            let session = btPrinter?.printerSessionRef?.current || btPrinter?.printerSession;
            if (!session?.txCharacteristic && btPrinter?.savedPrinterName && btPrinter?.attemptReconnect) {
                session = await btPrinter.attemptReconnect();
            }

            await printOrderReceipt(receiptData, completeBranchInfo, printSettings, session || btPrinter?.printerSessionRef?.current);
            setAlertMessage(translations.printedordersuccessfully);
        } catch (err) {
            console.error("Print error:", err);
            setWarningMessage(translations.failedtoprintreceipt);
            setShowWarning(true);
        } finally {
            setPrintingOrderId(null);
        }
    };

    // Open Receipt Preview Modal
    const handlePreviewReceipt = async (order, tableInfo) => {
        let fullOrder = order;
        if (order?._id) {
            try {
                const res = await fetch(`${adminPanelBackendPath}/Owner/Home/GetOrderDetail/${ownerId}/${order._id}`, {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                if (res.ok) {
                    const data = await res.json();
                    if (data?.order) fullOrder = { ...order, ...data.order };
                }
            } catch {
                // Ignore
            }
        }

        const effectiveBranch = {
            ...(activeBranch || {}),
            ...(branchData || {}),
        };

        const receiptData = prepareReceiptOrderData(fullOrder, effectiveBranch);
        if (tableInfo?.tableno) {
            const cleanTNo = String(tableInfo.tableno).replace(/^T-T-/i, "T-").replace(/,\s*T-T-/gi, ", T-");
            receiptData.tableno = cleanTNo;
            receiptData.tableNo = cleanTNo;
        }
        if (tableInfo?.areaname) {
            receiptData.areaName = tableInfo.areaname;
        }
        if (tableInfo?.tableno) {
            const cleanTNo = String(tableInfo.tableno).replace(/^T-T-/i, "T-").replace(/,\s*T-T-/gi, ", T-");
            receiptData.tableDetails = tableInfo.areaname
                ? `${tableInfo.areaname} - ${cleanTNo}`
                : cleanTNo;
        }

        setReceiptModalOrder(receiptData);
    };

    const visibleTables = sortedTables;

    if (loading) {
        return <LoadingSpinner type="dining" />;
    }

    return (
        <>
            {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* Receipt Modal Preview */}
            <OrderReceiptModal
                open={Boolean(receiptModalOrder)}
                orderData={receiptModalOrder}
                branchInfo={{ ...(activeBranch || {}), ...(branchData || {}) }}
                onClose={() => setReceiptModalOrder(null)}
                onPrint={(data, settings) => {
                    handlePrintOrder(data, null, settings);
                    setReceiptModalOrder(null);
                }}
            />

            {/* KPI Summary Cards */}
            <div className="tableorders-kpi-grid">
                <div className="tableorders-kpi-card income">
                    <div className="kpi-details">
                        <span className="kpi-label">{translations.totaltables}</span>
                        <h3 className="kpi-value">{metrics.totalTables}</h3>
                    </div>
                    <div className="kpi-icon-wrap income">
                        <TableRestaurantIcon />
                    </div>
                </div>

                <div className="tableorders-kpi-card expense">
                    <div className="kpi-details">
                        <span className="kpi-label">{translations.occupiedtables}</span>
                        <h3 className="kpi-value">{metrics.occupiedTables}</h3>
                    </div>
                    <div className="kpi-icon-wrap expense">
                        <EventSeatIcon />
                    </div>
                </div>

                <div className="tableorders-kpi-card balance">
                    <div className="kpi-details">
                        <span className="kpi-label">{translations.runningorders}</span>
                        <h3 className="kpi-value">{metrics.totalOrders}</h3>
                    </div>
                    <div className="kpi-icon-wrap balance">
                        <FastfoodIcon />
                    </div>
                </div>

                <div className="tableorders-kpi-card cash">
                    <div className="kpi-details">
                        <span className="kpi-label">{translations.runningorderamount}</span>
                        <h3 className="kpi-value">{formatMoney(metrics.totalRevenue)}</h3>
                    </div>
                    <div className="kpi-icon-wrap cash">
                        <CurrencyExchangeIcon />
                    </div>
                </div>
            </div>

            {/* Card-Wise Table Orders Floor */}
            {visibleTables.length === 0 ? (
                <div className="empty-state-box">
                    <TableBarIcon className="empty-icon" />
                    <h6>{translations.notableordersfound}</h6>
                    <p>{translations.tryadjustingfilters}</p>
                </div>
            ) : (
                <div className="tables-cards-grid">
                    {visibleTables.map((table) => {
                        const isOccupied = table.activeOrdersCount > 0;
                        const hasOrders = table.orders.length > 0;

                        let tableStartTime = null;
                        if (table.firstOrderDate) {
                            const t = new Date(table.firstOrderDate).getTime();
                            if (!isNaN(t) && t > 0) tableStartTime = t;
                        }
                        if (!tableStartTime && table.orders.length > 0) {
                            const timestamps = table.orders.map(getOrderStartTime).filter(Boolean);
                            if (timestamps.length > 0) {
                                tableStartTime = Math.min(...timestamps);
                            }
                        }

                        const tableElapsedSecs = tableStartTime ? Math.max(0, Math.floor((nowMs - tableStartTime) / 1000)) : 0;
                        const urgencyClass = getRunningUrgencyClass(tableElapsedSecs);
                        const formattedRunningTime = formatRunningTime(tableElapsedSecs);
                        const detailedRunningTime = formatDetailedRunningTime(tableElapsedSecs, tableStartTime);

                        return (
                            <div
                                key={table.tableno}
                                className={`table-order-card ${isOccupied ? "occupied" : "available"} ${table.isJoint ? "joint" : ""}`}
                            >
                                {/* Table Identity Header */}
                                <div className="card-top">
                                    <div className="table-identity">
                                        <Tooltip
                                            title={table.isJoint ? `${translations.jointtable}: ${table.tableno}` : `${translations.tableno || translations.table}: ${table.tableno}`}
                                            arrow
                                        >
                                            <div
                                                className={`table-avatar ${table.isJoint ? "joint" : ""} ${!table.isJoint && String(table.tableno || "").length > 5 ? "long-text" : ""}`}
                                            >
                                                {table.isJoint ? (
                                                    <div className="joint-avatar-box">
                                                        <TableRestaurantIcon className="joint-icon" />
                                                        <span className="joint-count-badge">{table.physicalTableCount}</span>
                                                    </div>
                                                ) : (
                                                    table.tableno
                                                )}
                                            </div>
                                        </Tooltip>
                                        <div className="table-names">
                                            <div className="table-area-name" title={table.areaname}>
                                                {table.areaname}
                                            </div>
                                            <div className="table-capacity-label">
                                                <span>{table.capacity} {translations.capacity}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="card-top-status-col">
                                        <div className={`table-status-pill ${isOccupied ? "occupied" : "available"}`}>
                                            <span className="status-dot"></span>
                                            <span>
                                                {isOccupied
                                                    ? `${table.activeOrdersCount} ${translations.running}`
                                                    : translations.available}
                                            </span>
                                        </div>

                                        {isOccupied && tableStartTime && (
                                            <Tooltip
                                                title={`${translations.runningtime}: ${detailedRunningTime}`}
                                                arrow
                                            >
                                                <div className={`table-running-timer ${urgencyClass}`}>
                                                    <AccessTimeIcon className="timer-icon" />
                                                    <span className="timer-val">{formattedRunningTime}</span>
                                                </div>
                                            </Tooltip>
                                        )}
                                    </div>
                                </div>

                                {/* Dedicated Joint Tables Strip */}
                                {table.isJoint && (
                                    <div className="joint-tables-strip">
                                        <div className="joint-strip-pills">
                                            {table.tablenos.map((tn) => (
                                                <span key={tn} className="joint-pill">
                                                    {tn}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Seated Reservation Strip */}
                                {table.seatedReservation && !isOccupied && (
                                    <div className="table-seated-res-badge">
                                        <EventSeatIcon className="seated-res-icon" />
                                        <span>
                                            {translations.seated} · {translations.resabbr}{table.seatedReservation.reservationid}
                                            {table.seatedReservation.customername ? ` (${table.seatedReservation.customername})` : ""}
                                        </span>
                                    </div>
                                )}

                                {/* Upcoming Reservation Warning Strip (driven by posWarningMinutesBefore & noShowGraceMinutes) */}
                                {table.upcomingReservationWarning && (() => {
                                    const w = table.upcomingReservationWarning;
                                    const timeLabel = w.isWithinGrace
                                        ? `${w.minutesRemaining}${translations.graceleftsuffix}`
                                        : w.minutesUntil > 0
                                            ? `${translations.insuffix} ${w.minutesUntil}${translations.minutesabbr}`
                                            : translations.startingnow;
                                    return (
                                        <Tooltip
                                            title={`${w.customername || ""} (${w.guest || "-"} ${translations.guests}) · ${w.slotLabel || w.reservationtime}`}
                                            arrow
                                        >
                                            <div className="table-upcoming-res-badge">
                                                <EventSeatIcon className="upcoming-res-icon" />
                                                <span>
                                                    {translations.upcomingres } #{w.reservationid} @ {w.reservationtime} ({timeLabel})
                                                </span>
                                            </div>
                                        </Tooltip>
                                    );
                                })()}

                                {/* Table Totals Summary Bar & Action Buttons */}
                                <div className="card-stats-row">
                                    <div className="stat-box">
                                        <span className="stat-box-val highlight">{formatMoney(table.totalAmount)}</span>
                                    </div>

                                    {hasOrders ? (
                                        <div className="table-card-actions">
                                            {table.orders.map((order) => {
                                                const orderTimestamp = getOrderStartTime(order);
                                                const orderElapsed = orderTimestamp ? Math.max(0, Math.floor((nowMs - orderTimestamp) / 1000)) : 0;
                                                const orderDetailed = formatDetailedRunningTime(orderElapsed, orderTimestamp);

                                                return (
                                                    <div key={order._id} className="order-action-item">
                                                        <Tooltip
                                                            title={`${translations.orderno} ${order.orderno} • ${translations.runningtime}: ${orderDetailed}`}
                                                            arrow
                                                        >
                                                            <span
                                                                className="order-number-tag"
                                                                onClick={() => navigate(`/Home/OrderDetail/${order._id}`)}
                                                            >
                                                                #{order.orderno}
                                                            </span>
                                                        </Tooltip>
                                                        <Tooltip title={`${translations.viewreceipt} #${order.orderno}`} arrow>
                                                            <button
                                                                type="button"
                                                                className="table-action-icon-btn view"
                                                                onClick={() => handlePreviewReceipt(order, table)}
                                                                aria-label={translations.viewreceipt}
                                                            >
                                                                <VisibilityIcon />
                                                            </button>
                                                        </Tooltip>
                                                        <Tooltip title={`${translations.printreceipt} #${order.orderno}`} arrow>
                                                            <button
                                                                type="button"
                                                                className="table-action-icon-btn print"
                                                                onClick={() => handlePrintOrder(order, table)}
                                                                disabled={printingOrderId === order._id}
                                                                aria-label={translations.printreceipt}
                                                            >
                                                                <PrintIcon />
                                                            </button>
                                                        </Tooltip>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <span className="table-available-hint">
                                            {translations.available}
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </>
    );
};

export default TableOrdersList;