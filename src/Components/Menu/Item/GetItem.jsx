import { ArrowDownward, ArrowUpward, LocalPrintshopOutlined, QrCode2, UnfoldMore } from '@mui/icons-material';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import { IconButton, Tooltip } from '@mui/material';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Menu/Item/getitem.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';

const GetItem = ({ searchValue = "", refreshKey, selectedIds = [], onSelectionChange, onPrintLabel }) => {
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
    const [items, setItems] = useState([]);
    const [selectedItem, setSelectedItem] = useState(null);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const token = localStorage.getItem(tokenname);
    const [isDeleting, setIsDeleting] = useState(false);

    const fetchItems = useCallback(async () => {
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

            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetItem/${ownerId}?${params.toString()}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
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
        fetchItems();
    }, [fetchItems, refreshKey]);

    const sortItems = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const visibleItems = items;

    const handleEditClick = (_id) => navigate(`/Menu/EditItem/${_id}`);

    const handleDeleteClick = (item) => {
        setIsModalOpen(true);
        setSelectedItem(item);
    };

    const handleStatusChange = async (item) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !item.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/UpdateItem_status/${ownerId}/${item._id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({ status: updatedStatus }),
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setItems(items.map(i => i._id === item._id ? { ...i, status: updatedStatus } : i));
                setSuccessMessage(updatedStatus ? translations.itemstatusactive : translations.itemstatusinactive);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Item not found": translations.itemnotfound,
                    "Server error": translations.servererror
                };
                const fallbackMsg = response.status === 409 && data?.message
                    ? data.message
                    : translations.servererror;
                setWarningMessage(errorMessages[data.message] || fallbackMsg);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const deleteItem = async (itemId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/DeleteItem/${ownerId}/${itemId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setItems(items.filter(i => i._id !== itemId));
                setSuccessMessage(translations.deleteitemsuccessfull);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Item not found": translations.itemnotfound,
                    "Server error": translations.servererror
                };
                const fallbackMsg = response.status === 409 && data?.message
                    ? data.message
                    : translations.servererror;
                setWarningMessage(errorMessages[data.message] || fallbackMsg);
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

    const showActionColumn = Boolean(onPrintLabel) || canEdit('item') || canDelete('item');

    const toggleSelectAll = () => {
        if (!onSelectionChange) return;
        const pageIds = visibleItems.map((i) => String(i._id));
        const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
        if (allSelected) {
            onSelectionChange(selectedIds.filter((id) => !pageIds.includes(id)));
        } else {
            const next = Array.from(new Set([...selectedIds, ...pageIds]));
            onSelectionChange(next);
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

    const pageItemIds = visibleItems.map((i) => String(i._id));
    const allPageSelected = pageItemIds.length > 0 && pageItemIds.every((id) => selectedIds.includes(id));
    const somePageSelected = pageItemIds.some((id) => selectedIds.includes(id)) && !allPageSelected;

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={7} rows={8} hasAvatar />
            ) : (
                <table className="itemtable">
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
                            <th onClick={() => sortItems("itemname")}>
                                {translations.Item} {renderSortIcon("itemname")}
                            </th>
                            <th onClick={() => sortItems("menuname")}>
                                {translations.Menu} {renderSortIcon("menuname")}
                            </th>
                            <th onClick={() => sortItems("itemcategoryname")}>
                                {translations.ItemCategory} {renderSortIcon("itemcategoryname")}
                            </th>
                            <th >
                                {translations.Branches}
                            </th>
                            <th onClick={() => sortItems("status")}>
                                {translations.status} {renderSortIcon("status")}
                            </th>
                            {showActionColumn && <th>{translations.action}</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {visibleItems.length > 0 ? visibleItems.map((item) => (
                            <tr key={item._id}>
                                {onSelectionChange && (
                                    <td className="td-check">
                                        <input
                                            type="checkbox"
                                            className="table-select-checkbox"
                                            checked={selectedIds.includes(String(item._id))}
                                            onChange={() => toggleSelectOne(item._id)}
                                            aria-label={item.itemname}
                                        />
                                    </td>
                                )}
                                <td>
                                    <div className="container">
                                        <img src={item.imageUrl} alt={item.itemname} loading="lazy" decoding="async" />
                                        <div className="item-name-stack">
                                            <span>{item.itemname}</span>
                                            {(item.barcode || item.sku || (Array.isArray(item.secondaryBarcodes) && item.secondaryBarcodes.length > 0)) && (
                                                <div className="item-code-badges">
                                                    {item.barcode ? (
                                                        <span className="item-barcode-badge" title={`${translations.primarybarcode}: ${item.barcode}`}>
                                                            <QrCode2 className="item-barcode-badge-icon" />
                                                            <span>{item.barcode}</span>
                                                        </span>
                                                    ) : null}
                                                    {item.sku ? (
                                                        <span className="item-sku-badge" title={`${translations.sku}: ${item.sku}`}>
                                                            {translations.sku}: {item.sku}
                                                        </span>
                                                    ) : null}
                                                    {Array.isArray(item.secondaryBarcodes) && item.secondaryBarcodes.length > 0 ? (
                                                        <span className="item-pack-badge">
                                                            +{item.secondaryBarcodes.length}
                                                        </span>
                                                    ) : null}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </td>
                                <td>{item.menuname}</td>
                                <td>{item.itemcategoryname}</td>
                                <td>
                                    {canEdit('item') ? (
                                        <Tooltip title={translations.clicktoaddbranches} arrow>
                                            <span
                                                className="branch-count"
                                                onClick={() => navigate(`/Menu/EditItem/${item._id}`, { state: { activeTab: "price" } })}
                                            >
                                                {item.branchcount ?? 0}
                                            </span>
                                        </Tooltip>
                                    ) : (
                                        <span>{item.branchcount ?? 0}</span>
                                    )}
                                </td>
                                <td>
                                    <CustomSwitch checked={item.status} onChange={() => handleStatusChange(item)} disabled={!canEdit('item')} />
                                </td>
                                {showActionColumn && (
                                    <td>
                                        <div className="action-icons">
                                            {onPrintLabel && (
                                                <Tooltip title={translations.printlabel} arrow>
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => onPrintLabel(item)}
                                                        className="edit-icon"
                                                        aria-label={translations.printlabel}
                                                    >
                                                        <LocalPrintshopOutlined fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            )}
                                            {canEdit('item') && <EditButton onClick={() => handleEditClick(item._id)} />}
                                            {canDelete('item') && <DeleteButton onClick={() => handleDeleteClick(item)} />}
                                        </div>
                                    </td>
                                )}
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={(onSelectionChange ? 1 : 0) + (showActionColumn ? 6 : 5)}>{translations.noitemsfound}</td>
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
        {isModalOpen && (
            <DeleteModal
                open={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onDelete={() => deleteItem(selectedItem._id)}
                name={`${selectedItem?.itemname}`}
                message={translations.Item}
                headingname={translations.deleteitem}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
}

export default GetItem;