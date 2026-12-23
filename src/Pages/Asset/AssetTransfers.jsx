import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetTransfers from '../../Components/Asset/Transfers/GetTransfers';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';
import usePermissions from '../../Hooks/usePermissions';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import "../../Scss/Asset/Transfers/transfer.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import ExportButton from '../Custom/ExportButton';

const AssetTransfers = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { ownerId, token, logoutUser } = useAuth();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canView, canAdd, canExport, loading: permsLoading } = usePermissions();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (!permsLoading && !canView('assetTransfers')) {
            navigate(canView('asset') ? '/Asset/Assets' : '/Home/Dashboard');
        }
    }, [canView, permsLoading, navigate]);

    useEffect(() => {
        if (translations.transfers) document.title = translations.transfers + " | " + softwareName;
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

        if (location.state) {
            let newState = { ...location.state };
            let branchToSet = undefined;
            let fiscalYearToSet = undefined;

            if (location.state.selectedBranchId) {
                branchToSet = location.state.selectedBranchId;
                newState.selectedBranchId = undefined;
            }
            if (location.state.selectedFiscalYearId) {
                fiscalYearToSet = location.state.selectedFiscalYearId;
                newState.selectedFiscalYearId = undefined;
            }

            if (branchToSet !== undefined && setSelectedBranch) setSelectedBranch(branchToSet);
            if (fiscalYearToSet !== undefined && setSelectedFiscalYear) setSelectedFiscalYear(fiscalYearToSet);
            if (branchToSet !== undefined || fiscalYearToSet !== undefined) navigate(location.pathname, { replace: true, state: newState });
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);

    const handleAddNewClick = () => navigate('/Asset/AddTransfer');

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setExportLoading(true);
            const res = await fetch(`${backendUrl}/Owner/Asset/GetTransfers/${ownerId}/${selectedFiscalYear}/${selectedBranch}?all=true`, {
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            let exportList = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);

            if (searchValue && searchValue.trim()) {
                const q = searchValue.toLowerCase().trim();
                exportList = exportList.filter(item => {
                    const asset = (item.assetname || "").toLowerCase();
                    const from = (item.frombranchname || "").toLowerCase();
                    const to = (item.tobranchname || "").toLowerCase();
                    const status = (item.status || "").toLowerCase();
                    return asset.includes(q) || from.includes(q) || to.includes(q) || status.includes(q);
                });
            }

            if (exportList.length > 0) {
                exportTableData({
                    format,
                    title: translations.transfers,
                    filename: "Asset_Transfers",
                    headers: [
                        translations.asset,
                        translations.frombranch,
                        translations.tobranch,
                        translations.transferdate,
                        translations.receiveddate,
                        translations.status
                    ],
                    rows: exportList.map(tr => [
                        tr.assetname || "",
                        tr.frombranchname || "",
                        tr.tobranchname || "",
                        tr.transferdate || "",
                        tr.receiveddate || "—",
                        tr.status || ""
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

    if (!permsLoading && !canView('assetTransfers')) {
        return null;
    }

    return (
        <div className="Asset-container Item-container">
            <div className="asset-container item-container">
                <h6 className="asset-headingname item-headingname">
                    {translations.transfers}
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
                        {hasAssetAccess && canAdd('assetTransfers') && (
                            <button type="button" className="add-new-btn" onClick={handleAddNewClick}>
                                {translations.addNew}
                            </button>
                        )}
                        {hasAssetAccess && canExport('assetTransfers') && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>
                    <GetTransfers searchValue={searchValue} selectedFiscalYear={selectedFiscalYear} selectedBranch={selectedBranch} />
                </div>
            </div>
        </div>
    );
};

export default AssetTransfers;