import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetIncomeExpenses from '../../Components/Finance/IncomeExpenses/GetIncomeExpenses';
import { useLanguage } from '../../Context/useLanguage';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import usePermissions from '../../Hooks/usePermissions';
import "../../Scss/Finance/IncomeExpenses/incomeexpenses.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';

const IncomeExpenses = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const { canAdd } = usePermissions();
    const hasAddPermission = canAdd('financeIncomeExpenses');

    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.incomeandexpenses) document.title = translations.incomeandexpenses + " | " + softwareName;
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

    const handleAddNewClick = () => navigate('/Finance/AddIncomeExpense');

    return (
        <div className="IncomeExpenses-container">
            <div className="incomeexpenses-container">
                <h6 className="incomeexpenses-headingname">{translations.incomeandexpenses}</h6>
                <div className="incomeexpenses-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="incomeexpenses-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {hasAddPermission && (
                            <button type="button" className="add-new-btn" onClick={handleAddNewClick}>
                                {translations.addNew}
                            </button>
                        )}
                    </div>
                    <GetIncomeExpenses
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                    />
                </div>
            </div>
        </div>
    );
};

export default IncomeExpenses;