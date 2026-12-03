import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './Auth';
import { useLanguage } from '../Context/useLanguage';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import '../Scss/Middleware/tokenmiddleware.scss';

const TokenMiddleware = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { storetoken } = useAuth();
    const URL = import.meta.env.VITE_URL;
    const { translations = {} } = useLanguage();
    const [isAuthenticating, setIsAuthenticating] = useState(true);

    useEffect(() => {
        const adminTokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
        const managerTokenName = import.meta.env.VITE_MANAGERTOKEN_NAME;
        const idName = import.meta.env.VITE_OWNERID_NAME;

        const urlParams = new URLSearchParams(location.search);
        const queryToken = urlParams.get("token");
        const queryId = urlParams.get("id");
        const queryEmployeeId = urlParams.get("employeeId") || urlParams.get("empid");
        const queryUserType = urlParams.get("userType") || (queryEmployeeId ? "Manager" : "Owner");
        const successmessage = urlParams.get("success");

        if (queryToken && queryId && successmessage) {
            storetoken(queryToken, queryId, successmessage, queryEmployeeId, queryUserType);

            const activeTokenKey = queryUserType === "Manager" ? managerTokenName : adminTokenName;
            const storedToken = localStorage.getItem(activeTokenKey) || localStorage.getItem(adminTokenName) || localStorage.getItem(managerTokenName);
            const storedOwnerId = localStorage.getItem(idName);
            if (storedToken && storedOwnerId) {
                setIsAuthenticating(false);
                navigate('/Home/Dashboard');
            } else {
                setIsAuthenticating(false);
                window.location.href = `${URL}`;
            }
        } else {
            setIsAuthenticating(false);
            window.location.href = `${URL}`;
        }
    }, [location, navigate, storetoken, URL]);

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