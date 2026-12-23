import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import KotOrder from '../../Components/Home/KOT/KotOrder';
import { useLanguage } from '../../Context/useLanguage';
import AlertMessage from '../../Pages/Custom/AlertMessage';
import WarningModal from '../../Pages/Custom/WarningModal';
import "../../Scss/Home/Kot/kot.scss";

const KOT = () => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const location = useLocation();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.KOT) document.title = translations.KOT + " | " + softwareName;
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
        <div className="KOT-container">
            <div className="kot-container">
                <h6 className="kot-headingname">{translations.KOT}</h6>
                <div className="kot-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <KotOrder />
                </div>
            </div>
        </div>
    </>);
};

export default KOT;