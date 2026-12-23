import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import VisibilityIcon from "@mui/icons-material/Visibility";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { IconButton, Tooltip, CircularProgress } from "@mui/material";
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';
import "../../../Scss/Inventory/Transfers/gettransfer.scss";

const GetTransfers = ({ searchValue, selectedFiscalYear, selectedBranch }) => {
    const { ownerId, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { hasInventoryAccess } = useSubscriptionModules();
    const { canDelete } = usePermissions();
    const navigate = useNavigate();
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [loading, setLoading] = useState(true);
    const [transfers, setTransfers] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [processingId, setProcessingId] = useState(null);
    const [cancelModalTransfer, setCancelModalTransfer] = useState(null);
    const [isCancelling, setIsCancelling] = useState(false);

    const debouncedSearch = useDebounce(searchValue, 350);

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

            const url = `${adminPanelBackendPath}/Owner/Inventory/GetTransfers/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
            const response = await fetch(url, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                }
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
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

    const handleDispatchTransfer = async (transfer) => {
        if (!hasInventoryAccess) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setProcessingId(transfer._id);
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/DispatchTransfer/${ownerId}/${transfer._id}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                }
            });
            const resData = await response.json();
            if (HandleUnauthorized(resData, logoutUser, navigate)) return;
            if (response.ok) {
                setSuccessMessage(translations.transferdispatchedsuccessfully);
                fetchTransfers();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[resData.message] || resData.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setProcessingId(null);
        }
    };

    const handleCancelTransfer = async (transfer) => {
        if (!hasInventoryAccess) return;
        if (!transfer) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setProcessingId(transfer._id);
            setIsCancelling(true);
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/CancelTransfer/${ownerId}/${transfer._id}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                }
            });
            const resData = await response.json();
            if (HandleUnauthorized(resData, logoutUser, navigate)) return;
            if (response.ok) {
                setSuccessMessage(resData.message || translations.transfercancelledsuccessfully);
                setCancelModalTransfer(null);
                fetchTransfers();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[resData.message] || resData.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setProcessingId(null);
            setIsCancelling(false);
        }
    };

    useEffect(() => {
        fetchTransfers();
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, selectedBranch, selectedFiscalYear, ownerId, token, adminPanelBackendPath]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedBranch, selectedFiscalYear, debouncedSearch]);

    const visibleTransfers = transfers;

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={7} rows={8} />
            ) : (
                <table className="transfertable">
                    <thead>
                        <tr>
                            <th onClick={() => sortTransfers("transferno")}>
                                {translations.transfernumber} {renderSortIcon("transferno")}
                            </th>
                            <th onClick={() => sortTransfers("transferdate")}>
                                {translations.date} {renderSortIcon("transferdate")}
                            </th>
                            <th onClick={() => sortTransfers("frombranchname")}>
                                {translations.frombranch} {renderSortIcon("frombranchname")}
                            </th>
                            <th onClick={() => sortTransfers("tobranchname")}>
                                {translations.tobranch} {renderSortIcon("tobranchname")}
                            </th>
                            <th onClick={() => sortTransfers("items")}>
                                {translations.items} {renderSortIcon("items")}
                            </th>
                            <th onClick={() => sortTransfers("status")}>
                                {translations.status} {renderSortIcon("status")}
                            </th>
                            <th>{translations.action}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleTransfers.length > 0 ? (
                            visibleTransfers.map(trf => (
                                <tr key={trf._id}>
                                    <td className="font-semibold">{trf.transferno}</td>
                                    <td>{(trf.transferdate || trf.createdAt) ? (trf.transferdate || trf.createdAt).split("T")[0] : "-"}</td>
                                    <td>{trf.frombranchname}</td>
                                    <td>{trf.tobranchname}</td>
                                    <td>{trf.items ? trf.items.length : 0} {translations.items}</td>
                                    <td>
                                        <span className={`font-semibold ${trf.status === "Received"
                                            ? "text-success-color"
                                            : trf.status === "Dispatched"
                                                ? "text-info-color"
                                                : trf.status === "Cancelled" || trf.status === "Rejected"
                                                    ? "text-danger-color"
                                                    : "text-warning-color"
                                            }`}>
                                            {trf.status === "Received"
                                                ? (translations.received)
                                                : trf.status === "Dispatched"
                                                    ? (translations.dispatched)
                                                    : trf.status === "Cancelled"
                                                        ? (translations.cancelled)
                                                        : trf.status === "Rejected"
                                                            ? (translations.rejected)
                                                            : trf.status === "Partially Received"
                                                                ? (translations.partiallyreceived)
                                                                : (translations.pending)}
                                        </span>
                                    </td>
                                    <td>
                                        <div className="action-cell">
                                            <Tooltip title={translations.viewdetails} arrow>
                                                <IconButton
                                                    size="small"
                                                    onClick={() => navigate(`/Inventory/TransferDetail/${trf._id}`)}
                                                    className="edit-icon"
                                                >
                                                    <VisibilityIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>

                                            {hasInventoryAccess && trf.status === "Pending" && (
                                                <Tooltip title={translations.dispatch} arrow>
                                                    <span>
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => handleDispatchTransfer(trf)}
                                                            className="dispatch-icon"
                                                            disabled={processingId === trf._id}
                                                        >
                                                            {processingId === trf._id ? (
                                                                <CircularProgress size={16} />
                                                            ) : (
                                                                <LocalShippingOutlinedIcon fontSize="small" />
                                                            )}
                                                        </IconButton>
                                                    </span>
                                                </Tooltip>
                                            )}

                                            {hasInventoryAccess && trf.status === "Dispatched" && (
                                                <Tooltip title={translations.receivestock} arrow>
                                                    <span>
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => navigate(`/Inventory/TransferDetail/${trf._id}`)}
                                                            className="receive-icon"
                                                            disabled={processingId === trf._id}
                                                        >
                                                            <CheckCircleOutlineIcon fontSize="small" />
                                                        </IconButton>
                                                    </span>
                                                </Tooltip>
                                            )}

                                            {hasInventoryAccess && canDelete('inventoryTransfers') && (trf.status === "Pending" || trf.status === "Dispatched") && (
                                                <Tooltip title={translations.canceltransfer} arrow>
                                                    <span>
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => setCancelModalTransfer(trf)}
                                                            className="cancel-icon"
                                                            disabled={processingId === trf._id}
                                                        >
                                                            {processingId === trf._id && isCancelling ? (
                                                                <CircularProgress size={16} />
                                                            ) : (
                                                                <CancelOutlinedIcon fontSize="small" />
                                                            )}
                                                        </IconButton>
                                                    </span>
                                                </Tooltip>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="7">{translations.notransfersfound}</td>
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
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}

        {cancelModalTransfer && (
            <DeleteModal
                open={Boolean(cancelModalTransfer)}
                onClose={() => !isCancelling && setCancelModalTransfer(null)}
                onDelete={() => handleCancelTransfer(cancelModalTransfer)}
                headingname={translations.canceltransfer}
                isLoading={isCancelling}
                confirmText={translations.canceltransfer}
                cancelText={translations.close}
                customMessage={
                    <p className="cancel-transfer-message">
                        {translations.canceltransferconfirm} <strong>{cancelModalTransfer.transferno}</strong>?
                        {cancelModalTransfer.status === "Dispatched" && (
                            <span className="cancel-transfer-note">
                                {translations.canceltransfernote} ({cancelModalTransfer.frombranchname}).
                            </span>
                        )}
                    </p>
                }
            />
        )}
    </>);
};

export default GetTransfers;