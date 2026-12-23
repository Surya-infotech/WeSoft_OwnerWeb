import ExportButton from '../Custom/ExportButton';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetBranch from '../../Components/Main/Branch/GetBranch';
import { useAuth } from '../../Middleware/Auth';
import { useLanguage } from '../../Context/useLanguage';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import "../../Scss/Main/Branch/branch.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import usePermissions from '../../Hooks/usePermissions';

const Branch = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);
    const { canAdd, canExport } = usePermissions();

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Branches) document.title = translations.Branches + " | " + softwareName;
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

    const handleAddNewClick = () => navigate(`/Management/AddBranch`);

    const handleExport = async (format) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBranches/${ownerId}?all=true`, {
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
            const branches = Array.isArray(data) ? data : [];
            const activeLabel = translations.active;
            const inactiveLabel = translations.inactive;

            exportTableData({
                format,
                title: translations.Branches,
                headers: [
                    translations.branchname,
                    translations.businessname,
                    translations.phone,
                    translations.address,
                    translations.city,
                    translations.postalcode,
                    translations.status,
                ],
                rows: branches.map((b) => [
                    b.branchname || "",
                    b.businessname || "",
                    b.phone || "",
                    b.address || "",
                    b.cityname || "",
                    b.postalcode || "",
                    b.status ? activeLabel : inactiveLabel,
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (<>
        <div className="Branch-container">
            <div className="branch-container">
                <h6 className="branch-headingname">{translations.Branches}</h6>
                <div className="branch-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="branch-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {canAdd('branch') && <button className="add-new-btn" onClick={handleAddNewClick}>{translations.addNew}</button>}
                        {canExport('branch') && <ExportButton onExport={handleExport} disabled={exportLoading} />}
                    </div>
                    <GetBranch searchValue={searchValue} />
                </div>
            </div>
        </div>
    </>);
};

export default Branch;