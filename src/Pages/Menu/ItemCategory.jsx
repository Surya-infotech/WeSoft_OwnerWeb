import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetItemCategory from '../../Components/Menu/ItemCategory/GetItemCategory';
import { useLanguage } from '../../Context/useLanguage';
import "../../Scss/Menu/ItemCategory/itemcategory.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import usePermissions from '../../Hooks/usePermissions';

const ItemCategory = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canAdd } = usePermissions();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.ItemCategory) document.title = translations.ItemCategory + " | " + softwareName;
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

    const handleAddNewClick = () => navigate(`/Menu/AddItemCategory`);

    return (<>
        <div className="ItemCategory-container">
            <div className="itemcategory-container">
                <h6 className="itemcategory-headingname">{translations.ItemCategory}</h6>
                <div className="itemcategory-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="itemcategory-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {canAdd('itemCategory') && <button type="button" className="add-new-btn" onClick={handleAddNewClick}>{translations.addNew}</button>}
                    </div>
                    <GetItemCategory searchValue={searchValue} />
                </div>
            </div>
        </div>
    </>);
};

export default ItemCategory;