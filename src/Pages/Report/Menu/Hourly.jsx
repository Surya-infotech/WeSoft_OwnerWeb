import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GetHourlyreport from '../../../Components/Report/Menu/GetHourlyreport';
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
import ReportDateFilter from '../../../Components/Report/ReportDateFilter';
import '../../../Scss/Report/HourlyReport/hourlyreport.scss';

const Hourly = () => {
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
    const [dateFilter, setDateFilter] = useState({ fromDate: null, toDate: null });
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.HourlyReport) document.title = translations.HourlyReport + " | " + softwareName;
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
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            let url = `${adminPanelBackendPath}/Owner/Report/GetHourlyReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
            const params = new URLSearchParams({ all: "true" });
            if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
            if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
            if (params.toString()) url += `?${params.toString()}`;

            const response = await fetch(url, {
                method: 'GET',
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
            });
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
            const hourlySummary = Array.isArray(result?.hourlySummary) ? result.hourlySummary : [];
            const grandTotal = hourlySummary.reduce((sum, s) => sum + (Number(s.totalAmount) || 0), 0);

            const summary = hourlySummary.map((s) => {
                const totalAmount = Number(s.totalAmount) || 0;
                return {
                    ...currencyDetails,
                    ...s,
                    totalSubtotal: s.totalSubtotalAmount ?? s.totalSubtotal ?? 0,
                    avgOrderValue: s.averageOrderValue ?? s.avgOrderValue ?? 0,
                    percentage: grandTotal > 0 ? Number(((totalAmount / grandTotal) * 100).toFixed(2)) : 0,
                };
            });

            exportTableData({
                format,
                title: translations.HourlyReport,
                headers: [
                    translations.hourslot,
                    translations.totalorders,
                    translations.orderamount,
                    translations.totaltax,
                    translations.totalamount,
                    translations.avgordervalue,
                    translations.revenuepercentage,
                ],
                rows: summary.map((row) => [
                    row.timeSlot,
                    row.totalOrders,
                    formatAmount(row.totalSubtotal, row),
                    formatAmount(row.totalTax, row),
                    formatAmount(row.totalAmount, row),
                    formatAmount(row.avgOrderValue, row),
                    `${row.percentage}%`,
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="HourlyReport-container">
            <div className="Hourlyreport-container">
                <h6 className="Hourlyreport-headingname">
                    {translations.HourlyReport}
                </h6>
                <div className="Hourlyreport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
                    <div className="Hourlyreport-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />
                            <ReportDateFilter onDateChange={(df) => setDateFilter(df)} />
                        </div>
                        {canExport('hourlyReport') && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>
                    <GetHourlyreport
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        dateFilter={dateFilter}
                        setDateFilter={setDateFilter}
                    />
                </div>
            </div>
        </div>
    );
};

export default Hourly;
