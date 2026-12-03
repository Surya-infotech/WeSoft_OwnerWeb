import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import WarningModal from '../../../Pages/Custom/WarningModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';
import "../../../Scss/Inventory/Suppliers/getsupplier.scss";

const GetSuppliers = ({ searchValue }) => {
    const { ownerId, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { hasInventoryAccess } = useSubscriptionModules();
    const { canEdit, canDelete } = usePermissions();
    const navigate = useNavigate();
    const location = useLocation();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [loading, setLoading] = useState(true);
    const [suppliers, setSuppliers] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [supplierToDelete, setSupplierToDelete] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");

    const debouncedSearch = useDebounce(searchValue, 350);

    useEffect(() => {
        if (location.state?.message) {
            setSuccessMessage(location.state.message);
            window.history.replaceState({}, document.title);
        }
    }, [location.state]);

    const sortSuppliers = (column) => {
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

    const fetchSuppliers = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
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

            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/GetSuppliers/${ownerId}?${params.toString()}`, {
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
                    setSuppliers(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setSuppliers(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else {
                    setSuppliers([]);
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
        fetchSuppliers();
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, ownerId, token, adminPanelBackendPath]);

    const handleStatusToggle = async (sup) => {
        if (!hasInventoryAccess) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !sup.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/UpdateSupplier_status/${ownerId}/${sup._id}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify({ status: updatedStatus })
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setSuppliers(prev => prev.map(s => (s._id === sup._id || s.supplierid === sup.supplierid) ? { ...s, status: updatedStatus } : s));
                setSuccessMessage(updatedStatus ? translations.supplierstatusactive : translations.supplierstatusinactive);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Supplier not found": translations.suppliernotfound,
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

    const handleDelete = async () => {
        if (!supplierToDelete) return;
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/DeleteSupplier/${ownerId}/${supplierToDelete._id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setSuppliers(prev => prev.filter(s => s._id !== supplierToDelete._id && s.supplierid !== supplierToDelete.supplierid));
                setIsModalOpen(false);
                setSuccessMessage(translations.supplierdeletedsuccessfully);
                fetchSuppliers();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Supplier not found": translations.suppliernotfound,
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
        }
    };

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    const visibleSuppliers = suppliers;

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={7} rows={8} />
            ) : (
                <table className="suppliertable">
                    <thead>
                        <tr>
                            <th onClick={() => sortSuppliers("suppliername")}>
                                {translations.supplier} {renderSortIcon("suppliername")}
                            </th>
                            <th onClick={() => sortSuppliers("contactperson")}>
                                {translations.contactperson} {renderSortIcon("contactperson")}
                            </th>
                            <th onClick={() => sortSuppliers("phone")}>
                                {translations.phone} {renderSortIcon("phone")}
                            </th>
                            <th onClick={() => sortSuppliers("email")}>
                                {translations.email} {renderSortIcon("email")}
                            </th>
                            <th onClick={() => sortSuppliers("city")}>
                                {translations.city} {renderSortIcon("city")}
                            </th>
                            <th onClick={() => sortSuppliers("status")}>
                                {translations.status} {renderSortIcon("status")}
                            </th>
                            {hasInventoryAccess && (canEdit('inventorySuppliers') || canDelete('inventorySuppliers')) && <th>{translations.action}</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {visibleSuppliers.length > 0 ? (
                            visibleSuppliers.map(sup => (
                                <tr key={sup._id || sup.supplierid}>
                                    <td className="font-semibold">{sup.suppliername}</td>
                                    <td>{sup.contactperson || "-"}</td>
                                    <td>{sup.phone}</td>
                                    <td>{sup.email || "-"}</td>
                                    <td>{sup.city || sup.cityname || "-"}</td>
                                    <td>
                                        <CustomSwitch
                                            checked={Boolean(sup.status)}
                                            onChange={() => handleStatusToggle(sup)}
                                            disabled={!hasInventoryAccess || !canEdit('inventorySuppliers')}
                                        />
                                    </td>
                                    {hasInventoryAccess && (canEdit('inventorySuppliers') || canDelete('inventorySuppliers')) && (
                                        <td>
                                            <div className="action-buttons-cell">
                                                {canEdit('inventorySuppliers') && <EditButton onClick={() => navigate(`/Inventory/EditSupplier/${sup._id}`)} />}
                                                {canDelete('inventorySuppliers') && (
                                                    <DeleteButton onClick={() => {
                                                        setSupplierToDelete(sup);
                                                        setIsModalOpen(true);
                                                    }} />
                                                )}
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={hasInventoryAccess && (canEdit('inventorySuppliers') || canDelete('inventorySuppliers')) ? "7" : "6"}>{translations.nosuppliersfound}</td>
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
                onDelete={handleDelete}
                name={`${supplierToDelete?.suppliername}`}
                message={translations.supplier}
                headingname={translations.deletesupplier}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
};

export default GetSuppliers;