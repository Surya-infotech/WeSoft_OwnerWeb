import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import useDebounce from '../../../Hooks/useDebounce';
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/System/Tax/gettax.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';

const GetTax = ({ searchValue }) => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const token = localStorage.getItem(tokenname);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [taxes, setTaxes] = useState([]);
    const [selectedTax, setSelectedTax] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    useEffect(() => {
        const fetchTaxes = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                setLoading(true);
                const params = new URLSearchParams();
                params.append('page', String(currentPage));
                params.append('limit', String(pageSize));
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                const response = await fetch(`${adminPanelBackendPath}/Owner/System/GetTaxes/${ownerId}?${params.toString()}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (response.ok) {
                    const list = Array.isArray(data) ? data : (data.taxes || []);
                    setTaxes(list);
                    setTotalRecords(data.totalRecords !== undefined ? data.totalRecords : list.length);
                    setTotalPages(data.totalPages !== undefined ? data.totalPages : Math.ceil((data.totalRecords || list.length) / pageSize) || 1);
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

        fetchTaxes();
    }, [pageSize, currentPage, debouncedSearch, sortColumn, sortDirection, navigate, logoutUser, ownerId, token, adminPanelBackendPath, translations]);

    const sortTaxes = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => (sortColumn !== column ? <UnfoldMore fontSize="small" /> : sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />);

    const getTaxComputationTranslation = (taxcomputation) => {
        switch (taxcomputation) {
            case "inclusive":
                return translations.inclusive;
            case "exclusive":
                return translations.exclusive;
            default:
                return translations.exclusive;
        }
    };

    const renderTaxPrice = (tax) => {
        if (tax.taxtype === "percentage") {
            return `${tax.price}%`;
        }
        if (tax.taxtype === "fixed") {
            return formatCurrencyFromDetails(tax.price, tax);
        }
        return tax.price;
    };

    const handleEditClick = (_id) => navigate(`/System/EditTax/${_id}`);

    const handleDeleteClick = (tax) => {
        setIsModalOpen(true);
        setSelectedTax(tax);
    };

    const handleStatusChange = async (tax) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !tax.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/System/UpdateTax_status/${ownerId}/${tax._id}`, {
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
                setTaxes(taxes.map(t => t.taxid === tax.taxid ? { ...t, status: updatedStatus } : t));
                setSuccessMessage(` ${updatedStatus ? translations.taxstatusactive : translations.taxstatusinactive}`);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Tax not found": translations.taxnotfound,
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

    const DeleteTax = async (taxId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/System/DeleteTax/${ownerId}/${taxId}`, {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setTaxes(taxes.filter(t => t._id !== taxId));
                setIsModalOpen(false);
                setSuccessMessage(translations.deletetaxsuccessfull);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Tax not found": translations.taxnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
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

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={6} rows={8} />
            ) : (
                <table className="taxtable">
                    <thead>
                        <tr>
                            <th onClick={() => sortTaxes("taxname")}>{translations.tax} {renderSortIcon("taxname")}</th>
                            <th>{translations.country}</th>
                            <th>{translations.taxcomputation}</th>
                            <th onClick={() => sortTaxes("price")}>{translations.taxprice} {renderSortIcon("price")}</th>
                            <th onClick={() => sortTaxes("status")}>{translations.status} {renderSortIcon("status")}</th>
                            <th>{translations.action}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {taxes.length > 0 ? (
                            taxes.map((tax) => (
                                <tr key={tax._id}>
                                    <td>{tax.taxname}</td>
                                    <td>{tax.country}</td>
                                    <td>{getTaxComputationTranslation(tax.taxcomputation)}</td>
                                    <td>{renderTaxPrice(tax)}</td>
                                    <td>
                                        <CustomSwitch checked={tax.status} onChange={() => handleStatusChange(tax)} />
                                    </td>
                                    <td>
                                        <EditButton onClick={() => handleEditClick(tax._id)} />
                                        <DeleteButton onClick={() => handleDeleteClick(tax)} />
                                    </td>
                                </tr>
                            ))
                        ) : <tr><td colSpan="6">{translations.notaxesfound}</td></tr>}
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
            onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}
            totalRecords={totalRecords}
        />
        {isModalOpen && (
            <DeleteModal
                open={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onDelete={() => DeleteTax(selectedTax._id)}
                name={`${selectedTax?.taxname}`}
                message={translations.tax}
                headingname={translations.deletetax}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
}

export default GetTax;