import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GetHelpCenter from '../../Components/System/HelpCenter/GetHelpCenter';
import { useLanguage } from '../../Context/useLanguage';
import '../../Scss/Pages/System/helpcenter.scss';
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';

const HelpCenter = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [searchValue, setSearchValue] = useState('');

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.HelpCenter) document.title = translations.HelpCenter + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state?.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (location.state?.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    const handleAddNewClick = () => navigate('/System/AddHelpCenter');

    return (
        <div className="HelpCenter-container">
            <div className="helpcenter-container">
                <h6 className="helpcenter-headingname">{translations.HelpCenter}</h6>
                <div className="helpcenter-form-container">
                    {alertMessage && (
                        <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />
                    )}
                    {warningMessage && (
                        <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />
                    )}
                    <div className="helpcenter-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        <button type="button" className="add-new-btn" onClick={handleAddNewClick}>
                            {translations.addNew}
                        </button>
                    </div>
                    <GetHelpCenter searchValue={searchValue} />
                </div>
            </div>
        </div>
    );
};

export default HelpCenter;