import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import { useLanguage } from '../../Context/useLanguage';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';
import usePermissions from '../../Hooks/usePermissions';
import SearchInput from '../Custom/SearchInput';
import ReportDateFilter from '../../Components/Report/ReportDateFilter';
import Dropdown from '../../Components/Dropdown/Dropdown';
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import GetStockCounts from '../../Components/Inventory/StockCounts/GetStockCounts';
import CreateStockCountModal from '../../Components/Inventory/StockCounts/CreateStockCountModal';
import { formatCurrencyFromDetails } from '../../utils/FormatCurrency';
import '../../Scss/Inventory/StockCounts/stockcount.scss';

const StockCounts = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { selectedBranch, selectedFiscalYear, selectedBranchData, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const { hasInventoryAccess } = useSubscriptionModules();
    const { canView, canAdd } = usePermissions();

    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [searchValue, setSearchValue] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [dateRange, setDateRange] = useState({ fromDate: '', toDate: '' });
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [summaryStats, setSummaryStats] = useState({
        total: 0,
        activeCount: 0,
        pendingApproval: 0,
        netVariance: 0,
        hasHiddenVariance: false,
    });

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.stockcounts) {
            document.title = `${translations.stockcounts} | ${softwareName}`;
        }
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state?.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true });
        }
        if (location.state?.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true });
        }
        if (location.state?.selectedBranchId) {
            setSelectedBranch(location.state.selectedBranchId);
        }
        if (location.state?.selectedFiscalYearId) {
            setSelectedFiscalYear(location.state.selectedFiscalYearId);
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);

    const statusOptions = useMemo(
        () => [
            { label: translations.allstatuses, value: 'all' },
            { label: translations.inprogress, value: 'IN_PROGRESS' },
            { label: translations.pendingapproval, value: 'PENDING_APPROVAL' },
            { label: translations.completed, value: 'COMPLETED' },
            { label: translations.draft, value: 'DRAFT' },
            { label: translations.cancelled, value: 'CANCELLED' },
        ],
        [translations]
    );

    const handleSummaryLoaded = useCallback((rows = [], totalRecords = 0) => {
        let activeCount = 0;
        let pendingApproval = 0;
        let netVariance = 0;
        let hasHiddenVariance = false;

        for (const r of rows) {
            if (r.status === 'DRAFT' || r.status === 'IN_PROGRESS') activeCount += 1;
            if (r.status === 'PENDING_APPROVAL') pendingApproval += 1;
            if (r.expectedHidden) {
                hasHiddenVariance = true;
            } else if (r.status === 'COMPLETED' || r.status === 'PENDING_APPROVAL' || r.status === 'IN_PROGRESS') {
                netVariance += Number(r?.summary?.netVarianceValue || 0);
            }
        }

        setSummaryStats({
            total: totalRecords,
            activeCount,
            pendingApproval,
            netVariance: Math.round(netVariance * 100) / 100,
            hasHiddenVariance,
        });
    }, []);

    const canStartCount =
        hasInventoryAccess &&
        (canAdd('inventoryStockCount') || canView('inventory_stock_count'));

    return (
        <div className="StockCount-container">
            <div className="stockcount-container">
                <h6 className="stockcount-headingname">{translations.stockcounts}</h6>
                <div className="stockcount-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}

                    <div className="stockcount-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />
                            <ReportDateFilter
                                onDateChange={({ fromDate, toDate }) =>
                                    setDateRange({ fromDate: fromDate || '', toDate: toDate || '' })
                                }
                            />
                            <div className="report-filter-bar">
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={statusOptions}
                                        selectedValue={statusFilter}
                                        onValueChange={(val) => setStatusFilter(val || 'all')}
                                        labelKey="label"
                                        valueKey="value"
                                        showSearch={false}
                                    />
                                </div>
                            </div>
                        </div>

                        {canStartCount && (
                            <button
                                type="button"
                                className="add-new-btn"
                                onClick={() => setIsCreateModalOpen(true)}
                            >
                                {translations.startstockcount}
                            </button>
                        )}
                    </div>

                    {/* KPI Summary Cards */}
                    <div className="kpi-summary-cards">
                        <div className="kpi-card info">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.stockcounts}</span>
                                <span className="kpi-value">{summaryStats.total}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <QrCodeScannerIcon />
                            </div>
                        </div>

                        <div className="kpi-card warning">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.inprogress}</span>
                                <span className="kpi-value">{summaryStats.activeCount}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <PendingActionsIcon />
                            </div>
                        </div>

                        <div className="kpi-card revenue">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.pendingapproval}</span>
                                <span className="kpi-value">{summaryStats.pendingApproval}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <CheckCircleOutlineIcon />
                            </div>
                        </div>

                        <div className={`kpi-card ${summaryStats.netVariance < 0 ? 'danger' : 'positive'}`}>
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.netvariance}</span>
                                <span className="kpi-value">
                                    {summaryStats.hasHiddenVariance
                                        ? translations.blindcount
                                        : `${summaryStats.netVariance > 0 ? '+' : summaryStats.netVariance < 0 ? '-' : ''}${formatCurrencyFromDetails(Math.abs(summaryStats.netVariance), selectedBranchData)}`}
                                </span>
                            </div>
                            <div className="kpi-icon-box">
                                <MonetizationOnIcon />
                            </div>
                        </div>
                    </div>

                    <GetStockCounts
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        statusFilter={statusFilter}
                        fromDate={dateRange.fromDate}
                        toDate={dateRange.toDate}
                        refreshKey={refreshKey}
                        onSummaryLoaded={handleSummaryLoaded}
                    />
                </div>
            </div>

            <CreateStockCountModal
                open={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                onCreated={(created) => {
                    setIsCreateModalOpen(false);
                    setRefreshKey((k) => k + 1);
                    const targetId = created?._id || created?.countid;
                    if (targetId) {
                        navigate(`/Inventory/StockCounts/${targetId}`);
                    }
                }}
            />
        </div>
    );
};

export default StockCounts;
