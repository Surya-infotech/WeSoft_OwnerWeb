import { createContext, useState, useCallback, useEffect, useMemo } from 'react';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import Slide from '@mui/material/Slide';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import { useLanguage } from './useLanguage';

const ToastContext =
    globalThis.__SAVORYOPS_TOAST_CONTEXT__ ||
    (globalThis.__SAVORYOPS_TOAST_CONTEXT__ = createContext(null));

const SlideTransition = (props) => {
    return <Slide {...props} direction="left" />;
};

export const ToastProvider = ({ children }) => {
    const { translations } = useLanguage();
    const [toastQueue, setToastQueue] = useState([]);
    const [currentToast, setCurrentToast] = useState(null);
    const [open, setOpen] = useState(false);

    const showToast = useCallback((message, options = {}) => {
        if (!message) return;
        const id = Date.now() + Math.random().toString(36).substring(2, 7);
        const newToast = {
            id,
            message,
            severity: options.severity || 'success',
            autoHideDuration: options.autoHideDuration !== undefined ? options.autoHideDuration : 3500,
            action: options.action || null
        };

        setToastQueue((prev) => [...prev, newToast]);
    }, []);

    const showSuccess = useCallback((message, options = {}) => {
        showToast(message, { ...options, severity: 'success' });
    }, [showToast]);

    const showError = useCallback((message, options = {}) => {
        showToast(message, { ...options, severity: 'error' });
    }, [showToast]);

    const showWarning = useCallback((message, options = {}) => {
        showToast(message, { ...options, severity: 'warning' });
    }, [showToast]);

    const showInfo = useCallback((message, options = {}) => {
        showToast(message, { ...options, severity: 'info' });
    }, [showToast]);

    const hideToast = useCallback(() => {
        setOpen(false);
    }, []);

    // Process queue
    useEffect(() => {
        if (toastQueue.length > 0 && !currentToast) {
            // Display next toast in queue
            const [next, ...rest] = toastQueue;
            setCurrentToast(next);
            setToastQueue(rest);
            setOpen(true);
        } else if (toastQueue.length > 0 && currentToast && open) {
            // Transition immediately to next toast if queue is building up
            setOpen(false);
        }
    }, [toastQueue, currentToast, open]);

    const handleClose = (_event, reason) => {
        if (reason === 'clickaway') return;
        setOpen(false);
    };

    const handleExited = () => {
        setCurrentToast(null);
    };

    // Listen for custom savoryops:toast events dispatched by non-React utilities
    useEffect(() => {
        const handleEvent = (event) => {
            const detail = event.detail;
            if (detail && detail.message) {
                showToast(detail.message, detail);
            }
        };

        window.addEventListener('savoryops:toast', handleEvent);
        return () => window.removeEventListener('savoryops:toast', handleEvent);
    }, [showToast]);

    const contextValue = useMemo(() => ({
        showToast,
        showSuccess,
        showError,
        showWarning,
        showInfo,
        hideToast
    }), [showToast, showSuccess, showError, showWarning, showInfo, hideToast]);

    return (
        <ToastContext.Provider value={contextValue}>
            {children}
            <Snackbar
                key={currentToast?.id}
                open={open}
                autoHideDuration={currentToast?.autoHideDuration ?? 3500}
                onClose={handleClose}
                TransitionComponent={SlideTransition}
                TransitionProps={{ onExited: handleExited }}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                sx={{
                    top: { xs: 16, sm: 24 },
                    right: { xs: 16, sm: 24 },
                    zIndex: 99999,
                    maxWidth: { xs: 'calc(100vw - 32px)', sm: 480 },
                    '& .MuiAlert-root': {
                        width: '100%',
                        borderRadius: '12px',
                        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.16), 0 2px 8px rgba(0, 0, 0, 0.08)',
                        backdropFilter: 'blur(10px)',
                        fontSize: '0.925rem',
                        fontWeight: 500,
                        alignItems: 'center',
                        py: 1,
                        px: 2,
                        border: '1px solid',
                        lineHeight: 1.45,
                        wordBreak: 'break-word',
                        '& .MuiAlert-icon': {
                            fontSize: '1.4rem',
                            mr: 1.5,
                            py: 0
                        },
                        '& .MuiAlert-message': {
                            py: 0.5
                        },
                        '&.MuiAlert-standardSuccess': {
                            backgroundColor: 'rgba(238, 250, 243, 0.96)',
                            color: '#0f5132',
                            borderColor: '#badbcc'
                        },
                        '&.MuiAlert-standardError': {
                            backgroundColor: 'rgba(253, 242, 242, 0.96)',
                            color: '#842029',
                            borderColor: '#f5c2c7'
                        },
                        '&.MuiAlert-standardWarning': {
                            backgroundColor: 'rgba(255, 249, 237, 0.96)',
                            color: '#664d03',
                            borderColor: '#ffecb5'
                        },
                        '&.MuiAlert-standardInfo': {
                            backgroundColor: 'rgba(239, 246, 255, 0.96)',
                            color: '#084298',
                            borderColor: '#b6d4fe'
                        }
                    }
                }}
            >
                {currentToast ? (
                    <Alert
                        onClose={handleClose}
                        severity={currentToast.severity || 'success'}
                        action={
                            currentToast.action || (
                                <IconButton
                                    size="small"
                                    aria-label={translations.close}
                                    color="inherit"
                                    onClick={handleClose}
                                    sx={{ p: 0.5, ml: 1 }}
                                >
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            )
                        }
                    >
                        {currentToast.message}
                    </Alert>
                ) : null}
            </Snackbar>
        </ToastContext.Provider>
    );
};

export default ToastContext;