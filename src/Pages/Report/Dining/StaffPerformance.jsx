import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GetStaffPerformancereport from '../../../Components/Report/Dining/GetStaffPerformancereport';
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
import '../../../Scss/Report/StaffPerformanceReport/staffperformancereport.scss';

const StaffPerformance = () => {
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
        if (translations.staffperformancereport) document.title = translations.staffperformancereport + " | " + softwareName;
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
            let url = `${adminPanelBackendPath}/Owner/Report/GetStaffPerformanceReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
            const params = new URLSearchParams();
            if (dateFilter?.fromDate) params.append('fromDate', dateFilter.fromDate);
            if (dateFilter?.toDate) params.append('toDate', dateFilter.toDate);
            if (params.toString()) url += `?${params.toString()}`;

            const response = await fetch(
                url,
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
                const data = result?.staffSummary || [];

                if (data.length === 0) {
                    setWarningMessage(translations.nostaffperformancefound);
                    setShowWarning(true);
                    return;
                }

                const columns = [
                    { header: translations.staffname, key: 'employeeName' },
                    { header: translations.ordersserved, key: 'totalOrders' },
                    { header: translations.totalitems, key: 'totalItems' },
                    { header: translations.dinein, key: 'dineInOrders' },
                    { header: translations.takeaway, key: 'takeawayOrders' },
                    { header: translations.delivery, key: 'deliveryOrders' },
                    { header: translations.revenue, key: 'totalSalesFormatted' },
                    { header: translations.avgticketsize, key: 'avgTicketSizeFormatted' },
                ];

                const formattedData = data.map((item) => ({
                    ...item,
                    totalSalesFormatted: formatAmount(item.totalSales, currencyDetails),
                    avgTicketSizeFormatted: formatAmount(item.avgTicketSize, currencyDetails),
                }));

                exportTableData({
                    format,
                    columns,
                    data: formattedData,
                    fileName: translations.staffperformancereport,
                    title: translations.staffperformancereport,
                });
            } else {
                setWarningMessage(result.message || translations.servererror);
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
        <div className="StaffPerformance-container">
            <div className="staffperformance-container">
                <h6 className="staffperformance-headingname">{translations.staffperformancereport}</h6>
                <div className="staffperformance-form-container">
                    <div className="staffperformance-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />
                            <ReportDateFilter onDateChange={(df) => setDateFilter(df)} />
                        </div>
                        {canExport('staffPerformanceReport') && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>
                    <GetStaffPerformancereport
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        dateFilter={dateFilter}
                        setDateFilter={setDateFilter}
                    />
                </div>
            </div>

            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
        </div>
    );
};

export default StaffPerformance;
