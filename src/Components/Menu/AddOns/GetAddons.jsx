import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Menu/Addon/getaddon.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { Tooltip } from '@mui/material';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';

const GetAddon = ({ searchValue = "" }) => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { canEdit, canDelete } = usePermissions();
    const debouncedSearch = useDebounce(searchValue, 350);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [addons, setAddons] = useState([]);
    const [selectedAddon, setSelectedAddon] = useState(null);
    const token = localStorage.getItem(tokenname);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [isDeleting, setIsDeleting] = useState(false);

    const fetchAddons = useCallback(async () => {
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

            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetAddon/${ownerId}?${params.toString()}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                if (data && typeof data.totalRecords === "number") {
                    setAddons(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setAddons(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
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
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, ownerId, token, logoutUser, navigate, translations, adminPanelBackendPath]);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    useEffect(() => {
        fetchAddons();
    }, [fetchAddons]);

    const sortAddons = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const visibleAddons = addons;

    const handleEditClick = (_id) => navigate(`/Menu/EditAddon/${_id}`);

    const handleDeleteClick = (addon) => {
        setIsModalOpen(true);
        setSelectedAddon(addon);
    };

    const handleStatusChange = async (addon) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !addon.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/UpdateAddon_status/${ownerId}/${addon._id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({ status: updatedStatus }),
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setAddons(addons.map(a => a.addonid === addon.addonid ? { ...a, status: updatedStatus } : a));
                setSuccessMessage(` ${updatedStatus ? translations.addonstatusactive : translations.addonstatusinactive}`);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Add-Ons not found": translations.addonnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const deleteAddon = async (addonId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/DeleteAddon/${ownerId}/${addonId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setAddons(addons.filter(a => a._id !== addonId));
                setIsModalOpen(false);
                setSuccessMessage(translations.deleteaddonsuccessfull);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Add-Ons not found": translations.addonnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message);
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

    const showActionColumn = canEdit('addOns') || canDelete('addOns');

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={4} rows={8} />
            ) : (
                <table className="addontable">
                    <thead>
                        <tr>
                            <th onClick={() => sortAddons("addonname")}>{translations.AddOns} {renderSortIcon("addonname")}</th>
                            <th onClick={() => sortAddons("branchcount")}>{translations.branch} {renderSortIcon("branchcount")}</th>
                            <th onClick={() => sortAddons("status")}>{translations.status} {renderSortIcon("status")}</th>
                            {showActionColumn && <th>{translations.action}</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {visibleAddons.length > 0 ? (
                            visibleAddons.map((addon) => (
                                <tr key={addon._id}>
                                    <td>{addon.addonname}</td>
                                    <td>
                                        {canEdit('addOns') ? (
                                            <Tooltip title={translations.clicktoaddbranches} arrow>
                                                <span
                                                    className="branch-count"
                                                    onClick={() => navigate(`/Menu/EditAddon/${addon._id}`, { state: { activeTab: "price" } })}
                                                >
                                                    {addon.branchcount ?? (addon.branches ? addon.branches.length : 0)}
                                                </span>
                                            </Tooltip>
                                        ) : (
                                            <span>{addon.branchcount ?? (addon.branches ? addon.branches.length : 0)}</span>
                                        )}
                                    </td>
                                    <td>
                                        <CustomSwitch checked={addon.status} onChange={() => handleStatusChange(addon)} disabled={!canEdit('addOns')} />
                                    </td>
                                    {showActionColumn && (
                                        <td>
                                            <div className="action-icons">
                                                {canEdit('addOns') && <EditButton onClick={() => handleEditClick(addon._id)} />}
                                                {canDelete('addOns') && <DeleteButton onClick={() => handleDeleteClick(addon)} />}
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))
                        ) : (
                            <tr><td colSpan={showActionColumn ? 4 : 3}>{translations.noaddonsfound}</td></tr>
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
                onDelete={() => deleteAddon(selectedAddon._id)}
                name={`${selectedAddon?.addonname}`}
                message={translations.AddOns}
                headingname={translations.deleteaddon}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
}


export default GetAddon;