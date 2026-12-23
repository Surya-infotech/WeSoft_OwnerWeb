import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../Middleware/Auth';
import AlertMessage from '../Custom/AlertMessage';
import TableSkeleton from '../Custom/TableSkeleton';
import Pagination from '../Custom/Pagination';
import SearchInput from '../Custom/SearchInput';
import WarningModal from '../Custom/WarningModal';
import "../../Scss/Pages/General/loginactivity.scss";
import { useLanguage } from '../../Context/useLanguage';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import useDebounce from '../../Hooks/useDebounce';

const LoginActivity = () => {
    const { logoutUser, ownerId, employeeId, isManager } = useAuth();
    const navigate = useNavigate();
    const { translations, isRtl } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const adminTokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const managerTokenName = import.meta.env.VITE_MANAGERTOKEN_NAME;
    const token = isManager
        ? (localStorage.getItem(managerTokenName) || localStorage.getItem(adminTokenName))
        : (localStorage.getItem(adminTokenName) || localStorage.getItem(managerTokenName));
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("desc");
    const [activities, setActivities] = useState([]);
    const [searchValue, setSearchValue] = useState("");

    const debouncedSearch = useDebounce(searchValue, 300);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.LoginActivity) document.title = translations.LoginActivity + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    const fetchLoginActivity = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: currentPage,
                limit: pageSize,
                ...(debouncedSearch && { search: debouncedSearch }),
                ...(sortColumn && { sortBy: sortColumn, order: sortDirection }),
            });
            const endpoint = isManager
                ? `${adminPanelBackendPath}/General/manager/GetLoginActivity/${employeeId}?${params}`
                : `${adminPanelBackendPath}/General/owner/GetLoginActivity/${ownerId}?${params}`;

            const response = await fetch(endpoint, {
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
                const list = data.activities || [];
                setActivities(list);
                setTotalRecords(data.totalRecords !== undefined ? data.totalRecords : list.length);
                setTotalPages(data.totalPages !== undefined ? data.totalPages : (Math.ceil(list.length / pageSize) || 1));
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Employee not found": translations.employeenotfound,
                    "Manager not found": translations.managernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
                setActivities([]);
                setTotalRecords(0);
                setTotalPages(1);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
            setActivities([]);
            setTotalRecords(0);
            setTotalPages(1);
        } finally {
            setLoading(false);
        }
    }, [navigate, logoutUser, ownerId, employeeId, isManager, token, adminPanelBackendPath, translations, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection]);

    useEffect(() => {
        fetchLoginActivity();
    }, [fetchLoginActivity]);

    const sortActivities = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => (
        sortColumn !== column ? <UnfoldMore fontSize="small" /> : sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />
    );

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {successMessage && <AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />}
            <div className={`LoginActivity-container ${isRtl ? 'rtl-loginactivity' : ''}`} dir={isRtl ? 'rtl' : 'ltr'}>
                <div className="login-activity-container">
                    <h6 className="login-activity-headingname">{translations.LoginActivity}</h6>
                    <div className="login-activity-form-container">
                        <div className="login-activity-header">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                                dir={isRtl ? 'rtl' : 'ltr'}
                            />
                        </div>
                        <div className="tablediv" dir={isRtl ? 'rtl' : 'ltr'}>
                            {loading ? (
                                <TableSkeleton columns={5} rows={8} />
                            ) : (
                                <table className="loginactivitytable" dir={isRtl ? 'rtl' : 'ltr'}>
                                    <thead>
                                        <tr>
                                            <th onClick={() => sortActivities("device")}>{translations.device} {renderSortIcon("device")}</th>
                                            <th onClick={() => sortActivities("ipaddress")}>{translations.ipaddress} {renderSortIcon("ipaddress")}</th>
                                            <th onClick={() => sortActivities("location")}>{translations.location} {renderSortIcon("location")}</th>
                                            <th onClick={() => sortActivities("browserdetails")}>{translations.browserdetails} {renderSortIcon("browserdetails")}</th>
                                            <th onClick={() => sortActivities("login")}>{translations.logintime} {renderSortIcon("login")}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {activities.length > 0 ? (
                                            activities.map((activity) => (
                                                <tr key={activity.loginacitivityid || activity._id}>
                                                    <td>{activity.device}</td>
                                                    <td>{activity.ipaddress}</td>
                                                    <td>{activity.location}</td>
                                                    <td className="browser-details-td" title={activity.browserdetails}>{activity.browserdetails}</td>
                                                    <td>{activity.loginFormatted || activity.login}</td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan="5">
                                                    {translations.nologinactivities}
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
                            onPageSizeChange={(size) => {
                                setPageSize(size);
                                setCurrentPage(1);
                            }}
                            totalRecords={totalRecords}
                        />
                    </div>
                </div>
            </div>
        </>
    );
};

export default LoginActivity;