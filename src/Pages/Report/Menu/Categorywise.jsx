import ExportButton from '../../Custom/ExportButton';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GetCategorywiseReport from '../../../Components/Report/Menu/GetCategorywisereport';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { exportTableData } from '../../../utils/exportTableData';
import '../../../Scss/Report/CategoryWise/categorywise.scss';
import AlertMessage from '../../Custom/AlertMessage';
import WarningModal from '../../Custom/WarningModal';
import SearchInput from '../../Custom/SearchInput';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import usePermissions from '../../../Hooks/usePermissions';
import ReportDateFilter from '../../../Components/Report/ReportDateFilter';

const Categorywise = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [dateFilter, setDateFilter] = useState({ fromDate: null, toDate: null });
    const [exportLoading, setExportLoading] = useState(false);
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.CategoryWiseReport) document.title = translations.CategoryWiseReport + " | " + softwareName;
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
            const newState = { ...location.state };
            let branchToSet;
            let fiscalYearToSet;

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

    const formatAmount = (amount, row) => formatCurrencyFromDetails(amount, row, reportTableCurrencyOptions);

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            let url = `${adminPanelBackendPath}/Owner/Report/GetCategoryWiseReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
            const queryParams = [];
            if (dateFilter?.fromDate) queryParams.push(`fromDate=${encodeURIComponent(dateFilter.fromDate)}`);
            if (dateFilter?.toDate) queryParams.push(`toDate=${encodeURIComponent(dateFilter.toDate)}`);
            if (queryParams.length > 0) url += `?${queryParams.join('&')}`;

            const response = await fetch(
                url,
                {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                },
            );
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }
            if (!response.ok) {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Server error': translations.servererror,
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setExportLoading(false);
                return;
            }
            const currencyDetails = result?.currencyDetails || {};
            const rawRows = Array.isArray(result?.categoryWiseSummary) ? result.categoryWiseSummary : (Array.isArray(result?.categoryWiseReport) ? result.categoryWiseReport : []);
            const tableRows = rawRows.map((row) => ({ ...currencyDetails, ...row }));
            exportTableData({
                format,
                title: translations.CategoryWiseReport,
                headers: [
                    translations.ItemCategory,
                    translations.quantitysold,
                    translations.totalamount,
                ],
                rows: tableRows.map((row) => [
                    row.itemcategoryname ?? '',
                    String(row.totalQty ?? row.totalqty ?? 0),
                    formatAmount(row.totalAmount ?? row.totalamount ?? 0, row),
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <>
            <div className="CategoryWise-container">
                <div className="categorywise-container">
                    <h6 className="categorywise-headingname">{translations.CategoryWiseReport}</h6>
                    <div className="categorywise-form-container">
                        {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                        {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
                        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
                        <div className="categorywise-header">
                            <div className="search-filter-wrapper">
                                <SearchInput
                                    placeholder={translations.searchPlaceholder}
                                    value={searchValue}
                                    onChange={(e) => setSearchValue(e.target.value)}
                                />
                                <ReportDateFilter onDateChange={(df) => setDateFilter(df)} />
                            </div>
                            {canExport('categoryWiseReport') && <ExportButton onExport={handleExport} disabled={exportLoading} />}
                        </div>
                        <GetCategorywiseReport searchValue={searchValue} selectedFiscalYear={selectedFiscalYear} selectedBranch={selectedBranch} dateFilter={dateFilter} />
                    </div>
                </div>
            </div>
        </>
    );
};

export default Categorywise;
