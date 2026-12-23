import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GetOrderCancellationReport from '../../../Components/Report/Sales/GetOrderCancellationReport';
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
import { resolveDiscountBreakdown } from '../../../utils/orderDiscountBreakdown';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import ReportDateFilter from '../../../Components/Report/ReportDateFilter';
import '../../../Scss/Report/OrderCancellationReport/ordercancellationreport.scss';

const OrderCancellationReport = () => {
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
        if (translations.ordercancellationreport) document.title = translations.ordercancellationreport + " | " + softwareName;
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

    const formatAmount = (amount, curDetails) =>
        formatCurrencyFromDetails(amount, curDetails, reportTableCurrencyOptions);

    const handleExport = async (format) => {
        if (!selectedFiscalYear || !selectedBranch) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setExportLoading(true);
            let url = `${adminPanelBackendPath}/Owner/Report/GetOrderCancellationReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
            const queryParams = ["all=true"];
            if (dateFilter?.fromDate) queryParams.push(`fromDate=${encodeURIComponent(dateFilter.fromDate)}`);
            if (dateFilter?.toDate) queryParams.push(`toDate=${encodeURIComponent(dateFilter.toDate)}`);
            if (queryParams.length > 0) url += `?${queryParams.join('&')}`;

            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });

            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                const data = result?.cancelledOrders || [];
                const curDetails = result?.currencyDetails || {};
                if (data.length === 0) {
                    setWarningMessage(translations.nocancelledordersfoundtoexport);
                    setShowWarning(true);
                    return;
                }

                exportTableData({
                    format,
                    title: translations.ordercancellationreport,
                    headers: [
                        translations.orderno,
                        translations.customer,
                        translations.datetime,
                        translations.ordertype,
                        translations.cancelledby,
                        translations.paymentimpact,
                        translations.discount,
                        translations.cancellationamount,
                        translations.reason
                    ],
                    rows: data.map((order) => {
                        const totalDisc = resolveDiscountBreakdown(order).totalDiscount;
                        return [
                            order.orderno != null ? `#${order.orderno}` : '',
                            order.customername || 'Walk-in Customer',
                            order.cancelledat || order.orderdate || '—',
                            order.ordertype || '—',
                            order.cancelledby || '—',
                            order.paymentstatus || '—',
                            totalDisc > 0 ? `- ${formatAmount(totalDisc, curDetails)}` : formatAmount(0, curDetails),
                            formatAmount(order.totalprice, curDetails),
                            order.cancelreason || '—'
                        ];
                    })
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
        <div className="OrderCancellationReport-container">
            <div className="ordercancellationreport-container">
                <h6 className="ordercancellationreport-headingname">
                    {translations.ordercancellationreport}
                </h6>

                <div className="ordercancellationreport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

                    <div className="ordercancellationreport-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                                placeholder={translations.searchPlaceholder}
                            />
                            <ReportDateFilter onDateChange={(df) => setDateFilter(df)} />
                        </div>
                        {canExport('orderCancellationReport') && (
                            <ExportButton onExport={handleExport} loading={exportLoading} disabled={!canExport('orderCancellationReport') || exportLoading} />
                        )}
                    </div>

                    <GetOrderCancellationReport
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        dateFilter={dateFilter}
                    />
                </div>
            </div>
        </div>
    );
};

export default OrderCancellationReport;
