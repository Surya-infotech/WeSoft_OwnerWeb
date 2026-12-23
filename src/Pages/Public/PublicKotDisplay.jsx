import EventNoteIcon from "@mui/icons-material/EventNote";
import PersonIcon from "@mui/icons-material/Person";
import TableBarIcon from "@mui/icons-material/TableBar";
import BadgeIcon from "@mui/icons-material/Badge";
import BluetoothIcon from "@mui/icons-material/Bluetooth";
import PrintIcon from "@mui/icons-material/Print";
import VolumeUpIcon from "@mui/icons-material/VolumeUp";
import VolumeOffIcon from "@mui/icons-material/VolumeOff";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import WhatshotIcon from "@mui/icons-material/Whatshot";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import UndoIcon from "@mui/icons-material/Undo";
import TimerIcon from "@mui/icons-material/Timer";
import HistoryIcon from "@mui/icons-material/History";
import CancelIcon from "@mui/icons-material/Cancel";
import CloseIcon from "@mui/icons-material/Close";
import CheckBoxOutlinedIcon from "@mui/icons-material/CheckBoxOutlined";
import CheckBoxOutlineBlankIcon from "@mui/icons-material/CheckBoxOutlineBlank";
import FilterListIcon from "@mui/icons-material/FilterList";
import CircularProgress from "@mui/material/CircularProgress";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import LanguageDropdown from "../../Components/General/LanguageDropdown";
import { formatOrderItemQtyLabel } from "../../utils/scaleBarcodeParser";
import BranchInactiveView from "../../Components/Public/BranchInactiveView";
import { useLanguage } from "../../Context/useLanguage";
import {
    connectBluetoothPrinter,
    disconnectBluetoothPrinter,
    getPreviousBluetoothDevices,
    isBluetoothSupported,
    playKitchenChime,
    printKotTicket,
    printTestSlip,
    DEFAULT_KOT_PRINT_SETTINGS,
} from "../../utils/bluetoothPrinter";
import {
    getNextKotStatus,
    getPrevKotStatus,
    getKotElapsedSeconds,
    formatElapsedTimer,
    getTimerUrgencyClass,
} from "../../utils/kdsHelpers";
import "../../Scss/Home/Kot/kotorder.scss";
import "../../Scss/Public/public-kot-display.scss";
import { formatDealItemsSummary } from "../../utils/dealItemFormatter";

/** Workflow order for columns (matches KOT status strings from the API). */
const STATUS_KEYS = ["Open", "Confirmed", "Running", "Ready to Serve"];

const PUBLIC_KOT_REFRESH_SEC = 10;

/** Generate unique card identifier */
const cardKey = (kot) =>
    kot._id ? String(kot._id) : `${kot.orderNo ?? ""}-${kot.kotNo ?? ""}-${kot.kotGeneratedAt ?? ""}`;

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

/**
 * Interactive 2-Way KDS board with bump pipeline, elapsed timers, item checklist, and Bluetooth thermal printing.
 */
