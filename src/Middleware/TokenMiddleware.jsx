import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './Auth';
import { useLanguage } from '../Context/useLanguage';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import '../Scss/Middleware/tokenmiddleware.scss';

// Deduplicates one-time handoff code exchanges across React StrictMode remounts or re-renders.
const pendingExchangeRequests = new Map();

const exchangeHandoffCodeOnce = (backendUrl, code, id) => {
    const cacheKey = `${backendUrl}|${code}|${id || ''}`;
    if (pendingExchangeRequests.has(cacheKey)) {
        return pendingExchangeRequests.get(cacheKey);
    }

    const requestPromise = fetch(`${backendUrl}/General/owner/exchange-impersonation`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-user": "admin",
        },
        body: JSON.stringify({ code, id }),
    })
        .then(async (response) => {
            const data = await response.json().catch(() => null);
            return { ok: response.ok, data };
        })
        .finally(() => {
            setTimeout(() => {
                pendingExchangeRequests.delete(cacheKey);
            }, 5000);
        });

    pendingExchangeRequests.set(cacheKey, requestPromise);
    return requestPromise;
};

const TokenMiddleware = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { storetoken } = useAuth();
    const URL = import.meta.env.VITE_URL;
    const { translations = {} } = useLanguage();
    const [isAuthenticating, setIsAuthenticating] = useState(true);
    const storetokenRef = useRef(storetoken);
    const navigateRef = useRef(navigate);
    const completedSearchRef = useRef(null);

    storetokenRef.current = storetoken;
    navigateRef.current = navigate;

    useEffect(() => {
        const adminTokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
        const managerTokenName = import.meta.env.VITE_MANAGERTOKEN_NAME;
        const idName = import.meta.env.VITE_OWNERID_NAME;
        const backendUrl = import.meta.env.VITE_BACKEND_URL;

        if (completedSearchRef.current === location.search) {
            return;
        }

        const urlParams = new URLSearchParams(location.search);
        const exchangeCode = urlParams.get("code");
        const queryId = urlParams.get("id");
        const queryEmployeeId = urlParams.get("employeeId") || urlParams.get("empid");
        const queryUserType = urlParams.get("userType") || (queryEmployeeId ? "Manager" : "Owner");
        const successmessage = urlParams.get("success");

        const completeLogin = (resolvedToken, resolvedId, resolvedSuccess, resolvedEmpId, resolvedUserType, impersonationMeta = null) => {
            completedSearchRef.current = location.search;
            storetokenRef.current(resolvedToken, resolvedId, resolvedSuccess, resolvedEmpId, resolvedUserType, impersonationMeta);

            const activeTokenKey = resolvedUserType === "Manager" ? managerTokenName : adminTokenName;
            const storedToken = localStorage.getItem(activeTokenKey) || localStorage.getItem(adminTokenName) || localStorage.getItem(managerTokenName);
            const storedOwnerId = localStorage.getItem(idName);
            if (storedToken && storedOwnerId) {
                setIsAuthenticating(false);
                navigateRef.current('/Home/Dashboard', { replace: true });
            } else {
                setIsAuthenticating(false);
                window.location.href = `${URL}`;
            }
        };

        if (exchangeCode && backendUrl) {
            let cancelled = false;
            (async () => {
                try {
                    const { ok, data } = await exchangeHandoffCodeOnce(backendUrl, exchangeCode, queryId);
                    if (cancelled) return;
                    if (ok && data?.token && (data?.id || queryId)) {
                        const resolvedUserType = data.userType || queryUserType || "Owner";
                        const resolvedEmpId = data.employeeId || queryEmployeeId || null;
                        const resolvedSuccess = successmessage || data.success || "Signed in successfully";
                        const impersonationMeta = data.isImpersonated
                            ? { isImpersonated: true, ownerName: data.ownerName || "" }
                            : null;
                        completeLogin(
                            data.token,
                            data.id || queryId,
                            resolvedSuccess,
                            resolvedEmpId,
                            resolvedUserType,
                            impersonationMeta
                        );
                    } else {
                        setIsAuthenticating(false);
                        window.location.href = `${URL}`;
                    }
                } catch {
                    if (!cancelled) {
                        setIsAuthenticating(false);
                        window.location.href = `${URL}`;
                    }
                }
            })();
            return () => {
                cancelled = true;
            };
        }

        setIsAuthenticating(false);
        window.location.href = `${URL}`;
    }, [location.search, URL]);

    if (!isAuthenticating) {
        return null; // Authentication completed, component will unmount
    }

    return (
        <div className="token-middleware-container">
            <Box className="auth-loading-box">
                <div className="auth-loading-content">
                    <CircularProgress size={60} className="auth-loading-spinner" />
                    <Typography variant="h6" className="auth-loading-title">
                        {translations.verifyingauthentication}
                    </Typography>
                    <Typography variant="body1" className="auth-loading-subtitle">
                        {translations.pleasesignin}
                    </Typography>
                </div>
            </Box>
        </div>
    );
};

export default TokenMiddleware;