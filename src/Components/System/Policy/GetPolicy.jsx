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
import "../../../Scss/System/Policy/getpolicy.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';

const GetPolicy = ({ searchValue }) => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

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
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [policies, setPolicies] = useState([]);
    const [selectedPolicy, setSelectedPolicy] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    useEffect(() => {
        const fetchPolicies = async () => {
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
                const response = await fetch(`${adminPanelBackendPath}/Owner/System/GetPolicies/${ownerId}?${params.toString()}`, {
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
                    const list = Array.isArray(data) ? data : (data.policies || []);
                    setPolicies(list);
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

        fetchPolicies();
    }, [pageSize, currentPage, debouncedSearch, sortColumn, sortDirection, navigate, logoutUser, ownerId, token, adminPanelBackendPath, translations]);

    const sortPolicies = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => (
        sortColumn !== column ? <UnfoldMore fontSize="small" /> : sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />
    );

    const getPolicyTypeTranslation = (type) => {
        switch (type) {
            case "order":
                return translations.orderpolicy;
            case "table_reservation":
                return translations.tablereservationpolicy;
            case "general":
                return translations.generalpolicy;
            default:
                return type;
        }
    };

    const handleEditClick = (_id) => navigate(`/System/EditPolicy/${_id}`);

    const handleDeleteClick = (policy) => {
        setIsModalOpen(true);
        setSelectedPolicy(policy);
    };

    const handleStatusChange = async (policy) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !policy.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/System/UpdatePolicyStatus/${ownerId}/${policy._id}`, {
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
                setPolicies(policies.map(p => p._id === policy._id ? { ...p, status: updatedStatus } : p));
                setSuccessMessage(` ${updatedStatus ? translations.policystatusactive : translations.policystatusinactive}`);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Policy not found": translations.nopolicyfound,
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

    const deletePolicy = async (policyId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/System/DeletePolicy/${ownerId}/${policyId}`, {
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
                setPolicies(policies.filter(p => p._id !== policyId));
                setIsModalOpen(false);
                setSuccessMessage(translations.deletepolicysuccessfull);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Policy not found": translations.nopolicyfound,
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
                <TableSkeleton columns={5} rows={8} />
            ) : (
                <table className="policytable">
                    <thead>
                        <tr>
                            <th onClick={() => sortPolicies("title")}>{translations.policytitle} {renderSortIcon("title")}</th>
                            <th onClick={() => sortPolicies("businessname")}>{translations.Business || translations.business} {renderSortIcon("businessname")}</th>
                            <th onClick={() => sortPolicies("policyType")}>{translations.policytype} {renderSortIcon("policyType")}</th>
                            <th onClick={() => sortPolicies("status")}>{translations.status} {renderSortIcon("status")}</th>
                            <th>{translations.action}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {policies.length > 0 ? (
                            policies.map((policy) => (
                                <tr key={policy._id}>
                                    <td className="tdclick" onClick={() => handleEditClick(policy._id)}>{policy.title}</td>
                                    <td>{policy.businessname}</td>
                                    <td>{getPolicyTypeTranslation(policy.policyType)}</td>
                                    <td>
                                        <CustomSwitch checked={policy.status} onChange={() => handleStatusChange(policy)} />
                                    </td>
                                    <td>
                                        <EditButton onClick={() => handleEditClick(policy._id)} />
                                        <DeleteButton onClick={() => handleDeleteClick(policy)} />
                                    </td>
                                </tr>
                            ))
                        ) : <tr><td colSpan="5">{translations.nopolicyfound}</td></tr>}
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
                onDelete={() => deletePolicy(selectedPolicy._id)}
                name={`${selectedPolicy?.title}`}
                message={translations.policy}
                headingname={translations.deletepolicy}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
};

export default GetPolicy;
