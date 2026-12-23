import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GetExpenseAndIncomereport from '../../../Components/Report/Sales/GetExpenseAndIncomereport';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import { useLanguage } from '../../../Context/useLanguage';
import usePermissions from '../../../Hooks/usePermissions';
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../Custom/AlertMessage';
import ExportButton from '../../Custom/ExportButton';
import SearchInput from '../../Custom/SearchInput';
import WarningModal from '../../Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import { exportTableData } from '../../../utils/exportTableData';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/Report/ExpenseAndIncomeReport/expenseandincomereport.scss';

const ExpenseAndIncome = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [exportLoading, setExportLoading] = useState(false);
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.expenseandincomereport) document.title = translations.expenseandincomereport + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true, state: { ...location.state, message: undefined } });
        }
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true, state: { ...location.state, warning: undefined } });
        }

        if (location.state) {
            let newState = { ...location.state };
            let branchToSet = undefined;
            let fiscalYearToSet = undefined;

            if (location.state.selectedBranchId) {
                branchToSet = location.state.selectedBranchId;
                newState.selectedBranchId = undefined;
            }
            if (location.state.selectedFiscalYearId) {
                fiscalYearToSet = location.state.selectedFiscalYearId;
                newState.selectedFiscalYearId = undefined;
            }

            if (branchToSet !== undefined) setSelectedBranch(branchToSet);
            if (fiscalYearToSet !== undefined) setSelectedFiscalYear(fiscalYearToSet);
            if (branchToSet !== undefined || fiscalYearToSet !== undefined) {
                navigate(location.pathname, { replace: true, state: newState });
            }
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);

    const formatAmount = (amount, currencyDetails) =>
        formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);

    const handleExport = async (format) => {
        if (!selectedFiscalYear || !selectedBranch) {
            setWarningMessage(translations.branchselect);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setExportLoading(true);
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Report/GetExpenseAndIncomeReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?all=true`,
                {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                }
            );

            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                const currencyDetails = result?.currencyDetails || {};
                const data = result?.monthlySummary || [];

                if (data.length === 0) {
                    setWarningMessage(translations.norecordfound);
                    setShowWarning(true);
                    return;
                }

                exportTableData({
                    format,
                    title: translations.expenseandincomereport,
                    headers: [
                        translations.date,
                        translations.totalincome,
                        translations.totalexpense,
                        translations.netbalance,
                    ],
                    rows: data.map((item) => [
                        item.month,
                        formatAmount(item.totalIncome, currencyDetails),
                        formatAmount(item.totalExpense, currencyDetails),
                        formatAmount(item.netBalance, currencyDetails),
                    ]),
                });
            } else {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Server error': translations.servererror,
                };
                setWarningMessage(errorMessages[result.message] || result.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="ExpenseAndIncome-container">
            <div className="expenseandincome-container">
                <h6 className="expenseandincome-headingname">
                    {translations.expenseandincomereport}
                </h6>
                <div className="expenseandincome-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
                    <div className="expenseandincome-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {canExport('expenseAndIncomeReport') && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>
                    <GetExpenseAndIncomereport
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                    />
                </div>
            </div>
        </div>
    );
};

export default ExpenseAndIncome;