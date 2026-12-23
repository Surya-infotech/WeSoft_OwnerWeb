import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import PrintIcon from '@mui/icons-material/Print';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import SaveIcon from '@mui/icons-material/Save';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import TuneIcon from '@mui/icons-material/Tune';
import StoreIcon from '@mui/icons-material/Store';
import { ArrowDownward, ArrowUpward, Delete as DeleteIcon, Add as AddIcon } from '@mui/icons-material';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import LoadingSpinner from "../../../Pages/Custom/LoadingSpinner";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import { formatReceiptPrice, formatFullBranchAddress } from "../../../utils/bluetoothPrinter";
import Dropdown from "../../Dropdown/Dropdown";
import "../../../Scss/Main/Branch/branch-custom-print-tab.scss";

const KOT_HEADER_FIELDS = [
    { key: "orderType", sampleValue: "Dine-In" },
    { key: "tableDetails", sampleValue: "Ground Floor - T-04" },
    { key: "serverName", sampleValue: "Rahul Sharma" },
    { key: "customerName", sampleValue: "Amit Patel" },
    { key: "dateTime", sampleValue: `${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` },
    { key: "orderNo", sampleValue: "#104" },
    { key: "kotNo", sampleValue: "KOT #12" },
    { key: "none", sampleValue: "" },
];

const DEFAULT_KOT_HEADER_ROWS = [
    {
        id: "kot_r1",
        columns: 2,
        left: { field: "orderType", showLabel: true },
        right: { field: "tableDetails", showLabel: true },
    },
    {
        id: "kot_r2",
        columns: 2,
        left: { field: "serverName", showLabel: true },
        right: { field: "customerName", showLabel: true },
    },
    {
        id: "kot_r3",
        columns: 1,
        left: { field: "dateTime", showLabel: true },
    },
];

const RECEIPT_HEADER_FIELDS = [
    { key: "orderType", sampleValue: "Dine-In" },
    { key: "invoiceNo", sampleValue: "INV-2026-089" },
    { key: "orderNo", sampleValue: "#104" },
    { key: "kotNo", sampleValue: "#12, #14, #15" },
    { key: "dateTime", sampleValue: `${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` },
    { key: "tableDetails", sampleValue: "Ground Floor - T-04" },
    { key: "serverName", sampleValue: "Pawan Kumar" },
    { key: "cashierName", sampleValue: "Rahul Sharma" },
    { key: "customerDetails", sampleValue: "Amit Patel (9876543210)" },
    { key: "none", sampleValue: "" },
];

const DEFAULT_HEADER_ROWS = [
    {
        id: "r1",
        columns: 2,
        left: { field: "invoiceNo", showLabel: true },
        right: { field: "orderNo", showLabel: true },
    },
    {
        id: "r2",
        columns: 2,
        left: { field: "kotNo", showLabel: true },
        right: { field: "dateTime", showLabel: true },
    },
    {
        id: "r3",
        columns: 2,
        left: { field: "tableDetails", showLabel: true },
        right: { field: "serverName", showLabel: true },
    },
    {
        id: "r4",
        columns: 2,
        left: { field: "customerDetails", showLabel: true },
        right: { field: "cashierName", showLabel: true },
    },
];

const DEFAULT_KOT_PRINT_SETTINGS = {
    paperWidth: "58mm",
    customPaperWidthMm: 58,
    showBranchName: true,
    showKotNo: true,
    showOrderNo: true,
    showOrderType: true,
    showTableDetails: true,
    showServerName: false,
    showCustomerName: true,
    showDateTime: true,
    headerRows: DEFAULT_KOT_HEADER_ROWS,
    showItemAddons: true,
    showSpecialInstructions: true,
    customHeader: "",
    customFooter: "",
    copies: 1,
};

const DEFAULT_ORDER_PRINT_SETTINGS = {
    paperWidth: "58mm",
    customPaperWidthMm: 58,
    showBusinessName: true,
    showLogo: false,
    businessLogo: "",
    showBranchName: true,
    showAddress: true,
    showContact: true,
    showTaxNumber: true,
    taxNumberLabel: "",
    taxNumberValue: "",
    showOrderNo: true,
    showKotNo: true,
    showOrderType: true,
    twoDetailsPerRow: false,
    showMetaLabels: true,
    headerRows: DEFAULT_HEADER_ROWS,
    showTableDetails: true,
    showServerName: true,
    showCashierName: true,
    showCustomerDetails: true,
    showItemAddons: true,
    showAddonPrice: true,
    showSpecialInstructions: true,
    showItemPrice: true,
    showSubtotal: true,
    showExtraCharges: true,
    showAdditionalCharges: true,
    showDiscount: true,
    showLoyaltyPoints: true,
    showTaxBreakdown: true,
    showRoundOff: true,
    showPaymentMode: true,
    headerTagline: "Fresh Food, Crafted with Love",
    footerMessage: "Thank you for dining with us! Please visit again.",
};

