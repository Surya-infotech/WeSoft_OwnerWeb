import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import ViewButton from '../../../Pages/Custom/ViewButton';
import MaintenanceDetailModal from '../Maintenance/MaintenanceDetailModal';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import "../../../Scss/Asset/Maintenance/getmaintenance.scss";

const AssetMaintenanceTab = ({ assetId, assetData }) => {
    const { ownerId, token, logoutUser } = useAuth();
    const { translations } = useLanguage();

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
    const { branches } = useBranchFiscal();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canAdd } = usePermissions();
    const navigate = useNavigate();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [loading, setLoading] = useState(true);
    const [logs, setLogs] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [viewLogModalOpen, setViewLogModalOpen] = useState(false);
    const [selectedLogForView, setSelectedLogForView] = useState(null);

    const handleViewClick = (log) => {
        setSelectedLogForView(log);
        setViewLogModalOpen(true);
    };

    useEffect(() => {
        if (!assetId || !CheckToken(token, logoutUser, navigate)) return;

        const fetchLogs = async () => {
            try {
                setLoading(true);
                const res = await fetch(`${backendUrl}/Owner/Asset/GetAssetMaintenanceDetails/${ownerId}/${assetId}`, {
                    headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
                });
                const data = await res.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (res.ok && Array.isArray(data)) {
                    setLogs(data);
                } else {
                    setLogs([]);
                }
            } catch (err) {
                console.error("Failed to load asset maintenance logs:", err);
                setLogs([]);
            } finally {
                setLoading(false);
            }
        };

        fetchLogs();
    }, [assetId, ownerId, token, backendUrl]);

    useEffect(() => {
        setCurrentPage(1);
    }, [assetId]);

    const formatMaintenanceCost = (cost, log) => {
        const br = (branches || []).find(b => String(b.branchid) === String(log?.branchid));
        const details = {
            ...br,
            ...log,
            currencysymbol: log?.currencysymbol || br?.currencysymbol || "",
            currencyposition: log?.currencyposition || br?.currencyposition || "before",
            decimal: log?.decimal !== undefined ? log.decimal : (br?.decimal !== undefined ? br.decimal : 2),
            thousandseparator: log?.thousandseparator || br?.thousandseparator || ",",
            decimalseparator: log?.decimalseparator || br?.decimalseparator || "."
        };
        return formatCurrencyFromDetails(cost, details);
    };

    const totalsByCurrency = logs.reduce((acc, log) => {
        const br = (branches || []).find(b => String(b.branchid) === String(log?.branchid));
        const symbol = log?.currencysymbol || br?.currencysymbol || "";
        const details = {
            ...br,
            ...log,
            currencysymbol: symbol,
            currencyposition: log?.currencyposition || br?.currencyposition || "before",
            decimal: log?.decimal !== undefined ? log.decimal : (br?.decimal !== undefined ? br.decimal : 2),
            thousandseparator: log?.thousandseparator || br?.thousandseparator || ",",
            decimalseparator: log?.decimalseparator || br?.decimalseparator || "."
        };
        const key = symbol || log?.currency || "default";
        if (!acc[key]) {
            acc[key] = { total: 0, details };
        }
        acc[key].total += Number(log.servicecost) || 0;
        return acc;
    }, {});

    const currencyEntries = Object.values(totalsByCurrency);
    const fallbackBranch = (branches || []).find(b => String(b.branchid) === String(assetData?.branchid));
    const formattedTotalCost = currencyEntries.length > 0
        ? currencyEntries.map(entry => formatCurrencyFromDetails(entry.total, entry.details)).join(" | ")
        : formatCurrencyFromDetails(0, fallbackBranch || {});

    const totalRecords = logs.length;
    const totalPages = Math.ceil(totalRecords / pageSize);
    const visibleLogs = logs.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    return (
        <div className="asset-tab-inner">
            <div className="tab-action-bar">
                <div className="tab-stats">
                    <span className="stat-pill">
                        {translations.maintenance}: <span className="stat-value">{logs.length}</span>
                    </span>
                    <span className="stat-pill">
                        {translations.servicecost}: <span className="stat-value">{formattedTotalCost}</span>
                    </span>
                </div>
                {hasAssetAccess && canAdd('assetMaintenance') && (
                    <button
                        type="button"
                        className="tab-btn"
                        onClick={() => navigate('/Asset/AddMaintenance')}
                    >
                        <AddIcon fontSize="small" />
                        {translations.addmaintenance}
                    </button>
                )}
            </div>

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={8} rows={8} />
                ) : (
                    <table className="assettable assetmaintenancetable">
                        <thead>
                            <tr>
                                <th>{translations.servicetype}</th>
                                <th>{translations.servicedate}</th>
                                <th>{translations.branch}</th>
                                <th>{translations.vendor}</th>
                                <th>{translations.servicecost}</th>
                                <th>{translations.nextduedate}</th>
                                <th>{translations.statusafterservice}</th>
                                {hasAssetAccess && <th>{translations.action}</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {visibleLogs.length > 0 ? (
                                visibleLogs.map(log => {
                                    const br = (branches || []).find(b => String(b.branchid) === String(log?.branchid));
                                    const branchName = log.branchname || br?.branchname || "—";
                                    return (
                                        <tr key={log.maintenanceid}>
                                            <td className="font-semibold">
                                                {serviceTypeTranslations[log.servicetype] || log.servicetype || "—"}
                                            </td>
                                            <td>{log.servicedate || "—"}</td>
                                            <td>{branchName}</td>
                                            <td>{log.vendorname || log.technicianname || "—"}</td>
                                            <td className="font-semibold">
                                                {formatMaintenanceCost(log.servicecost, log)}
                                            </td>
                                            <td>
                                                {log.nextduedate ? (
                                                    <span className={new Date(log.nextduedate) < new Date() ? "text-danger-color" : ""}>
                                                        {log.nextduedate}
                                                    </span>
                                                ) : "—"}
                                            </td>
                                            <td>
                                                <span className={`badge-status ${log.statusafterservice || 'in_use'}`}>
                                                    {statusTranslations[log.statusafterservice] || log.statusafterservice || "—"}
                                                </span>
                                            </td>
                                            {hasAssetAccess && (
                                                <td>
                                                    <div className="action-buttons-cell">
                                                        <ViewButton onClick={() => handleViewClick(log)} />
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={hasAssetAccess ? "8" : "7"}>
                                        {translations.norecordfound}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
            {viewLogModalOpen && (
                <MaintenanceDetailModal
                    open={viewLogModalOpen}
                    onClose={() => {
                        setViewLogModalOpen(false);
                        setSelectedLogForView(null);
                    }}
                    log={selectedLogForView}
                    formatCost={formatMaintenanceCost}
                />
            )}
            <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(page) => setCurrentPage(page)}
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={pageSize}
                onPageSizeChange={(size) => {
                    setPageSize(size);
                    setCurrentPage(1);
                }}
                totalRecords={totalRecords}
            />
        </div>
    );
};

export default AssetMaintenanceTab;
