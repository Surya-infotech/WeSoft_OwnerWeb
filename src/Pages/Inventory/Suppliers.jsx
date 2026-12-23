import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetSuppliers from '../../Components/Inventory/Suppliers/GetSuppliers';
import { useLanguage } from '../../Context/useLanguage';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';
import usePermissions from '../../Hooks/usePermissions';
import "../../Scss/Inventory/Suppliers/supplier.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';

const Suppliers = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { hasInventoryAccess } = useSubscriptionModules();
    const { canAdd } = usePermissions();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.suppliers) document.title = translations.suppliers + " | " + softwareName;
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

    const handleAddNewClick = () => navigate('/Inventory/AddSupplier');

    return (
        <div className="Supplier-container">
            <div className="supplier-container">
                <h6 className="supplier-headingname">{translations.suppliers}</h6>
                <div className="supplier-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="supplier-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {hasInventoryAccess && canAdd('inventorySuppliers') && (
                            <button type="button" className="add-new-btn" onClick={handleAddNewClick}>
                                {translations.addNew}
                            </button>
                        )}
                    </div>
                    <GetSuppliers searchValue={searchValue} />
                </div>
            </div>
        </div>
    );
};

export default Suppliers;