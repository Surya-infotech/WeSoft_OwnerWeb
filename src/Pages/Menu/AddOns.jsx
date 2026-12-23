import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetAddon from '../../Components/Menu/AddOns/GetAddons';
import { useLanguage } from '../../Context/useLanguage';
import "../../Scss/Menu/Addon/addon.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import usePermissions from '../../Hooks/usePermissions';

const AddOn = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canAdd } = usePermissions();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.AddOns) document.title = translations.AddOns + " | " + softwareName;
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

    const handleAddNewClick = () => navigate(`/Menu/AddAddOn`);

    return (<>
        <div className="AddOn-container">
            <div className="addon-container">
                <h6 className="addon-headingname">{translations.AddOns}</h6>
                <div className="addon-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="addon-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {canAdd('addOns') && <button type="button" className="add-new-btn" onClick={handleAddNewClick}>{translations.addNew}</button>}
                    </div>
                    <GetAddon searchValue={searchValue} />
                </div>
            </div>
        </div>
    </>);
};

export default AddOn;