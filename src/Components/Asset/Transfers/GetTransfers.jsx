import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import { IconButton, Tooltip } from '@mui/material';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import ViewButton from '../../../Pages/Custom/ViewButton';
import TransferDetailModal from './TransferDetailModal';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';
import "../../../Scss/Asset/Transfers/gettransfer.scss";

const GetTransfers = ({ searchValue, selectedFiscalYear, selectedBranch }) => {
    const { ownerId, token, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canEdit } = usePermissions();
    const navigate = useNavigate();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const transferStatusTranslations = {
        dispatched: translations.dispatched,
        received: translations.received,
        cancelled: translations.cancelled
    };

    const [loading, setLoading] = useState(true);
    const [transfers, setTransfers] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [viewTransferModalOpen, setViewTransferModalOpen] = useState(false);
    const [selectedTransferForView, setSelectedTransferForView] = useState(null);
    const [sortColumn, setSortColumn] = useState("createdAt");
    const [sortDirection, setSortDirection] = useState("desc");

    const debouncedSearch = useDebounce(searchValue, 350);

    const handleViewClick = (transfer) => {
        setSelectedTransferForView(transfer);
        setViewTransferModalOpen(true);
    };

    const sortTransfers = (column) => {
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

    const fetchTransfers = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedFiscalYear || !selectedBranch) {
            setTransfers([]);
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

            const res = await fetch(`${backendUrl}/Owner/Asset/GetTransfers/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`, {
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok) {
                if (data && typeof data.totalRecords === "number") {
                    setTransfers(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setTransfers(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else {
                    setTransfers([]);
                    setTotalRecords(0);
                    setTotalPages(1);
                }
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTransfers();
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, ownerId, token, backendUrl, selectedBranch, selectedFiscalYear]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedBranch, selectedFiscalYear, debouncedSearch]);

    const handleReceive = async (transferId) => {
        if (!hasAssetAccess || !canEdit('assetTransfers')) return;
        try {
            const response = await fetch(`${backendUrl}/Owner/Asset/ReceiveTransfer/${ownerId}/${transferId}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setSuccessMessage(translations.transferreceived);
                fetchTransfers();
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const handleCancel = async (transferId) => {
        if (!hasAssetAccess || !canEdit('assetTransfers')) return;
        try {
            const response = await fetch(`${backendUrl}/Owner/Asset/CancelTransfer/${ownerId}/${transferId}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setSuccessMessage(translations.transfercancelled);
                fetchTransfers();
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const visible = transfers;

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={7} rows={8} />
            ) : (
                    <table className="assettable assettransfertable">
                        <thead>
                            <tr>
                                <th onClick={() => sortTransfers("assetname")}>
                                    {translations.asset} {renderSortIcon("assetname")}
                                </th>
                                <th onClick={() => sortTransfers("frombranchname")}>
                                    {translations.frombranch} {renderSortIcon("frombranchname")}
                                </th>
                                <th onClick={() => sortTransfers("tobranchname")}>
                                    {translations.tobranch} {renderSortIcon("tobranchname")}
                                </th>
                                <th onClick={() => sortTransfers("transferdate")}>
                                    {translations.transferdate} {renderSortIcon("transferdate")}
                                </th>
                                <th onClick={() => sortTransfers("receiveddate")}>
                                    {translations.receiveddate} {renderSortIcon("receiveddate")}
                                </th>
                                <th onClick={() => sortTransfers("status")}>
                                    {translations.status} {renderSortIcon("status")}
                                </th>
                                {hasAssetAccess && (
                                    <th>{translations.action}</th>
                                )}
                            </tr>
                        </thead>
                        <tbody>
                            {visible.length > 0 ? (
                                visible.map(tr => (
                                    <tr key={tr.transferid}>
                                        <td className="font-semibold">
                                            {tr.assetname}
                                        </td>
                                        <td>{tr.frombranchname}</td>
                                        <td>{tr.tobranchname}</td>
                                        <td>{tr.transferdate}</td>
                                        <td>{tr.receiveddate || "—"}</td>
                                        <td>
                                            <span className={`badge-condition ${tr.status === 'received' ? 'new' : (tr.status === 'cancelled' ? 'damaged' : 'fair')}`}>
                                                {transferStatusTranslations[tr.status] || tr.status}
                                            </span>
                                        </td>
                                        {hasAssetAccess && (
                                            <td>
                                                <div className="action-buttons-cell">
                                                    <ViewButton onClick={() => handleViewClick(tr)} />
                                                    {canEdit('assetTransfers') && tr.status === "dispatched" && (
                                                        <>
                                                            <Tooltip title={translations.receive} arrow>
                                                                <span>
                                                                    <IconButton
                                                                        size="small"
                                                                        onClick={() => handleReceive(tr._id)}
                                                                        className="text-success-color"
                                                                        aria-label={translations.receive}
                                                                    >
                                                                        <CheckCircleOutlineIcon fontSize="small" />
                                                                    </IconButton>
                                                                </span>
                                                            </Tooltip>
                                                            <Tooltip title={translations.cancel} arrow>
                                                                <span>
                                                                    <IconButton
                                                                        size="small"
                                                                        onClick={() => handleCancel(tr._id)}
                                                                        className="text-danger-color"
                                                                        aria-label={translations.cancel}
                                                                    >
                                                                        <CancelOutlinedIcon fontSize="small" />
                                                                    </IconButton>
                                                                </span>
                                                            </Tooltip>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={hasAssetAccess ? "7" : "6"}>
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
            {viewTransferModalOpen && (
                <TransferDetailModal
                    open={viewTransferModalOpen}
                    onClose={() => {
                        setViewTransferModalOpen(false);
                        setSelectedTransferForView(null);
                    }}
                    transfer={selectedTransferForView}
                />
            )}
            {successMessage && <AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />}
        </>
    );
};

export default GetTransfers;