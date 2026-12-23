import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import WarningModal from '../../../Pages/Custom/WarningModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';
import "../../../Scss/Inventory/Recipes/getrecipe.scss";

const GetRecipes = ({ searchValue }) => {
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
    const [recipes, setRecipes] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [recipeToDelete, setRecipeToDelete] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");

    const debouncedSearch = useDebounce(searchValue, 350);

    const [detailModal, setDetailModal] = useState({
        isOpen: false,
        recipe: null,
        activeTab: 'ingredients'
    });

    useEffect(() => {
        if (location.state?.message) {
            setSuccessMessage(location.state.message);
            window.history.replaceState({}, document.title);
        }
    }, [location.state]);

    const openIngredientsModal = (recipe) => {
        setDetailModal({
            isOpen: true,
            recipe,
            activeTab: 'ingredients'
        });
    };

    const openAddonsModal = (recipe) => {
        setDetailModal({
            isOpen: true,
            recipe,
            activeTab: 'addons'
        });
    };

    const closeDetailModal = () => {
        setDetailModal({
            isOpen: false,
            recipe: null,
            activeTab: 'ingredients'
        });
    };

    const getIngredientName = (ing) => {
        if (ing?.ingredientname && typeof ing.ingredientname === "string" && ing.ingredientname.trim()) {
            return ing.ingredientname;
        }
        if (ing?.itemname && typeof ing.itemname === "string" && ing.itemname.trim()) {
            return ing.itemname;
        }
        return "-";
    };

    const sortRecipes = (column) => {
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

    const fetchRecipes = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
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

            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/GetRecipes/${ownerId}?${params.toString()}`, {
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
                    setRecipes(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setRecipes(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else {
                    setRecipes([]);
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
        fetchRecipes();
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, ownerId, token, adminPanelBackendPath]);

    const handleStatusToggle = async (recipe) => {
        if (!hasInventoryAccess || !canEdit('inventoryRecipes')) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !recipe.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/UpdateRecipe_status/${ownerId}/${ recipe._id}`, {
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
                setRecipes(prev => prev.map(r => (r._id === recipe._id || r.recipeid === recipe.recipeid) ? { ...r, status: updatedStatus } : r));
                setSuccessMessage(updatedStatus ? (translations.recipestatusactive) : (translations.recipestatusinactive));
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Recipe not found": translations.recipenotfound,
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
        if (!recipeToDelete) return;
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/DeleteRecipe/${ownerId}/${recipeToDelete._id }`, {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                }
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setRecipes(prev => prev.filter(r => r._id !== recipeToDelete._id && r.recipeid !== recipeToDelete.recipeid));
                setIsModalOpen(false);
                setSuccessMessage(translations.recipedeletedsuccessfully);
                fetchRecipes();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Recipe not found": translations.recipenotfound,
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
        }
    };

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    const visibleRecipes = recipes;

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={8} rows={8} />
            ) : (
                <table className="recipetable">
                    <thead>
                        <tr>
                            <th onClick={() => sortRecipes("itemname")}>
                                {translations.menuitem} {renderSortIcon("itemname")}
                            </th>
                            <th onClick={() => sortRecipes("ingredients")}>
                                {translations.ingredients} {renderSortIcon("ingredients")}
                            </th>
                            <th onClick={() => sortRecipes("addonsrecipes")}>
                                {translations.addonsrecipes} {renderSortIcon("addonsrecipes")}
                            </th>
                            <th onClick={() => sortRecipes("status")}>
                                {translations.status} {renderSortIcon("status")}
                            </th>
                            {hasInventoryAccess && (canEdit('inventoryRecipes') || canDelete('inventoryRecipes')) && <th>{translations.action}</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {visibleRecipes.length > 0 ? (
                            visibleRecipes.map(recipe => (
                                <tr key={recipe._id || recipe.recipeid}>
                                    <td className="font-semibold">{recipe.itemname}</td>
                                    <td>
                                        {(recipe.ingredients || []).length > 0 ? (
                                            <button
                                                type="button"
                                                className="recipe-count-badge ingredient-badge"
                                                onClick={() => openIngredientsModal(recipe)}
                                                title={translations.viewdetails}
                                            >
                                                <span className="count-number">{(recipe.ingredients || []).length}</span>
                                                <span>
                                                    {(recipe.ingredients || []).length === 1
                                                        ? (translations.ingredient)
                                                        : (translations.ingredients)}
                                                </span>
                                            </button>
                                        ) : (
                                            <span>0 {translations.ingredients}</span>
                                        )}
                                    </td>
                                    <td>
                                        {recipe.addonrecipes && recipe.addonrecipes.length > 0 ? (
                                            <button
                                                type="button"
                                                className="recipe-count-badge addon-badge"
                                                onClick={() => openAddonsModal(recipe)}
                                                title={translations.viewdetails}
                                            >
                                                <span className="count-number">{recipe.addonrecipes.length}</span>
                                                <span>
                                                    {recipe.addonrecipes.length === 1
                                                        ? (translations.addonrecipe)
                                                        : (translations.addonsrecipes)}
                                                </span>
                                            </button>
                                        ) : (
                                            <span>-</span>
                                        )}
                                    </td>
                                    <td>
                                        <CustomSwitch
                                            checked={Boolean(recipe.status)}
                                            onChange={() => handleStatusToggle(recipe)}
                                            disabled={!hasInventoryAccess || !canEdit('inventoryRecipes')}
                                        />
                                    </td>
                                    {hasInventoryAccess && (canEdit('inventoryRecipes') || canDelete('inventoryRecipes')) && (
                                        <td>
                                            <div className="action-buttons-cell">
                                                {canEdit('inventoryRecipes') && <EditButton onClick={() => navigate(`/Inventory/EditRecipe/${recipe._id || recipe.recipeid}`)} />}
                                                {canDelete('inventoryRecipes') && (
                                                    <DeleteButton onClick={() => {
                                                        setRecipeToDelete(recipe);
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
                                <td colSpan={hasInventoryAccess && (canEdit('inventoryRecipes') || canDelete('inventoryRecipes')) ? "5" : "4"}>{translations.norecipesfound}</td>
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
                name={`${recipeToDelete?.itemname}`}
                message={translations.recipe}
                headingname={translations.deleterecipe}
                isLoading={isDeleting}
            />
        )}
        {detailModal.isOpen && detailModal.recipe && (
            <>
                <div className="modal fade show recipe-detail-modal" tabIndex="-1">
                    <div className="modal-dialog modal-dialog-centered modal-lg">
                        <div className="modal-content">
                            <div className="modal-header">
                                <div className="modal-title-wrapper">
                                    <h5 className="modal-title">{detailModal.recipe.itemname}</h5>
                                    <span className="modal-subtitle">{translations.recipedetails}</span>
                                </div>
                                <button
                                    type="button"
                                    className="btn-close closebtn"
                                    onClick={closeDetailModal}
                                    aria-label={translations.close}
                                />
                            </div>

                            <div className="modal-tabs-head modal-tabs-header">
                                <button
                                    type="button"
                                    className={`modal-tab-btn ${detailModal.activeTab === 'ingredients' ? 'active' : ''}`}
                                    onClick={() => setDetailModal(prev => ({ ...prev, activeTab: 'ingredients' }))}
                                >
                                    {translations.ingredients} ({(detailModal.recipe.ingredients || []).length})
                                </button>
                                <button
                                    type="button"
                                    className={`modal-tab-btn ${detailModal.activeTab === 'addons' ? 'active' : ''}`}
                                    onClick={() => setDetailModal(prev => ({ ...prev, activeTab: 'addons' }))}
                                >
                                    {translations.addonsrecipes} ({(detailModal.recipe.addonrecipes || []).length})
                                </button>
                            </div>

                            <div className="modal-body">
                                {detailModal.activeTab === 'ingredients' ? (
                                    (detailModal.recipe.ingredients || []).length > 0 ? (
                                        <div className="recipe-detail-table-wrapper">
                                            <table className="recipe-detail-table">
                                                <thead>
                                                    <tr>
                                                        <th className="text-center">#</th>
                                                        <th>{translations.ingredient}</th>
                                                        <th className="text-end">{translations.quantity}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {detailModal.recipe.ingredients.map((ing, idx) => (
                                                        <tr key={idx}>
                                                            <td className="text-center">{idx + 1}</td>
                                                            <td>{getIngredientName(ing)}</td>
                                                            <td className="text-end">
                                                                <span className="font-semibold">{ing.quantity}</span>
                                                                {ing.baseunit && (
                                                                    <span> {ing.baseunit}</span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div className="recipe-detail-empty">
                                            <p>{translations.noingredientsfound}</p>
                                        </div>
                                    )
                                ) : (
                                    (detailModal.recipe.addonrecipes || []).length > 0 ? (
                                        <div className="addon-details-list">
                                            {detailModal.recipe.addonrecipes.map((ar, arIdx) => (
                                                <div key={arIdx} className="addon-detail-card">
                                                    <div className="addon-detail-card-head addon-detail-card-header">
                                                        <div className="addon-name-title">
                                                            <span className="addon-icon-dot"></span>
                                                            {ar.addonname || `Add-on #${ar.addonid || (arIdx + 1)}`}
                                                        </div>
                                                        <span className="addon-count-tag">
                                                            {(ar.ingredients || []).length} {(ar.ingredients || []).length === 1 ? (translations.ingredient) : (translations.ingredients)}
                                                        </span>
                                                    </div>
                                                    {(ar.ingredients || []).length > 0 ? (
                                                        <div className="recipe-detail-table-wrapper">
                                                            <table className="recipe-detail-table">
                                                                <thead>
                                                                    <tr>
                                                                        <th className="text-center">#</th>
                                                                        <th>{translations.ingredient}</th>
                                                                        <th className="text-end">{translations.quantity}</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    {ar.ingredients.map((aIng, aiIdx) => (
                                                                        <tr key={aiIdx}>
                                                                            <td className="text-center">{aiIdx + 1}</td>
                                                                            <td>{getIngredientName(aIng)}</td>
                                                                            <td className="text-end">
                                                                                <span className="font-semibold">{aIng.quantity}</span>
                                                                                {aIng.baseunit && (
                                                                                    <span> {aIng.baseunit}</span>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    ) : (
                                                        <div className="recipe-detail-empty p-16">
                                                            <p>{translations.noingredientsfound}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="recipe-detail-empty">
                                            <p>{translations.noaddonsconfigured}</p>
                                        </div>
                                    )
                                )}
                            </div>

                            <div className="modal-footer">
                                <button type="button" className="btn btn-secondary" onClick={closeDetailModal}>
                                    {translations.close}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="modal-backdrop fade show recipe-modal-backdrop" onClick={closeDetailModal}></div>
            </>
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
};

export default GetRecipes;