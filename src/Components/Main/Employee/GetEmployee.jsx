import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { Tooltip } from '@mui/material';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import EditButton from '../../../Pages/Custom/EditButton';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import PlaceholderEmployeeImage from '../../../asset/profileplaceholder.png';
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Main/Employee/getemployee.scss";
import CheckToken from '../../../utils/CheckToken';
import getTranslatedEmployeeRole from '../../../utils/getTranslatedEmployeeRole';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { useLanguage } from '../../../Context/useLanguage';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';

const GetEmployee = ({ searchValue = "", selectedBranch }) => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { canEdit, canDelete } = usePermissions();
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
    const [employees, setEmployees] = useState([]);
    const [selectedEmployee, setSelectedEmployee] = useState(null);
    const token = localStorage.getItem(tokenname);
    const [sortColumn, setSortColumn] = useState("createdAt");
    const [sortDirection, setSortDirection] = useState("desc");
    const [isDeleting, setIsDeleting] = useState(false);

    const debouncedSearch = useDebounce(searchValue, 350);

    // Reset pagination to page 1 whenever search, branch, or page size changes
    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, selectedBranch, pageSize]);

    const fetchEmployees = useCallback(async () => {
        if (!selectedBranch) {
            setEmployees([]);
            setTotalRecords(0);
            setTotalPages(1);
            setLoading(false);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setLoading(true);
            const queryParams = new URLSearchParams();
            queryParams.set("page", currentPage);
            queryParams.set("limit", pageSize);
            if (sortColumn) queryParams.set("sortBy", sortColumn);
            if (sortDirection) queryParams.set("order", sortDirection);
            if (debouncedSearch?.trim()) queryParams.set("search", debouncedSearch.trim());

            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetEmployee/${ownerId}/${selectedBranch}?${queryParams.toString()}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                if (data && typeof data.totalRecords === "number") {
                    setEmployees(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setEmployees(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else {
                    setEmployees([]);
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
    }, [navigate, selectedBranch, ownerId, token, logoutUser, adminPanelBackendPath, translations, currentPage, pageSize, sortColumn, sortDirection, debouncedSearch]);

    useEffect(() => {
        fetchEmployees();
    }, [fetchEmployees]);

    const sortEmployees = (column) => {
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

    const visibleEmployees = employees;

    const handleEmployeeNameClick = (_id) => {
        navigate(`/Management/EmployeeOverview/${_id}`);
    };

    const handleEditClick = (_id) => {
        navigate(`/Management/EditEmployee/${_id}`);
    };

    const handleDeleteClick = (employee) => {
        setIsModalOpen(true);
        setSelectedEmployee(employee);
    };

    const handleStatusChange = async (employee) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !employee.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/UpdateEmployee_status/${ownerId}/${employee._id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({ status: updatedStatus }),
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setEmployees(employees.map(e =>
                    e.employeeid === employee.employeeid ? { ...e, status: updatedStatus } : e));
                setSuccessMessage(` ${updatedStatus ? translations.employeestatusactive : translations.employeestatusinactive}`);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Employee not found": translations.employeenotfound,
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

    const DeleteEmployee = async (employeeId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/DeleteEmployee/${ownerId}/${employeeId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setEmployees(employees.filter(e => e._id !== employeeId));
                setIsModalOpen(false);
                setSuccessMessage(translations.deleteemployeesuccessfull);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Cannot delete Employee because it is linked to a table.": translations.cannotdeleteemployeeusedtable,
                    "Employee not found": translations.employeenotfound,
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

    const showActionColumn = canEdit('employee') || canDelete('employee');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={6} rows={8} hasAvatar />
            ) : (
                    <table className="employeetable">
                        <thead>
                            <tr>
                                <th>{translations.Employee}</th>
                                <th onClick={() => sortEmployees("email")}>{translations.email} {renderSortIcon("email")}</th>
                                <th onClick={() => sortEmployees("role")}>{translations.role} {renderSortIcon("role")}</th>
                                <th onClick={() => sortEmployees("phone")}>{translations.phone} {renderSortIcon("phone")}</th>
                                <th onClick={() => sortEmployees("status")}>{translations.status} {renderSortIcon("status")}</th>
                                {showActionColumn && <th>{translations.action}</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {visibleEmployees.length > 0 ? (
                                visibleEmployees.map((employee) => (
                                    <tr key={employee.employeeid}>
                                        <td>
                                            <div
                                                className="container"
                                                onClick={() => handleEmployeeNameClick(employee._id)}
                                            >
                                                <img src={employee.profileurl || PlaceholderEmployeeImage} alt={employee.employeename} loading="lazy" decoding="async" />
                                                <Tooltip title={translations.viewdetails} arrow>
                                                    <span>{employee.employeefirstname} {employee.employeelastname}</span>
                                                </Tooltip>
                                            </div>
                                        </td>
                                        <td>{employee.email}</td>
                                        <td>{getTranslatedEmployeeRole(employee.role, translations)}</td>
                                        <td>{employee.phone}</td>
                                        <td>
                                            <CustomSwitch checked={employee.status} onChange={() => handleStatusChange(employee)} disabled={!canEdit('employee')} />
                                        </td>
                                        {showActionColumn && (
                                            <td>
                                                <div className="action-icons">
                                                    {canEdit('employee') && <EditButton onClick={() => handleEditClick(employee._id)} />}
                                                    {canDelete('employee') && <DeleteButton onClick={() => handleDeleteClick(employee)} />}
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={showActionColumn ? 6 : 5}>{translations.noemployeesfound}</td>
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
                    onDelete={() => DeleteEmployee(selectedEmployee._id)}
                    name={`${selectedEmployee?.employeefirstname} ${selectedEmployee?.employeelastname}`}
                    message={translations.Employee}
                    headingname={translations.deleteemployee}
                    isLoading={isDeleting}
                />
            )}
            {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
        </>
    );
}

export default GetEmployee;