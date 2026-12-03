import ExportButton from '../Custom/ExportButton';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetEmployee from '../../Components/Main/Employee/GetEmployee';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import "../../Scss/Main/Employee/employee.scss";
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import usePermissions from '../../Hooks/usePermissions';

const Employee = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { selectedBranch, setSelectedBranch } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);
    const { logoutUser, ownerId } = useAuth();
    const { canAdd, canExport } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Employee) document.title = translations.Employee + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true, state: { ...location.state, message: undefined } });
        }
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true, state: { ...location.state, warning: undefined } });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (location.state && location.state.selectedBranchId) {
            setSelectedBranch(location.state.selectedBranchId);
            navigate(location.pathname, { replace: true, state: { ...location.state, selectedBranchId: undefined } });
        }
    }, [location.state, navigate, setSelectedBranch]);

    const handleAddNewClick = () => navigate(`/Management/AddEmployee`);

    const handleExport = async (format) => {
        if (!selectedBranch) {
            setWarningMessage(translations.branchselect);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetEmployee/${ownerId}/${selectedBranch}?all=true`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }
            if (!response.ok) {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setExportLoading(false);
                return;
            }
            const employees = Array.isArray(data) ? data : [];
            const activeLabel = translations.active;
            const inactiveLabel = translations.inactive;

            exportTableData({
                format,
                title: translations.Employee,
                headers: [
                    translations.employeename,
                    translations.email,
                    translations.branch,
                    translations.role,
                    translations.phone,
                    translations.status,
                ],
                rows: employees.map((e) => [
                    `${e.employeefirstname || ""} ${e.employeelastname || ""}`.trim(),
                    e.email || "",
                    e.branchname || "",
                    e.role || "",
                    e.phone || "",
                    e.status ? activeLabel : inactiveLabel,
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (<>
        <div className="Employee-container">
            <div className="employee-container">
                <h6 className="employee-headingname">{translations.Employee}</h6>
                <div className="employee-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="employee-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {canAdd('employee') && <button className="add-new-btn" onClick={handleAddNewClick}>{translations.addNew}</button>}
                        {canExport('employee') && <ExportButton onExport={handleExport} disabled={exportLoading} />}
                    </div>
                    <GetEmployee searchValue={searchValue} selectedBranch={selectedBranch} />
                </div>
            </div>
        </div>
    </>);
};

export default Employee;