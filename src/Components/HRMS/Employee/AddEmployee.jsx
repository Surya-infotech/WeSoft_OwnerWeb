import { useEffect, useState } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { useNavigate } from "react-router-dom";
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import BadgeIcon from '@mui/icons-material/Badge';
import { useAuth } from '../../../Middleware/Auth';
import WarningModal from '../../../Pages/Custom/WarningModal';
import PlaceholderEmployeeImage from '../../../asset/profileplaceholder.png';
import "../../../Scss/HRMS/Employee/addemployee.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import Dropdown from '../../Dropdown/Dropdown';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';

const AddEmployee = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId, token } = useAuth();
    const { hasTableReservationAccess } = useSubscriptionModules();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [activeMode, setActiveMode] = useState('create'); // 'create' | 'existing'
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [phoneError, setPhoneError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        empid: "",
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        selectedBranch: null,
        joiningDate: null,
        selectedRole: ""
    });

    const [employeeDetails, setEmployeeDetails] = useState(null);
    const [branches, setBranches] = useState([]);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.addemployee) document.title = translations.addemployee + " | " + softwareName;
    }, [translations, softwareName]);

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

    useEffect(() => {
        const fetchBranches = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBranches_statustrue/${ownerId}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (response.ok) {
                    setBranches(data);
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
        };
        fetchBranches();
    }, [token, logoutUser, navigate, adminPanelBackendPath, ownerId, translations]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handlePhoneChange = (value) => {
        setFormData(prev => ({ ...prev, phone: value || '' }));

        if (!value || value.trim() === '') {
            setPhoneError("");
            return;
        }

        try {
            const isValid = isValidPhoneNumber(value);
            if (isValid) {
                setPhoneError("");
            } else {
                if (value.length >= 10) {
                    setPhoneError(translations.invalidphonenumber);
                } else {
                    setPhoneError("");
                }
            }
        } catch {
            if (value.length >= 10) {
                setPhoneError(translations.invalidphonenumber);
            } else {
                setPhoneError("");
            }
        }
    };

    const handleBranchSelectionChange = (value) => setFormData(prev => ({ ...prev, selectedBranch: value }));
    const handleDateChange = (date) => setFormData(prev => ({ ...prev, joiningDate: date }));
    const handleRoleChange = (value) => setFormData(prev => ({ ...prev, selectedRole: value }));

    const handleFetchEmployeeById = async (e) => {
        e.preventDefault();
        setEmployeeDetails(null);
        if (!formData.empid.trim()) {
            setWarningMessage(translations.employeeidplaceholder);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const encodedId = encodeURIComponent(formData.empid.trim());
            const response = await fetch(`${adminPanelBackendPath}/Employee/General/GetEmployeeByEmpId/${encodedId}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "x-user": "employee" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                setEmployeeDetails(result);
            } else {
                const errorMessages = {
                    "Employee not found": translations.employeenotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const handleAddExistingEmployee = async () => {
        if (!employeeDetails) {
            setWarningMessage(translations.pleasesearchforemployee);
            setShowWarning(true);
            return;
        }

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

        if (!formData.joiningDate) {
            setWarningMessage(translations.pleaseSelectJoiningDate);
            setShowWarning(true);
            return;
        }

        const selectedBranchObject = branches.find(
            (branch) => branch.branchid === formData.selectedBranch
        );

        if (!selectedBranchObject) {
            setWarningMessage(translations.invalidBranchSelected);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;
        setSubmitting(true);
        try {
            const employeeDataToAdd = {
                ...employeeDetails,
                branchid: formData.selectedBranch,
                branchname: selectedBranchObject.branchname,
                joiningdate: formData.joiningDate,
                role: formData.selectedRole,
            };

            const response = await fetch(`${adminPanelBackendPath}/Owner/HRMS/AddEmployee/${ownerId}`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: JSON.stringify(employeeDataToAdd),
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) {
                setSubmitting(false);
                return;
            }
            if (response.ok) {
                setSubmitting(false);
                navigate('/HRMS/Employee', {
                    state: { message: translations.employeeaddedsuccessfully }
                });
            } else {
                setSubmitting(false);
                const errorMessages = {
                    "Employee is already in the system and has an Active status.": translations.employeealreadyexists,
                    "Owner not found": translations.ownernotfound,
                    "Employee not found": translations.employeenotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setSubmitting(false);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const handleCreateEmployeeAccount = async (e) => {
        if (e) e.preventDefault();

        if (!formData.firstName.trim() || !formData.lastName.trim()) {
            setWarningMessage(translations.pleasefillallfields);
            setShowWarning(true);
            return;
        }

        if (!formData.email.trim()) {
            setWarningMessage(translations.pleasefillallfields);
            setShowWarning(true);
            return;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(formData.email.trim())) {
            setWarningMessage(translations.invalidemailformat);
            setShowWarning(true);
            return;
        }

        if (!formData.phone || !formData.phone.trim()) {
            setWarningMessage(translations.pleasefillallfields);
            setShowWarning(true);
            return;
        }

        if (phoneError || !isValidPhoneNumber(formData.phone)) {
            setWarningMessage(translations.invalidphonenumber);
            setShowWarning(true);
            return;
        }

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

        if (!formData.joiningDate) {
            setWarningMessage(translations.pleaseSelectJoiningDate);
            setShowWarning(true);
            return;
        }

        const selectedBranchObject = branches.find(
            (branch) => branch.branchid === formData.selectedBranch
        );

        if (!selectedBranchObject) {
            setWarningMessage(translations.invalidBranchSelected);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;

        setSubmitting(true);
        try {
            const payload = {
                firstName: formData.firstName.trim(),
                lastName: formData.lastName.trim(),
                email: formData.email.trim().toLowerCase(),
                phone: formData.phone.trim(),
                branchid: formData.selectedBranch,
                role: formData.selectedRole,
                joiningdate: formData.joiningDate,
            };

            const response = await fetch(`${adminPanelBackendPath}/Owner/HRMS/CreateEmployee/${ownerId}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                    "x-user": "admin"
                },
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            if (HandleUnauthorized(result, logoutUser, navigate)) {
                setSubmitting(false);
                return;
            }

            if (response.ok) {
                setSubmitting(false);
                navigate('/HRMS/Employee', {
                    state: { message: translations.employeeaddedsuccessfully }
                });
            } else {
                setSubmitting(false);
                const errorMessages = {
                    "Email already registered": translations.emailalreadyexists,
                    "Phone number already registered": translations.phonenumberalreadyexists,
                    "Employee is already in the system and has an Active status.": translations.employeealreadyexists,
                    "Owner not found": translations.ownernotfound,
                    "Employee not found": translations.employeenotfound,
                    "Branch not found": translations.invalidBranchSelected,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setSubmitting(false);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const handleCancel = () => navigate(`/HRMS/Employee`);

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="AddEmployee-container">
            <div className="Addemployee-container">
                <h6 className="Addemployee-headingname">{translations.addemployee}</h6>
                <div className="Addemployee-form-container">
                    {/* Mode Selector Tabs */}
                    <div className="mode-toggle-group">
                        <button
                            type="button"
                            className={`mode-btn ${activeMode === 'create' ? 'active' : ''}`}
                            onClick={() => setActiveMode('create')}
                        >
                            <PersonAddIcon />
                            <span>{translations.createemployeeaccount}</span>
                        </button>
                        <button
                            type="button"
                            className={`mode-btn ${activeMode === 'existing' ? 'active' : ''}`}
                            onClick={() => setActiveMode('existing')}
                        >
                            <BadgeIcon />
                            <span>{translations.addexistingemployee}</span>
                        </button>
                    </div>

                    {/* Mode 1: Create Employee Account */}
                    {activeMode === 'create' && (
                        <form onSubmit={handleCreateEmployeeAccount}>
                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="firstName">{translations.firstname} <span className="text-danger">*</span></label>
                                    <input
                                        type="text"
                                        id="firstName"
                                        name="firstName"
                                        autoComplete="off"
                                        placeholder={translations.firstnameplaceholder}
                                        autoFocus
                                        required
                                        value={formData.firstName}
                                        onChange={handleInputChange}
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="lastName">{translations.lastname} <span className="text-danger">*</span></label>
                                    <input
                                        type="text"
                                        id="lastName"
                                        name="lastName"
                                        autoComplete="off"
                                        placeholder={translations.lastnameplaceholder}
                                        required
                                        value={formData.lastName}
                                        onChange={handleInputChange}
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="email">{translations.email} <span className="text-danger">*</span></label>
                                    <input
                                        type="email"
                                        id="email"
                                        name="email"
                                        autoComplete="off"
                                        placeholder={translations.emailidplaceholder}
                                        required
                                        value={formData.email}
                                        onChange={handleInputChange}
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>
                                <div className="form-group phone-group">
                                    <label>{translations.phone} <span className="text-danger">*</span></label>
                                    <div className={`phone-input-wrapper ${phoneError ? 'has-phone-error' : ''}`}>
                                        <PhoneInput
                                            international
                                            placeholder={translations.phonenumberplaceholder}
                                            value={formData.phone}
                                            onChange={handlePhoneChange}
                                            defaultCountry="IN"
                                            required
                                        />
                                        {phoneError && (
                                            <div className="phone-error-message">{phoneError}</div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="role">{translations.role} <span className="text-danger">*</span></label>
                                    <Dropdown
                                        options={roles}
                                        selectedValue={formData.selectedRole}
                                        onValueChange={handleRoleChange}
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
                                        onValueChange={handleBranchSelectionChange}
                                        labelKey="branchname"
                                        valueKey="branchid"
                                        placeholder={translations.branchselect}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="joiningDate">{translations.joiningDate} <span className="text-danger">*</span></label>
                                    <DatePicker
                                        id="joiningDate"
                                        name="joiningDate"
                                        selected={formData.joiningDate}
                                        onChange={handleDateChange}
                                        dateFormat="dd/MM/yyyy"
                                        placeholderText={translations.selectjoiningdate}
                                        autoComplete="off"
                                        onKeyDown={(e) => e.preventDefault()}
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
                    )}

                    {/* Mode 2: Add Existing Employee */}
                    {activeMode === 'existing' && (
                        <>
                            <form onSubmit={handleFetchEmployeeById}>
                                <div className='form-row'>
                                    <div className="form-group">
                                        <label htmlFor="empid">{translations.employeeid} <span className="text-danger">*</span></label>
                                        <input
                                            type="text"
                                            id="empid"
                                            name="empid"
                                            autoComplete='off'
                                            placeholder={translations.employeeidplaceholder}
                                            autoFocus
                                            required
                                            value={formData.empid}
                                            onChange={handleInputChange}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <button type="submit" className="btn btn-success getemployee">
                                            {translations.getemployeedetails}
                                        </button>
                                    </div>
                                </div>
                            </form>

                            {employeeDetails && (
                                <div className="employee-details">
                                    <div className="employee-info-section">
                                        <div className="employee-profile-card">
                                            <div className="employee-profile-image">
                                                <img
                                                    src={employeeDetails.profileurl || PlaceholderEmployeeImage}
                                                    alt={`${translations.employeename} ${employeeDetails.employeefirstname || ""}`}
                                                />
                                            </div>
                                        </div>
                                        <div className="employee-basic-details">
                                            <div className="detail-item">
                                                <span className="detail-value">
                                                    {`${employeeDetails.employeefirstname || ""} ${employeeDetails.employeelastname || ""}`.trim()}
                                                </span>
                                            </div>
                                            <div className="detail-item detail-inline">
                                                <span className="detail-inline-item">
                                                    <EmailIcon className="detail-icon" />
                                                    <span className="detail-value detail-value-inline">{employeeDetails.email || ""}</span>
                                                </span>
                                                <span className="detail-inline-item">
                                                    <PhoneIcon className="detail-icon" />
                                                    <span className="detail-value detail-value-inline">{employeeDetails.phone || ""}</span>
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className='form-row'>
                                        <div className="form-group">
                                            <label htmlFor="role_existing">{translations.role} <span className="text-danger">*</span></label>
                                            <Dropdown
                                                options={roles}
                                                selectedValue={formData.selectedRole}
                                                onValueChange={handleRoleChange}
                                                labelKey="name"
                                                valueKey="id"
                                                placeholder={translations.selectrole}
                                                required
                                            />
                                        </div>
                                    </div>
                                    <div className='form-row'>
                                        <div className="form-group">
                                            <label htmlFor="branch_existing">{translations.branch} <span className="text-danger">*</span></label>
                                            <Dropdown
                                                options={branches}
                                                selectedValue={formData.selectedBranch}
                                                onValueChange={handleBranchSelectionChange}
                                                labelKey="branchname"
                                                valueKey="branchid"
                                                placeholder={translations.branchselect}
                                                required
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="joiningDate_existing">{translations.joiningDate} <span className="text-danger">*</span></label>
                                            <DatePicker
                                                id="joiningDate_existing"
                                                name="joiningDate_existing"
                                                selected={formData.joiningDate}
                                                onChange={handleDateChange}
                                                dateFormat="dd/MM/yyyy"
                                                placeholderText={translations.selectjoiningdate}
                                                autoComplete="off"
                                                onKeyDown={(e) => e.preventDefault()}
                                                required
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="button-group">
                                <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel}>
                                    {translations.cancel}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleAddExistingEmployee}
                                    className="btn btn-success submit-btn"
                                    disabled={submitting}
                                >
                                    {submitting ? translations.saving : translations.save}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    </>);
};

export default AddEmployee;