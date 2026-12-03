import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import '../../../Scss/System/Setting/getfiscalyear.scss';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import useDebounce from '../../../Hooks/useDebounce';

const GetFiscalYear = ({ searchValue = "" }) => {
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
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const token = localStorage.getItem(tokenname);
    const [fiscalYears, setFiscalYears] = useState([]);
    const [selectedFiscalYear, setSelectedFiscalYear] = useState(null);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [isDeleting, setIsDeleting] = useState(false);
    const intervalRef = useRef(null);

    const debouncedSearch = useDebounce(searchValue, 300);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    const fetchFiscalYears = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: currentPage,
                limit: pageSize,
                ...(debouncedSearch && { search: debouncedSearch }),
                ...(sortColumn && { sortBy: sortColumn, order: sortDirection }),
            });
            const response = await fetch(`${adminPanelBackendPath}/Owner/System/GetFiscalYear/${ownerId}?${params}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                if (data.fiscalYears !== undefined) {
                    setFiscalYears(data.fiscalYears || []);
                    setTotalRecords(data.totalRecords || 0);
                    setTotalPages(data.totalPages || 1);
                } else {
                    const list = Array.isArray(data) ? data : [];
                    setFiscalYears(list);
                    setTotalRecords(list.length);
                    setTotalPages(Math.ceil(list.length / pageSize) || 1);
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Fiscal year not found": translations.fiscalyearnotfound,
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
    }, [token, logoutUser, navigate, adminPanelBackendPath, ownerId, translations, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection]);

    const fetchCurrentFiscalYear = useCallback(async () => {
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/System/CheckCurrentFiscalYear/${ownerId}`, {
                method: "GET",
                headers: { "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();

            if (data.isActive) {
                if (data.message === "New fiscal year created and active.") {
                    fetchFiscalYears();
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
        }
    }, [adminPanelBackendPath, ownerId, fetchFiscalYears, translations]);

    useEffect(() => {
        fetchFiscalYears();
    }, [fetchFiscalYears]);

    useEffect(() => {
        fetchCurrentFiscalYear();

        const oneDayInMs = 24 * 60 * 60 * 1000;

        const now = new Date();
        const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        const timeUntilMidnight = tomorrow.getTime() - now.getTime();

        if (intervalRef.current) {
            clearTimeout(intervalRef.current);
            clearInterval(intervalRef.current);
        }

        intervalRef.current = setTimeout(() => {
            fetchCurrentFiscalYear();
            intervalRef.current = setInterval(fetchCurrentFiscalYear, oneDayInMs);
        }, timeUntilMidnight);

        return () => {
            if (intervalRef.current) {
                clearTimeout(intervalRef.current);
                clearInterval(intervalRef.current);
            }
        };
    }, [fetchCurrentFiscalYear]);

    const sortFiscalYears = (column) => {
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

    const handleEditClick = (_id) => navigate(`/System/Setting/EditFiscalYear/${_id}`);

    const handleDeleteClick = (fiscalYear) => {
        setIsModalOpen(true);
        setSelectedFiscalYear(fiscalYear);
    };

    const DeleteFiscalYear = async (fiscalYearId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/System/DeleteFiscalYear/${ownerId}/${fiscalYearId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setFiscalYears(fiscalYears.filter(fy => fy._id !== fiscalYearId));
                setIsModalOpen(false);
                setSuccessMessage(translations.deletefiscalyearsuccessfull);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Fiscal year not found": translations.fiscalyearnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch (error) {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
            console.log("Error deleting fiscal year:", error);
        } finally {
            setIsDeleting(false);
            setIsModalOpen(false);
        }
    };

    const statusTranslations = {
        'Active': translations.active,
        'Pending': translations.pending,
        'Expired': translations.expired,
    };

    const canEdit = (fiscalYear) => fiscalYear.status !== "Active" && fiscalYear.status !== "Expired";
    const canDelete = (fiscalYear) => fiscalYear.status !== "Active" && fiscalYear.status !== "Expired";
    const showActionColumn = fiscalYears.some((fy) => canEdit(fy) || canDelete(fy));

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={5} rows={8} />
            ) : (
                <table className="fiscalyeartable">
                    <thead>
                        <tr>
                            <th onClick={() => sortFiscalYears("fiscalyear")}>{translations.fiscalyear} {renderSortIcon("fiscalyear")}</th>
                            <th onClick={() => sortFiscalYears("startdate")}>{translations.startdate} {renderSortIcon("startdate")}</th>
                            <th onClick={() => sortFiscalYears("enddate")}>{translations.enddate} {renderSortIcon("enddate")}</th>
                            <th onClick={() => sortFiscalYears("status")}>{translations.status} {renderSortIcon("status")}</th>
                            {showActionColumn && <th>{translations.action}</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {fiscalYears.length > 0 ? (
                            fiscalYears.map((fiscalYear) => (
                                <tr key={fiscalYear._id}>
                                    <td>{fiscalYear.fiscalyear}</td>
                                    <td>{fiscalYear.startdate}</td>
                                    <td>{fiscalYear.enddate}</td>
                                    <td className="fiscal-year-status-cell">
                                        <span className={
                                            fiscalYear.status === "Active" ? "status-tag-active" :
                                                (fiscalYear.status === "Pending" ? "status-tag-pending" :
                                                    (fiscalYear.status === "Expired" ? "status-tag-expired" : ""))
                                        }>
                                            {statusTranslations[fiscalYear.status]}
                                        </span>
                                    </td>
                                    {showActionColumn && (
                                        <td>
                                            <div className="action-icons">
                                                {canEdit(fiscalYear) && (
                                                    <EditButton onClick={() => handleEditClick(fiscalYear._id)} />
                                                )}
                                                {canDelete(fiscalYear) && (
                                                    <DeleteButton onClick={() => handleDeleteClick(fiscalYear)} />
                                                )}
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={showActionColumn ? 5 : 4}>{translations.nofiscalyearsfound}</td>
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
            onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}
            totalRecords={totalRecords}
        />
        {isModalOpen && (
            <DeleteModal
                open={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onDelete={() => DeleteFiscalYear(selectedFiscalYear._id)}
                name={`${selectedFiscalYear?.fiscalyear}`}
                message={translations.fiscalyear}
                headingname={translations.deletefiscalyear}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
}

export default GetFiscalYear;