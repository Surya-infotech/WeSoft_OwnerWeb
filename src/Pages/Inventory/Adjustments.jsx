import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetAdjustments from '../../Components/Inventory/Adjustments/GetAdjustments';
import { useLanguage } from '../../Context/useLanguage';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';
import usePermissions from '../../Hooks/usePermissions';
import "../../Scss/Inventory/Adjustments/adjustment.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';

const Adjustments = () => {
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
        if (translations.stockadjustments) document.title = translations.stockadjustments + " | " + softwareName;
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

    const handleAddNewClick = () => navigate('/Inventory/AddAdjustment');

    return (
        <div className="Adjustment-container">
            <div className="adjustment-container">
                <h6 className="adjustment-headingname">{translations.stockadjustments}</h6>
                <div className="adjustment-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="adjustment-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {hasInventoryAccess && canAdd('inventoryAdjustments') && (
                            <button type="button" className="add-new-btn" onClick={handleAddNewClick}>
                                {translations.addNew}
                            </button>
                        )}
                    </div>
                    <GetAdjustments
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                    />
                </div>
            </div>
        </div>
    );
};

export default Adjustments;