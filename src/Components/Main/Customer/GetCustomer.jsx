import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import ViewButton from '../../../Pages/Custom/ViewButton';
import usePermissions from '../../../Hooks/usePermissions';
import "../../../Scss/Main/Customer/getcustomer.scss";
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import PlaceholderProfileImage from '../../../asset/profileplaceholder.png';
import useDebounce from '../../../Hooks/useDebounce';

const GetCustomer = ({ searchValue = "" }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { canView } = usePermissions();
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [customers, setCustomers] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState("customername");
    const [sortDirection, setSortDirection] = useState("asc");
    const [loading, setLoading] = useState(true);

    const debouncedSearch = useDebounce(searchValue, 350);

    // Reset pagination to page 1 whenever search or page size changes
    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, pageSize]);

    const fetchCustomers = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        setLoading(true);
        try {
            const queryParams = new URLSearchParams();
            queryParams.set("page", currentPage);
            queryParams.set("limit", pageSize);
            if (sortColumn) queryParams.set("sortBy", sortColumn);
            if (sortDirection) queryParams.set("order", sortDirection);
            if (debouncedSearch?.trim()) queryParams.set("search", debouncedSearch.trim());

            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetCustomers/${ownerId}?${queryParams.toString()}`, {
                method: 'GET',
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                if (data && typeof data.totalRecords === "number") {
                    setCustomers(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setCustomers(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else {
                    setCustomers([]);
                    setTotalRecords(0);
                    setTotalPages(1);
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Failed to connect to customer database.": translations.servererror,
                    "Server error": translations.servererror,
                };
                setWarningMessage(errorMessages[data.message] || data.message || translations.servererror);
                setShowWarning(true);
                setCustomers([]);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
            setCustomers([]);
        } finally {
            setLoading(false);
        }
    }, [navigate, ownerId, token, logoutUser, adminPanelBackendPath, translations, currentPage, pageSize, sortColumn, sortDirection, debouncedSearch]);

    useEffect(() => {
        fetchCustomers();
    }, [fetchCustomers]);

    const sortCustomers = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const visibleCustomers = customers;
    const canViewCustomer = canView("customer");
    const openCustomer360 = (customer) => {
        const id = customer?._id || customer?.customerid;
        if (!id) return;
        navigate(`/Management/Customer/${id}`);
    };

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={5} rows={8} hasAvatar />
            ) : (
                <table className="customertable">
                    <thead>
                        <tr>
                            <th onClick={() => sortCustomers("customername")}>
                                {translations.Customer} {renderSortIcon("customername")}
                            </th>
                            <th onClick={() => sortCustomers("email")}>
                                {translations.email} {renderSortIcon("email")}
                            </th>
                            <th onClick={() => sortCustomers("phone")}>
                                {translations.phone} {renderSortIcon("phone")}
                            </th>
                            <th>{translations.tags}</th>
                            <th>{translations.actions}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleCustomers.length > 0 ? (
                            visibleCustomers.map((customer) => (
                                <tr key={customer._id || customer.customerid}>
                                    <td
                                        className={canViewCustomer ? "tdclick" : ""}
                                        onClick={canViewCustomer ? () => openCustomer360(customer) : undefined}
                                    >
                                        <div className="container">
                                            <img
                                                src={customer.profileurl || PlaceholderProfileImage}
                                                alt={`${customer.customerfirstname || ""} ${customer.customerlastname || ""}`}
                                                loading="lazy"
                                                decoding="async"
                                            />
                                            <span>
                                                {customer.customerfirstname} {customer.customerlastname}
                                            </span>
                                        </div>
                                    </td>
                                    <td>{customer.email || "-"}</td>
                                    <td>{customer.phone || "-"}</td>
                                    <td>
                                        <div className="customer-tags-cell">
                                            {Array.isArray(customer.tags) && customer.tags.length > 0 ? (
                                                customer.tags.slice(0, 2).map((tag, i) => (
                                                    <span className="mini-tag" key={`${tag}-${i}`}>{tag}</span>
                                                ))
                                            ) : (
                                                <span className="muted-dash">-</span>
                                            )}
                                        </div>
                                    </td>
                                    <td>
                                        <div className="action-buttons-cell">
                                            <ViewButton
                                                onClick={() => openCustomer360(customer)}
                                                disabled={!canViewCustomer}
                                                tooltipTitle={translations.view360profile}
                                            />
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="5">{translations.nocustomersfound}</td>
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
    </>);
};

export default GetCustomer;
