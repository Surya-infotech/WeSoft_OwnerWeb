import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import ViewButton from '../../../Pages/Custom/ViewButton';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import WarningModal from '../../../Pages/Custom/WarningModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import MaintenanceDetailModal from './MaintenanceDetailModal';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import "../../../Scss/Asset/Maintenance/getmaintenance.scss";

const GetMaintenanceLogs = ({ searchValue, selectedFiscalYear, selectedBranch }) => {
    const { ownerId, token, logoutUser } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { canDelete } = usePermissions();
    const { branches } = useBranchFiscal();
    const showActionColumn = canDelete('assetMaintenance');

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

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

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

    const [loading, setLoading] = useState(true);
    const [logs, setLogs] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [logToDelete, setLogToDelete] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [viewLogModalOpen, setViewLogModalOpen] = useState(false);
    const [selectedLogForView, setSelectedLogForView] = useState(null);
    const [sortColumn, setSortColumn] = useState("servicedate");
    const [sortDirection, setSortDirection] = useState("desc");

    const debouncedSearch = useDebounce(searchValue, 350);

    const sortLogs = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? (
            <ArrowUpward fontSize="small" />
        ) : (
            <ArrowDownward fontSize="small" />
        );
    };

    const fetchMaintenanceLogs = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedFiscalYear || !selectedBranch) {
            setLogs([]);
            setTotalRecords(0);
            setTotalPages(1);
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: String(currentPage),
                limit: String(pageSize),
            });
            if (debouncedSearch && debouncedSearch.trim()) {
                params.append("search", debouncedSearch.trim());
            }
            if (sortColumn) {
                params.append("sortBy", sortColumn);
                params.append("order", sortDirection);
            }

            const url = `${adminPanelBackendPath}/Owner/Asset/GetMaintenanceLogs/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
            const response = await fetch(url, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                if (data && typeof data.totalRecords === "number") {
                    setLogs(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setLogs(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else if (Array.isArray(data.maintenancelogs)) {
                    setLogs(data.maintenancelogs);
                    setTotalRecords(data.maintenancelogs.length);
                    setTotalPages(Math.ceil(data.maintenancelogs.length / pageSize) || 1);
                } else {
                    setLogs([]);
                    setTotalRecords(0);
                    setTotalPages(1);
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMaintenanceLogs();
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, selectedBranch, selectedFiscalYear, ownerId, token, adminPanelBackendPath]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedBranch, selectedFiscalYear, debouncedSearch]);

    const handleViewClick = (log) => {
        setSelectedLogForView(log);
        setViewLogModalOpen(true);
    };

    const handleDeleteClick = (log) => {
        setLogToDelete(log);
        setIsModalOpen(true);
    };

    const deleteMaintenanceLog = async (maintenanceId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Asset/DeleteMaintenanceLog/${ownerId}/${maintenanceId}`, {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                setLogs(prev => prev.filter(l => l._id !== maintenanceId && l.maintenanceid !== maintenanceId));
                setSuccessMessage(translations.maintenancedeleted);
                fetchMaintenanceLogs();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Maintenance not found": translations.maintenancenotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsDeleting(false);
            setIsModalOpen(false);
        }
    };

    const visible = logs;

    useEffect(() => {
        if (currentPage > totalPages && totalPages > 0) {
            setCurrentPage(totalPages);
        }
    }, [totalPages, currentPage]);

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {successMessage && <AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />}

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={8} rows={8} />
            ) : (
                    <table className="assettable assetmaintenancetable">
                        <thead>
                            <tr>
                                <th onClick={() => sortLogs("assetname")}>
                                    {translations.asset} {renderSortIcon("assetname")}
                                </th>
                                <th onClick={() => sortLogs("servicetype")}>
                                    {translations.servicetype} {renderSortIcon("servicetype")}
                                </th>
                                <th onClick={() => sortLogs("servicedate")}>
                                    {translations.servicedate} {renderSortIcon("servicedate")}
                                </th>
                                <th onClick={() => sortLogs("vendorname")}>
                                    {translations.vendor} {renderSortIcon("vendorname")}
                                </th>
                                <th onClick={() => sortLogs("servicecost")}>
                                    {translations.servicecost} {renderSortIcon("servicecost")}
                                </th>
                                <th onClick={() => sortLogs("nextduedate")}>
                                    {translations.nextduedate} {renderSortIcon("nextduedate")}
                                </th>
                                <th onClick={() => sortLogs("statusafterservice")}>
                                    {translations.statusafterservice} {renderSortIcon("statusafterservice")}
                                </th>
                                {showActionColumn && (
                                    <th>{translations.action}</th>
                                )}
                            </tr>
                        </thead>
                        <tbody>
                            {visible.length > 0 ? (
                                visible.map(log => (
                                    <tr key={log._id}>
                                        <td className="font-semibold">
                                            {log.assetname}
                                        </td>
                                        <td>{serviceTypeTranslations[log.servicetype] || log.servicetype || "—"}</td>
                                        <td>{log.servicedate}</td>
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
                                        {showActionColumn && (
                                            <td>
                                                <div className="action-buttons-cell">
                                                    <ViewButton onClick={() => handleViewClick(log)} />
                                                    {canDelete('assetMaintenance') && (
                                                        <DeleteButton onClick={() => handleDeleteClick(log)} />
                                                    )}
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={showActionColumn ? 8 : 7}>
                                        {translations.norecordfound}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
            <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(page) => setCurrentPage(page)}
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={pageSize}
                onPageSizeChange={(size) => setPageSize(size)}
                totalRecords={totalRecords}
            />
            {isModalOpen && (
                <DeleteModal
                    open={isModalOpen}
                    onClose={() => setIsModalOpen(false)}
                    onDelete={() => deleteMaintenanceLog(logToDelete?._id)}
                    name={logToDelete?.assetname || ""}
                    message={translations.maintenance}
                    headingname={translations.deletemaintenance}
                    isLoading={isDeleting}
                />
            )}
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
        </>
    );
};

export default GetMaintenanceLogs;