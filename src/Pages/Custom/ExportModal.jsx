import { useState, useEffect } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import { useLanguage } from '../../Context/useLanguage';
import "../../Scss/Pages/Custom/exportmodal.scss";

const ExportModal = ({
    open,
    onClose,
    onExport,
    options,
    headingname,
    isLoading = false,
    confirmText,
    cancelText
}) => {
    const { translations } = useLanguage();
    const defaultOptions = [
        { label: "CSV", value: "csv" },
        { label: "Excel", value: "excel" }
    ];
    const formatOptions = options && options.length > 0 ? options : defaultOptions;
    const [exportFormat, setExportFormat] = useState(formatOptions[0]?.value || "csv");

    useEffect(() => {
        if (formatOptions.length > 0 && !formatOptions.some(opt => opt.value === exportFormat)) {
            setExportFormat(formatOptions[0].value);
        }
    }, [options, formatOptions, exportFormat]);

    if (!open) return null;

    const handleExport = async () => {
        if (onExport) {
            await onExport(exportFormat);
        }
        if (onClose) {
            onClose();
        }
    };

    return (
        <>
            <div
                className="modal fade show export-modal"
                tabIndex="-1"
                onClick={onClose}
            >
                <div
                    className="modal-dialog modal-dialog-centered"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title">{headingname || translations.export}</h5>
                            <button
                                type="button"
                                className="btn-close closebtn"
                                onClick={onClose}
                                disabled={isLoading}
                                aria-label={translations.close}
                            ></button>
                        </div>
                        <div className="modal-body">
                            <div className="export-format-tabs">
                                <label className="export-format-label">{translations.exportFormat}</label>
                                <div className="format-tabs-group" role="tablist" aria-label={translations.exportFormat}>
                                    {formatOptions.map((opt) => {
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
                        </div>
                        <div className="modal-footer">
                            <button
                                type="button"
                                className="btn btn-secondary cancelbtn"
                                onClick={onClose}
                                disabled={isLoading}
                            >
                                {cancelText || translations.cancel}
                            </button>
                            <button
                                type="button"
                                className="btn btn-primary"
                                onClick={handleExport}
                                disabled={isLoading}
                            >
                                {isLoading ? (
                                    <CircularProgress size={20} className="export-spinner" />
                                ) : (
                                    confirmText || translations.export
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <div
                className="modal-backdrop fade show export-modal-backdrop"
                onClick={onClose}
            ></div>
        </>
    );
};

export default ExportModal;