import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Asset/Category/getcategory.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';

const GetCategories = ({ searchValue }) => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canEdit, canDelete } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [categories, setCategories] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const token = localStorage.getItem(tokenname);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [isDeleting, setIsDeleting] = useState(false);

    const debouncedSearch = useDebounce(searchValue, 350);

    const sortCategories = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) {
            return <UnfoldMore fontSize="small" />;
        }
        return sortDirection === "asc" ? (
            <ArrowUpward fontSize="small" />
        ) : (
            <ArrowDownward fontSize="small" />
        );
    };

    const fetchCategories = async () => {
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

            const response = await fetch(`${adminPanelBackendPath}/Owner/Asset/GetAssetCategories/${ownerId}?${params.toString()}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                if (data && typeof data.totalRecords === "number") {
                    setCategories(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setCategories(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else {
                    setCategories([]);
                    setTotalRecords(0);
                    setTotalPages(1);
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch (error) {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
            console.log("Error fetching categories:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCategories();
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, ownerId, token, adminPanelBackendPath]);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    const visibleCategories = categories;

    const handleEditClick = (id) => navigate(`/Asset/EditCategory/${id}`);

    const handleDeleteClick = (category) => {
        setIsModalOpen(true);
        setSelectedCategory(category);
    };

    const handleStatusChange = async (category) => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            const updatedStatus = !category.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/Asset/UpdateAssetCategory_status/${ownerId}/${category._id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({ status: updatedStatus }),
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setCategories(categories.map(c =>
                    (c._id === category._id || c.categoryid === category.categoryid) ? { ...c, status: updatedStatus } : c));
                setSuccessMessage(updatedStatus ? translations.categorystatusactive : translations.categorystatusinactive);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Category not found": translations.categorynotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const DeleteCategory = async (categoryId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Asset/DeleteAssetCategory/${ownerId}/${categoryId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setCategories(categories.filter(c => c._id !== categoryId && c.categoryid !== categoryId));
                setIsModalOpen(false);
                setSuccessMessage(translations.categorydeletedsuccessfully);
                fetchCategories();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Cannot delete Category because it is linked to an Asset.": translations.cannotdeletecategorylinkedtoasset,
                    "Category not found": translations.categorynotfound,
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

    const showActionColumn = hasAssetAccess && (canEdit('assetCategories') || canDelete('assetCategories'));

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={4} rows={8} />
            ) : (
                    <table className="itemcategorytable assettable assetcategorytable">
                        <thead>
                            <tr>
                                <th onClick={() => sortCategories("categoryname")}>
                                    {translations.category} {renderSortIcon("categoryname")}
                                </th>
                                <th onClick={() => sortCategories("status")}>
                                    {translations.status} {renderSortIcon("status")}
                                </th>
                                {showActionColumn && <th>{translations.action}</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {visibleCategories.length > 0 ? (
                                visibleCategories.map((category) => (
                                    <tr key={category.categoryid || category._id}>
                                        <td>
                                            <span>{category.categoryname}</span>
                                        </td>
                                        <td>
                                            <CustomSwitch
                                                checked={Boolean(category.status)}
                                                onChange={() => handleStatusChange(category)}
                                                disabled={!hasAssetAccess || !canEdit('assetCategories')}
                                            />
                                        </td>
                                        {showActionColumn && (
                                            <td>
                                                <div className="action-icons">
                                                    {canEdit('assetCategories') && (
                                                        <EditButton onClick={() => handleEditClick(category._id)} />
                                                    )}
                                                    {canDelete('assetCategories') && (
                                                        <DeleteButton onClick={() => handleDeleteClick(category)} />
                                                    )}
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={showActionColumn ? 3 : 2}>
                                        {translations.nocategoriesfound}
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
                    onDelete={() => DeleteCategory(selectedCategory?._id)}
                    name={`${selectedCategory?.categoryname || ''}`}
                    message={translations.category}
                    headingname={translations.deletecategory}
                    isLoading={isDeleting}
                />
            )}
            {successMessage && <AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />}
        </>
    );
};

export default GetCategories;