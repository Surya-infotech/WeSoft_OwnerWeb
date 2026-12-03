import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import { useLanguage } from '../../Context/useLanguage';
import GetSubscription from '../../Components/Subscription/GetSubscription';
import "../../Scss/Pages/Subscription/subscription.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';

const Subscription = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Subscription) document.title = translations.Subscription + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    return (<>
        <div className="Subscription-container">
            <div className="subscription-container">
                <h6 className="subscription-headingname">{translations.Subscription}</h6>
                <div className="subscription-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}

                    <GetSubscription />
                </div>
            </div>
        </div>
    </>);
};

export default Subscription;