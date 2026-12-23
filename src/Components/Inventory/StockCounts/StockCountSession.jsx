import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import RefreshIcon from '@mui/icons-material/Refresh';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import BlockIcon from '@mui/icons-material/Block';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import AddBoxOutlinedIcon from '@mui/icons-material/AddBoxOutlined';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import TuneIcon from '@mui/icons-material/Tune';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import { CircularProgress, IconButton, Tooltip } from '@mui/material';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import StockCountSessionSkeleton from '../../../Pages/Custom/StockCountSessionSkeleton';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import WarningModal from '../../../Pages/Custom/WarningModal';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import ExportButton from '../../../Pages/Custom/ExportButton';
import SearchInput from '../../../Pages/Custom/SearchInput';
import Dropdown from '../../Dropdown/Dropdown';
import usePermissions from '../../../Hooks/usePermissions';
import useBarcodeScannerListener from '../../../Hooks/useBarcodeScannerListener';
import {
    getScannerSoundMuted,
    normalizeBarcodeCode,
    playScanFeedbackSound,
    setScannerSoundMuted,
} from '../../../utils/barcodeUtils';
import { exportTableData } from '../../../utils/exportTableData';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import { formatStaffDateTime } from '../../../utils/staffDateTimeFormat';
import '../../../Scss/Inventory/StockCounts/stockcount.scss';
import '../../../Scss/Inventory/StockCounts/getstockcount.scss';

const matchBarcodeInSessionItem = (item, cleanCode) => {
    if (!item || !cleanCode) return null;
    if (normalizeBarcodeCode(item.barcode) === cleanCode) {
        return { matchedPack: null };
    }
    const packMatch = (item.barcodes || []).find((b) => normalizeBarcodeCode(b?.code) === cleanCode);
    if (packMatch) {
        return { matchedPack: packMatch };
    }
    const ingCode = normalizeBarcodeCode(item.ingredientcode);
    if (ingCode && ingCode.toLowerCase() === cleanCode.toLowerCase()) {
        return { matchedPack: null };
    }
    return null;
};

const buildStockVarianceExportData = (stockCount, translations = {}) => {
    const items = Array.isArray(stockCount?.items) ? stockCount.items : [];
    const expectedHidden = Boolean(stockCount?.expectedHidden);

    const headers = [
        translations.ingredient,
        translations.ingredientcode,
        translations.category,
        translations.unit,
        translations.expectedstock,
        translations.physicalcount,
        translations.varianceqty,
        translations.variancecost,
        translations.status,
        translations.notes,
    ];

    const rows = items.map((item) => {
        const expectedDisplay = expectedHidden
            ? translations.blindcount
            : (item.expectedStock ?? 0);
        const countedDisplay =
            item.lineStatus === 'COUNTED' && item.countedStock !== null && item.countedStock !== undefined
                ? item.countedStock
                : (item.lineStatus === 'SKIPPED' ? translations.skipped : '-');
        const varQtyDisplay = expectedHidden
            ? translations.blindcount
            : (item.lineStatus === 'COUNTED' ? (item.varianceQty ?? 0) : 0);
        const varCostNum = Number(item.varianceValue || 0);
        const varCostDisplay = expectedHidden
            ? translations.blindcount
            : (item.lineStatus === 'COUNTED'
                ? `${varCostNum > 0 ? '+' : varCostNum < 0 ? '-' : ''}${formatCurrencyFromDetails(Math.abs(varCostNum), stockCount)}`
                : formatCurrencyFromDetails(0, stockCount));

        return [
            item.ingredientname || '-',
            item.ingredientcode || '-',
            item.category || '-',
            item.baseunit || '-',
            expectedDisplay,
            countedDisplay,
            varQtyDisplay,
            varCostDisplay,
            item.lineStatus || 'PENDING',
            item.notes || '',
        ];
    });

    return { headers, rows };
};

