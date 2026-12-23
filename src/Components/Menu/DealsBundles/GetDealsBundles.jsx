import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import { Tooltip } from '@mui/material';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Menu/DealsBundles/getdealsbundles.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';

const GetDealsBundles = ({ searchValue = "" }) => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { canEdit, canDelete } = usePermissions();
    const debouncedSearch = useDebounce(searchValue, 350);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [dealsBundles, setDealsBundles] = useState([]);
    const [selectedDealBundle, setSelectedDealBundle] = useState(null);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [isDeleting, setIsDeleting] = useState(false);

    const fetchDealsBundles = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: String(currentPage),
                limit: String(pageSize),
            });
            if (debouncedSearch && debouncedSearch.trim()) params.append("search", debouncedSearch.trim());
            if (sortColumn) {
                params.append("sortBy", sortColumn);
                params.append("order", sortDirection);
            }

            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetDealsBundles/${ownerId}?${params.toString()}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                if (data && typeof data.totalRecords === "number") {
                    setDealsBundles(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setDealsBundles(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else if (data?.dealsbundles && Array.isArray(data.dealsbundles)) {
                    setDealsBundles(data.dealsbundles);
                    setTotalRecords(data.dealsbundles.length);
                    setTotalPages(Math.ceil(data.dealsbundles.length / pageSize) || 1);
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
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, ownerId, token, logoutUser, navigate, adminPanelBackendPath, translations]);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    useEffect(() => {
        fetchDealsBundles();
    }, [fetchDealsBundles]);

    const sortDealsBundles = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const visibleRows = dealsBundles;

    const handleEditClick = (id) => navigate(`/Menu/EditDealsBundles/${id}`);

    const handleDeleteClick = (row) => {
        setSelectedDealBundle(row);
        setIsModalOpen(true);
    };

    const handleStatusChange = async (row) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !row.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/UpdateDealsBundles_status/${ownerId}/${row._id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({ status: updatedStatus }),
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setDealsBundles(dealsBundles.map((r) => (r._id === row._id ? { ...r, status: updatedStatus } : r)));
                setSuccessMessage(updatedStatus ? (translations.dealsbundlesstatusactive) : (translations.dealsbundlesstatusinactive));
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Deals & Bundles not found": translations.dealsbundlesnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const deleteDealsBundle = async (id) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/DeleteDealsBundles/${ownerId}/${id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setDealsBundles(dealsBundles.filter((r) => r._id !== id));
                setSuccessMessage(translations.deletedealsbundlessuccessfull);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Deals & Bundles not found": translations.dealsbundlesnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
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

    const showActionColumn = canEdit('dealsBundles') || canDelete('dealsBundles');

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={6} rows={8} hasAvatar />
            ) : (
                <table className="dealsbundlestable">
                    <thead>
                        <tr>
                            <th onClick={() => sortDealsBundles("dealsbundlesname")}>
                                {translations.DealsandBundles} {renderSortIcon("dealsbundlesname")}
                            </th>
                            <th onClick={() => sortDealsBundles("bundletype")}>
                                {translations.bundletype} {renderSortIcon("bundletype")}
                            </th>
                            <th>{translations.itemcount}</th>
                            <th>{translations.Branches}</th>
                            <th onClick={() => sortDealsBundles("status")}>
                                {translations.status} {renderSortIcon("status")}
                            </th>
                            {showActionColumn && <th>{translations.action}</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {visibleRows.length > 0 ? visibleRows.map((row) => (
                            <tr key={row._id}>
                                <td>
                                    <div className="container">
                                        <img src={row.imageUrl || '/placeholder.png'} alt={row.dealsbundlesname} loading="lazy" decoding="async" />
                                        <span>{row.dealsbundlesname}</span>
                                    </div>
                                </td>
                                <td>{row.bundletype}</td>
                                <td>
                                    {canEdit('dealsBundles') ? (
                                        <Tooltip
                                            title={
                                                row.items && row.items.length > 0 ? (
                                                    <div className="deal-items-tooltip">
                                                        {row.items.map((it, idx) => (
                                                            <div key={idx}>
                                                                • {it.itemname || it.name}: {row.bundletype === "Unlimited" ? (it.isunlimited ? "Unlimited (∞)" : `Limited (max ${it.quantity || 1})`) : `${it.quantity || 1}x`}
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    translations.clicktoedit
                                                )
                                            }
                                            arrow
                                        >
                                            <span
                                                className="branch-count"
                                                onClick={() => handleEditClick(row._id)}
                                            >
                                                {row.items?.length ?? 0}
                                            </span>
                                        </Tooltip>
                                    ) : (
                                        <span>{row.items?.length ?? 0}</span>
                                    )}
                                </td>
                                <td>
                                    {canEdit('dealsBundles') ? (
                                        <Tooltip title={translations.clicktoaddbranches} arrow>
                                            <span
                                                className="branch-count"
                                                onClick={() => navigate(`/Menu/EditDealsBundles/${row._id}`, { state: { activeTab: "price" } })}
                                            >
                                                {row.branchcount ?? 0}
                                            </span>
                                        </Tooltip>
                                    ) : (
                                        <span>{row.branchcount ?? 0}</span>
                                    )}
                                </td>
                                <td>
                                    <CustomSwitch checked={!!row.status} onChange={() => handleStatusChange(row)} disabled={!canEdit('dealsBundles')} />
                                </td>
                                {showActionColumn && (
                                    <td>
                                        <div className="action-icons">
                                            {canEdit('dealsBundles') && <EditButton onClick={() => handleEditClick(row._id)} />}
                                            {canDelete('dealsBundles') && <DeleteButton onClick={() => handleDeleteClick(row)} />}
                                        </div>
                                    </td>
                                )}
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={showActionColumn ? 6 : 5}>{translations.nodealsfound}</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            )}
        </div>
        <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            pageSizeOptions={[10, 15, 20, 50]}
            selectedPageSize={pageSize}
            onPageSizeChange={setPageSize}
            totalRecords={totalRecords}
        />
        {isModalOpen && selectedDealBundle && (
            <DeleteModal
                open={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onDelete={() => deleteDealsBundle(selectedDealBundle._id)}
                name={`${selectedDealBundle?.dealsbundlesname}`}
                message={translations.DealsandBundles}
                headingname={translations.deletedealsbundles}
                isLoading={isDeleting}
            />
        )}
        {successMessage && <AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />}
    </>);
};

export default GetDealsBundles;