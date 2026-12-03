import { Card, CardContent, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import WarningModal from '../../../Pages/Custom/WarningModal';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import PlaceholderEmployeeImage from '../../../asset/profileplaceholder.png';
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import BusinessIcon from '@mui/icons-material/Business';
import WorkIcon from '@mui/icons-material/Work';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import "../../../Scss/Main/Business/employeestab.scss";

const EmployeesTab = () => {
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const { id } = useParams();
    const navigate = useNavigate();
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [loading, setLoading] = useState(true);
    const [employees, setEmployees] = useState([]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchEmployees = async () => {
            setLoading(true);
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBusinessEmployees/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;

                if (response.ok) {
                    let employeesData = [];
                    if (Array.isArray(data)) {
                        employeesData = data;
                    } else if (data.employees && Array.isArray(data.employees)) {
                        employeesData = data.employees;
                    }

                    setEmployees(Array.isArray(employeesData) ? employeesData : []);
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Business not found": translations.businessnotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[data.message] || translations.servererror);
                    setShowWarning(true);
                    setEmployees([]);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
                setEmployees([]);
            } finally {
                setLoading(false);
            }
        };

        fetchEmployees();
    }, [adminPanelBackendPath, ownerId, id, token, logoutUser, navigate, translations]);

    if (loading) {
        return <TableSkeleton columns={5} rows={8} hasAvatar />;
    }

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="employees-tab-content">
                {employees && employees.length > 0 ? (
                    <div className="employees-grid">
                        {employees.map((employee) => {
                            const employeeName = employee.employeename || '-';
                            return (
                                <Card
                                    key={employee._id || employee.employeeid}
                                    className={`employee-card-item ${employee._id ? '' : 'non-clickable'}`}
                                    onClick={() => employee._id && navigate(`/Management/EmployeeOverview/${employee._id}`)}
                                >
                                    <CardContent>
                                        <div className="employee-image-container">
                                            <img
                                                src={employee.imageUrl || PlaceholderEmployeeImage}
                                                alt={employeeName}
                                                className="employee-image"
                                                onError={(e) => {
                                                    e.target.src = PlaceholderEmployeeImage;
                                                }}
                                            />
                                            {employee.role && (
                                                <div className="employee-role-badge">
                                                    <WorkIcon className="role-icon" />
                                                    <span className="role-text">{employee.role}</span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="employee-card-head">
                                            <Typography variant="h6" className="employee-name">
                                                {employeeName}
                                            </Typography>
                                        </div>
                                        <div className="employee-info">
                                            {employee.email && (
                                                <div className="employee-info-item">
                                                    <EmailIcon className="employee-icon" />
                                                    <Typography variant="body2" className="employee-text">
                                                        {employee.email}
                                                    </Typography>
                                                </div>
                                            )}
                                            {employee.phone && (
                                                <div className="employee-info-item">
                                                    <PhoneIcon className="employee-icon" />
                                                    <Typography variant="body2" className="employee-text">
                                                        {employee.phone}
                                                    </Typography>
                                                </div>
                                            )}
                                            {employee.branchname && (
                                                <div className="employee-info-item">
                                                    <BusinessIcon className="employee-icon" />
                                                    <Typography variant="body2" className="employee-text">
                                                        {employee.branchname}
                                                    </Typography>
                                                </div>
                                            )}
                                            {employee.joiningdate && (
                                                <div className="employee-info-item">
                                                    <CalendarTodayIcon className="employee-icon" />
                                                    <Typography variant="body2" className="employee-text">
                                                        {employee.joiningdate}
                                                    </Typography>
                                                </div>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                ) : (
                    <div className="no-employees-message">
                        <Typography variant="body1">
                            {translations.noemployeesfound}
                        </Typography>
                    </div>
                )}
            </div>
        </>
    );
};

export default EmployeesTab;