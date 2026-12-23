import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GetShiftTemplates from '../../Components/HRMS/ShiftTemplates/GetShiftTemplates';
import HrmsLockedCard from '../../Components/HRMS/HrmsLockedCard';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import { useLanguage } from '../../Context/useLanguage';
import usePermissions from '../../Hooks/usePermissions';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';
import AlertMessage from '../Custom/AlertMessage';
import SearchInput from '../Custom/SearchInput';
import WarningModal from '../Custom/WarningModal';
import '../../Scss/HRMS/ShiftTemplates/shifttemplates.scss';

const ShiftTemplates = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { selectedBranch } = useBranchFiscal();
    const { canAdd } = usePermissions();
    const { hasHrmsAccess, loading: subLoading } = useSubscriptionModules();

    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [searchValue, setSearchValue] = useState('');

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.shifttemplates) {
            document.title = `${translations.shifttemplates} | ${softwareName}`;
        }
    }, [translations.shifttemplates, softwareName]);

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

    const handleAddNewClick = () => navigate('/HRMS/AddShiftTemplate');

    return (
        <div className="ShiftTemplates-container">
            <div className="shifttemplates-container">
                <h6 className="shifttemplates-headingname">{translations.shifttemplates}</h6>
                <div className="shifttemplates-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}

                    {!subLoading && !hasHrmsAccess ? (
                        <HrmsLockedCard />
                    ) : (
                        <>
                            <div className="shifttemplates-header">
                                <SearchInput
                                    placeholder={translations.searchPlaceholder}
                                    value={searchValue}
                                    onChange={(e) => setSearchValue(e.target.value)}
                                />
                                {canAdd('shiftRoster') && (
                                    <button type="button" className="add-new-btn" onClick={handleAddNewClick}>
                                        {translations.addNew}
                                    </button>
                                )}
                            </div>
                            <GetShiftTemplates searchValue={searchValue} selectedBranch={selectedBranch} />
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ShiftTemplates;