import { createContext, useContext, useState } from "react";
import { encryptValue, decryptValue } from "../utils/cryptoUtils";

const AuthContext = createContext();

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

    const storetoken = (serverToken, rawOwnerId, sucessmessage, rawEmployeeId, rawUserType) => {
        const determinedUserType = rawUserType || (rawEmployeeId ? "Manager" : "Owner");
        localStorage.setItem("USER_TYPE", determinedUserType);
        setUserType(determinedUserType);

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
    };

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
    };

    return (
        <AuthContext.Provider value={{ token, ownerId, employeeId, userType, isManager: userType === 'Manager', storetoken, logoutUser }}>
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