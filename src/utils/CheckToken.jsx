const CheckToken = (token, logoutUser) => {
    const URL = import.meta.env.VITE_URL;
    const currentUrl = window.location.href;
    const adminTokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const managerTokenName = import.meta.env.VITE_MANAGERTOKEN_NAME;
    const activeToken = token || localStorage.getItem(managerTokenName) || localStorage.getItem(adminTokenName);

    if (!activeToken && !currentUrl.includes(URL)) {
        console.log("Token not found in localStorage. Redirecting to login...");
        logoutUser();
        window.location.href = URL;
        return false;
    }
    return true;
};

export default CheckToken;