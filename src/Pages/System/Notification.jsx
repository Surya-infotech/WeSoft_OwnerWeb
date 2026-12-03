import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../Context/useLanguage';
import GetNotification from '../../Components/System/Notification/GetNotification';
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import "../../Scss/System/Notification/notification.scss";

const Notification = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations = {} } = useLanguage();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME || 'SavoryOps';

    useEffect(() => {
        const pageTitle = translations.Notification ? `${translations.Notification} | ${softwareName}` : softwareName;
        document.title = pageTitle;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true, state: { ...location.state, message: undefined } });
        }
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true, state: { ...location.state, warning: undefined } });
        }
    }, [location, navigate]);

    return (
        <div className="Notification-container">
            <div className="notification-container">
                <h6 className="notification-headingname">
                    {translations.Notification}
                </h6>
                <div className="notification-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <GetNotification searchValue={searchValue} onSearchChange={setSearchValue} />
                </div>
            </div>
        </div>
    );
};

export default Notification;