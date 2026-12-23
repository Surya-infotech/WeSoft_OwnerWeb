import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../Context/useLanguage';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import '../Scss/Middleware/tokenmiddleware.scss';
import {
    AUTH_SESSION_CLEARED_EVENT,
    AUTH_SESSION_SYNCED_EVENT,
    requestAuthSessionSync,
} from '../utils/secureTokenStorage';

const WAIT_TIMEOUT_MS = 2000;
const POLL_INTERVAL_MS = 100;

const AuthGuard = ({ children }) => {
    const { translations } = useLanguage();
    const loginURL = import.meta.env.VITE_URL;
    const adminTokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const managerTokenName = import.meta.env.VITE_MANAGERTOKEN_NAME;
    const idName = import.meta.env.VITE_OWNERID_NAME;

    const getStoredToken = () => {
        const userType = localStorage.getItem("USER_TYPE") || "Owner";
        const key = userType === "Manager" ? managerTokenName : adminTokenName;
        return localStorage.getItem(key) || localStorage.getItem(adminTokenName) || localStorage.getItem(managerTokenName);
    };

    const [hasAuth, setHasAuth] = useState(() =>
        !!(getStoredToken() && localStorage.getItem(idName))
    );
    const [isWaiting, setIsWaiting] = useState(!hasAuth);
    const timeoutRef = useRef(null);

    useEffect(() => {
        const checkAuth = () => !!(getStoredToken() && localStorage.getItem(idName));

        const handleSynced = () => {
            if (checkAuth()) {
                setHasAuth(true);
                setIsWaiting(false);
            }
        };

        const handleCleared = () => {
            setHasAuth(false);
            setIsWaiting(false);
            if (loginURL) window.location.href = loginURL;
        };

        window.addEventListener(AUTH_SESSION_SYNCED_EVENT, handleSynced);
        window.addEventListener(AUTH_SESSION_CLEARED_EVENT, handleCleared);

        if (hasAuth) {
            setIsWaiting(false);
            return () => {
                window.removeEventListener(AUTH_SESSION_SYNCED_EVENT, handleSynced);
                window.removeEventListener(AUTH_SESSION_CLEARED_EVENT, handleCleared);
            };
        }

        requestAuthSessionSync();

        let elapsed = 0;
        const poll = () => {
            if (checkAuth()) {
                setHasAuth(true);
                setIsWaiting(false);
                return;
            }
            elapsed += POLL_INTERVAL_MS;
            if (elapsed >= WAIT_TIMEOUT_MS) {
                setIsWaiting(false);
                if (loginURL) window.location.href = loginURL;
                return;
            }
            timeoutRef.current = setTimeout(poll, POLL_INTERVAL_MS);
        };
        timeoutRef.current = setTimeout(poll, POLL_INTERVAL_MS);

        return () => {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            window.removeEventListener(AUTH_SESSION_SYNCED_EVENT, handleSynced);
            window.removeEventListener(AUTH_SESSION_CLEARED_EVENT, handleCleared);
        };
    }, [hasAuth, idName, loginURL]);

    if (hasAuth) {
        return children;
    }

    if (isWaiting) {
        return (
            <div className="token-middleware-container">
                <Box className="auth-loading-box">
                    <div className="auth-loading-content">
                        <CircularProgress size={60} className="auth-loading-spinner" />
                        <Typography variant="h6" className="auth-loading-title">
                            {translations?.verifyingauthentication}
                        </Typography>
                        <Typography variant="body1" className="auth-loading-subtitle">
                            {translations?.pleasesignin}
                        </Typography>
                    </div>
                </Box>
            </div>
        );
    }

    return null;
};

export default AuthGuard;