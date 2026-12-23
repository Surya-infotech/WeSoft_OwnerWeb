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
import "../../../Scss/Menu/ItemCategory/getitemcategory.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';

const GetItemCategory = ({ searchValue = "" }) => {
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
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const token = localStorage.getItem(tokenname);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [isDeleting, setIsDeleting] = useState(false);

    const fetchCategories = useCallback(async () => {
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

            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetItemCategory/${ownerId}?${params.toString()}`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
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
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch (error) {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
            console.log("Error fetching categories:", error);
        } finally {
            setLoading(false);
        }
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, ownerId, token, logoutUser, navigate, adminPanelBackendPath, translations]);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);

    const sortCategories = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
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

    const visibleCategories = categories;

    const handleEditClick = (_id) => navigate(`/Menu/EditItemCategory/${_id}`);

    const handleDeleteClick = (category) => {
        setIsModalOpen(true);
        setSelectedCategory(category);
    };

    const handleStatusChange = async (category) => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            const updatedStatus = !category.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/UpdateItemCategory_status/${ownerId}/${category._id}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify({ status: updatedStatus }),
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setCategories(categories.map(c =>
                    c.itemcategoryid === category.itemcategoryid ? { ...c, status: updatedStatus } : c));
                setSuccessMessage(` ${updatedStatus ? translations.itemcategorystatusactive : translations.itemcategorystatusinactive}`);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Item Category not found": translations.itemcategorynotfound,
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

    const DeleteCategory = async (itemcategoryId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/DeleteItemCategory/${ownerId}/${itemcategoryId}`, {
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
                setCategories(categories.filter(c => c._id !== itemcategoryId));
                setIsModalOpen(false);
                setSuccessMessage(translations.deleteitemcategorysuccessfull);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Cannot delete Item Category because it is linked to a Item.": translations.cannotdeleteitemcategoryusedinitem,
                    "Item Category not found": translations.itemcategorynotfound,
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

    const showActionColumn = canEdit('itemCategory') || canDelete('itemCategory');

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={4} rows={8} />
            ) : (
                <table className="itemcategorytable">
                    <thead>
                        <tr>
                            <th onClick={() => sortCategories("itemcategoryname")}>
                                {translations.ItemCategory} {renderSortIcon("itemcategoryname")}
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
                                <tr key={category.itemcategoryid}>
                                    <td>
                                        <div className="container">
                                            <img src={category.imageUrl} alt={category.itemcategoryname} loading="lazy" decoding="async" />
                                            <span>{category.itemcategoryname}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <CustomSwitch checked={category.status} onChange={() => handleStatusChange(category)} disabled={!canEdit('itemCategory')} />
                                    </td>
                                    {showActionColumn && (
                                        <td>
                                            <div className="action-icons">
                                                {canEdit('itemCategory') && <EditButton onClick={() => handleEditClick(category._id)} />}
                                                {canDelete('itemCategory') && <DeleteButton onClick={() => handleDeleteClick(category)} />}
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))
                        ) : (
                            <tr><td colSpan={showActionColumn ? 3 : 2}>{translations.nocategoriesfound}</td></tr>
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
                onDelete={() => DeleteCategory(selectedCategory._id)}
                name={`${selectedCategory?.itemcategoryname}`}
                message={translations.ItemCategory}
                headingname={translations.deleteitemcategory}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
}

export default GetItemCategory;