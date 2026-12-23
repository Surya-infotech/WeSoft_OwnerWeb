import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import usePermissions from '../../../Hooks/usePermissions';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import PageSkeleton from '../../Custom/PageSkeleton';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import AlertMessage from '../../Custom/AlertMessage';
import WarningModal from '../../Custom/WarningModal';
import ExportButton from '../../Custom/ExportButton';
import SearchInput from '../../Custom/SearchInput';
import Dropdown from '../../../Components/Dropdown/Dropdown';
import ReportDateFilter from '../../../Components/Report/ReportDateFilter';
import GetLoyaltyReport from '../../../Components/Report/Marketing/GetLoyaltyReport';
import { exportTableData } from '../../../utils/exportTableData';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import { formatDisplayPhone } from '../../../utils/formatPhone';
import '../../../Scss/Report/LoyaltyReport/loyaltyreport.scss';

const LEDGER_TYPE_FILTER_OPTIONS = [
    'all',
    'earn',
    'signup_bonus',
    'first_order_bonus',
    'birthday_bonus',
    'visit_bonus',
    'redeem',
    'release',
    'expire',
];

const LoyaltyReport = () => {
    const { translations } = useLanguage();
    const { logoutUser, ownerId, token: authToken } = useAuth();
    const { canView, canExport } = usePermissions();
    const { hasRewardsAccess, loading: moduleLoading } = useSubscriptionModules();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const navigate = useNavigate();
    const location = useLocation();

    const [searchQuery, setSearchQuery] = useState('');
    const [dateFilter, setDateFilter] = useState({ fromDate: null, toDate: null });
    const [selectedType, setSelectedType] = useState('all');
    const [activeTab, setActiveTab] = useState('ledger'); // 'ledger' | 'holders'
    const [exportLoading, setExportLoading] = useState(false);
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token =
        authToken ||
        localStorage.getItem(tokenname) ||
        localStorage.getItem(import.meta.env.VITE_MANAGERTOKEN_NAME);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.loyaltyreport) {
            document.title = `${translations.loyaltyreport} | ${softwareName}`;
        }
    }, [translations.loyaltyreport, softwareName]);

    useEffect(() => {
        if (location.state) {
            const newState = { ...location.state };
            let stateChanged = false;

            if (location.state.message) {
                setAlertMessage(location.state.message);
                newState.message = undefined;
                stateChanged = true;
            }
            if (location.state.warning) {
                setWarningMessage(location.state.warning);
                setShowWarning(true);
                newState.warning = undefined;
                stateChanged = true;
            }
            if (location.state.selectedBranchId) {
                setSelectedBranch(location.state.selectedBranchId);
                newState.selectedBranchId = undefined;
                stateChanged = true;
            }
            if (location.state.selectedFiscalYearId) {
                setSelectedFiscalYear(location.state.selectedFiscalYearId);
                newState.selectedFiscalYearId = undefined;
                stateChanged = true;
            }

            if (stateChanged) {
                navigate(`${location.pathname}${location.search}`, { replace: true, state: newState });
            }
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);

    const ledgerTypeOptions = useMemo(
        () =>
            LEDGER_TYPE_FILTER_OPTIONS.map((tp) => ({
                value: tp,
                label: tp === 'all' ? translations.all : (translations[`loyaltytype_${tp}`] || tp),
            })),
        [translations]
    );

    const handleExport = async (format) => {
        if (!selectedFiscalYear || !selectedBranch) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            setShowWarning(true);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setExportLoading(true);
            const params = new URLSearchParams({ tab: activeTab, all: 'true' });
            if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
            if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
            if (activeTab === 'ledger' && selectedType && selectedType !== 'all') {
                params.append('type', selectedType);
            }
            if (searchQuery.trim()) params.append('search', searchQuery.trim());

            const url = `${adminPanelBackendPath}/Owner/Report/GetLoyaltyReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });

            const result = await response.json().catch(() => ({}));
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (!response.ok) {
                setWarningMessage(result?.message || translations.servererror);
                setShowWarning(true);
                return;
            }

            const records = Array.isArray(result.rows) ? result.rows : [];
            if (records.length === 0) {
                setWarningMessage(translations.norecordsfound);
                setShowWarning(true);
                return;
            }

            const curDetails = result.currencyDetails || {};
            const fmt = (val) =>
                formatCurrencyFromDetails(val || 0, curDetails, reportTableCurrencyOptions);

            if (activeTab === 'holders') {
                exportTableData({
                    format,
                    title: `${translations.loyaltyreport} - ${translations.loyaltytopholders}`,
                    filename: 'loyalty_top_holders',
                    headers: [
                        translations.customer,
                        translations.phonenumber,
                        translations.loyaltyavailablebalance,
                        translations.loyaltypointsissued,
                        translations.loyaltypointsredeemed,
                        translations.loyaltyliabilityvalue,
                    ],
                    rows: records.map((h) => [
                        h.customername || formatDisplayPhone(h.customerphone),
                        formatDisplayPhone(h.customerphone),
                        h.availablePoints || 0,
                        h.periodEarned || 0,
                        h.periodRedeemed || 0,
                        fmt(h.estimatedLiabilityValue || 0),
                    ]),
                });
                return;
            }

            exportTableData({
                format,
                title: translations.loyaltyreport,
                filename: 'loyalty_ledger_report',
                headers: [
                    translations.datetime,
                    translations.customer,
                    translations.phonenumber,
                    translations.type,
                    translations.loyaltypointsdelta,
                    translations.loyaltybalanceafter,
                    translations.orderno,
                    translations.loyaltyauditreason,
                ],
                rows: records.map((r) => [
                    r.createdAtFormatted || r.createdAt || '-',
                    r.customername || formatDisplayPhone(r.customerphone),
                    formatDisplayPhone(r.customerphone),
                    translations[`loyaltytype_${r.type}`] || r.type || '-',
                    r.pointsDelta || 0,
                    r.balanceAfter ?? 0,
                    r.orderno ? `#${r.orderno}` : '-',
                    r.reason || '-',
                ]),
            });
        } catch (err) {
            console.error('Export failed:', err);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setExportLoading(false);
        }
    };

    const canViewLoyaltyReport = canView('loyaltyReport');
    const hasExportPermission = canExport('loyaltyReport');

    if (moduleLoading) {
        return <PageSkeleton />;
    }

    if (!canViewLoyaltyReport) {
        return (
            <div className="LoyaltyReport-container">
                <div className="loyaltyreport-container">
                    <h6 className="loyaltyreport-headingname">{translations.loyaltyreport}</h6>
                    <div className="loyaltyreport-form-container">
                        <p>{translations.permissiondenied}</p>
                    </div>
                </div>
            </div>
        );
    }

    if (!hasRewardsAccess) {
        return (
            <div className="LoyaltyReport-container">
                <div className="loyaltyreport-container">
                    <h6 className="loyaltyreport-headingname">{translations.loyaltyreport}</h6>
                    <div className="loyaltyreport-form-container">
                        <p>{translations.loyaltymodulelockeddesc}</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="LoyaltyReport-container">
            <div className="loyaltyreport-container">
                <h6 className="loyaltyreport-headingname">
                    {translations.loyaltyreport}
                </h6>

                <div className="loyaltyreport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && showWarning && (
                        <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />
                    )}

                    <div className="loyaltyreport-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            {activeTab === 'ledger' && (
                                <div className="report-filter-bar">
                                    <div className="filter-dropdown-wrapper">
                                        <Dropdown
                                            options={ledgerTypeOptions}
                                            selectedValue={selectedType}
                                            onValueChange={(val) => setSelectedType(val || 'all')}
                                            labelKey="label"
                                            valueKey="value"
                                            placeholder={translations.all}
                                            showSearch={false}
                                        />
                                    </div>
                                </div>
                            )}
                            <ReportDateFilter onDateChange={(df) => setDateFilter(df)} />
                        </div>
                        {hasExportPermission && (
                            <ExportButton
                                onExport={handleExport}
                                loading={exportLoading}
                                disabled={exportLoading}
                            />
                        )}
                    </div>

                    <GetLoyaltyReport
                        searchValue={searchQuery}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        dateFilter={dateFilter}
                        selectedType={selectedType}
                        activeTab={activeTab}
                        onTabChange={setActiveTab}
                    />
                </div>
            </div>
        </div>
    );
};

export default LoyaltyReport;
