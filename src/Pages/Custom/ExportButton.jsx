import React, { useState } from 'react';
import { IconButton, Tooltip } from '@mui/material';
import ExportIcon from '@mui/icons-material/IosShare';
import { useLanguage } from '../../Context/useLanguage';
import ExportModal from './ExportModal';

const ExportButton = React.forwardRef(({ onExport, disabled = false, options }, ref) => {
    const { translations } = useLanguage();
    const [isExportModalOpen, setIsExportModalOpen] = useState(false);

    return (
        <span ref={ref} className="export-button-wrapper">
            <Tooltip title={translations.export} arrow>
                <span>
                    <IconButton
                        className="export-icon-btn"
                        onClick={() => setIsExportModalOpen(true)}
                        disabled={disabled}
                    >
                        <ExportIcon />
                    </IconButton>
                </span>
            </Tooltip>

            <ExportModal
                open={isExportModalOpen}
                onClose={() => setIsExportModalOpen(false)}
                onExport={onExport}
                options={options}
                isLoading={disabled}
            />
        </span>
    );
});

ExportButton.displayName = 'ExportButton';

export default ExportButton;