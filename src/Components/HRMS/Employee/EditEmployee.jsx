import { useEffect, useState } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import Dropdown from '../../Dropdown/Dropdown';
import PlaceholderEmployeeImage from '../../../asset/profileplaceholder.png';
import "../../../Scss/HRMS/Employee/addemployee.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';

const EditEmployee = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const { translations } = useLanguage();
    const { logoutUser, ownerId, token } = useAuth();
    const { hasTableReservationAccess } = useSubscriptionModules();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [employee, setEmployee] = useState(null);
    const [branches, setBranches] = useState([]);
    const [formData, setFormData] = useState({
        selectedBranch: "",
        selectedRole: ""
    });

    const roles = [
        { id: "Manager", name: translations.manager },
        { id: "Head Chef", name: translations.headchef },
        { id: "Waiter", name: translations.waiter },
        { id: "Chef", name: translations.chef },
        { id: "Cashier", name: translations.cashier },
        { id: "POS Operator", name: translations.posoperator },
        ...(hasTableReservationAccess ? [{ id: "Host", name: translations.host }] : []),
        { id: "Delivery Driver", name: translations.deliverydriver },
    ];

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editemployee) document.title = translations.editemployee + " | " + softwareName;
    }, [translations, softwareName]);

    const formatDateForDisplay = (dateString) => {
        if (!dateString) return '';
        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return dateString;
            return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        } catch {
            return dateString;
        }
    };

    useEffect(() => {
        const fetchData = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            setLoading(true);
            try {
                const empRes = await fetch(`${adminPanelBackendPath}/Owner/HRMS/GetEmployeeDetails/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const empData = await empRes.json();
                if (HandleUnauthorized(empData, logoutUser, navigate)) return;

                const branchRes = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBranches_statustrue/${ownerId}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const branchData = await branchRes.json();
                if (HandleUnauthorized(branchData, logoutUser, navigate)) return;

                if (empRes.ok) {
                    setEmployee(empData);
                    setFormData({
                        selectedBranch: empData.branchid || "",
                        selectedRole: empData.role || ""
                    });
                }
                if (branchRes.ok) {
                    setBranches(Array.isArray(branchData) ? branchData : []);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [id, ownerId, token, logoutUser, navigate, adminPanelBackendPath, translations]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.selectedRole) {
            setWarningMessage(translations.pleaseSelectRole);
            setShowWarning(true);
            return;
        }
        if (!formData.selectedBranch) {
            setWarningMessage(translations.pleaseSelectBranch);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;
        setSubmitting(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/HRMS/EditEmployee/${ownerId}/${id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({
                    branchid: formData.selectedBranch,
                    role: formData.selectedRole
                }),
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                navigate("/HRMS/Employee", {
                    state: { message: translations.editemployeesuccessfull }
                });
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
        } finally {
            setSubmitting(false);
        }
    };

    const handleCancel = () => {
        navigate("/HRMS/Employee");
    };

    const fullName = `${employee?.employeefirstname || ''} ${employee?.employeelastname || ''}`.trim() || '-';

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddEmployee-container">
                <div className="Addemployee-container">
                    <h6 className="Addemployee-headingname">{translations.editemployee}</h6>
                    <div className="Addemployee-form-container">
                        {loading ? (
                            <LoadingSpinner type="form" fields={4} />
                        ) : (
                            <>
                                {/* Employee Basic Details View */}
                                <div className="employee-info-card">
                                    <img
                                        src={employee?.profileurl || PlaceholderEmployeeImage}
                                        alt={fullName}
                                        className="employee-avatar"
                                    />
                                    <div className="employee-details">
                                        <div className="employee-header-row">
                                            <h4>{fullName}</h4>
                                            {(employee?.empid || employee?.employeeid) && (
                                                <span className="employee-id-badge">
                                                    {employee.empid || employee.employeeid}
                                                </span>
                                            )}
                                        </div>
                                        {(employee?.email || employee?.phone || employee?.joiningdate) && (
                                            <div className="employee-meta-grid">
                                                {employee?.email && (
                                                    <div className="employee-meta-card">
                                                        <span className="meta-icon-box">
                                                            <EmailIcon />
                                                        </span>
                                                        <span className="meta-value">{employee.email}</span>
                                                    </div>
                                                )}
                                                {employee?.phone && (
                                                    <div className="employee-meta-card">
                                                        <span className="meta-icon-box">
                                                            <PhoneIcon />
                                                        </span>
                                                        <span className="meta-value">{employee.phone}</span>
                                                    </div>
                                                )}
                                                {employee?.joiningdate && (
                                                    <div className="employee-meta-card">
                                                        <span className="meta-icon-box">
                                                            <CalendarTodayIcon />
                                                        </span>
                                                        <span className="meta-value">{formatDateForDisplay(employee.joiningdate)}</span>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <form onSubmit={handleSubmit}>
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label htmlFor="role">{translations.role} <span className="text-danger">*</span></label>
                                            <Dropdown
                                                options={roles}
                                                selectedValue={formData.selectedRole}
                                                onValueChange={(val) => setFormData(prev => ({ ...prev, selectedRole: val }))}
                                                labelKey="name"
                                                valueKey="id"
                                                placeholder={translations.selectrole}
                                                required
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="branch">{translations.branch} <span className="text-danger">*</span></label>
                                            <Dropdown
                                                options={branches}
                                                selectedValue={formData.selectedBranch}
                                                onValueChange={(val) => setFormData(prev => ({ ...prev, selectedBranch: val }))}
                                                labelKey="branchname"
                                                valueKey="branchid"
                                                placeholder={translations.branchselect}
                                                required
                                            />
                                        </div>
                                    </div>

                                    <div className="button-group">
                                        <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel}>
                                            {translations.cancel}
                                        </button>
                                        <button type="submit" className="btn btn-success submit-btn" disabled={submitting}>
                                            {submitting ? translations.saving : translations.save}
                                        </button>
                                    </div>
                                </form>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
};

export default EditEmployee;