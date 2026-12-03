import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetCategories from '../../Components/Asset/Category/GetCategories';
import { useLanguage } from '../../Context/useLanguage';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';
import usePermissions from '../../Hooks/usePermissions';
import "../../Scss/Asset/Category/category.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';

const AssetCategories = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canView, canAdd, loading: permsLoading } = usePermissions();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (!permsLoading && !canView('assetCategories')) {
            navigate(canView('asset') ? '/Asset/Assets' : '/Home/Dashboard');
        }
    }, [canView, permsLoading, navigate]);

    useEffect(() => {
        if (translations.categories) document.title = translations.categories + " | " + softwareName;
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

    const handleAddNewClick = () => navigate('/Asset/AddCategory');

    if (!permsLoading && !canView('assetCategories')) {
        return null;
    }

    return (
        <div className="Asset-container Item-container">
            <div className="asset-container item-container">
                <h6 className="asset-headingname item-headingname">
                    {translations.categories}
                </h6>
                <div className="asset-form-container item-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="asset-header item-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {hasAssetAccess && canAdd('assetCategories') && (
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

export default AssetCategories;
