import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetBusiness from '../../Components/Main/Business/GetBusiness';
import { useLanguage } from '../../Context/useLanguage';
import "../../Scss/Main/Business/business.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';

const Business = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Business) document.title = translations.Business + " | " + softwareName;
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

    const handleAddNewClick = () => navigate(`/Management/AddBusiness`);

    return (<>
        <div className="Business-container">
            <div className="business-container">
                <h6 className="business-headingname">{translations.Business}</h6>
                <div className="business-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="business-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        <button className="add-new-btn" onClick={handleAddNewClick}>{translations.addNew}</button>
                    </div>
                    <GetBusiness searchValue={searchValue} />
                </div>
            </div>
        </div>
    </>);
};

export default Business;