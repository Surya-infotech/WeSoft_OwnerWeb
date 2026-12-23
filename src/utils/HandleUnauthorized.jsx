import { removeOwnerFcmToken } from './firebase';

const HandleUnauthorized = (result, logoutUser) => {
    const currentUrl = window.location.href;
    const URL = import.meta.env.VITE_URL;

    if ([
        "Unauthorized, Token Not Get",
        "Unauthorized HTTP, Token not provided",
        "Unauthorized, Token does not match",
        "Token expired, please log in again",
        "Invalid token, please log in again",
        "Unauthorized",
    ].includes(result?.message) || result?.authExpired === true) {
        console.log("Unauthorized / Token expired. Cleaning FCM and redirecting to Signin...");
        try {
            removeOwnerFcmToken();
        } catch { /* ignore */ }

        if (!URL || !currentUrl.includes(URL) || URL === "/") {
            logoutUser();
            if (URL) window.location.href = URL;
            return true;
        }
    }
    return false;
};

export default HandleUnauthorized;