import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import FormSkeleton from '../../../Pages/Custom/FormSkeleton';
import WarningModal from "../../../Pages/Custom/WarningModal";
import "../../../Scss/System/Setting/miscsetting.scss";
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import DateFormat from "../../General/DateFormat";
import TimeFormat from "../../General/TimeFormat";
import TimeZone from "../../General/TimeZone";

const MiscSetting = () => {
    const { translations } = useLanguage();
    const [timeZone, setTimeZone] = useState('');
    const [timeFormat, setTimeFormat] = useState('');
    const [dateFormat, setDateFormat] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [alertMessage, setAlertMessage] = useState('');
    const [loading, setLoading] = useState(true);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const adminTokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const managerTokenName = import.meta.env.VITE_MANAGERTOKEN_NAME;
    const { logoutUser, ownerId, employeeId, isManager, token: authToken } = useAuth();
    const token = authToken || (isManager
        ? (localStorage.getItem(managerTokenName) || localStorage.getItem(adminTokenName))
        : (localStorage.getItem(adminTokenName) || localStorage.getItem(managerTokenName)));
    const location = useLocation();
    const navigate = useNavigate();

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.miscsetting) document.title = translations.miscsetting + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        const fetchPreferences = async () => {
            if (!CheckToken(token, logoutUser, navigate)) {
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                const endpoint = isManager
                    ? `${adminPanelBackendPath}/General/manager/GetMiscSetting${employeeId ? `/${employeeId}` : ''}`
                    : `${adminPanelBackendPath}/Owner/System/GetMiscSetting/${ownerId}`;

                const response = await fetch(endpoint, {
                    method: "GET",
                    headers: { "Authorization": `Bearer ${token}`, "x-user": "admin" },
                });
                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;
                if (response.ok) {
                    setTimeZone(result.timeZone || result.timezone || '');
                    setTimeFormat(result.timeFormat || result.timeformat || '');
                    setDateFormat(result.dateFormat || result.dateformat || '');
                }
                else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Manager not found": translations.servererror,
                        "Misc setting not found": translations.miscsettingnotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[result.message] || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };
        fetchPreferences();
    }, [ownerId, employeeId, isManager, adminPanelBackendPath, token, logoutUser, navigate, translations]);

    const handleSavePreferences = async (e) => {
        e?.preventDefault?.();
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const endpoint = isManager
                ? `${adminPanelBackendPath}/General/manager/UpdateMiscSetting${employeeId ? `/${employeeId}` : ''}`
                : `${adminPanelBackendPath}/Owner/System/AddMiscSetting/${ownerId}`;
            const method = isManager ? "PUT" : "POST";

            const response = await fetch(endpoint, {
                method,
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({
                    timeZone,
                    timeFormat,
                    dateFormat,
                    timezone: timeZone,
                    timeformat: timeFormat,
                    dateformat: dateFormat
                }),
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                navigate(location.pathname, { state: { message: translations.miscsettingupdatedsuccessfully } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Manager not found": translations.servererror,
                    "Misc setting not found": translations.miscsettingnotfound,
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

    const handleWarningClose = () => setShowWarning(false);

    return (<>
        {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
        {showWarning && <WarningModal message={warningMessage} onClose={handleWarningClose} />}
        <div className='Miscsetting-Setting'>
            {loading ? (
                <FormSkeleton fields={3} />
            ) : (
                <form onSubmit={handleSavePreferences}>
                    <div className="form-row">
                        <div className="form-group">
                            <TimeZone selectedTimeZone={timeZone} onTimeZoneChange={(tz) => setTimeZone(tz)} />
                        </div>
                        <div className="form-group">
                            <TimeFormat selectedTimeFormat={timeFormat} onFormatChange={(tf) => setTimeFormat(tf)} />
                        </div>
                    </div>
                    <div className="form-row">
                        <div className="form-group">
                            <DateFormat selectedDateFormat={dateFormat} onFormatChange={(df) => setDateFormat(df)} />
                        </div>
                    </div>
                    <div className="button-group">
                        <button type="submit" className="btn btn-success submit-btn">
                            {translations.save}
                        </button>
                    </div>
                </form>
            )}
        </div>
    </>);
};

export default MiscSetting;