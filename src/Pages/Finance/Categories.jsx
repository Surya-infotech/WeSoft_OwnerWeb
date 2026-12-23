import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetCategories from '../../Components/Finance/Category/GetCategories';
import { useLanguage } from '../../Context/useLanguage';
import usePermissions from '../../Hooks/usePermissions';
import "../../Scss/Finance/Category/category.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';

const Categories = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canAdd } = usePermissions();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.financecategories) document.title = translations.financecategories + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true });
        }
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    const handleAddNewClick = () => navigate('/Finance/AddCategory');

    return (
        <div className="FinanceCategory-container">
            <div className="financecategory-container">
                <h6 className="financecategory-headingname">{translations.financecategories}</h6>
                <div className="financecategory-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="financecategory-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {canAdd('financeCategories') && (
                            <button type="button" className="add-new-btn" onClick={handleAddNewClick}>
                                {translations.addNew}
                            </button>
                        )}
                    </div>
                    <GetCategories searchValue={searchValue} />
                </div>
            </div>
        </div>
    );
};

export default Categories;
