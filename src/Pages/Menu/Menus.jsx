import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetMenu from '../../Components/Menu/Menus/GetMenu';
import { useLanguage } from '../../Context/useLanguage';
import "../../Scss/Menu/Menu/menu.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import usePermissions from '../../Hooks/usePermissions';

const Menus = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canAdd } = usePermissions();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Menu) document.title = translations.Menu + " | " + softwareName;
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

    const handleAddNewClick = () => navigate(`/Menu/AddMenu`);

    return (<>
        <div className="Menu-container">
            <div className="menu-container">
                <h6 className="menu-headingname">{translations.Menu}</h6>
                <div className="menu-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="menu-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {canAdd('menu') && <button type="button" className="add-new-btn" onClick={handleAddNewClick}>{translations.addNew}</button>}
                    </div>
                    <GetMenu searchValue={searchValue} />
                </div>
            </div>
        </div>
    </>);
};

export default Menus;