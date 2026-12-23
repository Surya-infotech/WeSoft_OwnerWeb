import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GetFinanceReport from '../../../Components/Report/Finance/GetFinanceReport';
import ReportDateFilter from '../../../Components/Report/ReportDateFilter';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import usePermissions from '../../../Hooks/usePermissions';
import AlertMessage from '../../Custom/AlertMessage';
import ExportButton from '../../Custom/ExportButton';
import SearchInput from '../../Custom/SearchInput';
import WarningModal from '../../Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { exportTableData } from '../../../utils/exportTableData';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import '../../../Scss/Report/FinanceReport/financereport.scss';

const FinanceReport = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { logoutUser, ownerId } = useAuth();
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();

    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [exportLoading, setExportLoading] = useState(false);
    const [dateFilter, setDateFilter] = useState({ fromDate: null, toDate: null });
    const [activeView, setActiveView] = useState('transactions');

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.financereport) {
            document.title = translations.financereport + ' | ' + softwareName;
        }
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
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setExportLoading(true);
            let url = `${adminPanelBackendPath}/Owner/Report/GetFinanceReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
            const params = new URLSearchParams({ all: "true" });
            if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
            if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
            url += `?${params.toString()}`;

            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin'
                }
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (!response.ok) {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Server error': translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setShowWarning(true);
                return;
            }

            const exportData = result || {};
            const currencyDetails = exportData.currencyDetails || {};

            if (activeView === 'transactions') {
                const transactions = exportData.transactions || [];
                if (transactions.length === 0) {
                    setWarningMessage(translations.norecordfound);
                    setShowWarning(true);
                    return;
                }

                exportTableData({
                    format,
                    title: `${translations.financereport}_${translations.alltransactions}`,
                    headers: [
                        translations.date,
                        translations.transactiontype,
                        translations.category,
                        translations.transactionamount,
                        translations.paymentmethod,
                        translations.paidtoorreceivedfrom,
                        translations.referenceno,
                        translations.notes
                    ],
                    rows: transactions.map((item) => [
                        item.transactiondate || '',
                        item.type === 'income' ? translations.income : translations.expense,
                        item.categoryname || '',
                        formatAmount(item.amount, currencyDetails),
                        item.paymentmethod || '',
                        item.paidtoorreceivedfrom || '',
                        item.referenceno || '',
                        item.notes || ''
                    ])
                });
            } else if (activeView === 'categories') {
                const categories = exportData.categoryBreakdown || [];
                if (categories.length === 0) {
                    setWarningMessage(translations.norecordfound);
                    setShowWarning(true);
                    return;
                }

                exportTableData({
                    format,
                    title: `${translations.financereport}_${translations.categorybreakdown}`,
                    headers: [
                        translations.category,
                        translations.transactiontype,
                        translations.transactionamount,
                        translations.alltransactions
                    ],
                    rows: categories.map((cat) => [
                        cat.categoryname || '',
                        cat.type === 'income' ? translations.income : translations.expense,
                        formatAmount(cat.totalAmount, currencyDetails),
                        cat.count || 0
                    ])
                });
            } else if (activeView === 'paymentmethods') {
                const paymentMethods = exportData.paymentMethodBreakdown || [];
                if (paymentMethods.length === 0) {
                    setWarningMessage(translations.norecordfound);
                    setShowWarning(true);
                    return;
                }

                exportTableData({
                    format,
                    title: `${translations.financereport}_${translations.paymentmodebreakdown}`,
                    headers: [
                        translations.paymentmethod,
                        translations.totalincome,
                        translations.totalexpense,
                        translations.netbalance,
                        translations.alltransactions
                    ],
                    rows: paymentMethods.map((pay) => [
                        pay.method || '',
                        formatAmount(pay.income, currencyDetails),
                        formatAmount(pay.expense, currencyDetails),
                        formatAmount(pay.net, currencyDetails),
                        pay.count || 0
                    ])
                });
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="FinanceReport-container">
            <div className="financereport-container">
                <h6 className="financereport-headingname">{translations.financereport}</h6>
                <div className="financereport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

                    <div className="financereport-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />
                            <ReportDateFilter onDateChange={(df) => setDateFilter(df)} />
                        </div>
                        {canExport('financeReport') && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>

                    <GetFinanceReport
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        dateFilter={dateFilter}
                        activeView={activeView}
                        onViewChange={(view) => setActiveView(view)}
                    />
                </div>
            </div>
        </div>
    );
};

export default FinanceReport;