const PublicKotDisplay = () => {
    const { ownerId, branchId, stationId } = useParams();
    const [searchParams] = useSearchParams();
    const urlStationId = stationId || searchParams.get("stationId") || "";

    const { translations, isRtl } = useLanguage();
    const t = useMemo(() => translations || {}, [translations]);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [allKots, setAllKots] = useState([]);
    const [stations, setStations] = useState([]);
    const [selectedStationId, setSelectedStationId] = useState(urlStationId || "All");
    const [errorMessage, setErrorMessage] = useState("");
    const [isBranchInactive, setIsBranchInactive] = useState(false);
    const [branchTitle, setBranchTitle] = useState("");
    const [secondsUntilRefresh, setSecondsUntilRefresh] = useState(PUBLIC_KOT_REFRESH_SEC);

    useEffect(() => {
        if (urlStationId) {
            setSelectedStationId(urlStationId);
        }
    }, [urlStationId]);

    // KDS Interactive States
    const [nowMs, setNowMs] = useState(Date.now());
    const [bumpingKotKey, setBumpingKotKey] = useState(null);
    const [checkedItems, setCheckedItems] = useState({});
    const [selectedOrderType, setSelectedOrderType] = useState("All");

    // Recall Modal States
    const [showRecallModal, setShowRecallModal] = useState(false);
    const [recentCompletedKots, setRecentCompletedKots] = useState([]);
    const [loadingCompleted, setLoadingCompleted] = useState(false);
    const [restoringKotKey, setRestoringKotKey] = useState(null);

    // Cancelled Modal States
    const [showCancelledModal, setShowCancelledModal] = useState(false);
    const [recentCancelledKots, setRecentCancelledKots] = useState([]);
    const [loadingCancelled, setLoadingCancelled] = useState(false);

    const renderDietIcon = (item) => {
        const dietKind = getItemDietKind(item);
        if (!dietKind) return null;

        const isVeg = dietKind === "veg";

        return (
            <span
                className={`item-diet-icon item-diet-icon--${dietKind}`}
                aria-label={isVeg ? t.veg : t.nonveg}
                title={isVeg ? t.veg : t.nonveg}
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

    // Bluetooth Printer State - Persisted across page refreshes
    const [bluetoothDevice, setBluetoothDevice] = useState(null);
    const [printerSession, setPrinterSession] = useState(null);
    const [savedPrinterName, setSavedPrinterName] = useState(() => {
        return localStorage.getItem("savoryops_bt_printer_name") || "";
    });
    const [printerName, setPrinterName] = useState(() => {
        return localStorage.getItem("savoryops_bt_printer_name") || "";
    });
    const [isConnecting, setIsConnecting] = useState(() => {
        return localStorage.getItem("savoryops_bt_printer_autoconnect") === "true";
    });
    const [printerMessage, setPrinterMessage] = useState("");
    const [autoPrintEnabled, setAutoPrintEnabled] = useState(true);
    const [soundAlertEnabled, setSoundAlertEnabled] = useState(true);
    const [printingKotKey, setPrintingKotKey] = useState(null);

    // Dynamic Refs to avoid stale closures in intervals & asynchronous callbacks
    const printerSessionRef = useRef(null);
    const autoPrintEnabledRef = useRef(true);
    const soundAlertEnabledRef = useRef(true);
    const branchTitleRef = useRef("");
    const kotPrintSettingsRef = useRef(DEFAULT_KOT_PRINT_SETTINGS);
    const seenKotKeysRef = useRef(new Set());
    const isInitialFetchRef = useRef(true);
    const isProcessingQueueRef = useRef(false);
    const printQueueRef = useRef([]);

    const secondsUntilRefreshRef = useRef(PUBLIC_KOT_REFRESH_SEC);
    const fetchAllKotDetailsRef = useRef(null);

    // Synchronized 1-second interval for live elapsed timers
    useEffect(() => {
        const timerId = setInterval(() => {
            setNowMs(Date.now());
        }, 1000);
        return () => clearInterval(timerId);
    }, []);

    // Keep refs in sync with state
    useEffect(() => {
        printerSessionRef.current = printerSession;
    }, [printerSession]);

    useEffect(() => {
        if (ownerId && branchId) {
            fetch(`${adminPanelBackendPath}/Owner/Main/PublicPosGetBranchSetting/${ownerId}/${branchId}`, {
                method: "GET",
                headers: {
                    "Content-Type": "application/json",
                },
            })
                .then((res) => res.json())
                .then((data) => {
                    if (data?.branchSetting?.kotPrintSetting) {
                        const setting = { ...DEFAULT_KOT_PRINT_SETTINGS, ...data.branchSetting.kotPrintSetting };
                        kotPrintSettingsRef.current = setting;
                    }
                })
                .catch((err) => {
                    console.warn("Could not fetch branch KOT print setting:", err);
                });
        }
    }, [branchId, ownerId, adminPanelBackendPath]);

    useEffect(() => {
        autoPrintEnabledRef.current = autoPrintEnabled;
    }, [autoPrintEnabled]);

    useEffect(() => {
        soundAlertEnabledRef.current = soundAlertEnabled;
    }, [soundAlertEnabled]);

    useEffect(() => {
        branchTitleRef.current = branchTitle;
    }, [branchTitle]);

    const statusColumns = useMemo(
        () => [
            { key: "Open", label: t.open },
            { key: "Confirmed", label: t.confirmed },
            { key: "Running", label: t.running },
            { key: "Ready to Serve", label: t.readytoserve },
        ],
        [t.open, t.confirmed, t.running, t.readytoserve],
    );

    const orderTypeTranslations = useMemo(() => ({
        Delivery: t.delivery,
        Pickup: t.pickup,
        Takeaway: t.takeaway,
        "Dine-in": t.dinein,
        "Quick Order": t.quickorder,
    }), [t.delivery, t.pickup, t.takeaway, t.dinein, t.quickorder]);

    // Compute order type counts for filter pills (active KOTs only)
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
            const selectedStation = stations.find(
                (s) => String(s._id) === String(selectedStationId) || String(s.stationid) === String(selectedStationId)
            );
            if (selectedStation) {
                result = result.filter(
                    (k) =>
                        String(k.kotStationId) === String(selectedStation.stationid) ||
                        String(k.kotStation_id) === String(selectedStation._id) ||
                        String(k.kotStationId) === String(selectedStation._id)
                );
            } else {
                result = result.filter((k) => String(k.kotStationId) === String(selectedStationId));
            }
        }
        if (selectedOrderType !== "All") {
            result = result.filter((k) => (k.ordertype || "") === selectedOrderType);
        }
        return result;
    }, [allKots, selectedStationId, selectedOrderType, stations]);

    const groupedByStatus = useMemo(() => {
        const buckets = {};
        for (const k of STATUS_KEYS) buckets[k] = [];
        const other = [];

        for (const kot of filteredKots) {
            const isCancelled = kot.kotStatus === "Cancelled" || kot.orderstatus === "Cancelled" || kot.orderStatus === "Cancelled";
            if (isCancelled) continue;
            const s = kot.kotStatus || "";
            if (buckets[s]) buckets[s].push(kot);
            else if (s !== "Completed" && s !== "Cancelled") other.push(kot);
        }
        return { buckets, other };
    }, [filteredKots]);

    /**
     * Auto-reconnect to a saved printer on page reload
     */
    const attemptReconnect = useCallback(async () => {
        const shouldAutoConnect = localStorage.getItem("savoryops_bt_printer_autoconnect") === "true";
        const savedName = localStorage.getItem("savoryops_bt_printer_name");
        const savedId = localStorage.getItem("savoryops_bt_printer_id");

        if (isBranchInactive || !shouldAutoConnect || !isBluetoothSupported()) {
            setIsConnecting(false);
            return null;
        }

        try {
            const prevDevices = await getPreviousBluetoothDevices();
            if (!prevDevices || prevDevices.length === 0) {
                setIsConnecting(false);
                return null;
            }

            const matched =
                prevDevices.find((d) => d.id === savedId) ||
                prevDevices.find((d) => d.name === savedName) ||
                prevDevices[0];

            if (!matched) {
                setIsConnecting(false);
                return null;
            }

            setIsConnecting(true);
            setPrinterMessage(`${t.connectingtoprinter} ${matched.name || savedName}...`);

            await new Promise((r) => setTimeout(r, 500));

            const session = await connectBluetoothPrinter(matched);

            setBluetoothDevice(session.device);
            setPrinterSession(session);
            printerSessionRef.current = session;
            setPrinterName(session.name);
            setSavedPrinterName(session.name);
            setIsConnecting(false);

            const modeDesc = session.printerType === "CAT_PRINTER" ? " (Mini Thermal)" : " (ESC/POS)";
            setPrinterMessage(`${t.printerconnected}: ${session.name}${modeDesc}`);

            session.device.addEventListener("gattserverdisconnected", () => {
                setPrinterSession(null);
                printerSessionRef.current = null;
                setPrinterMessage(t.bluetoothprinterdisconnected);
                setTimeout(() => setPrinterMessage(""), 3500);
            });

            setTimeout(() => setPrinterMessage(""), 3500);
            return session;
        } catch (err) {
            console.warn("Auto-reconnect attempt:", err);
            setIsConnecting(false);
            if (savedName) {
                setPrinterMessage(t.printersavedclicktoconnect);
            }
            return null;
        }
    }, [isBranchInactive, t.printerconnected]);

    /**
     * Sequential print queue processor
     */
    const processPrintQueue = useCallback(async () => {
        if (isProcessingQueueRef.current) return;
        if (printQueueRef.current.length === 0) return;

        isProcessingQueueRef.current = true;
        while (printQueueRef.current.length > 0) {
            const item = printQueueRef.current.shift();
            let session = printerSessionRef.current;

            if (!session?.txCharacteristic && localStorage.getItem("savoryops_bt_printer_autoconnect") === "true") {
                session = await attemptReconnect();
            }

            if (!session?.txCharacteristic) {
                setPrinterMessage(t.bluetoothprinternotconnected);
                break;
            }

            try {
                setPrinterMessage(`${t.printingkot} #${item.kot.kotNo || "-"}...`);
                await printKotTicket(session, item.kot, branchTitleRef.current, kotPrintSettingsRef.current);
                setPrinterMessage(`${t.printedkotsuccessfully} #${item.kot.kotNo || "-"}.`);
            } catch (err) {
                console.error("Print error:", err);
                setPrinterMessage(`${t.printfailedforkot} #${item.kot.kotNo || "-"}: ${err.message}`);
                break;
            }
        }
        isProcessingQueueRef.current = false;
        setTimeout(() => setPrinterMessage(""), 4000);
    }, [attemptReconnect]);

    const enqueueKotPrint = useCallback(
        (kot, isAuto = false) => {
            printQueueRef.current.push({ kot, isAuto });
            void processPrintQueue();
        },
        [processPrintQueue],
    );

    const fetchAllKotDetails = useCallback(async () => {
        if (!ownerId || !branchId || !stationId) return;
        setErrorMessage("");
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Home/PublicKotDisplay/${ownerId}/${branchId}/${stationId}`,
                { method: "GET", headers: { "Content-Type": "application/json" } },
            );
            const result = await response.json();

            if (response.status === 403 || result?.branchInactive) {
                setIsBranchInactive(true);
                const bName = result?.branchname || result?.branchName || "";
                if (bName) {
                    setBranchTitle(bName);
                }
                setErrorMessage(result?.message || t.branchinactive);
                setAllKots([]);
                return;
            }

            if (response.status === 400 || response.status === 404) {
                setIsBranchInactive(true);
                const bName = result?.branchname || result?.branchName || "";
                if (bName) {
                    setBranchTitle(bName);
                }
                setErrorMessage(result?.message || t.stationnotfoundorinactive);
                setAllKots([]);
                return;
            }

            setIsBranchInactive(false);

            if (response.ok) {
                const kotData = result.kotDetails;
                const list = Array.isArray(kotData) ? kotData : [];
                setAllKots(list);
                if (Array.isArray(result.stations)) {
                    setStations(result.stations);
                }
                const bName = result?.branchname || result?.branchName || (list.length > 0 ? list[0].branchname : "");
                if (bName) {
                    setBranchTitle(bName);
                }

                if (result.branchSetting?.kotPrintSetting) {
                    const setting = { ...DEFAULT_KOT_PRINT_SETTINGS, ...result.branchSetting.kotPrintSetting };
                    kotPrintSettingsRef.current = setting;
                } else if (result.kotPrintSetting) {
                    const setting = { ...DEFAULT_KOT_PRINT_SETTINGS, ...result.kotPrintSetting };
                    kotPrintSettingsRef.current = setting;
                }

                // Detect new incoming KOTs
                if (isInitialFetchRef.current) {
                    const initialSeen = new Set();
                    list.forEach((kot) => initialSeen.add(cardKey(kot)));
                    seenKotKeysRef.current = initialSeen;
                    isInitialFetchRef.current = false;
                } else {
                    const newKots = [];
                    list.forEach((kot) => {
                        const key = cardKey(kot);
                        if (!seenKotKeysRef.current.has(key)) {
                            seenKotKeysRef.current.add(key);
                            newKots.push(kot);
                        }
                    });

                    if (newKots.length > 0) {
                        if (soundAlertEnabledRef.current) {
                            playKitchenChime();
                        }

                        if (autoPrintEnabledRef.current && (printerSessionRef.current?.txCharacteristic || localStorage.getItem("savoryops_bt_printer_autoconnect") === "true")) {
                            newKots.forEach((kot) => enqueueKotPrint(kot, true));
                        } else if (!printerSessionRef.current?.txCharacteristic) {
                            const newNos = newKots.map((k) => `#${k.kotNo}`).join(", ");
                            setPrinterMessage(`${t.newkotreceived} (${newNos}). ${t.connectprintertoautoprint}`);
                            setTimeout(() => setPrinterMessage(""), 5000);
                        }
                    }
                }
            } else {
                const msg =
                    result.message === "Owner not found"
                        ? t.ownernotfound
                        : result.message === "Server error"
                            ? t.servererror
                            : result.message || t.servererror;
                setErrorMessage(msg);
                setAllKots([]);
            }
        } catch {
            setErrorMessage(t.servererror);
            setAllKots([]);
        }
    }, [ownerId, branchId, stationId, adminPanelBackendPath, t.servererror, t.ownernotfound, t.branchinactive, enqueueKotPrint]);

    fetchAllKotDetailsRef.current = fetchAllKotDetails;

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (t.KOT) document.title = `${t.KOT}${branchTitle ? ` — ${branchTitle}` : ""} | ${softwareName}`;
    }, [t.KOT, branchTitle, softwareName]);

    useEffect(() => {
        fetchAllKotDetails();
    }, [fetchAllKotDetails]);

    useEffect(() => {
        if (isBranchInactive) return;
        secondsUntilRefreshRef.current = PUBLIC_KOT_REFRESH_SEC;
        setSecondsUntilRefresh(PUBLIC_KOT_REFRESH_SEC);
        const id = window.setInterval(() => {
            secondsUntilRefreshRef.current -= 1;
            if (secondsUntilRefreshRef.current < 1) {
                void fetchAllKotDetailsRef.current?.();
                secondsUntilRefreshRef.current = PUBLIC_KOT_REFRESH_SEC;
            } else {
                setSecondsUntilRefresh(secondsUntilRefreshRef.current);
            }
        }, 1000);
        return () => window.clearInterval(id);
    }, [isBranchInactive]);

    // Auto-reconnect on refresh + fallback to first user tap
    useEffect(() => {
        let isMounted = true;
        const initConnect = async () => {
            if (localStorage.getItem("savoryops_bt_printer_autoconnect") === "true") {
                const session = await attemptReconnect();
                if (!session && isMounted) {
                    const onUserTap = async () => {
                        window.removeEventListener("pointerdown", onUserTap);
                        if (!printerSessionRef.current?.txCharacteristic) {
                            await attemptReconnect();
                        }
                    };
                    window.addEventListener("pointerdown", onUserTap, { once: true });
                }
            }
        };

        void initConnect();

        return () => {
            isMounted = false;
        };
    }, [attemptReconnect]);

    /**
     * Interactive Tap-to-Bump KOT status handler (Optimistic UI update + 2-Way API sync)
     */
    const handleBumpKot = async (kot, direction = "next", explicitTarget = null) => {
        const kKey = cardKey(kot);
        const currentStatus = kot.kotStatus || "Open";
        const targetStatus =
            explicitTarget ||
            (direction === "next" ? getNextKotStatus(currentStatus) : getPrevKotStatus(currentStatus));

        if (!targetStatus) return;

        setBumpingKotKey(kKey);

        // Optimistic UI state update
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
                `${adminPanelBackendPath}/Owner/Home/PublicBumpKotStatus/${ownerId}/${branchId}`,
                {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        kotId: kot._id,
                        orderId: kot.orderId,
                        kotNo: kot.kotNo,
                        orderNo: kot.orderNo,
                        stationId: selectedStationId && selectedStationId !== "All" ? selectedStationId : urlStationId,
                        direction,
                        targetStatus,
                    }),
                }
            );
            const result = await response.json();
            if (!response.ok || !result.success) {
                console.error("Bump failed:", result?.message);
                void fetchAllKotDetails();
            }
        } catch (err) {
            console.error("Bump error:", err);
            void fetchAllKotDetails();
        } finally {
            setBumpingKotKey(null);
        }
    };

    /**
     * Fetch recently completed KOTs for the Recall modal
     */
    const fetchRecentCompletedKots = useCallback(async () => {
        if (!ownerId || !branchId) return;
        setLoadingCompleted(true);
        try {
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Home/PublicRecentCompletedKots/${ownerId}/${branchId}`,
                { method: "GET", headers: { "Content-Type": "application/json" } }
            );
            const data = await res.json();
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
    }, [adminPanelBackendPath, ownerId, branchId]);

    /**
     * Fetch recently cancelled KOTs for the Cancelled modal
     */
    const fetchRecentCancelledKots = useCallback(async () => {
        if (!ownerId || !branchId) return;
        setLoadingCancelled(true);
        try {
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Home/PublicRecentCancelledKots/${ownerId}/${branchId}`,
                { method: "GET", headers: { "Content-Type": "application/json" } }
            );
            const data = await res.json();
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
    }, [adminPanelBackendPath, ownerId, branchId]);

    /**
     * Restore a completed KOT back to the active board
     */
    const handleRestoreKot = async (kot) => {
        const kKey = cardKey(kot);
        setRestoringKotKey(kKey);
        try {
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Home/PublicBumpKotStatus/${ownerId}/${branchId}`,
                {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        kotId: kot._id,
                        orderId: kot.orderId,
                        kotNo: kot.kotNo,
                        orderNo: kot.orderNo,
                        stationId: selectedStationId && selectedStationId !== "All" ? selectedStationId : urlStationId,
                        targetStatus: "Ready to Serve",
                    }),
                }
            );
            if (res.ok) {
                setRecentCompletedKots((prev) => prev.filter((k) => cardKey(k) !== kKey));
                await fetchAllKotDetails();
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

    // Bluetooth Connection Handlers
    const handleConnectPrinter = async (preferSaved = false) => {
        if (!isBluetoothSupported()) {
            setPrinterMessage(t.bluetoothnotsupported);
            return;
        }

        setIsConnecting(true);
        setPrinterMessage("");

        try {
            let targetDevice = null;
            if (preferSaved) {
                const prevDevices = await getPreviousBluetoothDevices();
                const savedId = localStorage.getItem("savoryops_bt_printer_id");
                const sName = localStorage.getItem("savoryops_bt_printer_name");
                targetDevice =
                    prevDevices.find((d) => d.id === savedId) ||
                    prevDevices.find((d) => d.name === sName) ||
                    prevDevices[0];
            }

            const session = await connectBluetoothPrinter(targetDevice);
            setBluetoothDevice(session.device);
            setPrinterSession(session);
            printerSessionRef.current = session;
            setPrinterName(session.name);
            setSavedPrinterName(session.name);
            setIsConnecting(false);

            localStorage.setItem("savoryops_bt_printer_autoconnect", "true");
            if (session.device?.id) {
                localStorage.setItem("savoryops_bt_printer_id", session.device.id);
            }
            if (session.name) {
                localStorage.setItem("savoryops_bt_printer_name", session.name);
            }

            const modeDesc = session.printerType === "CAT_PRINTER" ? " (Mini Thermal)" : " (ESC/POS)";
            setPrinterMessage(`${t.printerconnected}: ${session.name}${modeDesc}`);

            session.device.addEventListener("gattserverdisconnected", () => {
                setPrinterSession(null);
                printerSessionRef.current = null;
                setPrinterMessage(t.bluetoothprinterdisconnected);
                setTimeout(() => setPrinterMessage(""), 3500);
            });

            setTimeout(() => setPrinterMessage(""), 4000);
        } catch (err) {
            console.error("Bluetooth connection error:", err);
            setIsConnecting(false);
            if (err.name !== "NotFoundError") {
                setPrinterMessage(err.message || t.failedtoconnectbluetoothprinter);
            }
        }
    };

    const handleDisconnectPrinter = () => {
        localStorage.removeItem("savoryops_bt_printer_autoconnect");
        localStorage.removeItem("savoryops_bt_printer_id");
        localStorage.removeItem("savoryops_bt_printer_name");
        setSavedPrinterName("");

        if (bluetoothDevice) {
            disconnectBluetoothPrinter(bluetoothDevice);
        }
        setBluetoothDevice(null);
        setPrinterSession(null);
        printerSessionRef.current = null;
        setPrinterName("");
        setIsConnecting(false);
        setPrinterMessage(t.printerdisconnected);
        setTimeout(() => setPrinterMessage(""), 3000);
    };

    const handleTestPrint = async () => {
        let session = printerSessionRef.current;
        if (!session?.txCharacteristic) {
            session = await attemptReconnect();
        }
        if (!session?.txCharacteristic) {
            setPrinterMessage(t.printerisnotconnected);
            return;
        }
        try {
            setPrinterMessage(t.printingtestslip);
            await printTestSlip(session, branchTitleRef.current || "SavoryOps");
            setPrinterMessage(t.testprintsent);
            setTimeout(() => setPrinterMessage(""), 3500);
        } catch (err) {
            console.error("Test print error:", err);
            setPrinterMessage(`${t.testprintfailed}: ${err.message}`);
        }
    };

    const handleManualPrintKot = async (kot) => {
        const key = cardKey(kot);
        let session = printerSessionRef.current;
        if (!session?.txCharacteristic) {
            session = await attemptReconnect();
        }
        if (!session?.txCharacteristic) {
            setPrinterMessage(t.pleaseconnectbluetoothprinter);
            setTimeout(() => setPrinterMessage(""), 3500);
            return;
        }
        setPrintingKotKey(key);
        enqueueKotPrint(kot, false);
        setTimeout(() => setPrintingKotKey(null), 2500);
    };

    /** CSS suffix for `.public-kot-column--*` */
    const columnStatusClassSuffix = (statusKey) =>
        statusKey.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");

    const renderKotCard = (order) => {
        const cKey = cardKey(order);
        const elapsedSecs = getKotElapsedSeconds(order, nowMs);
        const currentStatus = order.kotStatus || "Open";
        const urgencyClass = getTimerUrgencyClass(elapsedSecs, currentStatus);
        const isBumping = bumpingKotKey === cKey;

        return (
            <div className="order-card kds-interactive-card" key={cKey}>
                {/* Header with KOT #, Urgency Timer, and Order Type */}
                <div className="order-header">
                    <div className="order-header-top">
                        <span className="order-no">
                            {t.KOT} #{order.kotNo}
                        </span>
                        <div className="status-badges">
                            {order.ordertype ? (
                                <span className={`order-type-badge ${order.ordertype.replace(/\s+/g, "-").toLowerCase()}`}>
                                    {orderTypeTranslations[order.ordertype] || order.ordertype}
                                </span>
                            ) : null}
                        </div>
                    </div>
                    <div className="order-header-bottom">
                        <span className="order-sub-no">
                            {t.Order} #{order.orderNo}
                        </span>
                        <span
                            className={`kds-timer-badge ${urgencyClass}`}
                            title={`${t.elapsedtime}: ${formatElapsedTimer(elapsedSecs)}`}
                        >
                            <TimerIcon className="kds-timer-icon" />
                            <span className="kds-timer-text">{formatElapsedTimer(elapsedSecs)}</span>
                            {elapsedSecs >= 1200 && currentStatus !== "Cancelled" && (
                                <span className="kds-delayed-flag">{t.delayed}</span>
                            )}
                        </span>
                    </div>
                </div>

                {/* Customer, Waiter, and Table details */}
                <div className="order-details-info">
                    {order.customername ? (
                        <span>
                            <PersonIcon /> {order.customername}
                        </span>
                    ) : null}
                    {order.employeename ? (
                        <span>
                            <BadgeIcon /> {order.employeename}
                        </span>
                    ) : null}
                    {order.kotGeneratedAtFormatted ? (
                        <span>
                            <EventNoteIcon />{" "}
                            {order.kotGeneratedAtFormatted}
                        </span>
                    ) : null}
                    {(order.areatabledetails?.length > 0 || (order.tableNo || order.areaname)) ? (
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
                    ) : null}
                </div>

                {/* Interactive Item Checklist (Tap to Strike-through) */}
                <div className="order-items">
                    <div className="total-info">
                        <span>
                            {order.kotItems?.length || 0} {t.Item}
                        </span>
                        <span>
                            {order.kotItems?.reduce((acc, item) => acc + (item.qty || 0), 0)} {t.qty}
                        </span>
                    </div>
                    <ul className="kds-items-checklist">
                        {order.kotItems && Array.isArray(order.kotItems)
                            ? order.kotItems.map((item, index) => {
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
                                        title={isCancelled ? t.cancelled : t.taptomarkprepared}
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
                                                        {t.cancelled}
                                                    </span>
                                                )}
                                            </div>
                                            {item.bundleItems && Array.isArray(item.bundleItems) && item.bundleItems.length > 0 && (
                                                <div className="kds-item-instruction">
                                                    <strong>{t.includes}:</strong> {formatDealItemsSummary(item.bundleItems, item.bundletype, t)}
                                                </div>
                                            )}
                                            {isCancelled && item.cancelreason && (
                                                <div className="kds-item-cancel-reason">
                                                    <strong>{t.cancelreason}:</strong> {item.cancelreason}
                                                </div>
                                            )}
                                            {item.addons && item.addons.length > 0 ? (
                                                <div className="item-addons">
                                                    <strong>{t.AddOns}:</strong>
                                                    <ul>
                                                        {item.addons.map((addon, addonIndex) => (
                                                            <li key={addonIndex}>
                                                                {addon.addonname || addon}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            ) : null}
                                            {item.specialInstructions ? (
                                                <div className="item-instructions">
                                                    <strong>{t.specialinstructions}:</strong> {item.specialInstructions}
                                                </div>
                                            ) : null}
                                        </div>
                                    </li>
                                );
                            })
                            : null}
                    </ul>
                </div>

                {/* 2-Way Interactive Bump & Print Action Bar */}
                <div className="kot-card-action-bar kds-card-action-bar">
                    <div className="kds-bump-group">
                        {/* Undo / Step back button (visible when status > Open) */}
                        {currentStatus !== "Open" ? (
                            <button
                                type="button"
                                className="kds-btn-undo"
                                onClick={() => handleBumpKot(order, "prev")}
                                disabled={isBumping}
                                title={t.undo}
                            >
                                <UndoIcon />
                            </button>
                        ) : null}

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
                                    <span>{t.startprep}</span>
                                </>
                            ) : currentStatus === "Confirmed" ? (
                                <>
                                    <WhatshotIcon />
                                    <span>{t.cooking}</span>
                                </>
                            ) : currentStatus === "Running" ? (
                                <>
                                    <CheckCircleIcon />
                                    <span>{t.markready}</span>
                                </>
                            ) : (
                                <>
                                    <DoneAllIcon />
                                    <span>{t.completeandclear}</span>
                                </>
                            )}
                        </button>
                    </div>

                    {/* Manual KOT Print Action */}
                    <button
                        type="button"
                        className={`kot-card-print-btn ${printingKotKey === cKey ? "kot-card-print-btn--printing" : ""}`}
                        onClick={() => handleManualPrintKot(order)}
                        disabled={printingKotKey === cKey}
                        title={t.printkot}
                    >
                        <PrintIcon />
                        <span>
                            {printingKotKey === cKey ? t.printing : t.printkot}
                        </span>
                    </button>
                </div>
            </div>
        );
    };

    const hasAnyKots = filteredKots.length > 0;
    const showEmpty = !errorMessage && !hasAnyKots;

    if (!stationId) {
        return (
            <BranchInactiveView
                branchName={branchTitle}
                type="KOT"
            />
        );
    }

    if (isBranchInactive) {
        return (
            <BranchInactiveView
                branchName={branchTitle}
                type="KOT"
                onRetry={() => {
                    setIsBranchInactive(false);
                    void fetchAllKotDetails();
                }}
            />
        );
    }

    return (
        <div
            className={`public-kot-page ${isRtl ? "rtl-mode" : ""}`}
            dir={isRtl ? "rtl" : "ltr"}
            aria-label={t.KOT}
        >
            <header className="public-kot-header">
                <div className="public-kot-header-top">
                    <h1 className="public-kot-title">
                        {t.KOT}
                        {branchTitle ? <span className="public-kot-branch"> — {branchTitle}</span> : null}
                    </h1>
                    <div className="public-kot-header-actions">
                        <span
                            className="public-kot-refresh-timer"
                            role="timer"
                            aria-live="polite"
                            aria-label={`${t.publickotrefreshin} ${secondsUntilRefresh}`}
                        >
                            <span className="public-kot-refresh-timer__label">{t.publickotrefreshin}</span>{" "}
                            <strong className="public-kot-refresh-timer__value">{secondsUntilRefresh}s</strong>
                        </span>

                        {/* Recall Recently Completed Modal Trigger */}
                        <button
                            type="button"
                            className="kds-recall-btn"
                            onClick={() => {
                                setShowRecallModal(true);
                                void fetchRecentCompletedKots();
                            }}
                            title={t.recentlycompleted}
                        >
                            <HistoryIcon />
                            <span>{t.recall}</span>
                        </button>

                        {/* Cancelled Modal Trigger */}
                        <button
                            type="button"
                            className="kds-recall-btn kds-cancelled-btn"
                            onClick={() => {
                                setShowCancelledModal(true);
                                void fetchRecentCancelledKots();
                            }}
                            title={t.cancelledkots}
                        >
                            <CancelIcon />
                            <span>{t.cancelledkots}</span>
                        </button>

                        <LanguageDropdown />
                    </div>
                </div>

                {/* Bluetooth Thermal Printer Toolbar */}
                <div className="public-kot-printer-bar" role="toolbar" aria-label={t.bluetoothprintercontrols}>
                    <div className="public-kot-printer-main-row">
                        <div className="public-kot-printer-status-group">
                            <span
                                className={`public-kot-printer-badge ${printerSession?.txCharacteristic
                                    ? "public-kot-printer-badge--connected"
                                    : isConnecting
                                        ? "public-kot-printer-badge--connecting"
                                        : savedPrinterName
                                            ? "public-kot-printer-badge--connected"
                                            : ""
                                    }`}
                            >
                                <span
                                    className={`bt-pulse-dot ${printerSession?.txCharacteristic
                                        ? "bt-pulse-dot--connected"
                                        : isConnecting
                                            ? "bt-pulse-dot--connecting"
                                            : savedPrinterName
                                                ? "bt-pulse-dot--connected"
                                                : ""
                                        }`}
                                />
                                <span>
                                    {printerSession?.txCharacteristic
                                        ? `${t.printerconnected}: ${printerName}`
                                        : isConnecting
                                            ? `${t.connecting} ${printerName || savedPrinterName}...`
                                            : savedPrinterName
                                                ? `${t.printersaved}: ${savedPrinterName}`
                                                : t.printerdisconnected}
                                </span>
                            </span>
                        </div>

                        <div className="public-kot-printer-actions">
                            {!printerSession?.txCharacteristic && !savedPrinterName ? (
                                <button
                                    type="button"
                                    className="bt-btn bt-btn--connect"
                                    onClick={() => handleConnectPrinter(false)}
                                    disabled={isConnecting}
                                >
                                    {isConnecting ? (
                                        <CircularProgress size={14} color="inherit" />
                                    ) : (
                                        <BluetoothIcon />
                                    )}
                                    <span>{t.connectbluetoothprinter}</span>
                                </button>
                            ) : !printerSession?.txCharacteristic && savedPrinterName ? (
                                <>
                                    <button
                                        type="button"
                                        className="bt-btn bt-btn--connect"
                                        onClick={() => handleConnectPrinter(true)}
                                        disabled={isConnecting}
                                    >
                                        {isConnecting ? (
                                            <CircularProgress size={14} color="inherit" />
                                        ) : (
                                            <BluetoothIcon />
                                        )}
                                        <span>{t.reconnect}: {savedPrinterName}</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="bt-btn bt-btn--test"
                                        onClick={() => handleConnectPrinter(false)}
                                        disabled={isConnecting}
                                        title={t.changeprinter}
                                    >
                                        <span>{t.changeprinter}</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="bt-btn bt-btn--disconnect"
                                        onClick={handleDisconnectPrinter}
                                    >
                                        <span>{t.disconnect}</span>
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button
                                        type="button"
                                        className="bt-btn bt-btn--test"
                                        onClick={handleTestPrint}
                                        title={t.testprint}
                                    >
                                        <PrintIcon />
                                        <span>{t.testprint}</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="bt-btn bt-btn--disconnect"
                                        onClick={handleDisconnectPrinter}
                                    >
                                        <span>{t.disconnect}</span>
                                    </button>
                                </>
                            )}

                            <button
                                type="button"
                                className={`bt-btn bt-btn--toggle ${autoPrintEnabled ? "active" : ""}`}
                                onClick={() => setAutoPrintEnabled((prev) => !prev)}
                                title={t.autoprint}
                            >
                                <PrintIcon />
                                <span>
                                    {t.autoprint}: {autoPrintEnabled ? t.on : t.off}
                                </span>
                            </button>

                            <button
                                type="button"
                                className={`bt-btn bt-btn--toggle ${soundAlertEnabled ? "active" : ""}`}
                                onClick={() => setSoundAlertEnabled((prev) => !prev)}
                                title={t.soundalert}
                            >
                                {soundAlertEnabled ? <VolumeUpIcon /> : <VolumeOffIcon />}
                                <span>
                                    {t.soundalert}: {soundAlertEnabled ? t.on : t.off}
                                </span>
                            </button>
                        </div>
                    </div>

                    {printerMessage ? (
                        <div className="public-kot-printer-message" role="status">
                            {printerMessage}
                        </div>
                    ) : null}
                </div>

                {!isBluetoothSupported() ? (
                    <div className="public-kot-browser-alert" role="note">
                        <strong>{t.note}:</strong> {t.webbluetoothrequirement}
                    </div>
                ) : null}

                {/* Unified Toolbar Row: Order Type Filters (Left) & KOT Station Name (Right) */}
                <div className="public-kot-toolbar-row">
                    {/* Station Filter Bar (Dine-in, Takeaway, Delivery, etc.) */}
                    <div className="kds-filter-bar" role="tablist" aria-label={t.ordertypefilters}>
                        <div className="kds-filter-scroll">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={selectedOrderType === "All"}
                                className={`kds-filter-chip ${selectedOrderType === "All" ? "kds-filter-chip--active" : ""}`}
                                onClick={() => setSelectedOrderType("All")}
                            >
                                <FilterListIcon className="chip-icon" />
                                <span>{t.filterall}</span>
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

                    {/* Dedicated Kitchen Station Tag (Right Side) */}
                    {(() => {
                        const currentStation = stations.find(
                            (s) => String(s._id) === String(stationId) || String(s.stationid) === String(stationId)
                        );
                        if (!currentStation) return null;
                        const count = filteredKots.length;
                        return (
                            <div className="kds-station-tabs-bar">
                                <div
                                    className="kds-station-chip kds-station-chip--active kds-station-chip--readonly"
                                    style={{
                                        borderColor: currentStation.color || "#10b981",
                                        backgroundColor: currentStation.color ? `${currentStation.color}18` : "#ecfdf5",
                                    }}
                                >
                                    <span className="station-dot" style={{ backgroundColor: currentStation.color || "#10b981" }} />
                                    <span className="station-chip-title">{currentStation.stationname}</span>
                                    {currentStation.stationcode && <span className="station-chip-code">[{currentStation.stationcode}]</span>}
                                    <span className="station-chip-count">({count})</span>
                                </div>
                            </div>
                        );
                    })()}
                </div>
            </header>

            {errorMessage ? (
                <p className="public-kot-error" role="alert">
                    {errorMessage}
                </p>
            ) : null}

            {!errorMessage && hasAnyKots ? (
                <div className="public-kot-board" role="region" aria-label={t.KOT}>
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
                                        <p className="public-kot-column-empty">{t.nodatafound}</p>
                                    )}
                                </div>
                            </section>
                        );
                    })}
                    {groupedByStatus.other.length > 0 ? (
                        <section
                            className="public-kot-column public-kot-column--other"
                            aria-label={t.publickotother}
                        >
                            <h2 className="public-kot-column-title">
                                {t.publickotother}
                                <span className="public-kot-column-count"> ({groupedByStatus.other.length})</span>
                            </h2>
                            <div className="public-kot-column-scroll">
                                <div className="order-card-container public-kot-column-cards">
                                    {groupedByStatus.other.map((kot) => renderKotCard(kot))}
                                </div>
                            </div>
                        </section>
                    ) : null}
                </div>
            ) : null}

            {showEmpty ? <p className="public-kot-empty">{t.kotdetailsnotfound}</p> : null}

            {/* Recall Modal for Recently Completed KOTs */}
            {showRecallModal && (
                <div className="kds-modal-overlay" onClick={() => setShowRecallModal(false)}>
                    <div className="kds-modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="kds-modal-header">
                            <div className="modal-title-wrap">
                                <HistoryIcon className="modal-title-icon" />
                                <h3>{t.recentlycompleted}</h3>
                            </div>
                            <button
                                type="button"
                                className="modal-close-btn"
                                onClick={() => setShowRecallModal(false)}
                                aria-label={t.close}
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
                                <p className="kds-modal-empty">{t.norecentkots}</p>
                            ) : (
                                <div className="kds-recall-list">
                                    {recentCompletedKots.map((kot) => (
                                        <div className="kds-recall-item" key={cardKey(kot)}>
                                            <div className="kds-recall-item-header">
                                                <div className="kds-recall-item-title-group">
                                                    <strong className="kds-recall-kot-no">{t.KOT} #{kot.kotNo}</strong>
                                                    <span className="kds-recall-order-no">{t.Order} #{kot.orderNo}</span>
                                                    {kot.ordertype ? (
                                                        <span className={`order-type-badge ${kot.ordertype.replace(/\s+/g, "-").toLowerCase()}`}>
                                                            {orderTypeTranslations[kot.ordertype] || kot.ordertype}
                                                        </span>
                                                    ) : null}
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
                                                    <span>{t.restorekot}</span>
                                                </button>
                                            </div>
                                            <div className="kds-recall-item-meta">
                                                {kot.customername && (
                                                    <span className="kds-recall-meta-item">
                                                        <PersonIcon className="meta-icon" /> {kot.customername}
                                                    </span>
                                                )}
                                                {kot.kotItems && (
                                                    <span className="kds-recall-meta-item">
                                                        <EventNoteIcon className="meta-icon" /> {kot.kotItems.length} {t.Item}
                                                    </span>
                                                )}
                                                {kot.kotGeneratedAtFormatted && (
                                                    <span className="kds-recall-meta-item time">
                                                        <TimerIcon className="meta-icon" /> {kot.kotGeneratedAtFormatted}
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
                                <CancelIcon className="modal-title-icon modal-title-icon--cancelled" />
                                <h3>{t.cancelledkots}</h3>
                            </div>
                            <button
                                type="button"
                                className="modal-close-btn"
                                onClick={() => setShowCancelledModal(false)}
                                aria-label={t.close}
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
                                <p className="kds-modal-empty">{t.nocancelledkots}</p>
                            ) : (
                                <div className="kds-recall-list">
                                    {recentCancelledKots.map((kot) => {
                                        const elapsedSecs = getKotElapsedSeconds(kot, nowMs);
                                        return (
                                            <div className="cancelled-order-card" key={cardKey(kot)}>
                                                <div className="order-header">
                                                    <div className="order-header-top">
                                                        <span className="order-no">{t.KOT} #{kot.kotNo}</span>
                                                        <div className="status-badges">
                                                            {kot.ordertype && (
                                                                <span className={`order-type-badge ${kot.ordertype.replace(/\s+/g, '-').toLowerCase()}`}>
                                                                    {orderTypeTranslations[kot.ordertype] || kot.ordertype}
                                                                </span>
                                                            )}
                                                            <span className="status-badge cancelled">
                                                                {t.cancelled}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className="order-header-bottom">
                                                        <span className="order-sub-no">{t.Order} #{kot.orderNo}</span>
                                                        <span
                                                            className="kds-timer-badge urgency-cancelled"
                                                            title={`${t.elapsedtime}: ${formatElapsedTimer(elapsedSecs)}`}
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
                                                                    <span><strong>{t.cancelledat}:</strong> {kot.cancelledAtFormatted}</span>
                                                                </div>
                                                            )}
                                                            {kot.cancelledby && (
                                                                <div className="cancellation-meta-item">
                                                                    <BadgeIcon />
                                                                    <span><strong>{t.cancelledby}:</strong> {kot.cancelledby}</span>
                                                                </div>
                                                            )}
                                                            {kot.cancelreason && (
                                                                <div className="cancellation-reason-item">
                                                                    <strong>{t.cancelreason}:</strong>
                                                                    <span className="cancellation-reason-text">{kot.cancelreason}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>

                                                {kot.kotItems && kot.kotItems.length > 0 && (
                                                    <div className="order-items">
                                                        <div className="total-info">
                                                            <span>{kot.kotItems.length} {t.Item}{kot.kotItems.length !== 1 ? '(s)' : ''}</span>
                                                            <span>{kot.kotItems.reduce((acc, item) => acc + (item.qty || item.quantity || 0), 0)} {t.qty}{kot.kotItems.reduce((acc, item) => acc + (item.qty || item.quantity || 0), 0) !== 1 ? '(s)' : ''}</span>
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
                                                                                {t.includes}: {formatDealItemsSummary(item.bundleItems, item.bundletype, t)}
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

export default PublicKotDisplay;