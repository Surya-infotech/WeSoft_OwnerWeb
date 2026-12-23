import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetMaintenanceLogs from '../../Components/Asset/Maintenance/GetMaintenanceLogs';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';
import usePermissions from '../../Hooks/usePermissions';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import { formatCurrencyFromDetails } from '../../utils/FormatCurrency';
import "../../Scss/Asset/Maintenance/maintenance.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import ExportButton from '../Custom/ExportButton';

const AssetMaintenance = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { ownerId, token, logoutUser } = useAuth();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear, branches } = useBranchFiscal();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canView, canAdd, canExport, loading: permsLoading } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (!permsLoading && !canView('assetMaintenance')) {
            navigate(canView('asset') ? '/Asset/Assets' : '/Home/Dashboard');
        }
    }, [canView, permsLoading, navigate]);

    useEffect(() => {
        if (translations.maintenance) document.title = translations.maintenance + " | " + softwareName;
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

            if (branchToSet !== undefined) setSelectedBranch(branchToSet);
            if (fiscalYearToSet !== undefined) setSelectedFiscalYear(fiscalYearToSet);
            if (branchToSet !== undefined || fiscalYearToSet !== undefined) navigate(location.pathname, { replace: true, state: newState });
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);

    const handleAddNewClick = () => navigate('/Asset/AddMaintenance');

    const formatMaintenanceCost = (cost, log) => {
        const br = (branches || []).find(b => String(b.branchid) === String(log?.branchid));
        const details = {
            currency: log?.currency || br?.currency,
            currencysymbol: log?.currencysymbol || br?.currencysymbol,
            currencyposition: log?.currencyposition || br?.currencyposition,
            decimal: log?.decimal !== undefined ? log.decimal : br?.decimal,
            thousandseparator: log?.thousandseparator || br?.thousandseparator,
            decimalseparator: log?.decimalseparator || br?.decimalseparator
        };
        return formatCurrencyFromDetails(cost, details);
    };

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const exportUrl = `${adminPanelBackendPath}/Owner/Asset/GetMaintenanceLogs/${ownerId}/${selectedFiscalYear}/${selectedBranch}?all=true`;
            const response = await fetch(exportUrl, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }
            if (!response.ok) {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setExportLoading(false);
                return;
            }

            const data = result.data || result.maintenancelogs || (Array.isArray(result) ? result : []);
            let exportList = Array.isArray(data) ? data : [];

            const serviceTypeTranslations = {
                preventive: translations.preventive,
                repair: translations.repair,
                inspection: translations.inspection,
                upgrade: translations.upgrade
            };

            const statusTranslations = {
                in_use: translations.inuse,
                in_storage: translations.instorage,
                under_maintenance: translations.undermaintenance,
                in_transit: translations.intransit,
                damaged: translations.damaged,
                disposed: translations.disposed
            };

            if (searchValue && searchValue.trim()) {
                const q = searchValue.toLowerCase().trim();
                exportList = exportList.filter(item => {
                    const asset = (item.assetname || "").toLowerCase();
                    const vendor = (item.vendorname || "").toLowerCase();
                    const tech = (item.technicianname || "").toLowerCase();
                    const type = (item.servicetype || "").toLowerCase();
                    const typeLabel = (serviceTypeTranslations[item.servicetype] || "").toLowerCase();
                    return asset.includes(q) || vendor.includes(q) || tech.includes(q) || type.includes(q) || typeLabel.includes(q);
                });
            }

            if (exportList.length > 0) {
                exportTableData({
                    format,
                    title: translations.maintenance,
                    filename: "Asset_Maintenance",
                    headers: [
                        translations.asset,
                        translations.servicetype,
                        translations.servicedate,
                        translations.vendor,
                        translations.servicecost,
                        translations.nextduedate,
                        translations.statusafterservice
                    ],
                    rows: exportList.map(log => [
                        log.assetname || "",
                        serviceTypeTranslations[log.servicetype] || log.servicetype || "—",
                        log.servicedate || "",
                        log.vendorname || log.technicianname || "—",
                        formatMaintenanceCost(log.servicecost, log),
                        log.nextduedate || "—",
                        statusTranslations[log.statusafterservice] || log.statusafterservice || "—"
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

    if (!permsLoading && !canView('assetMaintenance')) {
        return null;
    }

    return (
        <div className="Asset-container Item-container">
            <div className="asset-container item-container">
                <h6 className="asset-headingname item-headingname">
                    {translations.maintenance}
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
                        {hasAssetAccess && canAdd('assetMaintenance') && (
                            <button type="button" className="add-new-btn" onClick={handleAddNewClick}>
                                {translations.addNew}
                            </button>
                        )}
                        {hasAssetAccess && canExport('assetMaintenance') && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>
                    <GetMaintenanceLogs searchValue={searchValue} selectedFiscalYear={selectedFiscalYear} selectedBranch={selectedBranch} />
                </div>
            </div>
        </div>
    );
};

export default AssetMaintenance;
