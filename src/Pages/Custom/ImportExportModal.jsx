import { useState, useRef, useEffect, useCallback } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/Download';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import IosShareIcon from '@mui/icons-material/IosShare';
import * as XLSX from 'xlsx';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { useNavigate } from 'react-router-dom';
import '../../Scss/Pages/Custom/importexportmodal.scss';

const ImportExportModal = ({
    open,
    onClose,
    canImport = true,
    canExport = true,
    onImportSuccess,
    onExport,
    exportLoading = false,
    options,
    defaultTab = "import"
}) => {
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    // Tab state
    const resolveInitialTab = useCallback(() => {
        if (canImport && !canExport) return "import";
        if (!canImport && canExport) return "export";
        return defaultTab === "export" ? "export" : "import";
    }, [canImport, canExport, defaultTab]);

    const [activeTab, setActiveTab] = useState(resolveInitialTab);

    // Export state
    const defaultExportOptions = [
        { label: "CSV", value: "csv" },
        { label: "Excel", value: "excel" }
    ];
    const exportOptions = options && options.length > 0 ? options : defaultExportOptions;
    const [exportFormat, setExportFormat] = useState(exportOptions[0]?.value || "csv");

    // Import state
    const [file, setFile] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [parsedRows, setParsedRows] = useState([]);
    const [previewRows, setPreviewRows] = useState([]);
    const [stats, setStats] = useState({ total: 0, valid: 0, invalid: 0 });
    const [isParsing, setIsParsing] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [alert, setAlert] = useState(null);
    const [menus, setMenus] = useState([]);
    const [categories, setCategories] = useState([]);
    const fileInputRef = useRef(null);

    // Fetch menus and categories for template & preview validation
    const fetchReferences = useCallback(async () => {
        if (!token || !ownerId || !canImport) return;
        try {
            const [menusRes, catsRes] = await Promise.all([
                fetch(`${adminPanelBackendPath}/Owner/Menu/GetMenu_statustrue/${ownerId}`, {
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                }),
                fetch(`${adminPanelBackendPath}/Owner/Menu/GetCategories_statustrue/${ownerId}`, {
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                })
            ]);
            if (menusRes.ok) {
                const menuData = await menusRes.json();
                if (Array.isArray(menuData)) setMenus(menuData);
            }
            if (catsRes.ok) {
                const catData = await catsRes.json();
                if (Array.isArray(catData)) setCategories(catData);
            }
        } catch (err) {
            console.error("Error fetching reference data for import:", err);
        }
    }, [adminPanelBackendPath, canImport, ownerId, token]);

    useEffect(() => {
        if (open) {
            setActiveTab(resolveInitialTab());
            if (canImport) fetchReferences();
        } else {
            // Reset state on close
            setFile(null);
            setParsedRows([]);
            setPreviewRows([]);
            setStats({ total: 0, valid: 0, invalid: 0 });
            setAlert(null);
            setIsDragging(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    }, [open, canImport, canExport, resolveInitialTab, fetchReferences]);

    if (!open) return null;

    // Reset current file to allow multiple imports
    const handleResetFile = () => {
        setFile(null);
        setParsedRows([]);
        setPreviewRows([]);
        setStats({ total: 0, valid: 0, invalid: 0 });
        setAlert(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    // Download Sample Template
    const handleDownloadTemplate = (format = "csv") => {
        const headers = [
            translations.itemname,
            translations.itemdescription,
            translations.itemtype,
            translations.preparationtime,
            translations.menuname,
            translations.itemcategoryname,
            translations.sku,
            translations.primarybarcode
        ];

        const defaultMenu = menus[0]?.menuname || "Main Dining";
        const defaultCategory = categories[0]?.itemcategoryname || "Chef Mains";

        const sampleRows = [
            [
                "Margherita Pizza",
                "Wood-fired thin crust pizza with San Marzano tomato sauce, fresh mozzarella, and basil",
                "Veg",
                "15",
                defaultMenu,
                defaultCategory,
                "PIZZA-001",
                ""
            ],
            [
                "Smoked Salmon Royale",
                "Poached eggs on toasted brioche with smoked Tasmanian salmon and hollandaise",
                "Non-Veg",
                "18",
                defaultMenu,
                defaultCategory,
                "SALMON-002",
                ""
            ],
            [
                "Tahitian Vanilla Panna Cotta",
                "Silky vanilla bean panna cotta served with seasonal berries and coulis",
                "Veg",
                "10",
                defaultMenu,
                defaultCategory,
                "DESSERT-003",
                ""
            ]
        ];

        const aoaData = [headers, ...sampleRows];
        const worksheet = XLSX.utils.aoa_to_sheet(aoaData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Items");

        worksheet['!cols'] = [
            { wch: 26 },
            { wch: 45 },
            { wch: 14 },
            { wch: 18 },
            { wch: 20 },
            { wch: 22 },
            { wch: 16 },
            { wch: 18 }
        ];

        const baseFileName = "Item_Import_Template";
        if (format === "csv") {
            const csvOutput = XLSX.utils.sheet_to_csv(worksheet);
            const blob = new Blob(["\uFEFF" + csvOutput], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.setAttribute("download", `${baseFileName}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } else {
            XLSX.writeFile(workbook, `${baseFileName}.xlsx`);
        }
    };

    const findColumnValue = (row, candidates) => {
        const keys = Object.keys(row);
        for (const candidate of candidates) {
            const cleanCandidate = candidate.toLowerCase().replace(/[^a-z0-9]/g, "");
            const matchedKey = keys.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, "") === cleanCandidate);
            if (matchedKey && row[matchedKey] !== undefined && row[matchedKey] !== null) {
                return String(row[matchedKey]).trim();
            }
        }
        return "";
    };

    const processFile = async (selectedFile) => {
        if (!selectedFile) return;

        const allowedExts = ["csv", "xlsx", "xls"];
        const ext = selectedFile.name.split(".").pop().toLowerCase();
        if (!allowedExts.includes(ext)) {
            setAlert({
                type: "error",
                message: translations.invalidImportFileExtension
            });
            setFile(null);
            setParsedRows([]);
            setPreviewRows([]);
            setStats({ total: 0, valid: 0, invalid: 0 });
            if (fileInputRef.current) fileInputRef.current.value = "";
            return;
        }

        setIsParsing(true);
        setAlert(null);
        setFile(selectedFile);

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const firstSheetName = workbook.SheetNames[0];
                if (!firstSheetName) {
                    setAlert({
                        type: "error",
                        message: translations.emptySpreadsheetFile
                    });
                    setParsedRows([]);
                    setPreviewRows([]);
                    setStats({ total: 0, valid: 0, invalid: 0 });
                    setIsParsing(false);
                    return;
                }
                const worksheet = workbook.Sheets[firstSheetName];
                const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

                if (!rawRows || rawRows.length === 0) {
                    setAlert({
                        type: "error",
                        message: translations.emptySpreadsheetFile
                    });
                    setParsedRows([]);
                    setPreviewRows([]);
                    setStats({ total: 0, valid: 0, invalid: 0 });
                    setIsParsing(false);
                    return;
                }

                // 1. Check if required columns exist in the file
                const firstRow = rawRows[0];
                const columnKeys = Object.keys(firstRow);
                const hasItemNameCol = columnKeys.some(k => ["itemname", "item name", "name", "item", "item_name"].includes(k.toLowerCase().replace(/[^a-z0-9]/g, "")));
                const hasMenuCol = columnKeys.some(k => ["menuname", "menu name", "menu"].includes(k.toLowerCase().replace(/[^a-z0-9]/g, "")));
                const hasCategoryCol = columnKeys.some(k => ["itemcategoryname", "item category name", "item category", "category name", "category", "itemcategory"].includes(k.toLowerCase().replace(/[^a-z0-9]/g, "")));

                if (!hasItemNameCol || !hasMenuCol || !hasCategoryCol) {
                    const missing = [];
                    if (!hasItemNameCol) missing.push(translations.itemname);
                    if (!hasMenuCol) missing.push(translations.menuname);
                    if (!hasCategoryCol) missing.push(translations.itemcategoryname);

                    setAlert({
                        type: "error",
                        message: `${translations.missingRequiredColumns} (${missing.join(", ")})`
                    });
                    setParsedRows([]);
                    setPreviewRows([]);
                    setStats({ total: rawRows.length, valid: 0, invalid: rawRows.length });
                    setIsParsing(false);
                    return;
                }

                // 2. Validate row data and check database references (Menu and Category)
                const validList = [];
                const previewList = [];
                let invalidCount = 0;
                const errorsList = [];

                rawRows.forEach((r, idx) => {
                    const rowNumber = idx + 2;
                    const itemName = findColumnValue(r, ["itemname", "item name", "name", "item", "item_name"]);
                    const desc = findColumnValue(r, ["description", "itemdescription", "item description", "desc"]);
                    const rawType = findColumnValue(r, ["itemtype", "item type", "type"]);
                    const rawPrep = findColumnValue(r, ["preparationtime", "preparation time", "prep time", "preptime", "preparation time mins", "time"]);
                    const menuName = findColumnValue(r, ["menuname", "menu name", "menu"]);
                    const categoryName = findColumnValue(r, ["itemcategoryname", "item category name", "item category", "category name", "category"]);
                    const sku = findColumnValue(r, ["sku", "itemcode", "item code", "code"]);
                    const barcode = findColumnValue(r, ["barcode", "primarybarcode", "primary barcode", "ean", "upc"]);

                    const rowErrors = [];

                    // Required Item Name
                    if (!itemName) {
                        rowErrors.push(translations.itemNameRequired);
                    }

                    // Check Menu in Database
                    let matchedMenu = null;
                    if (!menuName) {
                        rowErrors.push(translations.menuNameRequired);
                    } else {
                        matchedMenu = menus.find(m =>
                            String(m.menuid) === String(menuName) ||
                            (m.menuname && m.menuname.trim().toLowerCase() === menuName.toLowerCase())
                        );
                        if (!matchedMenu) {
                            rowErrors.push(`${translations.menuNotFoundInDb}: "${menuName}"`);
                        }
                    }

                    // Check Category in Database
                    let matchedCategory = null;
                    if (!categoryName) {
                        rowErrors.push(translations.categoryNameRequired);
                    } else {
                        matchedCategory = categories.find(c =>
                            String(c.itemcategoryid) === String(categoryName) ||
                            (c.itemcategoryname && c.itemcategoryname.trim().toLowerCase() === categoryName.toLowerCase())
                        );
                        if (!matchedCategory) {
                            rowErrors.push(`${translations.categoryNotFoundInDb}: "${categoryName}"`);
                        }
                    }

                    const cleanTypeLower = rawType.toLowerCase().replace(/[^a-z]/g, "");
                    const itemType = (cleanTypeLower === "nonveg" || cleanTypeLower === "nonvegetarian") ? "Non-Veg" : "Veg";

                    const prepNum = parseInt(rawPrep.replace(/\D+/g, ""), 10);
                    const prepTime = (!isNaN(prepNum) && prepNum > 0) ? prepNum : 15;

                    const isValid = rowErrors.length === 0;

                    const rowObj = {
                        itemname: itemName,
                        description: desc || "-",
                        itemtype: itemType,
                        preparationtime: prepTime,
                        menuname: matchedMenu ? matchedMenu.menuname : menuName,
                        menuid: matchedMenu ? matchedMenu.menuid : null,
                        itemcategoryname: matchedCategory ? matchedCategory.itemcategoryname : categoryName,
                        itemcategoryid: matchedCategory ? matchedCategory.itemcategoryid : null,
                        ...(sku ? { sku } : {}),
                        ...(barcode ? { barcode } : {}),
                        isValid,
                        errors: rowErrors
                    };

                    if (isValid) {
                        validList.push(rowObj);
                    } else {
                        invalidCount++;
                        errorsList.push(`Row ${rowNumber}: ${rowErrors.join(", ")}`);
                        previewList.push({ ...rowObj, id: rowNumber, rowNumber });
                    }
                });

                setParsedRows(validList);
                setPreviewRows(previewList);
                setStats({
                    total: rawRows.length,
                    valid: validList.length,
                    invalid: invalidCount
                });

                if (validList.length === 0) {
                    setAlert({
                        type: "error",
                        message: errorsList.slice(0, 3).join("; ") || translations.noItemsToImport
                    });
                } else if (invalidCount > 0) {
                    setAlert({
                        type: "error",
                        message: `${invalidCount} ${translations.rowErrorsFound}: ${errorsList.slice(0, 2).join("; ")}`
                    });
                }
            } catch (err) {
                console.error("Error reading spreadsheet file:", err);
                setAlert({
                    type: "error",
                    message: translations.failedToParseFile
                });
            } finally {
                setIsParsing(false);
            }
        };

        reader.onerror = () => {
            setAlert({
                type: "error",
                message: translations.failedToParseFile
            });
            setIsParsing(false);
        };

        reader.readAsArrayBuffer(selectedFile);
    };

    const handleFileChange = (e) => {
        const selected = e.target.files?.[0];
        if (selected) processFile(selected);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        const droppedFile = e.dataTransfer.files?.[0];
        if (droppedFile) processFile(droppedFile);
    };

    // Submit import
    const handleSubmitImport = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        if (!parsedRows || parsedRows.length === 0) {
            setAlert({ type: "error", message: translations.noItemsToImport });
            return;
        }

        setIsSubmitting(true);
        setAlert(null);

        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/ImportItems/${ownerId}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify({ items: parsedRows })
            });

            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) {
                setIsSubmitting(false);
                return;
            }

            if (response.ok) {
                const importedCount = result.importedCount ?? parsedRows.length;
                const skippedCount = result.skippedCount ?? 0;

                let successMsg = `${translations.importSuccess}: ${importedCount} ${translations.itemsFound}`;
                if (skippedCount > 0) {
                    successMsg += ` (${skippedCount} ${translations.duplicateSkipped})`;
                }

                setAlert({ type: "success", message: successMsg });

                if (onImportSuccess) {
                    onImportSuccess({ importedCount, skippedCount });
                }

                setParsedRows([]);
                setPreviewRows([]);
                setFile(null);
                if (fileInputRef.current) fileInputRef.current.value = "";
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "No items provided for import": translations.noItemsToImport,
                    "Server error": translations.servererror
                };
                setAlert({
                    type: "error",
                    message: errorMessages[result.message] || result.message || translations.servererror
                });
            }
        } catch (err) {
            console.error("Error submitting items import:", err);
            setAlert({ type: "error", message: translations.servererror });
        } finally {
            setIsSubmitting(false);
        }
    };

    // Submit export
    const handleTriggerExport = async () => {
        if (onExport) {
            await onExport(exportFormat);
        }
        if (onClose) {
            onClose();
        }
    };

    const formatBytes = (bytes) => {
        if (!bytes || bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    };

    const showTabs = canImport && canExport;

    return (
        <>
            <div className="modal fade show import-export-modal" tabIndex="-1" onClick={onClose}>
                <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
                    <div className="modal-content">
                        {/* Header */}
                        <div className="modal-header">
                            {showTabs ? (
                                <div className="modal-tab-nav" role="tablist">
                                    <button
                                        type="button"
                                        role="tab"
                                        aria-selected={activeTab === "import"}
                                        className={`tab-btn ${activeTab === "import" ? "active" : ""}`}
                                        onClick={() => { setActiveTab("import"); setAlert(null); }}
                                    >
                                        <FileUploadOutlinedIcon className="tab-icon" />
                                        {translations.import}
                                    </button>
                                    <button
                                        type="button"
                                        role="tab"
                                        aria-selected={activeTab === "export"}
                                        className={`tab-btn ${activeTab === "export" ? "active" : ""}`}
                                        onClick={() => { setActiveTab("export"); setAlert(null); }}
                                    >
                                        <IosShareIcon className="tab-icon" />
                                        {translations.export}
                                    </button>
                                </div>
                            ) : (
                                <h5 className="modal-title">
                                    {activeTab === "import"
                                        ? translations.importItems
                                        : translations.export}
                                </h5>
                            )}
                            <button
                                type="button"
                                className="btn-close closebtn"
                                onClick={onClose}
                                disabled={isSubmitting || exportLoading}
                                aria-label={translations.close}
                            ></button>
                        </div>

                        {/* Body */}
                        <div className="modal-body">
                            {activeTab === "export" ? (
                                /* EXPORT TAB CONTENT */
                                <div className="export-tab-body">
                                    <label className="export-format-label">{translations.exportFormat}</label>
                                    <div className="format-tabs-group" role="tablist">
                                        {exportOptions.map((opt) => {
                                            const isSelected = exportFormat === opt.value;
                                            return (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={isSelected}
                                                    className={`format-tab-btn ${isSelected ? "active" : ""}`}
                                                    onClick={() => setExportFormat(opt.value)}
                                                >
                                                    {opt.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : (
                                /* IMPORT TAB CONTENT */
                                <>
                                    {alert && (
                                        <div className={`import-alert-box ${alert.type}`}>
                                            {alert.type === "success" && <CheckCircleIcon fontSize="small" className="alert-status-icon" />}
                                            {alert.message}
                                        </div>
                                    )}

                                    {/* Template Bar */}
                                    <div className="import-template-bar">
                                        <span className="template-label">
                                            <DownloadIcon fontSize="small" className="template-download-icon" />
                                            {translations.sampleTemplate}:
                                        </span>
                                        <div className="template-btn-group">
                                            <button
                                                type="button"
                                                className="btn-template"
                                                onClick={() => handleDownloadTemplate("csv")}
                                            >
                                                CSV
                                            </button>
                                            <button
                                                type="button"
                                                className="btn-template"
                                                onClick={() => handleDownloadTemplate("excel")}
                                            >
                                                Excel (.xlsx)
                                            </button>
                                        </div>
                                    </div>

                                    {/* Hidden input */}
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept=".csv, .xlsx, .xls, text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                                        className="import-file-hidden"
                                        onChange={handleFileChange}
                                    />

                                    {/* Dropzone or file pill */}
                                    {!file ? (
                                        <div
                                            className={`import-dropzone ${isDragging ? "drag-over" : ""}`}
                                            onClick={() => fileInputRef.current?.click()}
                                            onDragOver={handleDragOver}
                                            onDragLeave={handleDragLeave}
                                            onDrop={handleDrop}
                                        >
                                            <CloudUploadIcon className="dropzone-icon" />
                                            <div className="dropzone-title">
                                                {translations.dragAndDropFile}
                                            </div>
                                            <div className="dropzone-hint">
                                                {translations.supportedFormats}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="import-file-pill">
                                            <div className="file-meta">
                                                <InsertDriveFileIcon className="file-icon" />
                                                <span className="file-name" title={file.name}>{file.name}</span>
                                                <span className="file-size">({formatBytes(file.size)})</span>
                                            </div>
                                            <button
                                                type="button"
                                                className="btn-remove-file"
                                                onClick={handleResetFile}
                                                disabled={isSubmitting}
                                                title={translations.cancel}
                                            >
                                                <CloseIcon fontSize="small" />
                                            </button>
                                        </div>
                                    )}

                                    {/* Parsing indicator */}
                                    {isParsing && (
                                        <div className="import-parsing-box">
                                            <CircularProgress size={22} />
                                            <span className="import-parsing-text">{translations.parsingfile}</span>
                                        </div>
                                    )}

                                    {/* Stats */}
                                    {file && !isParsing && stats.total > 0 && (
                                        <div className="import-stats-bar">
                                            <span className="stat-badge stat-total">
                                                {translations.totalRecords}: {stats.total}
                                            </span>
                                            <span className="stat-badge stat-valid">
                                                {translations.readyToImport}: {stats.valid}
                                            </span>
                                            {stats.invalid > 0 && (
                                                <span className="stat-badge stat-skipped">
                                                    {translations.invalidItems}: {stats.invalid}
                                                </span>
                                            )}
                                        </div>
                                    )}

                                    {/* All items valid state notice */}
                                    {file && !isParsing && stats.total > 0 && stats.invalid === 0 && (
                                        <div className="import-all-valid-box">
                                            <CheckCircleIcon className="valid-status-icon" />
                                            <span>{translations.allRowsValid}</span>
                                        </div>
                                    )}

                                    {/* Preview Table for Invalid Items */}
                                    {file && !isParsing && previewRows.length > 0 && (
                                        <div className="import-preview-box">
                                            <table>
                                                <thead>
                                                    <tr>
                                                        <th>#</th>
                                                        <th>{translations.status}</th>
                                                        <th>{translations.itemname}</th>
                                                        <th>{translations.itemtype}</th>
                                                        <th>{translations.preparationtime}</th>
                                                        <th>{translations.menuname}</th>
                                                        <th>{translations.itemcategoryname}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {previewRows.map((row) => (
                                                        <tr key={row.rowNumber}>
                                                            <td title={`${translations.row} ${row.rowNumber}`}>{row.rowNumber}</td>
                                                            <td>
                                                                <span className="pill-type nonveg is-invalid-cell" title={row.errors?.join(", ")}>
                                                                    {row.errors?.join(", ") || translations.invalid}
                                                                </span>
                                                            </td>
                                                            <td className="row-item-name-cell">{row.itemname || <span className="item-required-warning">({translations.itemNameRequired})</span>}</td>
                                                            <td>
                                                                <span className={`pill-type ${row.itemtype === "Non-Veg" ? "nonveg" : "veg"}`}>
                                                                    {row.itemtype === "Veg" ? translations.veg : translations.nonveg}
                                                                </span>
                                                            </td>
                                                            <td>{row.preparationtime} {translations.mins}</td>
                                                            <td>{row.menuname || "-"}</td>
                                                            <td>{row.itemcategoryname || "-"}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="modal-footer">
                            {activeTab === "export" ? (
                                <>
                                    <button
                                        type="button"
                                        className="btn-cancel"
                                        onClick={onClose}
                                        disabled={exportLoading}
                                    >
                                        {translations.cancel}
                                    </button>
                                    <button
                                        type="button"
                                        className="btn-submit"
                                        onClick={handleTriggerExport}
                                        disabled={exportLoading}
                                    >
                                        {exportLoading ? (
                                            <>
                                                <CircularProgress size={16} className="btn-spinner" />
                                                <span>{translations.exporting}</span>
                                            </>
                                        ) : (
                                            translations.export
                                        )}
                                    </button>
                                </>
                            ) : (
                                <>
                                    {alert && alert.type === "success" && (
                                        <button
                                            type="button"
                                            className="btn-import-more"
                                            onClick={handleResetFile}
                                            disabled={isSubmitting}
                                        >
                                            {translations.importMore}
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        className="btn-cancel"
                                        onClick={onClose}
                                        disabled={isSubmitting}
                                    >
                                        {translations.close}
                                    </button>
                                    <button
                                        type="button"
                                        className="btn-submit"
                                        onClick={handleSubmitImport}
                                        disabled={isSubmitting || parsedRows.length === 0}
                                    >
                                        {isSubmitting ? (
                                            <>
                                                <CircularProgress size={16} className="btn-spinner" />
                                                <span>{translations.uploading}</span>
                                            </>
                                        ) : (
                                            `${translations.import} ${parsedRows.length > 0 ? `(${parsedRows.length})` : ""}`
                                        )}
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>
            <div className="modal-backdrop fade show import-export-modal-backdrop" onClick={onClose}></div>
        </>
    );
};

export default ImportExportModal;

