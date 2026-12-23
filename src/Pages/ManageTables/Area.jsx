import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetArea from '../../Components/ManageTables/Area/GetArea';
import { useLanguage } from '../../Context/useLanguage';
import "../../Scss/ManageTables/Area/area.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import usePermissions from '../../Hooks/usePermissions';

const Area = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canAdd } = usePermissions();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.areas) document.title = translations.areas + " | " + softwareName;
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

    const handleAddNewClick = () => navigate(`/ManageTables/AddArea`);

    return (<>
        <div className="Area-container">
            <div className="area-container">
                <h6 className="area-headingname">{translations.areas}</h6>
                <div className="area-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="area-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {canAdd('area') && <button type="button" className="add-new-btn" onClick={handleAddNewClick}>{translations.addNew}</button>}
                    </div>
                    <GetArea searchValue={searchValue} />
                </div>
            </div>
        </div>
    </>);
};

export default Area;