import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import DetailSkeleton from '../../../Pages/Custom/DetailSkeleton';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import "../../../Scss/Main/Employee/employeeoverview.scss";
import JobHistoryTab from './JobHistoryTab';
import OverviewTab from './OverviewTab';
import PermissionTab from './PermissionTab';

const EmployeeOverview = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { logoutUser, ownerId, isManager: isAuthManager, userType } = useAuth();
    const { id } = useParams();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [activeTab, setActiveTab] = useState(0);
    const [employeeData, setEmployeeData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);

    useEffect(() => {
        if (location.state?.activeTab !== undefined) {
            setActiveTab(location.state.activeTab);
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state, navigate, location.pathname]);

    useEffect(() => {
        if (!id || !CheckToken(token, logoutUser, navigate)) return;

        const fetchEmployeeDetails = async () => {
            setLoading(true);
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetEmployeeDetails/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;

                if (response.ok) {
                    setEmployeeData(data);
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
                setLoading(false);
            }
        };

        fetchEmployeeDetails();
    }, [id, adminPanelBackendPath, ownerId, token, logoutUser, navigate, translations]);

    const employeeFullName = employeeData
        ? `${employeeData.employeefirstname || ''} ${employeeData.employeelastname || ''}`.trim()
        : '';

    const isCurrentUserManager = Boolean(isAuthManager || userType === 'Manager' || localStorage.getItem("USER_TYPE") === 'Manager');
    const isEmployeeManager = employeeData?.role?.trim().toLowerCase() === 'manager';
    const showPermissionsTab = !isCurrentUserManager && isEmployeeManager;

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (employeeFullName && translations.employeeoverview) {
            document.title = `${employeeFullName} - ${translations.employeeoverview} | ${softwareName}`;
        }
    }, [translations, employeeFullName, softwareName]);

    const handleBackClick = () => {
        navigate('/Management/Employee');
    };

    const tabs = [
        {
            title: translations.overview,
            content: loading ? <DetailSkeleton /> : <OverviewTab employeeData={employeeData} />
        },
        {
            title: translations.jobhistory,
            content: <JobHistoryTab employeeId={id} />
        },
        ...(showPermissionsTab ? [{
            title: translations.permissions,
            content: <PermissionTab employeeData={employeeData} />
        }] : [])
    ];

    useEffect(() => {
        if (activeTab >= tabs.length && tabs.length > 0) {
            setActiveTab(0);
        }
    }, [tabs.length, activeTab]);

    

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="EmployeeOverview-container">
                <div className="employeeoverview-container">
                    <div className="employeeoverview-header">
                        <div className="employeeoverview-header__titles">
                            <h6 className="employeeoverview-headingname">
                                {loading ? translations.employeeoverview : `${employeeFullName ? `${employeeFullName} - ` : ''}${translations.employeeoverview}`}
                            </h6>
                        </div>
                        <button
                            type="button"
                            className="employeeoverview-back"
                            onClick={handleBackClick}
                        >
                            <ArrowBackIcon className="employeeoverview-back-icon" aria-hidden />
                            {translations.back}
                        </button>
                    </div>

                    <div className="tabs-container">
                        <div className="horizontal-tabs" role="tablist" aria-label={translations.employeeoverview}>
                            {tabs.map((tab, index) => (
                                <button
                                    key={index}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === index}
                                    className={`tab-button ${activeTab === index ? 'active' : ''}`}
                                    onClick={() => setActiveTab(index)}
                                >
                                    {tab.title}
                                </button>
                            ))}
                        </div>
                        <div className="tab-content">
                            <div className="tab-content-body">{tabs[activeTab]?.content || tabs[0]?.content}</div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default EmployeeOverview;