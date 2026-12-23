import React from 'react';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { IconButton, Tooltip } from '@mui/material';
import { useLanguage } from '../../Context/useLanguage';

const ViewButton = React.forwardRef(({ onClick, disabled = false, size = "small", tooltipTitle, ...props }, ref) => {
    const { translations } = useLanguage();

    return (
        <Tooltip title={tooltipTitle || translations.viewdetails} arrow>
            <span ref={ref} {...props}>
                <IconButton
                    size={size}
                    onClick={onClick}
                    disabled={disabled}
                    aria-label={translations.view}
                    className="edit-icon"
                >
                    <VisibilityIcon fontSize="small" />
                </IconButton>
            </span>
        </Tooltip>
    );
});

ViewButton.displayName = 'ViewButton';

export default ViewButton;