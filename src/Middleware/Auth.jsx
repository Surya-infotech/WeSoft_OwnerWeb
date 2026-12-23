import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { encryptValue, decryptValue } from "../utils/cryptoUtils";
import {
    AUTH_SESSION_CLEARED_EVENT,
    AUTH_SESSION_SYNCED_EVENT,
} from "../utils/secureTokenStorage";

const AuthContext =
    globalThis.__SAVORYOPS_AUTH_CONTEXT__ ||
    (globalThis.__SAVORYOPS_AUTH_CONTEXT__ = createContext(null));

const parseImpersonationFromToken = (rawToken) => {
    try {
        if (!rawToken || typeof rawToken !== "string") return false;
        const parts = rawToken.split(".");
        if (parts.length < 2) return false;
        const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        const json = decodeURIComponent(escape(atob(b64)));
        return Boolean(JSON.parse(json)?.isImpersonated);
    } catch {
        return false;
    }
};

export const AuthProvider = ({ children }) => {
    const adminTokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const managerTokenName = import.meta.env.VITE_MANAGERTOKEN_NAME;
    const idname = import.meta.env.VITE_OWNERID_NAME;

    const [userType, setUserType] = useState(() => localStorage.getItem("USER_TYPE") || "Owner");

    const getStoredToken = () => {
        const currentUserType = localStorage.getItem("USER_TYPE") || "Owner";
        if (currentUserType === "Manager") {
            return localStorage.getItem(managerTokenName) || localStorage.getItem(adminTokenName) || "";
        }
        return localStorage.getItem(adminTokenName) || localStorage.getItem(managerTokenName) || "";
    };

    const [token, setToken] = useState(() => getStoredToken());
    const [isImpersonated, setIsImpersonated] = useState(() => {
        return localStorage.getItem("IS_IMPERSONATED") === "true" || parseImpersonationFromToken(getStoredToken());
    });
    const [impersonatedOwnerName, setImpersonatedOwnerName] = useState(() => localStorage.getItem("IMPERSONATED_OWNER_NAME") || "");

    // Automatically decrypt ownerId from localStorage and migrate legacy plaintext to encrypted
    const [ownerId, setOwnerId] = useState(() => {
        const storedRaw = localStorage.getItem(idname);
        if (!storedRaw) return "";
        const decrypted = decryptValue(storedRaw);
        if (!decrypted) {
            localStorage.removeItem(idname);
            return "";
        }
        // If it was stored in plain text, encrypt it in localStorage
        if (!storedRaw.startsWith("U2FsdGVkX1")) {
            localStorage.setItem(idname, encryptValue(decrypted));
        }
        return decrypted;
    });

    // Automatically decrypt employeeId from localStorage if present
    const [employeeId, setEmployeeId] = useState(() => {
        const storedRaw = localStorage.getItem("EMPLOYEE_ID");
        if (!storedRaw) return "";
        const decrypted = decryptValue(storedRaw);
        if (!decrypted) {
            localStorage.removeItem("EMPLOYEE_ID");
            return "";
        }
        if (!storedRaw.startsWith("U2FsdGVkX1")) {
            localStorage.setItem("EMPLOYEE_ID", encryptValue(decrypted));
        }
        return decrypted;
    });

    const storetoken = useCallback((serverToken, rawOwnerId, sucessmessage, rawEmployeeId, rawUserType, impersonationMeta = null) => {
        const determinedUserType = rawUserType || (rawEmployeeId ? "Manager" : "Owner");
        localStorage.setItem("USER_TYPE", determinedUserType);
        setUserType(determinedUserType);

        const isImp = Boolean(impersonationMeta?.isImpersonated || parseImpersonationFromToken(serverToken));
        if (isImp) {
            localStorage.setItem("IS_IMPERSONATED", "true");
            const impName = String(impersonationMeta?.ownerName || "").trim();
            if (impName) {
                localStorage.setItem("IMPERSONATED_OWNER_NAME", impName);
                setImpersonatedOwnerName(impName);
            }
        } else {
            localStorage.removeItem("IS_IMPERSONATED");
            localStorage.removeItem("IMPERSONATED_OWNER_NAME");
            setImpersonatedOwnerName("");
        }
        setIsImpersonated(isImp);

        localStorage.setItem('loginSuccessMessage', sucessmessage);
        if (determinedUserType === "Manager") {
            localStorage.setItem(managerTokenName, serverToken);
            localStorage.removeItem(adminTokenName);
        } else {
            localStorage.setItem(adminTokenName, serverToken);
            localStorage.removeItem(managerTokenName);
        }

        const encryptedOwnerId = encryptValue(rawOwnerId);
        localStorage.setItem(idname, encryptedOwnerId);
        setToken(serverToken);
        setOwnerId(rawOwnerId);

        if (rawEmployeeId) {
            const encryptedEmpId = encryptValue(rawEmployeeId);
            localStorage.setItem("EMPLOYEE_ID", encryptedEmpId);
            setEmployeeId(rawEmployeeId);
        } else {
            localStorage.removeItem("EMPLOYEE_ID");
            setEmployeeId("");
        }
        window.dispatchEvent(new CustomEvent("savoryops:subscription-invalidate"));
    }, [adminTokenName, managerTokenName, idname]);

    useEffect(() => {
        const handleSessionSynced = () => {
            const nextToken = getStoredToken();
            const nextType = localStorage.getItem("USER_TYPE") || "Owner";
            const rawOwner = localStorage.getItem(idname);
            const rawEmp = localStorage.getItem("EMPLOYEE_ID");

            setUserType(nextType);
            setToken(nextToken);
            if (rawOwner) {
                const decOwner = decryptValue(rawOwner);
                if (decOwner) setOwnerId(decOwner);
            }
            if (rawEmp) {
                const decEmp = decryptValue(rawEmp);
                if (decEmp) setEmployeeId(decEmp);
            } else {
                setEmployeeId("");
            }
            setIsImpersonated(
                localStorage.getItem("IS_IMPERSONATED") === "true" || parseImpersonationFromToken(nextToken)
            );
            setImpersonatedOwnerName(localStorage.getItem("IMPERSONATED_OWNER_NAME") || "");
        };

        const handleSessionCleared = () => {
            setToken("");
            setOwnerId("");
            setEmployeeId("");
            setUserType("Owner");
            setIsImpersonated(false);
            setImpersonatedOwnerName("");
        };

        window.addEventListener(AUTH_SESSION_SYNCED_EVENT, handleSessionSynced);
        window.addEventListener(AUTH_SESSION_CLEARED_EVENT, handleSessionCleared);

        const backendUrl = import.meta.env.VITE_BACKEND_URL;
        const pathname = typeof window !== "undefined" ? String(window.location.pathname || "").toLowerCase() : "";
        const skipVerifyProbe = pathname.startsWith("/token-middleware") || pathname.startsWith("/public/");
        let cancelled = false;
        if (!token && backendUrl && !skipVerifyProbe) {
            (async () => {
                try {
                    const res = await fetch(`${backendUrl}/General/owner/verify-token`, {
                        method: "GET",
                        credentials: "include",
                        headers: { "Content-Type": "application/json", "x-user": "admin" },
                    });
                    if (res.ok && !cancelled) {
                        const data = await res.json().catch(() => null);
                        if (data?.authenticated && data?.id && !cancelled && !getStoredToken()) {
                            storetoken("cookie_session", data.id, "", data.employeeId || null, data.userType || "Owner");
                        }
                    }
                } catch {
                    /* keep unauthenticated until login */
                } finally {
                    if (!cancelled) {
                        window.dispatchEvent(new CustomEvent("savoryops:verify-token-done"));
                    }
                }
            })();
        } else {
            window.dispatchEvent(new CustomEvent("savoryops:verify-token-done"));
        }

        return () => {
            cancelled = true;
            window.removeEventListener(AUTH_SESSION_SYNCED_EVENT, handleSessionSynced);
            window.removeEventListener(AUTH_SESSION_CLEARED_EVENT, handleSessionCleared);
        };
    }, []);

    const logoutUser = () => {
        setToken("");
        setOwnerId("");
        setEmployeeId("");
        setUserType("Owner");
        localStorage.removeItem(adminTokenName);
        localStorage.removeItem(managerTokenName);
        localStorage.removeItem(idname);
        localStorage.removeItem("EMPLOYEE_ID");
        localStorage.removeItem("USER_TYPE");
        localStorage.removeItem("EMPLOYEE_PERMISSIONS");
        localStorage.removeItem("IS_IMPERSONATED");
        localStorage.removeItem("IMPERSONATED_OWNER_NAME");
        setIsImpersonated(false);
        setImpersonatedOwnerName("");
        window.dispatchEvent(new CustomEvent("savoryops:subscription-invalidate"));
    };

    return (
        <AuthContext.Provider value={{ token, ownerId, employeeId, userType, isManager: userType === 'Manager', isImpersonated, impersonatedOwnerName, storetoken, logoutUser }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const authContextValue = useContext(AuthContext);
    if (!authContextValue) {
        throw new Error("useAuth used outside of the Provider");
    }
    return authContextValue;
}