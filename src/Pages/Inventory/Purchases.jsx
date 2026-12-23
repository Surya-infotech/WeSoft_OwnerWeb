import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetPurchases from '../../Components/Inventory/Purchases/GetPurchases';
import { useLanguage } from '../../Context/useLanguage';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';
import usePermissions from '../../Hooks/usePermissions';
import "../../Scss/Inventory/Purchases/purchase.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';

const Purchases = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const { hasInventoryAccess } = useSubscriptionModules();
    const { canAdd } = usePermissions();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.purchasesinward) document.title = translations.purchasesinward + " | " + softwareName;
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

        if (location.state) {
            let branchToSet = undefined;
            let fiscalYearToSet = undefined;

            if (location.state.selectedBranchId) {
                branchToSet = location.state.selectedBranchId;
            }
            if (location.state.selectedFiscalYearId) {
                fiscalYearToSet = location.state.selectedFiscalYearId;
            }

            if (branchToSet) setSelectedBranch(branchToSet);
            if (fiscalYearToSet) setSelectedFiscalYear(fiscalYearToSet);
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);

    const handleAddNewClick = () => navigate('/Inventory/AddPurchase');

    return (
        <div className="Purchase-container">
            <div className="purchase-container">
                <h6 className="purchase-headingname">{translations.purchasesinward}</h6>
                <div className="purchase-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="purchase-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {hasInventoryAccess && canAdd('inventoryPurchases') && (
                            <button type="button" className="add-new-btn" onClick={handleAddNewClick}>
                                {translations.addNew}
                            </button>
                        )}
                    </div>
                    <GetPurchases
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                    />
                </div>
            </div>
        </div>
    );
};

export default Purchases;