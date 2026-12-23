import React, { useState } from 'react';
import { IconButton, Tooltip } from '@mui/material';
import ImportExportIcon from '@mui/icons-material/ImportExport';
import { useLanguage } from '../../Context/useLanguage';
import ImportExportModal from './ImportExportModal';

const ImportExportButton = React.forwardRef(({
    canImport = true,
    canExport = true,
    onImportSuccess,
    onExport,
    exportLoading = false,
    disabled = false,
    options,
    defaultTab = "import"
}, ref) => {
    const { translations } = useLanguage();
    const [isModalOpen, setIsModalOpen] = useState(false);

    // If neither permission is granted, hide the icon entirely
    if (!canImport && !canExport) {
        return null;
    }

    const tooltipTitle = (canImport && canExport)
        ? translations.importExport
        : canImport
            ? translations.import
            : translations.export;

    return (
        <span ref={ref} className="export-button-wrapper">
            <Tooltip title={tooltipTitle} arrow>
                <span>
                    <IconButton
                        className="export-icon-btn"
                        onClick={() => setIsModalOpen(true)}
                        disabled={disabled || exportLoading}
                        aria-label={tooltipTitle}
                    >
                        <ImportExportIcon />
                    </IconButton>
                </span>
            </Tooltip>

            <ImportExportModal
                open={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                canImport={canImport}
                canExport={canExport}
                onImportSuccess={onImportSuccess}
                onExport={onExport}
                exportLoading={exportLoading}
                options={options}
                defaultTab={defaultTab}
            />
        </span>
    );
});

ImportExportButton.displayName = 'ImportExportButton';

export default ImportExportButton;

