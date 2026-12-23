import ExportButton from '../Custom/ExportButton';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetDealsBundles from '../../Components/Menu/DealsBundles/GetDealsBundles';
import { useAuth } from '../../Middleware/Auth';
import { useLanguage } from '../../Context/useLanguage';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import "../../Scss/Menu/DealsBundles/dealsbundles.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import usePermissions from '../../Hooks/usePermissions';

const DealsBundles = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const { canAdd, canExport } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.DealsandBundles) document.title = translations.DealsandBundles + " | " + softwareName;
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

    const handleAddNewClick = () => navigate(`/Menu/AddDealsBundles`);

    const handleExport = async (format) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetDealsBundles/${ownerId}?all=true`, {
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
            const list = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : (data?.dealsbundles && Array.isArray(data.dealsbundles) ? data.dealsbundles : []));
            const activeLabel = translations.active;
            const inactiveLabel = translations.inactive;

            exportTableData({
                format,
                title: translations.DealsandBundles,
                headers: [
                    translations.DealsandBundles,
                    translations.bundletype,
                    translations.itemcount,
                    translations.Branches,
                    translations.status,
                ],
                rows: list.map((row) => [
                    row.dealsbundlesname || "",
                    row.bundletype || "",
                    String(row.items?.length ?? 0),
                    String(row.branchcount ?? 0),
                    row.status ? activeLabel : inactiveLabel,
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (<>
        <div className="DealsBundles-container">
            <div className="dealsbundles-container">
                <h6 className="dealsbundles-headingname">{translations.DealsandBundles}</h6>
                <div className="dealsbundles-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="dealsbundles-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {canAdd('dealsBundles') && <button type="button" className="add-new-btn" onClick={handleAddNewClick}>{translations.addNew}</button>}
                        {canExport('dealsBundles') && <ExportButton onExport={handleExport} disabled={exportLoading} />}
                    </div>
                    <GetDealsBundles searchValue={searchValue} />
                </div>
            </div>
        </div>
    </>);
};

export default DealsBundles;