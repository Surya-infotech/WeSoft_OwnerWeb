import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import Pagination from '../../../Pages/Custom/Pagination';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import getTranslatedEmployeeRole from '../../../utils/getTranslatedEmployeeRole';

const JobHistoryTab = ({ employeeId }) => {
    const { translations } = useLanguage();
    const { logoutUser, ownerId, token } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const navigate = useNavigate();

    const [loading, setLoading] = useState(true);
    const [jobHistory, setJobHistory] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);

    const formatDate = (dateString) => {
        if (!dateString) return '-';
        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return dateString;
            return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        } catch {
            return dateString;
        }
    };

    useEffect(() => {
        if (!employeeId || !CheckToken(token, logoutUser, navigate)) return;

        const fetchJobHistory = async () => {
            setLoading(true);
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/HRMS/GetEmployeeJobHistory/${ownerId}/${employeeId}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;

                if (response.ok) {
                    setJobHistory(Array.isArray(data) ? data : []);
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Employee not found": translations.employeenotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[data.message] || translations.servererror);
                    setShowWarning(true);
                    setJobHistory([]);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
                setJobHistory([]);
            } finally {
                setLoading(false);
            }
        };

        fetchJobHistory();
        setCurrentPage(1);
    }, [employeeId, adminPanelBackendPath, ownerId, token, logoutUser, navigate, translations]);

    const totalRecords = jobHistory.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    const visibleJobHistory = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return jobHistory.slice(start, start + pageSize);
    }, [jobHistory, currentPage, pageSize]);

    if (loading) {
        return <TableSkeleton columns={6} rows={8} />;
    }

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="jobhistory-tab-content">
                <div className="tablediv">
                    <table className="jobhistorytable">
                        <thead>
                            <tr>
                                <th>{translations.businessname || translations.Business}</th>
                                <th>{translations.branch}</th>
                                <th>{translations.role}</th>
                                <th>{translations.startdate}</th>
                                <th>{translations.availabilitystatus}</th>
                                <th>{translations.status}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleJobHistory.length > 0 ? (
                                visibleJobHistory.map((job, index) => {
                                    const isJobActive = job.status === true || job.status === 'Active' || job.status === 'active';
                                    return (
                                        <tr key={job._id || index}>
                                            <td>{job.businessname || '-'}</td>
                                            <td>{job.branchname || '-'}</td>
                                            <td>{getTranslatedEmployeeRole(job.role, translations) || job.role || '-'}</td>
                                            <td>{formatDate(job.joiningdate)}</td>
                                            <td>
                                                {job.availabilitystatus === 'Active' || job.availabilitystatus === 'active'
                                                    ? translations.active
                                                    : (job.availabilitystatus === 'Inactive' || job.availabilitystatus === 'inactive'
                                                        ? translations.inactive
                                                        : (job.availabilitystatus || (isJobActive ? translations.active : translations.inactive)))}
                                            </td>
                                            <td>
                                                <span className={`status-badge ${isJobActive ? 'active' : 'inactive'}`}>
                                                    {isJobActive ? translations.active : translations.inactive}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={6}>{translations.nojobhistoryfound || translations.nodatafound}</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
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
        </>
    );
};

export default JobHistoryTab;