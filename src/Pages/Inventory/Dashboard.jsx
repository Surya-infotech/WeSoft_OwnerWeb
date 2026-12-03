import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import InventoryDashboard from "../../Components/Inventory/Dashboard/InventoryDashboard";
import { useLanguage } from "../../Context/useLanguage";
import { useBranchFiscal } from "../../Context/BranchFiscalContext";
import AlertMessage from "../Custom/AlertMessage";
import WarningModal from "../Custom/WarningModal";

const Dashboard = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { selectedBranch, setSelectedBranch } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.inventorydashboard) document.title = translations.inventorydashboard + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (location.state && location.state.selectedBranchId) {
            setSelectedBranch(location.state.selectedBranchId);
            navigate(location.pathname, { replace: true, state: { ...location.state, selectedBranchId: undefined } });
        }
    }, [location.state, navigate, setSelectedBranch]);

    return (
        <>
            {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
            {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
            <InventoryDashboard selectedBranch={selectedBranch} />
        </>
    );
};

export default Dashboard;
