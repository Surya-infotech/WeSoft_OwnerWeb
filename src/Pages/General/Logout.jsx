import { useEffect } from 'react';
import { useAuth } from '../../Middleware/Auth';
import { useLanguage } from '../../Context/useLanguage';
import { removeOwnerFcmToken } from '../../utils/firebase';

const Logout = () => {
    const { logoutUser, token, isManager } = useAuth();
    const { translations } = useLanguage();
    const URL = import.meta.env.VITE_URL;
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    useEffect(() => {
        const performLogout = async () => {
            try {
                const fcmToken = localStorage.getItem("SAVORYOPS_OWNER_FCM_TOKEN");
                if (adminPanelBackendPath) {
                    await removeOwnerFcmToken(token);
                    if (token) {
                        const endpoint = isManager ? `${adminPanelBackendPath}/General/manager/Logout` : `${adminPanelBackendPath}/General/owner/Logout`;
                        await fetch(endpoint, {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                                "Authorization": `Bearer ${token}`,
                                "x-user": "admin"
                            },
                            body: JSON.stringify({ token, fcmToken })
                        });
                    }
                }
            } catch (err) {
                console.error("Error communicating with server during logout:", err);
            } finally {
                logoutUser();
                console.log("Redirecting to main domain...");
                const message = encodeURIComponent(translations.signoutsuccessful);
                window.location.href = `${URL}?message=${message}`;
            }
        };

        performLogout();
    }, [logoutUser, translations, URL, token, adminPanelBackendPath]);

    return null;
}

export default Logout;