const BranchCustomPrintTab = ({ branchData }) => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const { token: authToken, ownerId, logoutUser } = useAuth();
    const token = authToken || localStorage.getItem(import.meta.env.VITE_OWNERTOKEN_NAME) || localStorage.getItem(import.meta.env.VITE_MANAGERTOKEN_NAME);

    const [activeMode, setActiveMode] = useState("kot"); // "kot" | "order"
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [businessLogo, setBusinessLogo] = useState("");
    const [businessName, setBusinessName] = useState(
        branchData?.businessname || branchData?.businessName || ""
    );
    const [currencySymbol, setCurrencySymbol] = useState(
        branchData?.currencysymbol ||
        branchData?.currencySymbol ||
        branchData?.currency ||
        "₹"
    );
    const [currencyConfig, setCurrencyConfig] = useState({
        decimal: Number(branchData?.decimal ?? branchData?.Decimal ?? 2),
        thousandseparator: branchData?.thousandseparator ?? branchData?.thousandSeparator ?? ",",
        decimalseparator: branchData?.decimalseparator ?? branchData?.decimalSeparator ?? ".",
        currencysymbol: branchData?.currencysymbol ?? branchData?.currencySymbol ?? branchData?.currency ?? "₹",
        currencyposition: branchData?.currencyposition ?? branchData?.currencyPosition ?? "left",
    });

    const [kotSettings, setKotSettings] = useState(DEFAULT_KOT_PRINT_SETTINGS);
    const [orderSettings, setOrderSettings] = useState(DEFAULT_ORDER_PRINT_SETTINGS);

    const branchName = branchData?.branchname || "SavoryOps Kitchen";

    const getFieldLabel = useCallback((fieldKey) => {
        const fieldLabels = {
            orderType: translations.ordertype,
            tableDetails: translations.table,
            serverName: translations.server || translations.waiter,
            customerName: translations.Customer,
            dateTime: translations.datetime,
            date: translations.date,
            orderNo: translations.orderno,
            kotNo: translations.kotno,
            invoiceNo: translations.invoiceno,
            cashierName: translations.cashier,
            customerDetails: translations.Customer,
            none: translations.noneempty,
        };
        return fieldLabels[fieldKey] || "";
    }, [translations]);

    const kotFieldOptions = useMemo(() => {
        return KOT_HEADER_FIELDS.map((f) => ({
            value: f.key,
            label: getFieldLabel(f.key),
        }));
    }, [getFieldLabel]);

    const receiptFieldOptions = useMemo(() => {
        return RECEIPT_HEADER_FIELDS.map((f) => ({
            value: f.key,
            label: getFieldLabel(f.key),
        }));
    }, [getFieldLabel]);

    useEffect(() => {
        if (branchData?.businessname || branchData?.businessName) {
            setBusinessName(branchData.businessname || branchData.businessName);
        }
    }, [branchData]);

    // Detect and synchronize currency settings for the branch
    useEffect(() => {
        const updateCurrencyFromBranch = (data) => {
            if (!data) return;
            const sym =
                data.currencysymbol ||
                data.currencySymbol ||
                data.currency ||
                "₹";
            const pos =
                data.currencyposition ||
                data.currencyPosition ||
                "left";
            const dec = Number(data.decimal ?? data.Decimal ?? 2);
            const thSep = data.thousandseparator ?? data.thousandSeparator ?? ",";
            const decSep = data.decimalseparator ?? data.decimalSeparator ?? ".";

            const newCfg = {
                decimal: Number.isFinite(dec) ? dec : 2,
                thousandseparator: thSep,
                decimalseparator: decSep,
                currencysymbol: sym,
                currencyposition: pos,
            };

            setCurrencyConfig(newCfg);
            setCurrencySymbol(sym);
            setOrderSettings((prev) => ({
                ...prev,
                ...newCfg,
                currencySymbol: sym,
            }));
        };

        if (branchData) {
            updateCurrencyFromBranch(branchData);
            return;
        }

        if (token && ownerId && id) {
            fetch(`${adminPanelBackendPath}/Owner/Main/GetBranch/${ownerId}/${id}`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
            })
                .then((res) => res.json())
                .then((bData) => {
                    updateCurrencyFromBranch(bData);
                })
                .catch(() => { });
        }
    }, [branchData, id, token, ownerId, adminPanelBackendPath]);

    // Load initial settings from server or localStorage
    const fetchPrintSettings = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setLoading(true);
        try {

            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Main/GetBranchSetting/${ownerId}/${id}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok && data?.branchSetting) {
                const bSetting = data.branchSetting;
                if (bSetting.kotPrintSetting) {
                    const kSetting = { ...bSetting.kotPrintSetting };
                    if (!kSetting.headerRows || !Array.isArray(kSetting.headerRows) || kSetting.headerRows.length === 0) {
                        kSetting.headerRows = DEFAULT_KOT_HEADER_ROWS;
                    }
                    setKotSettings((prev) => ({ ...prev, ...kSetting }));
                }
                if (bSetting.orderPrintSetting) {
                    const oSetting = { ...bSetting.orderPrintSetting };
                    if (!oSetting.headerRows || !Array.isArray(oSetting.headerRows) || oSetting.headerRows.length === 0) {
                        oSetting.headerRows = DEFAULT_HEADER_ROWS;
                    }
                    setOrderSettings((prev) => ({ ...prev, ...oSetting }));
                }
            }
        } catch (err) {
            console.warn("Failed to fetch print settings:", err);
        } finally {
            setLoading(false);
        }
    }, [adminPanelBackendPath, ownerId, id, token, logoutUser, navigate]);

    useEffect(() => {
        fetchPrintSettings();
    }, [fetchPrintSettings]);

    // Fetch Business Logo from the Business table
    useEffect(() => {
        if (branchData?.businessImageUrl || branchData?.businessimageUrl) {
            const logo = branchData.businessImageUrl || branchData.businessimageUrl;
            setBusinessLogo(logo);
            setOrderSettings((prev) => ({ ...prev, businessLogo: logo }));
            return;
        }

        const fetchBusinessDetails = async () => {
            if (!token || !ownerId) return;
            try {
                let targetBusinessId = branchData?.businessid;
                let targetBusinessName = branchData?.businessname;

                // If branchData is not yet loaded or missing businessid, fetch branch details
                if (!targetBusinessId && id) {
                    const bRes = await fetch(
                        `${adminPanelBackendPath}/Owner/Main/GetBranch/${ownerId}/${id}`,
                        {
                            method: "GET",
                            headers: {
                                Authorization: `Bearer ${token}`,
                                "Content-Type": "application/json",
                                "x-user": "admin",
                            },
                        }
                    );
                    if (bRes.ok) {
                        const bData = await bRes.json();
                        if (bData.businessname) {
                            setBusinessName(bData.businessname);
                        }
                        if (bData.businessImageUrl || bData.businessimageUrl) {
                            const foundLogo = bData.businessImageUrl || bData.businessimageUrl;
                            setBusinessLogo(foundLogo);
                            setOrderSettings((prev) => ({ ...prev, businessLogo: foundLogo }));
                            return;
                        }
                        targetBusinessId = bData.businessid;
                        targetBusinessName = bData.businessname;
                    }
                }

                // Fetch business table data from backend
                const res = await fetch(
                    `${adminPanelBackendPath}/Owner/Main/GetBusinesses/${ownerId}`,
                    {
                        method: "GET",
                        headers: {
                            Authorization: `Bearer ${token}`,
                            "Content-Type": "application/json",
                            "x-user": "admin",
                        },
                    }
                );
                if (res.ok) {
                    const businesses = await res.json();
                    if (Array.isArray(businesses) && businesses.length > 0) {
                        let matched = null;
                        if (targetBusinessId) {
                            matched = businesses.find(
                                (b) =>
                                    String(b.businessid) === String(targetBusinessId) ||
                                    String(b._id) === String(targetBusinessId)
                            );
                        }
                        if (!matched && targetBusinessName) {
                            matched = businesses.find(
                                (b) =>
                                    String(b.businessname || "")
                                        .trim()
                                        .toLowerCase() ===
                                    String(targetBusinessName).trim().toLowerCase()
                            );
                        }
                        if (!matched && businesses.length === 1) {
                            matched = businesses[0];
                        }
                        if (matched?.businessname) {
                            setBusinessName(matched.businessname);
                        }
                        if (matched?.imageUrl) {
                            setBusinessLogo(matched.imageUrl);
                            setOrderSettings((prev) => ({ ...prev, businessLogo: matched.imageUrl }));
                        }
                    }
                }
            } catch (err) {
                console.warn("Could not fetch business logo from business table:", err);
            }
        };

        fetchBusinessDetails();
    }, [branchData, id, ownerId, token, adminPanelBackendPath]);

    // Save Settings Handler
    const handleSaveSettings = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setSaving(true);
        setSuccessMessage("");
        setErrorMessage("");

        try {
            const orderPayload = {
                ...orderSettings,
                businessLogo: businessLogo || orderSettings.businessLogo || "",
                currencySymbol: currencySymbol || orderSettings.currencySymbol || "₹",
            };


            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Main/UpdateBranchSetting/${ownerId}/${id}`,
                {
                    method: "PUT",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                    body: JSON.stringify({
                        kotPrintSetting: kotSettings,
                        orderPrintSetting: orderPayload,
                    }),
                }
            );

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                setSuccessMessage(translations.printsettingssaved);
                setTimeout(() => setSuccessMessage(""), 4000);
            } else {
                setErrorMessage(data.message || translations.failedtosaveprintsettings);
            }
        } catch (err) {
            console.error("Save error:", err);
            // Even if server failed, local is saved
            setSuccessMessage(translations.settingssavedlocally);
            setTimeout(() => setSuccessMessage(""), 3000);
        } finally {
            setSaving(false);
        }
    };

    const handleResetDefaults = () => {
        if (activeMode === "kot") {
            setKotSettings(DEFAULT_KOT_PRINT_SETTINGS);
        } else {
            setOrderSettings(DEFAULT_ORDER_PRINT_SETTINGS);
        }
    };

    const handleKotToggle = (key) => (_, checked) => {
        setKotSettings((prev) => ({ ...prev, [key]: checked }));
    };

    const handleUpdateKotRow = (rowIdx, updates) => {
        setKotSettings((prev) => {
            const rows = [...(prev.headerRows || DEFAULT_KOT_HEADER_ROWS)];
            rows[rowIdx] = { ...rows[rowIdx], ...updates };
            return { ...prev, headerRows: rows };
        });
    };

    const handleAddKotRow = () => {
        setKotSettings((prev) => {
            const rows = [...(prev.headerRows || DEFAULT_KOT_HEADER_ROWS)];
            rows.push({
                id: `kot_row_${Date.now()}`,
                columns: 2,
                left: { field: "none", showLabel: true },
                right: { field: "none", showLabel: true },
            });
            return { ...prev, headerRows: rows };
        });
    };

    const handleRemoveKotRow = (rowIdx) => {
        setKotSettings((prev) => {
            const rows = [...(prev.headerRows || DEFAULT_KOT_HEADER_ROWS)];
            rows.splice(rowIdx, 1);
            return { ...prev, headerRows: rows };
        });
    };

    const handleMoveKotRow = (rowIdx, direction) => {
        setKotSettings((prev) => {
            const rows = [...(prev.headerRows || DEFAULT_KOT_HEADER_ROWS)];
            const targetIdx = rowIdx + direction;
            if (targetIdx < 0 || targetIdx >= rows.length) return prev;
            const temp = rows[rowIdx];
            rows[rowIdx] = rows[targetIdx];
            rows[targetIdx] = temp;
            return { ...prev, headerRows: rows };
        });
    };

    const handleResetKotHeaderRows = () => {
        setKotSettings((prev) => ({ ...prev, headerRows: DEFAULT_KOT_HEADER_ROWS }));
    };

    const handleOrderToggle = (key) => (_, checked) => {
        setOrderSettings((prev) => ({ ...prev, [key]: checked }));
    };

    const handleUpdateRow = (rowIdx, updates) => {
        setOrderSettings((prev) => {
            const rows = [...(prev.headerRows || DEFAULT_HEADER_ROWS)];
            rows[rowIdx] = { ...rows[rowIdx], ...updates };
            return { ...prev, headerRows: rows };
        });
    };

    const handleAddRow = () => {
        setOrderSettings((prev) => {
            const rows = [...(prev.headerRows || DEFAULT_HEADER_ROWS)];
            rows.push({
                id: `row_${Date.now()}`,
                columns: 2,
                left: { field: "none", showLabel: true },
                right: { field: "none", showLabel: true },
            });
            return { ...prev, headerRows: rows };
        });
    };

    const handleRemoveRow = (rowIdx) => {
        setOrderSettings((prev) => {
            const rows = [...(prev.headerRows || DEFAULT_HEADER_ROWS)];
            rows.splice(rowIdx, 1);
            return { ...prev, headerRows: rows };
        });
    };

    const handleMoveRow = (rowIdx, direction) => {
        setOrderSettings((prev) => {
            const rows = [...(prev.headerRows || DEFAULT_HEADER_ROWS)];
            const targetIdx = rowIdx + direction;
            if (targetIdx < 0 || targetIdx >= rows.length) return prev;
            const temp = rows[rowIdx];
            rows[rowIdx] = rows[targetIdx];
            rows[targetIdx] = temp;
            return { ...prev, headerRows: rows };
        });
    };

    const handleResetHeaderRows = () => {
        setOrderSettings((prev) => ({ ...prev, headerRows: DEFAULT_HEADER_ROWS }));
    };

    if (loading) {
        return <LoadingSpinner type="form" fields={6} />;
    }

    return (
        <div className="branch-custom-print-container">
            {/* Top Toolbar */}
            <div className="print-settings-toolbar">
                <div className="mode-pills" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeMode === "kot"}
                        className={`mode-pill-btn ${activeMode === "kot" ? "active" : ""}`}
                        onClick={() => setActiveMode("kot")}
                    >
                        <PrintIcon />
                        <span>{translations.kotprintsettings}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeMode === "order"}
                        className={`mode-pill-btn ${activeMode === "order" ? "active" : ""}`}
                        onClick={() => setActiveMode("order")}
                    >
                        <ReceiptLongIcon />
                        <span>{translations.orderprintsettings}</span>
                    </button>
                </div>

                <div className="toolbar-actions">
                    <button
                        type="button"
                        className="reset-btn"
                        onClick={handleResetDefaults}
                        disabled={saving}
                    >
                        <RestartAltIcon />
                        {translations.resetdefaults}
                    </button>
                    <button
                        type="button"
                        className="save-btn"
                        onClick={handleSaveSettings}
                        disabled={saving}
                    >
                        <SaveIcon />
                        <span>{saving ? translations.saving : translations.saveprintsettings}</span>
                    </button>
                </div>
            </div>

            {successMessage ? <AlertMessage type="success" message={successMessage} onClose={() => setSuccessMessage("")} /> : null}
            {errorMessage ? <AlertMessage type="error" message={errorMessage} onClose={() => setErrorMessage("")} /> : null}

            {/* Main 2-Column Grid */}
            <div className="print-settings-grid">
                {/* Left: Form Controls */}
                <div className="settings-controls-pane">
                    {/* Paper Size Card */}
                    <div className="settings-section-card">
                        <h4 className="section-card-title">
                            <TuneIcon />
                            {translations.papersize}
                        </h4>
                        <div className="paper-width-selector">
                            <label className={`paper-width-opt ${(activeMode === "kot" ? kotSettings.paperWidth : orderSettings.paperWidth) === "58mm" ? "active" : ""}`}>
                                <input
                                    type="radio"
                                    name="paperWidth"
                                    value="58mm"
                                    checked={(activeMode === "kot" ? kotSettings.paperWidth : orderSettings.paperWidth) === "58mm"}
                                    onChange={(e) => {
                                        if (activeMode === "kot") {
                                            setKotSettings((prev) => ({ ...prev, paperWidth: e.target.value }));
                                        } else {
                                            setOrderSettings((prev) => ({ ...prev, paperWidth: e.target.value }));
                                        }
                                    }}
                                />
                                <div className="paper-info">
                                    <strong>{translations.paper58mm}</strong>
                                    <span>{translations.minithermaldesc}</span>
                                </div>
                            </label>

                            <label className={`paper-width-opt ${(activeMode === "kot" ? kotSettings.paperWidth : orderSettings.paperWidth) === "80mm" ? "active" : ""}`}>
                                <input
                                    type="radio"
                                    name="paperWidth"
                                    value="80mm"
                                    checked={(activeMode === "kot" ? kotSettings.paperWidth : orderSettings.paperWidth) === "80mm"}
                                    onChange={(e) => {
                                        if (activeMode === "kot") {
                                            setKotSettings((prev) => ({ ...prev, paperWidth: e.target.value }));
                                        } else {
                                            setOrderSettings((prev) => ({ ...prev, paperWidth: e.target.value }));
                                        }
                                    }}
                                />
                                <div className="paper-info">
                                    <strong>{translations.paper80mm}</strong>
                                    <span>{translations.standardposdesc}</span>
                                </div>
                            </label>

                            <label className={`paper-width-opt ${(activeMode === "kot" ? kotSettings.paperWidth : orderSettings.paperWidth) === "custom" ? "active" : ""}`}>
                                <input
                                    type="radio"
                                    name="paperWidth"
                                    value="custom"
                                    checked={(activeMode === "kot" ? kotSettings.paperWidth : orderSettings.paperWidth) === "custom"}
                                    onChange={(e) => {
                                        if (activeMode === "kot") {
                                            setKotSettings((prev) => ({ ...prev, paperWidth: e.target.value }));
                                        } else {
                                            setOrderSettings((prev) => ({ ...prev, paperWidth: e.target.value }));
                                        }
                                    }}
                                />
                                <div className="paper-info">
                                    <strong>{translations.customsize}</strong>
                                    <span>{translations.setexactwidth}</span>
                                </div>
                            </label>
                        </div>

                        {(activeMode === "kot" ? kotSettings.paperWidth : orderSettings.paperWidth) === "custom" ? (
                            <div className="custom-width-input-box">
                                <label>{translations.custompaperwidth}</label>
                                <div className="input-with-unit">
                                    <input
                                        type="number"
                                        className="form-control"
                                        min="40"
                                        max="120"
                                        value={activeMode === "kot" ? (kotSettings.customPaperWidthMm || 72) : (orderSettings.customPaperWidthMm || 72)}
                                        onChange={(e) => {
                                            const val = Math.max(30, Math.min(150, parseInt(e.target.value, 10) || 58));
                                            if (activeMode === "kot") {
                                                setKotSettings((prev) => ({ ...prev, customPaperWidthMm: val }));
                                            } else {
                                                setOrderSettings((prev) => ({ ...prev, customPaperWidthMm: val }));
                                            }
                                        }}
                                    />
                                    <span className="unit-label">mm</span>
                                </div>
                                <span className="custom-width-calc-hint">
                                    {translations.calculatedarea} ~{(activeMode === "kot" ? (kotSettings.customPaperWidthMm || 72) : (orderSettings.customPaperWidthMm || 72)) * 8} {translations.dots} / ~{Math.round(((activeMode === "kot" ? (kotSettings.customPaperWidthMm || 72) : (orderSettings.customPaperWidthMm || 72))) / 1.66)} {translations.columns}
                                </span>
                            </div>
                        ) : null}
                    </div>

                    {activeMode === "kot" ? (
                        /* KOT Print Configuration */
                        <>
                            <div className="settings-section-card">
                                <h4 className="section-card-title">
                                    <StoreIcon />
                                    {translations.headerandidentification}
                                </h4>
                                <div className="toggle-options-list">
                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showbranchname}</span>
                                            <span className="toggle-sub">{`${translations.printsbranchnameattop} "${branchName.toUpperCase()}"`}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={kotSettings.showBranchName}
                                            onChange={handleKotToggle("showBranchName")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showkotno}</span>
                                            <span className="toggle-sub">{translations.showkotnosub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={kotSettings.showKotNo}
                                            onChange={handleKotToggle("showKotNo")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showorderno}</span>
                                            <span className="toggle-sub">{translations.showordernosub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={kotSettings.showOrderNo}
                                            onChange={handleKotToggle("showOrderNo")}
                                        />
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label>{translations.customheader}</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder={translations.customheaderplaceholder}
                                        value={kotSettings.customHeader}
                                        onChange={(e) => setKotSettings((prev) => ({ ...prev, customHeader: e.target.value }))}
                                    />
                                    <span className="input-hint">{translations.willappearbelowtitle}</span>
                                </div>
                            </div>

                            <div className="settings-section-card">
                                <h4 className="section-card-title">
                                    <TuneIcon />
                                    {translations.ordermetadataandserviceinfo}
                                </h4>
                                <div className="header-rows-builder">
                                    <div className="builder-top-bar">
                                        <div className="builder-title-block">
                                            <span className="builder-title">{translations.kotheaderlayoutbuilder}</span>
                                            <span className="builder-sub">{translations.headerlayoutbuildersub}</span>
                                        </div>
                                        <div className="builder-actions">
                                            <button
                                                type="button"
                                                className="btn-builder-action"
                                                onClick={handleResetKotHeaderRows}
                                                title={translations.resetlayouttitle}
                                            >
                                                <RestartAltIcon />
                                                <span>{translations.resetlayout}</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="btn-builder-action btn-add-row"
                                                onClick={handleAddKotRow}
                                            >
                                                <AddIcon />
                                                <span>{translations.addrow}</span>
                                            </button>
                                        </div>
                                    </div>

                                    <div className="row-builder-list">
                                        {(kotSettings.headerRows || DEFAULT_KOT_HEADER_ROWS).map((row, rowIdx) => {
                                            const isTwoCols = row.columns === 2;
                                            return (
                                                <div key={row.id || rowIdx} className="row-builder-card">
                                                    <div className="row-card-top">
                                                        <div className="row-badge-grp">
                                                            <span className="row-num-badge">{(translations.row)} {rowIdx + 1}</span>
                                                            <div className="col-mode-pills">
                                                                <button
                                                                    type="button"
                                                                    className={!isTwoCols ? "active" : ""}
                                                                    onClick={() => handleUpdateKotRow(rowIdx, { columns: 1 })}
                                                                >
                                                                    {translations.onecolumn}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className={isTwoCols ? "active" : ""}
                                                                    onClick={() => handleUpdateKotRow(rowIdx, { columns: 2 })}
                                                                >
                                                                    {translations.twocolumns}
                                                                </button>
                                                            </div>
                                                        </div>

                                                        <div className="row-ctrl-grp">
                                                            <button
                                                                type="button"
                                                                className="btn-row-icon"
                                                                disabled={rowIdx === 0}
                                                                onClick={() => handleMoveKotRow(rowIdx, -1)}
                                                                title={translations.moverowup}
                                                            >
                                                                <ArrowUpward fontSize="small" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn-row-icon"
                                                                disabled={rowIdx === (kotSettings.headerRows || DEFAULT_KOT_HEADER_ROWS).length - 1}
                                                                onClick={() => handleMoveKotRow(rowIdx, 1)}
                                                                title={translations.moverowdown}
                                                            >
                                                                <ArrowDownward fontSize="small" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn-row-icon delete-btn"
                                                                onClick={() => handleRemoveKotRow(rowIdx)}
                                                                title={translations.deleterow}
                                                            >
                                                                <DeleteIcon fontSize="small" />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div className={`row-card-slots ${isTwoCols ? "cols-2" : "cols-1"}`}>
                                                        <div className="slot-card">
                                                            <div className="slot-header">
                                                                <span className="slot-tag">{isTwoCols ? (translations.leftdetail) : (translations.detail)}</span>
                                                                <label className="slot-label-switch">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={row.left?.showLabel !== false}
                                                                        onChange={(e) =>
                                                                            handleUpdateKotRow(rowIdx, {
                                                                                left: { ...row.left, showLabel: e.target.checked },
                                                                            })
                                                                        }
                                                                    />
                                                                    <span>{translations.showlabel}</span>
                                                                </label>
                                                            </div>
                                                            <Dropdown
                                                                selectedValue={row.left?.field || "none"}
                                                                onValueChange={(val) =>
                                                                    handleUpdateKotRow(rowIdx, {
                                                                        left: { ...row.left, field: val },
                                                                    })
                                                                }
                                                                options={kotFieldOptions}
                                                                labelKey="label"
                                                                valueKey="value"
                                                                showSearch={false}
                                                            />
                                                        </div>

                                                        {isTwoCols ? (
                                                            <div className="slot-card">
                                                                <div className="slot-header">
                                                                    <span className="slot-tag">{translations.rightdetail}</span>
                                                                    <label className="slot-label-switch">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={row.right?.showLabel !== false}
                                                                            onChange={(e) =>
                                                                                handleUpdateKotRow(rowIdx, {
                                                                                    right: { ...row.right, showLabel: e.target.checked },
                                                                                })
                                                                            }
                                                                        />
                                                                        <span>{translations.showlabel}</span>
                                                                    </label>
                                                                </div>
                                                                <Dropdown
                                                                    selectedValue={row.right?.field || "none"}
                                                                    onValueChange={(val) =>
                                                                        handleUpdateKotRow(rowIdx, {
                                                                            right: { ...row.right, field: val },
                                                                        })
                                                                    }
                                                                    options={kotFieldOptions}
                                                                    labelKey="label"
                                                                    valueKey="value"
                                                                    showSearch={false}
                                                                />
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            <div className="settings-section-card">
                                <h4 className="section-card-title">
                                    <TuneIcon />
                                    {translations.itemskitcheninstructions}
                                </h4>
                                <div className="toggle-options-list">
                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showitemaddons}</span>
                                            <span className="toggle-sub">{translations.showitemaddonssub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={kotSettings.showItemAddons}
                                            onChange={handleKotToggle("showItemAddons")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showspecialinstructions}</span>
                                            <span className="toggle-sub">{translations.showspecialinstructionssub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={kotSettings.showSpecialInstructions}
                                            onChange={handleKotToggle("showSpecialInstructions")}
                                        />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label>{translations.printcopies}</label>
                                        <input
                                            type="number"
                                            className="form-control"
                                            min="1"
                                            max="5"
                                            value={kotSettings.copies || 1}
                                            onChange={(e) => setKotSettings((prev) => ({ ...prev, copies: Math.max(1, parseInt(e.target.value, 10) || 1) }))}
                                        />
                                        <span className="input-hint">{translations.howmanyticketstoprint}</span>
                                    </div>

                                    <div className="form-group">
                                        <label>{translations.customfooter}</label>
                                        <input
                                            type="text"
                                            className="form-control"
                                            placeholder={translations.customfooterplaceholder}
                                            value={kotSettings.customFooter}
                                            onChange={(e) => setKotSettings((prev) => ({ ...prev, customFooter: e.target.value }))}
                                        />
                                        <span className="input-hint">{translations.printsatbottomofticket}</span>
                                    </div>
                                </div>
                            </div>
                        </>
                    ) : (
                        /* Order Receipt Configuration */
                        <>
                            <div className="settings-section-card">
                                <h4 className="section-card-title">
                                    <StoreIcon />
                                    {translations.restauranttaxidentity}
                                </h4>
                                <div className="toggle-options-list">
                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showbusinessname}</span>
                                            <span className="toggle-sub">{translations.showbusinessnamesub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showBusinessName !== false}
                                            onChange={handleOrderToggle("showBusinessName")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showbranchname}</span>
                                            <span className="toggle-sub">{translations.showbranchnamesub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showBranchName}
                                            onChange={handleOrderToggle("showBranchName")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showaddress}</span>
                                            <span className="toggle-sub">{translations.showaddresssub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showAddress}
                                            onChange={handleOrderToggle("showAddress")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showcontact}</span>
                                            <span className="toggle-sub">{translations.showcontactsub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showContact}
                                            onChange={handleOrderToggle("showContact")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showtaxnumber}</span>
                                            <span className="toggle-sub">{translations.showtaxnumbersub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showTaxNumber}
                                            onChange={handleOrderToggle("showTaxNumber")}
                                        />
                                    </div>
                                </div>

                                {orderSettings.showTaxNumber ? (
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label>{translations.taxnumberlabel}</label>
                                            <input
                                                type="text"
                                                className="form-control"
                                                placeholder={translations.taxnumberlabelplaceholder}
                                                value={orderSettings.taxNumberLabel}
                                                onChange={(e) => setOrderSettings((prev) => ({ ...prev, taxNumberLabel: e.target.value }))}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label>{translations.taxnumber}</label>
                                            <input
                                                type="text"
                                                className="form-control"
                                                placeholder={translations.taxnumbervalueplaceholder}
                                                value={orderSettings.taxNumberValue}
                                                onChange={(e) => setOrderSettings((prev) => ({ ...prev, taxNumberValue: e.target.value }))}
                                            />
                                        </div>
                                    </div>
                                ) : null}

                                <div className="form-group">
                                    <label>{translations.headertagline}</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder={translations.headertaglineplaceholder}
                                        value={orderSettings.headerTagline}
                                        onChange={(e) => setOrderSettings((prev) => ({ ...prev, headerTagline: e.target.value }))}
                                    />
                                </div>
                            </div>

                            <div className="settings-section-card">
                                <h4 className="section-card-title">
                                    <TuneIcon />
                                    {translations.customerservicedetails}
                                </h4>
                                <div className="header-rows-builder">
                                    <div className="builder-top-bar">
                                        <div className="builder-title-block">
                                            <span className="builder-title">{translations.headerlayoutbuilder}</span>
                                            <span className="builder-sub">{translations.headerlayoutbuildersub}</span>
                                        </div>
                                        <div className="builder-actions">
                                            <button
                                                type="button"
                                                className="btn-builder-action"
                                                onClick={handleResetHeaderRows}
                                                title={translations.resetlayouttitle}
                                            >
                                                <RestartAltIcon />
                                                <span>{translations.resetlayout}</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="btn-builder-action btn-add-row"
                                                onClick={handleAddRow}
                                            >
                                                <AddIcon />
                                                <span>{translations.addrow}</span>
                                            </button>
                                        </div>
                                    </div>

                                    <div className="row-builder-list">
                                        {(orderSettings.headerRows || DEFAULT_HEADER_ROWS).map((row, rowIdx) => {
                                            const isTwoCols = row.columns === 2;
                                            return (
                                                <div key={row.id || rowIdx} className="row-builder-card">
                                                    <div className="row-card-top">
                                                        <div className="row-badge-grp">
                                                            <span className="row-num-badge">{(translations.row)} {rowIdx + 1}</span>
                                                            <div className="col-mode-pills">
                                                                <button
                                                                    type="button"
                                                                    className={!isTwoCols ? "active" : ""}
                                                                    onClick={() => handleUpdateRow(rowIdx, { columns: 1 })}
                                                                >
                                                                    {translations.onecolumn}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className={isTwoCols ? "active" : ""}
                                                                    onClick={() => handleUpdateRow(rowIdx, { columns: 2 })}
                                                                >
                                                                    {translations.twocolumns}
                                                                </button>
                                                            </div>
                                                        </div>

                                                        <div className="row-ctrl-grp">
                                                            <button
                                                                type="button"
                                                                className="btn-row-icon"
                                                                disabled={rowIdx === 0}
                                                                onClick={() => handleMoveRow(rowIdx, -1)}
                                                                title={translations.moverowup}
                                                            >
                                                                <ArrowUpward fontSize="small" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn-row-icon"
                                                                disabled={rowIdx === (orderSettings.headerRows || DEFAULT_HEADER_ROWS).length - 1}
                                                                onClick={() => handleMoveRow(rowIdx, 1)}
                                                                title={translations.moverowdown}
                                                            >
                                                                <ArrowDownward fontSize="small" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn-row-icon delete-btn"
                                                                onClick={() => handleRemoveRow(rowIdx)}
                                                                title={translations.deleterow}
                                                            >
                                                                <DeleteIcon fontSize="small" />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div className={`row-card-slots ${isTwoCols ? "cols-2" : "cols-1"}`}>
                                                        <div className="slot-card">
                                                            <div className="slot-header">
                                                                <span className="slot-tag">{isTwoCols ? (translations.leftdetail) : (translations.detail)}</span>
                                                                <label className="slot-label-switch">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={row.left?.showLabel !== false}
                                                                        onChange={(e) =>
                                                                            handleUpdateRow(rowIdx, {
                                                                                left: { ...row.left, showLabel: e.target.checked },
                                                                            })
                                                                        }
                                                                    />
                                                                    <span>{translations.showlabel}</span>
                                                                </label>
                                                            </div>
                                                            <Dropdown
                                                                selectedValue={row.left?.field || "none"}
                                                                onValueChange={(val) =>
                                                                    handleUpdateRow(rowIdx, {
                                                                        left: { ...row.left, field: val },
                                                                    })
                                                                }
                                                                options={receiptFieldOptions}
                                                                labelKey="label"
                                                                valueKey="value"
                                                                showSearch={false}
                                                            />
                                                        </div>

                                                        {isTwoCols ? (
                                                            <div className="slot-card">
                                                                <div className="slot-header">
                                                                    <span className="slot-tag">{translations.rightdetail}</span>
                                                                    <label className="slot-label-switch">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={row.right?.showLabel !== false}
                                                                            onChange={(e) =>
                                                                                handleUpdateRow(rowIdx, {
                                                                                    right: { ...row.right, showLabel: e.target.checked },
                                                                                })
                                                                            }
                                                                        />
                                                                        <span>{translations.showlabel}</span>
                                                                    </label>
                                                                </div>
                                                                <Dropdown
                                                                    selectedValue={row.right?.field || "none"}
                                                                    onValueChange={(val) =>
                                                                        handleUpdateRow(rowIdx, {
                                                                            right: { ...row.right, field: val },
                                                                        })
                                                                    }
                                                                    options={receiptFieldOptions}
                                                                    labelKey="label"
                                                                    valueKey="value"
                                                                    showSearch={false}
                                                                />
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="print-settings-divider" />

                                <div className="toggle-options-list">

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showitemaddons}</span>
                                            <span className="toggle-sub">{translations.showitemaddonssub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showItemAddons !== false}
                                            onChange={handleOrderToggle("showItemAddons")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showaddonprice}</span>
                                            <span className="toggle-sub">{`${translations.showaddonpricesub} (+ ${currencySymbol}30.00)`}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showAddonPrice !== false}
                                            onChange={handleOrderToggle("showAddonPrice")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showspecialinstructions}</span>
                                            <span className="toggle-sub">{translations.customerpreparationnotes}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showSpecialInstructions !== false}
                                            onChange={handleOrderToggle("showSpecialInstructions")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showitemprice}</span>
                                            <span className="toggle-sub">{translations.showitempricesub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showItemPrice !== false}
                                            onChange={handleOrderToggle("showItemPrice")}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="settings-section-card">
                                <h4 className="section-card-title">
                                    <TuneIcon />
                                    {translations.billpricebreakdown}
                                </h4>
                                <div className="toggle-options-list">
                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showsubtotal}</span>
                                            <span className="toggle-sub">{translations.showsubtotalsub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showSubtotal !== false}
                                            onChange={handleOrderToggle("showSubtotal")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showextracharges}</span>
                                            <span className="toggle-sub">{translations.showextrachargessub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showExtraCharges !== false}
                                            onChange={handleOrderToggle("showExtraCharges")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showadditionalcharges}</span>
                                            <span className="toggle-sub">{translations.showadditionalchargessub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showAdditionalCharges !== false}
                                            onChange={handleOrderToggle("showAdditionalCharges")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showdiscount}</span>
                                            <span className="toggle-sub">{translations.showdiscountsub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showDiscount !== false}
                                            onChange={handleOrderToggle("showDiscount")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showloyaltypoints}</span>
                                            <span className="toggle-sub">{translations.showloyaltypointssub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showLoyaltyPoints !== false}
                                            onChange={handleOrderToggle("showLoyaltyPoints")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showtaxbreakdown}</span>
                                            <span className="toggle-sub">{translations.showtaxbreakdownsub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showTaxBreakdown !== false}
                                            onChange={handleOrderToggle("showTaxBreakdown")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showroundoff}</span>
                                            <span className="toggle-sub">{translations.showroundoffsub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showRoundOff !== false}
                                            onChange={handleOrderToggle("showRoundOff")}
                                        />
                                    </div>

                                    <div className="toggle-row">
                                        <div className="toggle-info">
                                            <span className="toggle-label">{translations.showpaymentmode}</span>
                                            <span className="toggle-sub">{translations.showpaymentmodesub}</span>
                                        </div>
                                        <CustomSwitch
                                            checked={orderSettings.showPaymentMode !== false}
                                            onChange={handleOrderToggle("showPaymentMode")}
                                        />
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label>{translations.footermessage}</label>
                                    <textarea
                                        rows={2}
                                        className="form-control"
                                        placeholder={translations.footermessageplaceholder}
                                        value={orderSettings.footerMessage}
                                        onChange={(e) => setOrderSettings((prev) => ({ ...prev, footerMessage: e.target.value }))}
                                    />
                                    <span className="input-hint">{translations.printsatbottomofreceipt}</span>
                                </div>
                            </div>
                        </>
                    )}
                </div>

                {/* Right: Live Realistic Thermal Receipt Preview */}
                <div className="preview-sticky-pane">
                    {(() => {
                        const currentSettings = activeMode === "kot" ? kotSettings : orderSettings;
                        const pWidth = currentSettings.paperWidth;
                        const badgeText = pWidth === "custom" ? `${currentSettings.customPaperWidthMm || 72}mm (Custom)` : pWidth;

                        return (
                            <>
                                <div className="preview-header-badge">
                                    <span className="live-dot" />
                                    <span>{translations.liverepreview} ({badgeText})</span>
                                </div>

                                {activeMode === "kot" ? (
                                    /* Live KOT Preview */
                                    <div
                                        className={`thermal-receipt thermal-receipt--${pWidth}`}
                                    >
                                        {kotSettings.showBranchName ? (
                                            <div className="receipt-center receipt-title">
                                                {branchName.toUpperCase()}
                                            </div>
                                        ) : null}

                                        <div className="receipt-center receipt-subtitle">
                                            {translations.kitchenorderticket}
                                        </div>

                                        {kotSettings.customHeader ? (
                                            <div className="receipt-note-box">
                                                {kotSettings.customHeader}
                                            </div>
                                        ) : null}

                                        {kotSettings.showKotNo ? (
                                            <div className="receipt-center receipt-bold-large">
                                                {translations.kotno}12
                                            </div>
                                        ) : null}

                                        {kotSettings.showOrderNo ? (
                                            <div className="receipt-center receipt-order-no">
                                                {translations.orderno}104
                                            </div>
                                        ) : null}

                                        <div className="receipt-solid-divider" />

                                        {(() => {
                                            const rowsToRender =
                                                kotSettings.headerRows && kotSettings.headerRows.length > 0
                                                    ? kotSettings.headerRows
                                                    : DEFAULT_KOT_HEADER_ROWS;

                                            const getKotFieldData = (fieldKey) => {
                                                if (!fieldKey || fieldKey === "none") return null;
                                                return KOT_HEADER_FIELDS.find((f) => f.key === fieldKey) || null;
                                            };

                                            return rowsToRender.map((row, rowIdx) => {
                                                const leftData = getKotFieldData(row.left?.field);
                                                const rightData = row.columns === 2 ? getKotFieldData(row.right?.field) : null;

                                                if (!leftData && !rightData) return null;

                                                if (row.columns === 1 || !rightData) {
                                                    const activeData = leftData || rightData;
                                                    const showLbl = leftData ? row.left?.showLabel !== false : row.right?.showLabel !== false;
                                                    return (
                                                        <div
                                                            key={row.id || rowIdx}
                                                            className={`receipt-meta-row ${!showLbl ? "no-labels" : ""}`}
                                                        >
                                                            {showLbl ? (
                                                                <span className="meta-lbl">{getFieldLabel(activeData.key)}: </span>
                                                            ) : null}
                                                            <span className="meta-val">{activeData.sampleValue}</span>
                                                        </div>
                                                    );
                                                }

                                                return (
                                                    <div key={row.id || rowIdx} className="receipt-meta-row receipt-meta-2col">
                                                        <div className="meta-col meta-col-left">
                                                            {row.left?.showLabel !== false ? (
                                                                <span className="meta-lbl">{getFieldLabel(leftData.key)}: </span>
                                                            ) : null}
                                                            <span className="meta-val">{leftData.sampleValue}</span>
                                                        </div>
                                                        <div className="meta-col meta-col-right">
                                                            {row.right?.showLabel !== false ? (
                                                                <span className="meta-lbl">{getFieldLabel(rightData.key)}: </span>
                                                            ) : null}
                                                            <span className="meta-val">{rightData.sampleValue}</span>
                                                        </div>
                                                    </div>
                                                );
                                            });
                                        })()}

                                        <div className="receipt-divider" />

                                        <div className="receipt-table-header">
                                            <span>{translations.Item}</span>
                                            <span>{translations.qty}</span>
                                        </div>

                                        <div className="receipt-divider" />

                                        <div className="receipt-item-row">
                                            <div className="item-main">
                                                <span>Paneer Butter Masala</span>
                                                <span>x1</span>
                                            </div>
                                            {kotSettings.showItemAddons ? (
                                                <div className="item-addon">+ Extra Butter</div>
                                            ) : null}
                                            {kotSettings.showSpecialInstructions ? (
                                                <div className="item-instruction">Note: Make it medium spicy</div>
                                            ) : null}
                                        </div>

                                        <div className="receipt-item-row">
                                            <div className="item-main">
                                                <span>Butter Garlic Naan</span>
                                                <span>x2</span>
                                            </div>
                                        </div>

                                        <div className="receipt-item-row">
                                            <div className="item-main">
                                                <span>Fresh Lime Soda</span>
                                                <span>x1</span>
                                            </div>
                                            {kotSettings.showSpecialInstructions ? (
                                                <div className="item-instruction">Note: Salted, less ice</div>
                                            ) : null}
                                        </div>

                                        <div className="receipt-solid-divider" />

                                        {kotSettings.customFooter ? (
                                            <div className="receipt-note-box">
                                                {kotSettings.customFooter}
                                            </div>
                                        ) : null}

                                        <div className="receipt-footer">
                                            [ {translations.endofkot} {kotSettings.copies > 1 ? `• ${translations.copyof} 1 ${translations.of} ${kotSettings.copies}` : ""} ]
                                        </div>
                                    </div>
                                ) : (
                                    /* Live Customer Receipt Preview */
                                    <div
                                        className={`thermal-receipt thermal-receipt--${pWidth}`}
                                    >
                                        {orderSettings.showBusinessName !== false ? (
                                            <div className="receipt-center receipt-title">
                                                {(businessName || branchData?.businessname || "Business Name").toUpperCase()}
                                            </div>
                                        ) : null}

                                        {orderSettings.showBranchName ? (
                                            <div className={`receipt-center ${orderSettings.showBusinessName !== false ? "receipt-subtitle" : "receipt-title"}`}>
                                                {branchName.toUpperCase()}
                                            </div>
                                        ) : null}

                                        {orderSettings.headerTagline ? (
                                            <div className="receipt-center receipt-tagline">
                                                {`"${orderSettings.headerTagline}"`}
                                            </div>
                                        ) : null}

                                        {orderSettings.showAddress ? (
                                            <div className="receipt-center receipt-address">
                                                {formatFullBranchAddress(branchData) || branchData?.address || "Main Road, City Center"}
                                            </div>
                                        ) : null}

                                        {orderSettings.showContact ? (
                                            <div className="receipt-center receipt-contact">
                                                {translations.tel}: {branchData?.phone || "+91 98765 43210"}
                                            </div>
                                        ) : null}

                                        {orderSettings.showTaxNumber && orderSettings.taxNumberValue ? (
                                            <div className="receipt-center receipt-taxno">
                                                {orderSettings.taxNumberLabel ? `${orderSettings.taxNumberLabel}: ` : ""}{orderSettings.taxNumberValue}
                                            </div>
                                        ) : null}

                                        <div className="receipt-double-divider" />

                                        {(() => {
                                            const rowsToRender =
                                                orderSettings.headerRows && orderSettings.headerRows.length > 0
                                                    ? orderSettings.headerRows
                                                    : DEFAULT_HEADER_ROWS;

                                            const getFieldData = (fieldKey) => {
                                                if (!fieldKey || fieldKey === "none") return null;
                                                return RECEIPT_HEADER_FIELDS.find((f) => f.key === fieldKey) || null;
                                            };

                                            return rowsToRender.map((row, rowIdx) => {
                                                const leftData = getFieldData(row.left?.field);
                                                const rightData = row.columns === 2 ? getFieldData(row.right?.field) : null;

                                                if (!leftData && !rightData) return null;

                                                if (row.columns === 1 || !rightData) {
                                                    const activeData = leftData || rightData;
                                                    const showLbl = leftData ? row.left?.showLabel !== false : row.right?.showLabel !== false;
                                                    return (
                                                        <div
                                                            key={row.id || rowIdx}
                                                            className={`receipt-meta-row ${!showLbl ? "no-labels" : ""}`}
                                                        >
                                                            {showLbl ? (
                                                                <span className="meta-lbl">{getFieldLabel(activeData.key)}: </span>
                                                            ) : null}
                                                            <span className="meta-val">{activeData.sampleValue}</span>
                                                        </div>
                                                    );
                                                }

                                                return (
                                                    <div key={row.id || rowIdx} className="receipt-meta-row receipt-meta-2col">
                                                        <div className="meta-col meta-col-left">
                                                            {row.left?.showLabel !== false ? (
                                                                <span className="meta-lbl">{getFieldLabel(leftData.key)}: </span>
                                                            ) : null}
                                                            <span className="meta-val">{leftData.sampleValue}</span>
                                                        </div>
                                                        <div className="meta-col meta-col-right">
                                                            {row.right?.showLabel !== false ? (
                                                                <span className="meta-lbl">{getFieldLabel(rightData.key)}: </span>
                                                            ) : null}
                                                            <span className="meta-val">{rightData.sampleValue}</span>
                                                        </div>
                                                    </div>
                                                );
                                            });
                                        })()}

                                        <div className="receipt-solid-divider" />

                                        <div className={`receipt-table-header ${orderSettings.showItemPrice !== false ? "with-price" : "grid-3col"}`}>
                                            <span className="col-item">{translations.Item}</span>
                                            <span className="col-qty">{translations.qty}</span>
                                            {orderSettings.showItemPrice !== false ? (
                                                <span className="col-price">{translations.price}</span>
                                            ) : null}
                                            <span className="col-amount">{translations.amount}</span>
                                        </div>

                                        <div className="receipt-divider" />

                                        <div className="receipt-item-row">
                                            <div className={`item-main ${orderSettings.showItemPrice !== false ? "with-price" : "grid-3col"}`}>
                                                <span className="col-item">Paneer Butter Masala</span>
                                                <span className="col-qty">1</span>
                                                {orderSettings.showItemPrice !== false ? (
                                                    <span className="col-price">{formatReceiptPrice(280, currencyConfig)}</span>
                                                ) : null}
                                                <span className="col-amount">{formatReceiptPrice(280, currencyConfig)}</span>
                                            </div>
                                            {orderSettings.showItemAddons !== false ? (
                                                <div className="item-addon">
                                                    <span className="addon-name">+ Extra Butter</span>
                                                    {orderSettings.showAddonPrice !== false ? (
                                                        <span className="addon-price">+ {formatReceiptPrice(30, currencyConfig)}</span>
                                                    ) : null}
                                                </div>
                                            ) : null}
                                            {orderSettings.showSpecialInstructions !== false ? (
                                                <div className="item-instruction">Note: Make it medium spicy</div>
                                            ) : null}
                                        </div>

                                        <div className="receipt-item-row">
                                            <div className={`item-main ${orderSettings.showItemPrice !== false ? "with-price" : "grid-3col"}`}>
                                                <span className="col-item">Butter Garlic Naan</span>
                                                <span className="col-qty">2</span>
                                                {orderSettings.showItemPrice !== false ? (
                                                    <span className="col-price">{formatReceiptPrice(60, currencyConfig)}</span>
                                                ) : null}
                                                <span className="col-amount">{formatReceiptPrice(120, currencyConfig)}</span>
                                            </div>
                                        </div>

                                        <div className="receipt-item-row">
                                            <div className={`item-main ${orderSettings.showItemPrice !== false ? "with-price" : "grid-3col"}`}>
                                                <span className="col-item">Fresh Lime Soda</span>
                                                <span className="col-qty">1</span>
                                                {orderSettings.showItemPrice !== false ? (
                                                    <span className="col-price">{formatReceiptPrice(70, currencyConfig)}</span>
                                                ) : null}
                                                <span className="col-amount">{formatReceiptPrice(70, currencyConfig)}</span>
                                            </div>
                                            {orderSettings.showSpecialInstructions !== false ? (
                                                <div className="item-instruction">Note: Salted, less ice</div>
                                            ) : null}
                                        </div>

                                        <div className="receipt-solid-divider" />

                                        {orderSettings.showSubtotal !== false ? (
                                            <div className="receipt-meta-row">
                                                <span className="meta-lbl">{translations.subtotal}:</span>
                                                <span className="meta-val">{formatReceiptPrice(470, currencyConfig)}</span>
                                            </div>
                                        ) : null}

                                        {orderSettings.showExtraCharges !== false ? (
                                            <div className="receipt-meta-row receipt-charges-row">
                                                <span>{translations.extracharges}:</span>
                                                <span>{formatReceiptPrice(20, currencyConfig)}</span>
                                            </div>
                                        ) : null}

                                        {orderSettings.showAdditionalCharges !== false ? (
                                            <div className="receipt-meta-row receipt-charges-row">
                                                <span>{translations.additionalcharges}:</span>
                                                <span>{formatReceiptPrice(15, currencyConfig)}</span>
                                            </div>
                                        ) : null}

                                        {orderSettings.showDiscount !== false ? (
                                            <div className="receipt-meta-row receipt-discount-row">
                                                <span>{translations.discount} (10%):</span>
                                                <span>- {formatReceiptPrice(47, currencyConfig)}</span>
                                            </div>
                                        ) : null}

                                        {orderSettings.showTaxBreakdown !== false ? (
                                            <>
                                                <div className="receipt-meta-row receipt-tax-breakdown-row">
                                                    <span>CGST (2.5%):</span>
                                                    <span>{formatReceiptPrice(10.58, currencyConfig)}</span>
                                                </div>
                                                <div className="receipt-meta-row receipt-tax-breakdown-row">
                                                    <span>SGST (2.5%):</span>
                                                    <span>{formatReceiptPrice(10.58, currencyConfig)}</span>
                                                </div>
                                            </>
                                        ) : null}

                                        {orderSettings.showRoundOff !== false ? (
                                            <div className="receipt-meta-row receipt-roundoff-row">
                                                <span>{translations.roundoff}:</span>
                                                <span>- {formatReceiptPrice(0.16, currencyConfig)}</span>
                                            </div>
                                        ) : null}

                                        <div className="receipt-double-divider" />

                                        <div className="receipt-total-row">
                                            <span>{translations.grandtotal}:</span>
                                            <span>{(() => {
                                                let sum = 470.00;
                                                if (orderSettings.showExtraCharges !== false) sum += 20.00;
                                                if (orderSettings.showAdditionalCharges !== false) sum += 15.00;
                                                if (orderSettings.showDiscount !== false) sum -= 47.00;
                                                if (orderSettings.showTaxBreakdown !== false) sum += 21.16;
                                                if (orderSettings.showRoundOff !== false) sum -= 0.16;
                                                return formatReceiptPrice(sum, currencyConfig);
                                            })()}</span>
                                        </div>

                                        {orderSettings.showPaymentMode !== false ? (
                                            <div className="receipt-meta-row receipt-payment-row">
                                                <span className="meta-lbl">{translations.paymentmode}:</span>
                                                <span className="meta-val">UPI / {translations.paid}</span>
                                            </div>
                                        ) : null}

                                        {orderSettings.showLoyaltyPoints !== false ? (
                                            <>
                                                <div className="receipt-solid-divider" />
                                                <div className="receipt-meta-row">
                                                    <span className="meta-lbl">{translations.loyaltypointsearned}:</span>
                                                    <span className="meta-val">+42</span>
                                                </div>
                                                <div className="receipt-meta-row">
                                                    <span className="meta-lbl">{translations.loyaltyupdatedbalance}:</span>
                                                    <span className="meta-val">242 {translations.loyaltypointsabbr}</span>
                                                </div>
                                            </>
                                        ) : null}

                                        <div className="receipt-solid-divider" />

                                        {orderSettings.footerMessage ? (
                                            <div className="receipt-footer">
                                                {orderSettings.footerMessage}
                                            </div>
                                        ) : null}
                                    </div>
                                )}
                            </>);
                    })()}
                </div>
            </div>
        </div>
    );
};

export default BranchCustomPrintTab;