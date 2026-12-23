import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import VisibilityIcon from "@mui/icons-material/Visibility";
import LocalPrintshopOutlinedIcon from "@mui/icons-material/LocalPrintshopOutlined";
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { IconButton, Tooltip } from "@mui/material";
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import BarcodeLabelStudioModal from '../../../Pages/Custom/BarcodeLabelStudioModal';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';
import "../../../Scss/Inventory/Purchases/getpurchase.scss";

const GetPurchases = ({ searchValue, selectedFiscalYear, selectedBranch }) => {
    const { ownerId, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { hasInventoryAccess } = useSubscriptionModules();
    const { canEdit, canDelete } = usePermissions();
    const navigate = useNavigate();
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [loading, setLoading] = useState(true);
    const [purchases, setPurchases] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [selectedPurchase, setSelectedPurchase] = useState(null);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [labelPurchase, setLabelPurchase] = useState(null);

    const debouncedSearch = useDebounce(searchValue, 350);

    const sortPurchases = (column) => {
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

    const fetchPurchases = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedFiscalYear || !selectedBranch) {
            setPurchases([]);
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

            const url = `${adminPanelBackendPath}/Owner/Inventory/GetPurchases/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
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
                    setPurchases(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setPurchases(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else {
                    setPurchases([]);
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

    const handleDeleteClick = (purchase) => {
        setIsModalOpen(true);
        setSelectedPurchase(purchase);
    };

    const deletePurchase = async (purchaseId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/DeletePurchase/${ownerId}/${purchaseId}`, {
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
                setPurchases(prev => prev.filter(p => p._id !== purchaseId && p.purchaseid !== purchaseId));
                setSuccessMessage(translations.purchasedeletedsuccessfully);
                fetchPurchases();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Purchase not found": translations.purchasenotfound,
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

    useEffect(() => {
        fetchPurchases();
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, selectedBranch, selectedFiscalYear, ownerId, token, adminPanelBackendPath]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedBranch, selectedFiscalYear, debouncedSearch]);

    const visiblePurchases = purchases;

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={7} rows={8} />
            ) : (
                <table className="purchasetable">
                    <thead>
                        <tr>
                            <th onClick={() => sortPurchases("invoicenumber")}>
                                {translations.invoicenumber} {renderSortIcon("invoicenumber")}
                            </th>
                            <th onClick={() => sortPurchases("purchasedate")}>
                                {translations.purchasedate} {renderSortIcon("purchasedate")}
                            </th>
                            <th onClick={() => sortPurchases("suppliername")}>
                                {translations.supplier} {renderSortIcon("suppliername")}
                            </th>
                            <th onClick={() => sortPurchases("items")}>
                                {translations.itemsreceived} {renderSortIcon("items")}
                            </th>
                            <th onClick={() => sortPurchases("totalamount")}>
                                {translations.totalamount} {renderSortIcon("totalamount")}
                            </th>
                            <th onClick={() => sortPurchases("paymentstatus")}>
                                {translations.paymentstatus} {renderSortIcon("paymentstatus")}
                            </th>
                            <th>{translations.action}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visiblePurchases.length > 0 ? (
                            visiblePurchases.map(p => (
                                <tr key={p._id}>
                                    <td className="font-semibold">{p.invoicenumber}</td>
                                    <td>{p.purchasedate}</td>
                                    <td>{p.suppliername}</td>
                                    <td>{p.items ? p.items.length : 0} {translations.items}</td>
                                    <td className="font-bold">{formatCurrencyFromDetails(p.totalamount, p)}</td>
                                    <td>
                                        <span className={`font-semibold ${p.paymentstatus === "Paid" ? "text-success-color" : p.paymentstatus === "Partial" ? "text-warning-color" : "text-danger-color"
                                            }`}>
                                            {p.paymentstatus}
                                        </span>
                                    </td>
                                    <td>
                                        <div className="action-buttons-cell">
                                            <Tooltip title={translations.viewdetails} arrow>
                                                <IconButton
                                                    size="small"
                                                    onClick={() => navigate(`/Inventory/PurchaseDetail/${p._id}`)}
                                                    className="edit-icon"
                                                >
                                                    <VisibilityIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                            <Tooltip title={translations.printbatchlabels} arrow>
                                                <IconButton
                                                    size="small"
                                                    onClick={() => setLabelPurchase(p)}
                                                    className="edit-icon"
                                                    aria-label={translations.printbatchlabels}
                                                >
                                                    <LocalPrintshopOutlinedIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                            {hasInventoryAccess && (
                                                <>
                                                    {canEdit('inventoryPurchases') && <EditButton onClick={() => navigate(`/Inventory/EditPurchase/${p._id}`)} />}
                                                    {canDelete('inventoryPurchases') && <DeleteButton onClick={() => handleDeleteClick(p)} />}
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="7">{translations.nopurchasesfound}</td>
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
                onDelete={() => deletePurchase(selectedPurchase?._id)}
                name={`${selectedPurchase?.invoicenumber || ""}`}
                message={translations.purchase}
                headingname={translations.deletepurchase}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
        <BarcodeLabelStudioModal
            open={Boolean(labelPurchase)}
            onClose={() => setLabelPurchase(null)}
            sourceType="purchase"
            purchaseId={labelPurchase?._id || labelPurchase?.purchaseid}
            branchId={labelPurchase?.branchid}
        />
    </>);
};

export default GetPurchases;
