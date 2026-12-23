import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetAssets from '../../Components/Asset/AssetList/GetAssets';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';
import usePermissions from '../../Hooks/usePermissions';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import "../../Scss/Asset/AssetList/asset.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import ExportButton from '../Custom/ExportButton';


const Assets = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const { selectedBranch, setSelectedBranch } = useBranchFiscal();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canView, canAdd, canExport, loading: permsLoading } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (!permsLoading && !canView('asset')) {
            navigate('/Home/Dashboard');
        }
    }, [canView, permsLoading, navigate]);

    useEffect(() => {
        if (translations.assets) document.title = translations.assets + " | " + softwareName;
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

    const handleAddNewClick = () => navigate('/Asset/AddAsset');

    const handleExport = async (format) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const exportUrl = `${adminPanelBackendPath}/Owner/Asset/GetAssets/${ownerId}/${selectedBranch}?all=true`;
            const response = await fetch(exportUrl, {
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

            const allAssets = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            let exportList = allAssets;
            if (searchValue && searchValue.trim()) {
                const q = searchValue.toLowerCase().trim();
                exportList = exportList.filter(item =>
                    (item.assetname || "").toLowerCase().includes(q) ||
                    (item.assetcode || "").toLowerCase().includes(q) ||
                    (item.serialnumber || "").toLowerCase().includes(q) ||
                    (item.category || "").toLowerCase().includes(q) ||
                    (item.location || "").toLowerCase().includes(q) ||
                    (item.status || "").toLowerCase().includes(q)
                );
            }

            if (exportList.length > 0) {
                const statusTranslations = {
                    in_use: translations.inuse,
                    in_storage: translations.instorage,
                    under_maintenance: translations.undermaintenance,
                    under_repair: translations.underrepair,
                    in_transit: translations.intransit,
                    damaged: translations.damaged,
                    disposed: translations.disposed
                };

                exportTableData({
                    format,
                    title: translations.assets,
                    filename: "Assets",
                    headers: [
                        translations.asset,
                        translations.assetcode,
                        translations.serialnumber,
                        translations.category,
                        translations.location,
                        translations.purchasecost,
                        translations.status
                    ],
                    rows: exportList.map(a => [
                        a.assetname || "",
                        a.assetcode || "",
                        a.serialnumber || "—",
                        a.category || "—",
                        a.location || "—",
                        a.purchasecost !== undefined ? a.purchasecost : 0,
                        statusTranslations[a.status] || a.status || "—"
                    ])
                });
            } else {
                setWarningMessage(translations.norecordfound);
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    if (!permsLoading && !canView('asset')) {
        return null;
    }

    return (
        <div className="Asset-container Item-container">
            <div className="asset-container item-container">
                <h6 className="asset-headingname item-headingname">
                    {translations.assets}
                </h6>
                <div className="asset-form-container item-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="asset-header item-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {hasAssetAccess && canAdd('asset') && (
                            <button type="button" className="add-new-btn" onClick={handleAddNewClick}>
                                {translations.addNew}
                            </button>
                        )}
                        {hasAssetAccess && canExport('asset') && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>
                    <GetAssets searchValue={searchValue} selectedBranch={selectedBranch} />
                </div>
            </div>
        </div>
    );
};

export default Assets;