const StockCountSession = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { ownerId, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { canView, canAdd, canEdit } = usePermissions();

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const [loading, setLoading] = useState(true);
    const [stockCount, setStockCount] = useState(null);
    const [serverPermissions, setServerPermissions] = useState(null);
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    // Scanner bar state
    const scanInputRef = useRef(null);
    const [scanInput, setScanInput] = useState('');
    const [scanMode, setScanMode] = useState('AUTO'); // AUTO | PROMPT
    const [soundMuted, setSoundMuted] = useState(() => getScannerSoundMuted());
    const [scanFeedback, setScanFeedback] = useState(null);
    const [justScannedId, setJustScannedId] = useState(null);
    const [scanningRequest, setScanningRequest] = useState(false);

    // Table filters & local draft values
    const [activeTab, setActiveTab] = useState('all'); // all | uncounted | counted | variance
    const [tableSearch, setTableSearch] = useState('');
    const [qtyDrafts, setQtyDrafts] = useState({});
    const [noteDrafts, setNoteDrafts] = useState({});

    // Modals (Prompt Qty / Approve / Cancel / Submit)
    const [promptData, setPromptData] = useState(null);
    const [approveConfirmOpen, setApproveConfirmOpen] = useState(false);
    const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [miscSettings, setMiscSettings] = useState({
        dateFormat: 'DD/MM/YYYY',
        timeFormat: 'hh:mm A',
        timeZone: 'Asia/Kolkata',
    });

    const canCountStock = useMemo(
        () =>
            Boolean(serverPermissions?.canCount) ||
            canAdd('inventoryStockCount') ||
            canView('inventory_stock_count'),
        [serverPermissions, canAdd, canView]
    );

    const canApproveStock = useMemo(
        () =>
            Boolean(serverPermissions?.canApprove) ||
            canEdit('inventoryStockCount') ||
            canEdit('approve_stock_count'),
        [serverPermissions, canEdit]
    );

    const isEditable =
        stockCount?.status === 'DRAFT' || stockCount?.status === 'IN_PROGRESS';

    useEffect(() => {
        if (stockCount?.countNo) {
            document.title = `${stockCount.countNo} - ${translations.stockcounts} | ${softwareName}`;
        } else if (translations.stockcounts) {
            document.title = `${translations.stockcounts} | ${softwareName}`;
        }
    }, [stockCount?.countNo, translations.stockcounts, softwareName]);

    useEffect(() => {
        if (!ownerId || !token) return;
        const loadMisc = async () => {
            try {
                const res = await fetch(`${adminPanelBackendPath}/Owner/System/GetMiscSetting/${ownerId}`, {
                    headers: { Authorization: `Bearer ${token}`, 'x-user': 'admin' },
                });
                const data = await res.json();
                if (res.ok && data) {
                    setMiscSettings({
                        dateFormat: data.dateFormat || data.dateformat || 'DD/MM/YYYY',
                        timeFormat: data.timeFormat || data.timeformat || 'hh:mm A',
                        timeZone: data.timeZone || data.timezone || 'Asia/Kolkata',
                    });
                }
            } catch {
                /* ignore */
            }
        };
        loadMisc();
    }, [ownerId, token, adminPanelBackendPath]);

    const syncDraftsFromCount = (doc) => {
        const nextQty = {};
        const nextNotes = {};
        for (const item of doc?.items || []) {
            nextQty[item.ingredientid] =
                item.countedStock !== null && item.countedStock !== undefined ? String(item.countedStock) : '';
            nextNotes[item.ingredientid] = item.notes || '';
        }
        setQtyDrafts(nextQty);
        setNoteDrafts(nextNotes);
    };

    const fetchSession = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            const res = await fetch(`${adminPanelBackendPath}/Owner/Inventory/GetStockCount/${ownerId}/${id}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok && data?.stockCount) {
                setStockCount(data.stockCount);
                setServerPermissions(data.permissions || null);
                syncDraftsFromCount(data.stockCount);
            } else {
                setWarningMessage(data?.message || translations.norecordfound);
                setShowWarning(true);
            }
        } catch (err) {
            console.error('Error loading stock count session:', err);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [id, ownerId, token, adminPanelBackendPath, logoutUser, navigate, translations.norecordfound, translations.servererror]);

    useEffect(() => {
        fetchSession();
    }, [fetchSession]);

    const sendScanMutation = useCallback(
        async (payload, { playAudio = false } = {}) => {
            const sessionTargetId = stockCount?._id || stockCount?.countid;
            if (!sessionTargetId) return null;
            if (!CheckToken(token, logoutUser, navigate)) return null;
            try {
                setScanningRequest(true);
                const res = await fetch(
                    `${adminPanelBackendPath}/Owner/Inventory/ScanStockCountItem/${ownerId}/${sessionTargetId}`,
                    {
                        method: 'POST',
                        headers: {
                            Authorization: `Bearer ${token}`,
                            'Content-Type': 'application/json',
                            'x-user': 'admin',
                        },
                        body: JSON.stringify(payload),
                    }
                );
                const data = await res.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return null;

                if (!res.ok) {
                    if (playAudio) playScanFeedbackSound('error', soundMuted);
                    setScanFeedback({ ok: false, text: data?.message || translations.servererror });
                    return null;
                }

                if (data?.stockCount) {
                    setStockCount(data.stockCount);
                    syncDraftsFromCount(data.stockCount);
                }

                const match = data?.lastMatch;
                if (match?.ingredientid) {
                    setJustScannedId(Number(match.ingredientid));
                }
                if (playAudio) {
                    playScanFeedbackSound('success', soundMuted);
                }
                if (match && payload.mode !== 'RESET' && payload.mode !== 'SKIP') {
                    const packText = match.matchedPackLabel
                        ? ` (${match.matchedPackLabel} = +${match.baseQtyAdded} ${match.baseunit})`
                        : '';
                    setScanFeedback({
                        ok: true,
                        text: `${match.ingredientname}${packText} — ${translations.physicalcount}: ${match.countedStock} ${match.baseunit}`,
                    });
                }
                return data;
            } catch {
                if (playAudio) playScanFeedbackSound('error', soundMuted);
                setScanFeedback({ ok: false, text: translations.servererror });
                return null;
            } finally {
                setScanningRequest(false);
            }
        },
        [stockCount?.countid, token, logoutUser, navigate, adminPanelBackendPath, ownerId, soundMuted, translations]
    );

    const openPromptModalForItem = useCallback((item, barcode = '', matchedPack = null) => {
        if (!item) return;
        const defaultUnit =
            (matchedPack?.unitSymbol && String(matchedPack.unitSymbol).trim()) ||
            item.baseunit ||
            '';
        setPromptData({
            item,
            barcode,
            matchedPack,
            qty: '1',
            unitSymbol: defaultUnit,
            mode: 'ADD',
            notes: item.notes || '',
        });
    }, []);

    const handleBarcodeScan = useCallback(
        async (rawCode) => {
            if (!isEditable || !canCountStock) return;
            const cleanCode = normalizeBarcodeCode(rawCode);
            if (!cleanCode) return;

            if (scanMode === 'PROMPT') {
                let matchedItem = null;
                let matchedPack = null;
                for (const item of stockCount?.items || []) {
                    const res = matchBarcodeInSessionItem(item, cleanCode);
                    if (res) {
                        matchedItem = item;
                        matchedPack = res.matchedPack;
                        break;
                    }
                }
                if (matchedItem) {
                    playScanFeedbackSound('addon', soundMuted);
                    openPromptModalForItem(matchedItem, cleanCode, matchedPack);
                } else {
                    playScanFeedbackSound('error', soundMuted);
                    setScanFeedback({
                        ok: false,
                        text: `${translations.norecordfound}: ${cleanCode}`,
                    });
                }
                setScanInput('');
                return;
            }

            await sendScanMutation(
                { barcode: cleanCode, qty: 1, mode: 'ADD', source: 'WEB_HID' },
                { playAudio: true }
            );
            setScanInput('');
        },
        [isEditable, canCountStock, scanMode, stockCount?.items, soundMuted, openPromptModalForItem, sendScanMutation, translations.norecordfound]
    );

    useBarcodeScannerListener({
        onScan: handleBarcodeScan,
        enabled: isEditable && canCountStock && !promptData && !approveConfirmOpen && !cancelConfirmOpen,
    });

    const handleScanFormSubmit = async (e) => {
        e.preventDefault();
        if (!scanInput.trim()) return;
        await handleBarcodeScan(scanInput);
        scanInputRef.current?.focus();
    };

    const toggleMute = () => {
        const next = !soundMuted;
        setSoundMuted(next);
        setScannerSoundMuted(next);
    };

    const handlePromptConfirm = async (e) => {
        e.preventDefault();
        if (!promptData?.item) return;
        const parsedQty = Number(promptData.qty);
        if (!Number.isFinite(parsedQty) || parsedQty < 0) {
            setWarningMessage(translations.entervalidquantity);
            setShowWarning(true);
            return;
        }
        await sendScanMutation(
            {
                ingredientid: promptData.item.ingredientid,
                barcode: promptData.barcode || '',
                qty: parsedQty,
                unitSymbol: promptData.unitSymbol || promptData.item.baseunit,
                mode: promptData.mode,
                notes: promptData.notes,
                source: promptData.barcode ? 'WEB_HID' : 'MANUAL',
            },
            { playAudio: true }
        );
        setPromptData(null);
        scanInputRef.current?.focus();
    };

    const handleCommitInlineQty = async (item, rawValue, notesOverride) => {
        const str = String(rawValue ?? '').trim();
        if (str === '') return;
        const parsed = Number(str);
        if (!Number.isFinite(parsed) || parsed < 0) return;

        const existingVal = item.countedStock !== null && item.countedStock !== undefined ? Number(item.countedStock) : null;
        if (existingVal === parsed && notesOverride === undefined) return;

        await sendScanMutation({
            ingredientid: item.ingredientid,
            qty: parsed,
            unitSymbol: item.baseunit,
            mode: 'SET',
            notes: notesOverride !== undefined ? notesOverride : (noteDrafts[item.ingredientid] ?? item.notes),
            source: 'MANUAL',
        });
    };

    const handleStepQty = async (item, delta) => {
        const current = item.countedStock !== null && item.countedStock !== undefined ? Number(item.countedStock) : 0;
        const next = Math.max(0, Math.round((current + delta) * 10000) / 10000);
        setQtyDrafts((prev) => ({ ...prev, [item.ingredientid]: String(next) }));
        await sendScanMutation({
            ingredientid: item.ingredientid,
            qty: next,
            unitSymbol: item.baseunit,
            mode: 'SET',
            source: 'MANUAL',
        });
    };

    const handleSkipOrReset = async (item, targetMode) => {
        await sendScanMutation({
            ingredientid: item.ingredientid,
            mode: targetMode,
            source: 'MANUAL',
        });
    };

    const handleRefreshExpected = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setActionLoading(true);
            const sessionTargetId = stockCount?._id || stockCount?.countid;
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Inventory/RefreshStockCountSnapshot/${ownerId}/${sessionTargetId}`,
                {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}`, 'x-user': 'admin' },
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok && data?.stockCount) {
                setStockCount(data.stockCount);
                syncDraftsFromCount(data.stockCount);
                setAlertMessage(translations.snapshotrefreshed);
            } else {
                setWarningMessage(data?.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setActionLoading(false);
        }
    };

    const handleSubmitForApproval = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setActionLoading(true);
            const sessionTargetId = stockCount?._id || stockCount?.countid;
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Inventory/SubmitStockCount/${ownerId}/${sessionTargetId}`,
                {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                    body: JSON.stringify({}),
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok && data?.stockCount) {
                setStockCount(data.stockCount);
                syncDraftsFromCount(data.stockCount);
                setAlertMessage(translations.stockcountsubmitted);
            } else {
                setWarningMessage(data?.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setActionLoading(false);
        }
    };

    const handleApproveAndPost = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setActionLoading(true);
            const sessionTargetId = stockCount?._id || stockCount?.countid;
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Inventory/ApproveAndPostStockCount/${ownerId}/${sessionTargetId}`,
                {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                    body: JSON.stringify({}),
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            setApproveConfirmOpen(false);
            if (res.ok && data?.stockCount) {
                setStockCount(data.stockCount);
                syncDraftsFromCount(data.stockCount);
                setAlertMessage(`${translations.stockcountapproved}: ${data.postedAdjustmentsCount ?? 0}`);
            } else {
                setWarningMessage(data?.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setActionLoading(false);
        }
    };

    const handleCancelSession = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setActionLoading(true);
            const sessionTargetId = stockCount?._id || stockCount?.countid;
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Inventory/CancelStockCount/${ownerId}/${sessionTargetId}`,
                {
                    method: 'PUT',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                    body: JSON.stringify({}),
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            setCancelConfirmOpen(false);
            if (res.ok && data?.stockCount) {
                setStockCount(data.stockCount);
                setAlertMessage(translations.stockcountcancelled);
            } else {
                setWarningMessage(data?.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setActionLoading(false);
        }
    };

    const handleExport = async (format) => {
        if (!stockCount) return;
        const { headers, rows } = buildStockVarianceExportData(stockCount, translations);
        const title = `${translations.stockvariancereport} - ${stockCount.countNo || ''}`.trim();
        const filename = `StockVariance_${stockCount.countNo || stockCount.countid || 'Report'}`;
        await exportTableData({ format, title, headers, rows, filename });
    };

    const tabCounts = useMemo(() => {
        const items = stockCount?.items || [];
        const expectedHidden = Boolean(stockCount?.expectedHidden);
        return {
            all: items.length,
            uncounted: items.filter((i) => i.lineStatus === 'PENDING').length,
            counted: items.filter((i) => i.lineStatus === 'COUNTED').length,
            variance: expectedHidden
                ? 0
                : items.filter((i) => i.lineStatus === 'COUNTED' && Math.abs(Number(i.varianceQty) || 0) >= 0.0001).length,
        };
    }, [stockCount]);

    const visibleItems = useMemo(() => {
        const items = stockCount?.items || [];
        const expectedHidden = Boolean(stockCount?.expectedHidden);
        const q = tableSearch.trim().toLowerCase();

        const filtered = items.filter((item) => {
            if (activeTab === 'uncounted' && item.lineStatus !== 'PENDING') return false;
            if (activeTab === 'counted' && item.lineStatus !== 'COUNTED') return false;
            if (
                activeTab === 'variance' &&
                (expectedHidden || item.lineStatus !== 'COUNTED' || Math.abs(Number(item.varianceQty) || 0) < 0.0001)
            ) {
                return false;
            }
            if (!q) return true;
            const hay = [
                item.ingredientname,
                item.ingredientcode,
                item.barcode,
                item.category,
                ...(item.barcodes || []).map((b) => b.code),
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return hay.includes(q);
        });

        if (justScannedId) {
            return [...filtered].sort((a, b) => {
                const aPinned = Number(a.ingredientid) === justScannedId ? 1 : 0;
                const bPinned = Number(b.ingredientid) === justScannedId ? 1 : 0;
                return bPinned - aPinned;
            });
        }
        return filtered;
    }, [stockCount?.items, stockCount?.expectedHidden, activeTab, tableSearch, justScannedId]);

    const promptUnitOptions = useMemo(() => {
        if (!promptData?.item) return [];
        const it = promptData.item;
        const map = new Map();
        if (it.baseunit) {
            map.set(it.baseunit.toLowerCase(), { label: `${it.baseunit} (1x)`, value: it.baseunit });
        }
        for (const pack of it.barcodes || []) {
            const sym = (pack.unitSymbol || pack.label || '').trim();
            if (sym && !map.has(sym.toLowerCase())) {
                map.set(sym.toLowerCase(), {
                    label: `${sym}${pack.label ? ` - ${pack.label}` : ''} (${pack.conversionFactor || 1}x ${it.baseunit})`,
                    value: sym,
                });
            }
        }
        for (const conv of it.conversions || []) {
            const sym = (conv.unitsymbol || '').trim();
            if (sym && !map.has(sym.toLowerCase())) {
                map.set(sym.toLowerCase(), {
                    label: `${conv.unitname || sym} (${conv.conversionfactor || 1}x ${it.baseunit})`,
                    value: sym,
                });
            }
        }
        return Array.from(map.values());
    }, [promptData]);

    const getStatusLabel = (st) => {
        switch (st) {
            case 'DRAFT': return translations.draft;
            case 'IN_PROGRESS': return translations.inprogress;
            case 'PENDING_APPROVAL': return translations.pendingapproval;
            case 'COMPLETED': return translations.completed;
            case 'CANCELLED': return translations.cancelled;
            default: return st || '-';
        }
    };

    if (loading) {
        return <StockCountSessionSkeleton />;
    }

    if (!stockCount) {
        return (
            <div className="StockCount-container">
                <div className="stockcount-container">
                    {showWarning && <WarningModal message={warningMessage} onClose={() => navigate('/Inventory/StockCounts')} />}
                </div>
            </div>
        );
    }

    const summary = stockCount.summary || {};
    const expectedHidden = Boolean(stockCount.expectedHidden);
    const netVar = Number(summary.netVarianceValue || 0);
    const discrepancies = (Number(summary.surplusItems || 0) + Number(summary.shortageItems || 0));

    return (
        <div className="StockCount-container">
            <div className="stockcount-container">
                {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

                <DeleteModal
                    open={approveConfirmOpen}
                    onClose={() => setApproveConfirmOpen(false)}
                    onDelete={handleApproveAndPost}
                    headingname={translations.approveandpost}
                    customMessage={
                        <p>
                            {translations.approvepostconfirm} <strong>{stockCount.countNo}</strong>?
                        </p>
                    }
                    confirmText={translations.approveandpost}
                    cancelText={translations.cancel}
                    confirmBtnClass="btn btn-success submit-btn"
                    isLoading={actionLoading}
                />

                <DeleteModal
                    open={cancelConfirmOpen}
                    onClose={() => setCancelConfirmOpen(false)}
                    onDelete={handleCancelSession}
                    headingname={translations.cancelstockcount}
                    customMessage={
                        <p>
                            {translations.cancelstockcountconfirm} <strong>{stockCount.countNo}</strong>?
                        </p>
                    }
                    confirmText={translations.cancelstockcount}
                    cancelText={translations.close}
                    isLoading={actionLoading}
                />

                {/* Top Header */}
                <div className="stockcount-header-top">
                    <div className="stockcount-title-meta">
                        <h6 className="stockcount-headingname">
                            {translations.stockcount} — {stockCount.countNo}
                        </h6>
                        <span className={`sc-status-pill status-${String(stockCount.status || '').toLowerCase()}`}>
                            {getStatusLabel(stockCount.status)}
                        </span>
                        {stockCount.blindCount && (
                            <span className="sc-status-pill status-blind">{translations.blindcount}</span>
                        )}
                    </div>

                    <button type="button" className="stockcount-back" onClick={() => navigate('/Inventory/StockCounts')}>
                        <ArrowBackIcon className="stockcount-back-icon" />
                        <span>{translations.back}</span>
                    </button>
                </div>

                <div className="stockcount-form-container">
                    {/* Meta & Primary Actions Bar */}
                    <div className="sc-session-meta-bar">
                        <div className="sc-session-top-row">
                            <div className="sc-meta-chips">
                                <div className="sc-meta-chip" title={translations.branch}>
                                    <StorefrontOutlinedIcon className="sc-meta-icon" />
                                    <strong className="sc-meta-val">{stockCount.branchname}</strong>
                                </div>
                                <div className="sc-meta-chip" title={translations.freezemode}>
                                    <TuneIcon className="sc-meta-icon" />
                                    <strong className="sc-meta-val">
                                        {stockCount.freezeMode === 'SNAPSHOT' ? translations.snapshot : translations.livedelta}
                                    </strong>
                                </div>
                                <div className="sc-meta-chip" title={translations.createdby}>
                                    <PersonOutlineIcon className="sc-meta-icon" />
                                    <strong className="sc-meta-val">{stockCount.startedByName || '-'}</strong>
                                </div>
                                {stockCount.approvedByName && (
                                    <div className="sc-meta-chip sc-meta-chip--approved" title={translations.approved}>
                                        <VerifiedOutlinedIcon className="sc-meta-icon" />
                                        <strong className="sc-meta-val">
                                            {stockCount.approvedByName} (
                                            {formatStaffDateTime(stockCount.approvedAt, miscSettings.dateFormat, miscSettings.timeFormat, miscSettings.timeZone)})
                                        </strong>
                                    </div>
                                )}
                            </div>

                            <div className="sc-session-top-actions">
                                {!expectedHidden && (isEditable || stockCount.status === 'PENDING_APPROVAL') && (
                                    <button
                                        type="button"
                                        className="sc-action-btn"
                                        onClick={handleRefreshExpected}
                                        disabled={actionLoading}
                                    >
                                        <RefreshIcon fontSize="small" />
                                        <span>{translations.refresh}</span>
                                    </button>
                                )}

                                <div className="sc-export-action-wrap">
                                    <ExportButton onExport={handleExport} />
                                </div>
                            </div>
                        </div>

                        {((isEditable || stockCount.status === 'PENDING_APPROVAL') || (isEditable && canCountStock)) && (
                            <div className="sc-session-actions-row">
                                <div className="sc-session-actions-right">
                                    {(isEditable || stockCount.status === 'PENDING_APPROVAL') && (
                                        <button
                                            type="button"
                                            className="sc-action-btn btn-danger-sc"
                                            onClick={() => setCancelConfirmOpen(true)}
                                            disabled={actionLoading}
                                        >
                                            <CancelOutlinedIcon fontSize="small" />
                                            <span>{translations.cancel}</span>
                                        </button>
                                    )}

                                    {isEditable && canCountStock && (
                                        <button
                                            type="button"
                                            className="sc-action-btn btn-amber-sc"
                                            onClick={handleSubmitForApproval}
                                            disabled={actionLoading || (summary.countedItems || 0) < 1}
                                        >
                                            <CheckCircleOutlineIcon fontSize="small" />
                                            <span>{translations.submitforapproval}</span>
                                        </button>
                                    )}

                                    {(isEditable || stockCount.status === 'PENDING_APPROVAL') && canApproveStock && (
                                        <button
                                            type="button"
                                            className="sc-action-btn btn-primary-sc"
                                            onClick={() => setApproveConfirmOpen(true)}
                                            disabled={actionLoading || (summary.countedItems || 0) < 1}
                                        >
                                            <TaskAltIcon fontSize="small" />
                                            <span>{translations.approveandpost}</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* KPI Summary Cards */}
                    <div className="kpi-summary-cards">
                        <div className="kpi-card info">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.allitems}</span>
                                <span className="kpi-value">{summary.totalItems || 0}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <Inventory2Icon />
                            </div>
                        </div>

                        <div className="kpi-card revenue">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.counted}</span>
                                <span className="kpi-value">
                                    {summary.countedItems || 0} / {summary.totalItems || 0}
                                </span>
                            </div>
                            <div className="kpi-icon-box">
                                <PendingActionsIcon />
                            </div>
                        </div>

                        <div className="kpi-card warning">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.variancesonly}</span>
                                <span className="kpi-value">
                                    {expectedHidden ? translations.blindcount : discrepancies}
                                </span>
                            </div>
                            <div className="kpi-icon-box">
                                <CompareArrowsIcon />
                            </div>
                        </div>

                        <div className={`kpi-card ${netVar < 0 && !expectedHidden ? 'danger' : 'positive'}`}>
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.netvariance}</span>
                                <span className="kpi-value">
                                    {expectedHidden
                                        ? translations.blindcount
                                        : `${netVar > 0 ? '+' : netVar < 0 ? '-' : ''}${formatCurrencyFromDetails(Math.abs(netVar), stockCount)}`}
                                </span>
                            </div>
                            <div className="kpi-icon-box">
                                <MonetizationOnIcon />
                            </div>
                        </div>
                    </div>

                    {/* Continuous USB/Bluetooth HID Barcode Scan Bar */}
                    {isEditable && canCountStock && (
                        <div className="sc-scan-panel">
                            <div className="sc-scan-top-row">
                                <div className="sc-scan-title">
                                    <QrCodeScannerIcon />
                                    <span>{translations.scantocount}</span>
                                </div>
                                <div className="sc-scan-controls">
                                    <div className="sc-mode-toggle" role="group">
                                        <button
                                            type="button"
                                            className={scanMode === 'AUTO' ? 'active' : ''}
                                            onClick={() => setScanMode('AUTO')}
                                        >
                                            {translations.autoincrement}
                                        </button>
                                        <button
                                            type="button"
                                            className={scanMode === 'PROMPT' ? 'active' : ''}
                                            onClick={() => setScanMode('PROMPT')}
                                        >
                                            {translations.promptqty}
                                        </button>
                                    </div>

                                    <button type="button" className="sc-sound-btn" onClick={toggleMute}>
                                        {soundMuted ? <VolumeOffIcon fontSize="small" /> : <VolumeUpIcon fontSize="small" />}
                                        <span>{soundMuted ? translations.muted : translations.soundon}</span>
                                    </button>
                                </div>
                            </div>

                            <form className="sc-scan-input-form" onSubmit={handleScanFormSubmit}>
                                <div className="sc-scan-input-wrap">
                                    <QrCodeScannerIcon className="sc-scan-icon" />
                                    <input
                                        ref={scanInputRef}
                                        type="text"
                                        autoFocus
                                        value={scanInput}
                                        onChange={(e) => setScanInput(e.target.value)}
                                        placeholder={translations.scanorsearchbarcode}
                                        autoComplete="off"
                                    />
                                </div>
                                <button type="submit" className="sc-scan-submit-btn" disabled={scanningRequest || !scanInput.trim()}>
                                    {scanningRequest ? <CircularProgress size={16} color="inherit" /> : translations.scan}
                                </button>
                            </form>

                            {scanFeedback && (
                                <div className={`sc-scan-feedback ${scanFeedback.ok ? 'is-success' : 'is-error'}`}>
                                    <span>{scanFeedback.text}</span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Quick Tabs + Local Search */}
                    <div className="sc-workspace-toolbar">
                        <div className="horizontal-tabs" role="tablist">
                            {[
                                { id: 'all', label: translations.allitems, count: tabCounts.all },
                                { id: 'uncounted', label: translations.uncounted, count: tabCounts.uncounted },
                                { id: 'counted', label: translations.counted, count: tabCounts.counted },
                                ...(!expectedHidden
                                    ? [{ id: 'variance', label: translations.variancesonly, count: tabCounts.variance }]
                                    : []),
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === tab.id}
                                    className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
                                    onClick={() => setActiveTab(tab.id)}
                                >
                                    <span>{tab.label}</span>
                                    <span className="tab-count">{tab.count}</span>
                                </button>
                            ))}
                        </div>

                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={tableSearch}
                            onChange={(e) => setTableSearch(e.target.value)}
                        />
                    </div>

                    {/* Variance & Live Count Table */}
                    <div className="tablediv">
                        <table className="stockcounttable">
                            <thead>
                                <tr>
                                    <th>{translations.ingredient}</th>
                                    <th>{translations.expectedstock}</th>
                                    <th>{translations.physicalcount}</th>
                                    <th>{translations.varianceqty}</th>
                                    <th>{translations.variancecost}</th>
                                    <th>{translations.notes}</th>
                                    {isEditable && <th>{translations.action}</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {visibleItems.length > 0 ? (
                                    visibleItems.map((item) => {
                                        const isJustScanned = Number(item.ingredientid) === Number(justScannedId);
                                        const varQty = Number(item.varianceQty || 0);
                                        const varCost = Number(item.varianceValue || 0);
                                        const rowClass = [
                                            isJustScanned ? 'sc-row-just-scanned' : '',
                                            !expectedHidden && item.lineStatus === 'COUNTED' && varQty < 0 ? 'sc-row-shortage' : '',
                                            !expectedHidden && item.lineStatus === 'COUNTED' && varQty > 0 ? 'sc-row-surplus' : '',
                                        ]
                                            .filter(Boolean)
                                            .join(' ');

                                        return (
                                            <tr key={item.ingredientid} className={rowClass}>
                                                <td>
                                                    <div className="fw-semibold">{item.ingredientname}</div>
                                                    <small className="sc-muted-text">
                                                        {item.ingredientcode || '-'}
                                                        {item.barcode ? ` · ${item.barcode}` : ''}
                                                        {Array.isArray(item.barcodes) && item.barcodes.length > 0
                                                            ? ` (+${item.barcodes.length})`
                                                            : ''}
                                                    </small>
                                                </td>
                                                <td>
                                                    {expectedHidden ? (
                                                        <span className="sc-variance-badge is-hidden">{translations.blindcount}</span>
                                                    ) : (
                                                        `${item.expectedStock ?? 0} ${item.baseunit}`
                                                    )}
                                                </td>
                                                <td>
                                                    {isEditable && canCountStock ? (
                                                        <div className="sc-count-input-group">
                                                            <button
                                                                type="button"
                                                                className="sc-step-btn"
                                                                onClick={() => handleStepQty(item, -1)}
                                                                disabled={scanningRequest}
                                                            >
                                                                -
                                                            </button>
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                min="0"
                                                                className="sc-qty-input"
                                                                value={qtyDrafts[item.ingredientid] ?? ''}
                                                                placeholder={item.lineStatus === 'SKIPPED' ? translations.skipped : '—'}
                                                                onChange={(e) =>
                                                                    setQtyDrafts((prev) => ({
                                                                        ...prev,
                                                                        [item.ingredientid]: e.target.value,
                                                                    }))
                                                                }
                                                                onBlur={(e) => handleCommitInlineQty(item, e.target.value)}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') {
                                                                        e.preventDefault();
                                                                        handleCommitInlineQty(item, e.target.value);
                                                                        e.target.blur();
                                                                    }
                                                                }}
                                                            />
                                                            <button
                                                                type="button"
                                                                className="sc-step-btn"
                                                                onClick={() => handleStepQty(item, 1)}
                                                                disabled={scanningRequest}
                                                            >
                                                                +
                                                            </button>
                                                            <span className="sc-unit-label">
                                                                {item.baseunit}
                                                            </span>
                                                            <Tooltip title={translations.promptqty} arrow>
                                                                <IconButton
                                                                    size="small"
                                                                    className="edit-icon"
                                                                    onClick={() => openPromptModalForItem(item)}
                                                                >
                                                                    <AddBoxOutlinedIcon fontSize="small" />
                                                                </IconButton>
                                                            </Tooltip>
                                                        </div>
                                                    ) : item.lineStatus === 'COUNTED' ? (
                                                        <strong>{item.countedStock} {item.baseunit}</strong>
                                                    ) : item.lineStatus === 'SKIPPED' ? (
                                                        <span className="sc-status-pill status-draft">{translations.skipped}</span>
                                                    ) : (
                                                        <span className="sc-muted-text">-</span>
                                                    )}
                                                </td>
                                                <td>
                                                    {expectedHidden ? (
                                                        <span className="sc-variance-badge is-hidden">{translations.blindcount}</span>
                                                    ) : item.lineStatus !== 'COUNTED' ? (
                                                        <span className="sc-variance-badge is-match">-</span>
                                                    ) : Math.abs(varQty) < 0.0001 ? (
                                                        <span className="sc-variance-badge is-match">0 {item.baseunit}</span>
                                                    ) : (
                                                        <span className={`sc-variance-badge ${varQty > 0 ? 'is-surplus' : 'is-shortage'}`}>
                                                            {varQty > 0 ? `+${varQty}` : varQty} {item.baseunit}
                                                        </span>
                                                    )}
                                                </td>
                                                <td>
                                                    {expectedHidden ? (
                                                        <span className="sc-variance-badge is-hidden">{translations.blindcount}</span>
                                                    ) : item.lineStatus !== 'COUNTED' ? (
                                                        <span className="sc-variance-badge is-match">-</span>
                                                    ) : Math.abs(varCost) < 0.01 ? (
                                                        <span className="sc-variance-badge is-match">
                                                            {formatCurrencyFromDetails(0, stockCount)}
                                                        </span>
                                                    ) : (
                                                        <span className={`sc-variance-badge ${varCost > 0 ? 'is-surplus' : 'is-shortage'}`}>
                                                            {varCost > 0 ? '+' : '-'}{formatCurrencyFromDetails(Math.abs(varCost), stockCount)}
                                                        </span>
                                                    )}
                                                </td>
                                                <td>
                                                    {isEditable && canCountStock ? (
                                                        <input
                                                            type="text"
                                                            className="sc-notes-input"
                                                            placeholder={translations.reason}
                                                            value={noteDrafts[item.ingredientid] ?? ''}
                                                            onChange={(e) =>
                                                                setNoteDrafts((prev) => ({
                                                                    ...prev,
                                                                    [item.ingredientid]: e.target.value,
                                                                }))
                                                            }
                                                            onBlur={(e) => {
                                                                const nextNote = e.target.value;
                                                                if (nextNote !== (item.notes || '') && item.lineStatus === 'COUNTED') {
                                                                    handleCommitInlineQty(item, item.countedStock, nextNote);
                                                                }
                                                            }}
                                                        />
                                                    ) : (
                                                        <span>{item.notes || '-'}</span>
                                                    )}
                                                </td>
                                                {isEditable && (
                                                    <td>
                                                        {canCountStock && (
                                                            <div className="d-flex align-items-center gap-1">
                                                                {item.lineStatus !== 'SKIPPED' && (
                                                                    <Tooltip title={translations.skipped} arrow>
                                                                        <IconButton
                                                                            size="small"
                                                                            onClick={() => handleSkipOrReset(item, 'SKIP')}
                                                                            disabled={scanningRequest}
                                                                        >
                                                                            <BlockIcon fontSize="small" />
                                                                        </IconButton>
                                                                    </Tooltip>
                                                                )}
                                                                {item.lineStatus !== 'PENDING' && (
                                                                    <Tooltip title={translations.reset} arrow>
                                                                        <IconButton
                                                                            size="small"
                                                                            className="delete-icon"
                                                                            onClick={() => handleSkipOrReset(item, 'RESET')}
                                                                            disabled={scanningRequest}
                                                                        >
                                                                            <RestartAltIcon fontSize="small" />
                                                                        </IconButton>
                                                                    </Tooltip>
                                                                )}
                                                            </div>
                                                        )}
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={isEditable ? '7' : '6'}>{translations.norecordfound}</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Prompt Quantity / Pack Entry Modal */}
            {promptData && (
                <>
                    <div
                        className="modal fade show delete-modal sc-modal sc-modal--compact"
                        tabIndex="-1"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="sc-prompt-modal-title"
                        data-barcode-scan-ignore="true"
                        onClick={() => setPromptData(null)}
                    >
                        <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
                            <div className="modal-content">
                                <div className="modal-header">
                                    <div className="sc-modal-header-left">
                                        <span className="sc-modal-header-icon">
                                            <Inventory2Icon fontSize="small" />
                                        </span>
                                        <div className="sc-modal-header-text">
                                            <h5 id="sc-prompt-modal-title" className="modal-title">
                                                {promptData.item.ingredientname}
                                            </h5>
                                            <span className="sc-modal-subtitle">
                                                {[
                                                    promptData.item.ingredientcode,
                                                    promptData.item.baseunit,
                                                    promptData.item.countedStock != null
                                                        ? `${translations.counted}: ${promptData.item.countedStock} ${promptData.item.baseunit}`
                                                        : null,
                                                ].filter(Boolean).join(' • ')}
                                            </span>
                                        </div>
                                    </div>
                                    <button type="button" className="btn-close closebtn" onClick={() => setPromptData(null)} aria-label={translations.close}></button>
                                </div>
                                <form onSubmit={handlePromptConfirm}>
                                    <div className="modal-body">
                                        {promptData.matchedPack?.label && (
                                            <div className="alert alert-success py-2 mb-3">
                                                {promptData.matchedPack.label}: {promptData.matchedPack.conversionFactor}x {promptData.item.baseunit}
                                            </div>
                                        )}

                                        <div className="form-row">
                                            <div className="form-group">
                                                <label htmlFor="scPromptQty">{translations.quantity}</label>
                                                <input
                                                    id="scPromptQty"
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    autoFocus
                                                    className="form-control"
                                                    value={promptData.qty}
                                                    onChange={(e) => setPromptData((prev) => ({ ...prev, qty: e.target.value }))}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label>{translations.unit}</label>
                                                <Dropdown
                                                    options={promptUnitOptions}
                                                    selectedValue={promptData.unitSymbol}
                                                    onValueChange={(val) => setPromptData((prev) => ({ ...prev, unitSymbol: val }))}
                                                    labelKey="label"
                                                    valueKey="value"
                                                    showSearch={false}
                                                />
                                            </div>
                                        </div>

                                        <div className="form-row">
                                            <div className="form-group">
                                                <label>{translations.action}</label>
                                                <Dropdown
                                                    options={[
                                                        { label: translations.addtocurrent, value: 'ADD' },
                                                        { label: translations.setexacttotal, value: 'SET' },
                                                    ]}
                                                    selectedValue={promptData.mode}
                                                    onValueChange={(val) => setPromptData((prev) => ({ ...prev, mode: val }))}
                                                    labelKey="label"
                                                    valueKey="value"
                                                    showSearch={false}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label htmlFor="scPromptNote">{translations.notes}</label>
                                                <input
                                                    id="scPromptNote"
                                                    type="text"
                                                    className="form-control"
                                                    placeholder={translations.reason}
                                                    value={promptData.notes}
                                                    onChange={(e) => setPromptData((prev) => ({ ...prev, notes: e.target.value }))}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                    <div className="modal-footer">
                                        <button type="button" className="btn btn-secondary cancelbtn" onClick={() => setPromptData(null)}>
                                            {translations.cancel}
                                        </button>
                                        <button type="submit" className="btn btn-success submit-btn" disabled={scanningRequest}>
                                            {scanningRequest ? <CircularProgress size={16} color="inherit" /> : translations.save}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                    <div className="modal-backdrop fade show modal-backdrop-top sc-modal-backdrop" onClick={() => setPromptData(null)} />
                </>
            )}
        </div>
    );
};

export default StockCountSession;
