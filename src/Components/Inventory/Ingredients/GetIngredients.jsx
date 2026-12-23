import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { ArrowDownward, ArrowUpward, LocalPrintshopOutlined, QrCode2, UnfoldMore } from '@mui/icons-material';
import { IconButton, Tooltip } from '@mui/material';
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
import "../../../Scss/Inventory/Ingredients/getingredient.scss";

const GetIngredients = ({ searchValue, selectedBranch, selectedIds = [], onSelectionChange, onPrintLabel }) => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { hasInventoryAccess } = useSubscriptionModules();
    const { canEdit, canDelete } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [loading, setLoading] = useState(true);
    const [items, setItems] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [selectedItem, setSelectedItem] = useState(null);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [isDeleting, setIsDeleting] = useState(false);

    const debouncedSearch = useDebounce(searchValue, 350);

    const sortItems = (column) => {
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

    const fetchItems = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedBranch) {
            setItems([]);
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

            const url = `${adminPanelBackendPath}/Owner/Inventory/GetIngredients/${ownerId}/${selectedBranch}?${params.toString()}`;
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
                    setItems(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setItems(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else {
                    setItems([]);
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

    const handleEditClick = (id) => navigate(`/Inventory/EditIngredient/${id}`);

    const handleDeleteClick = (item) => {
        setIsModalOpen(true);
        setSelectedItem(item);
    };

    const handleStatusChange = async (item) => {
        if (!hasInventoryAccess || !canEdit('inventoryIngredients')) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !item.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/UpdateIngredient_status/${ownerId}/${item._id}`, {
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
                setItems(items.map(i => (i._id === item._id || i.ingredientid === item.ingredientid) ? { ...i, status: updatedStatus } : i));
                setSuccessMessage(updatedStatus ? translations.rawmaterialstatusactive : translations.rawmaterialstatusinactive);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Ingredient not found": translations.ingredientnotfound,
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

    const deleteIngredient = async (itemId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/DeleteIngredient/${ownerId}/${itemId}`, {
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
                setItems(items.filter(i => i._id !== itemId && i.ingredientid !== itemId));
                setSuccessMessage(translations.inventoryitemdeletedsuccessfully);
                fetchItems();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Ingredient not found": translations.ingredientnotfound,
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

    useEffect(() => {
        fetchItems();
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, selectedBranch, ownerId, token, adminPanelBackendPath]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedBranch, debouncedSearch]);

    const visibleItems = items;

    const showActionColumn = Boolean(onPrintLabel) || (hasInventoryAccess && (canEdit('inventoryIngredients') || canDelete('inventoryIngredients')));

    const toggleSelectAll = () => {
        if (!onSelectionChange) return;
        const pageIds = visibleItems.map((i) => String(i._id || i.ingredientid));
        const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
        if (allSelected) {
            onSelectionChange(selectedIds.filter((id) => !pageIds.includes(id)));
        } else {
            onSelectionChange(Array.from(new Set([...selectedIds, ...pageIds])));
        }
    };

    const toggleSelectOne = (rawId) => {
        if (!onSelectionChange) return;
        const id = String(rawId);
        if (selectedIds.includes(id)) {
            onSelectionChange(selectedIds.filter((x) => x !== id));
        } else {
            onSelectionChange([...selectedIds, id]);
        }
    };

    const pageItemIds = visibleItems.map((i) => String(i._id || i.ingredientid));
    const allPageSelected = pageItemIds.length > 0 && pageItemIds.every((id) => selectedIds.includes(id));
    const somePageSelected = pageItemIds.some((id) => selectedIds.includes(id)) && !allPageSelected;

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={7} rows={8} />
            ) : (
                <table className="ingredienttable inventoryitemtable itemtable">
                    <thead>
                        <tr>
                            {onSelectionChange && (
                                <th className="th-check">
                                    <input
                                        type="checkbox"
                                        className="table-select-checkbox"
                                        checked={allPageSelected}
                                        ref={(el) => {
                                            if (el) el.indeterminate = somePageSelected;
                                        }}
                                        disabled={visibleItems.length === 0}
                                        onChange={toggleSelectAll}
                                        aria-label={translations.selectall}
                                    />
                                </th>
                            )}
                            <th onClick={() => sortItems("ingredientname")}>
                                {translations.ingredient} {renderSortIcon("ingredientname")}
                            </th>
                            <th onClick={() => sortItems("category")}>
                                {translations.category} {renderSortIcon("category")}
                            </th>
                            <th onClick={() => sortItems("stock")}>
                                {translations.currentstock} {renderSortIcon("stock")}
                            </th>
                            <th onClick={() => sortItems("branchcount")}>
                                {translations.Branches} {renderSortIcon("branchcount")}
                            </th>
                            <th onClick={() => sortItems("status")}>
                                {translations.status} {renderSortIcon("status")}
                            </th>
                            {showActionColumn && <th>{translations.action}</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {visibleItems.length > 0 ? (
                            visibleItems.map(item => {
                                const branchStock = selectedBranch
                                    ? (item.branchstocks || []).find(b => String(b.branchid) === String(selectedBranch))
                                    : null;

                                let currentStock = 0;
                                let isOutOfStock = false;
                                let isLowStock = false;

                                if (selectedBranch) {
                                    if (branchStock) {
                                        currentStock = Number(branchStock.currentstock) || 0;
                                        const threshold = Number(branchStock.lowstockthreshold) || 0;
                                        isOutOfStock = currentStock <= 0;
                                        isLowStock = !isOutOfStock && currentStock <= threshold;
                                    } else {
                                        currentStock = 0;
                                        isOutOfStock = true;
                                        isLowStock = false;
                                    }
                                } else {
                                    currentStock = (item.branchstocks || []).reduce((acc, bs) => acc + (Number(bs.currentstock) || 0), 0);
                                    const anyLow = (item.branchstocks || []).some(bs => Number(bs.currentstock) <= Number(bs.lowstockthreshold));
                                    isOutOfStock = currentStock <= 0;
                                    isLowStock = !isOutOfStock && anyLow;
                                }

                                const stockDisplay = item.baseunit ? `${currentStock} ${item.baseunit}` : `${currentStock}`;
                                const branchCount = item.branchcount !== undefined ? item.branchcount : (item.branchstocks || []).filter(b => b.branchid != null && b.branchid !== "").length;
                                const itemKey = item._id || item.ingredientid;

                                return (
                                    <tr key={itemKey}>
                                        {onSelectionChange && (
                                            <td className="td-check">
                                                <input
                                                    type="checkbox"
                                                    className="table-select-checkbox"
                                                    checked={selectedIds.includes(String(itemKey))}
                                                    onChange={() => toggleSelectOne(itemKey)}
                                                    aria-label={item.ingredientname}
                                                />
                                            </td>
                                        )}
                                        <td>
                                            <div className="item-name-stack">
                                                <span className="font-semibold">{item.ingredientname}</span>
                                                {(item.barcode || item.ingredientcode || (Array.isArray(item.barcodes) && item.barcodes.length > 0)) && (
                                                    <div className="item-code-badges">
                                                        {item.barcode ? (
                                                            <span className="item-barcode-badge" title={`${translations.primarybarcode}: ${item.barcode}`}>
                                                                <QrCode2 className="item-barcode-badge-icon" />
                                                                <span>{item.barcode}</span>
                                                            </span>
                                                        ) : null}
                                                        {item.ingredientcode ? (
                                                            <span className="item-sku-badge" title={`${translations.ingredientcode}: ${item.ingredientcode}`}>
                                                                {item.ingredientcode}
                                                            </span>
                                                        ) : null}
                                                        {Array.isArray(item.barcodes) && item.barcodes.length > 0 ? (
                                                            <span className="item-pack-badge">
                                                                +{item.barcodes.length}
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                        <td>{item.category || "—"}</td>
                                        <td className={`font-bold ${isOutOfStock ? "text-danger-color" : (isLowStock ? "text-warning-color" : "")}`}>
                                            <Tooltip
                                                title={
                                                    (item.branchstocks && item.branchstocks.length > 0) ? (
                                                        <div className="branch-stock-tooltip">
                                                            <div className="tooltip-title">
                                                                {translations.branchstockdetails}
                                                            </div>
                                                            {item.branchstocks.map((bs, i) => {
                                                                const isCurrent = selectedBranch && String(bs.branchid) === String(selectedBranch);
                                                                return (
                                                                    <div
                                                                        key={bs.branchid || i}
                                                                        className={`branch-stock-row ${isCurrent ? 'is-current' : ''}`}
                                                                    >
                                                                        <span>{bs.branchname || `Branch ${bs.branchid}`}:</span>
                                                                        <span>{bs.currentstock || 0} {item.baseunit || ""}</span>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    ) : ""
                                                }
                                                arrow
                                                placement="top"
                                            >
                                                <span>{stockDisplay}</span>
                                            </Tooltip>
                                        </td>
                                        <td>
                                            {hasInventoryAccess ? (
                                                <Tooltip title={translations.clicktoaddbranches || translations.clicktoeditbranches} arrow>
                                                    <span
                                                        className="branch-count tdclick font-semibold"
                                                        onClick={() => navigate(`/Inventory/EditIngredient/${itemKey}`, { state: { activeTab: "price" } })}
                                                    >
                                                        {branchCount}
                                                    </span>
                                                </Tooltip>
                                            ) : (
                                                <span className="branch-count font-semibold">
                                                    {branchCount}
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            <CustomSwitch
                                                checked={Boolean(item.status)}
                                                onChange={() => handleStatusChange(item)}
                                                disabled={!hasInventoryAccess || !canEdit('inventoryIngredients')}
                                            />
                                        </td>
                                        {showActionColumn && (
                                            <td>
                                                <div className="action-buttons-cell">
                                                    {onPrintLabel && (
                                                        <Tooltip title={translations.printshelfpreplabel} arrow>
                                                            <IconButton
                                                                size="small"
                                                                onClick={() => onPrintLabel(item)}
                                                                className="edit-icon"
                                                                aria-label={translations.printshelfpreplabel}
                                                            >
                                                                <LocalPrintshopOutlined fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                    {canEdit('inventoryIngredients') && <EditButton onClick={() => handleEditClick(itemKey)} />}
                                                    {canDelete('inventoryIngredients') && <DeleteButton onClick={() => handleDeleteClick(item)} />}
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td colSpan={(onSelectionChange ? 1 : 0) + (showActionColumn ? 6 : 5)}>{translations.noingredientsfound}</td>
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
                onDelete={() => deleteIngredient(selectedItem?._id)}
                name={`${selectedItem?.ingredientname || ""}`}
                message={translations.ingredient}
                headingname={translations.deleteingredient}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
};

export default GetIngredients;