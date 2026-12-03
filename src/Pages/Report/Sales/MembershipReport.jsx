import { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import usePermissions from '../../../Hooks/usePermissions';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import AlertMessage from '../../Custom/AlertMessage';
import WarningModal from '../../Custom/WarningModal';
import ExportButton from '../../Custom/ExportButton';
import SearchInput from '../../Custom/SearchInput';
import Dropdown from '../../../Components/Dropdown/Dropdown';
import ReportDateFilter from '../../../Components/Report/ReportDateFilter';
import GetMembershipReport from '../../../Components/Report/Sales/GetMembershipReport';
import { exportTableData } from '../../../utils/exportTableData';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import '../../../Scss/Report/MembershipReport/membershipreport.scss';

const MembershipReport = () => {
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();

    const [searchQuery, setSearchQuery] = useState('');
    const [dateFilter, setDateFilter] = useState({ fromDate: null, toDate: null });
    const [selectedPlanId, setSelectedPlanId] = useState(searchParams.get('planId') || 'all');
    const [availablePlans, setAvailablePlans] = useState([]);
    const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'payments' | 'plans'
    const [exportLoading, setExportLoading] = useState(false);
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        const title = translations.membershipreport ;
        document.title = `${title} | ${softwareName}`;
    }, [translations.membershipreport, softwareName]);

    useEffect(() => {
        const paramPlanId = searchParams.get('planId');
        if (paramPlanId) {
            setSelectedPlanId(paramPlanId);
        }
    }, [searchParams]);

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

    const planOptions = useMemo(
        () => [
            { value: 'all', label: translations.allplans || translations.all },
            ...availablePlans.map((p) => ({
                value: String(p.planid),
                label: p.planname,
            })),
        ],
        [availablePlans, translations]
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
            if (selectedPlanId && selectedPlanId !== 'all') params.append('planId', selectedPlanId);
            if (searchQuery.trim()) params.append('search', searchQuery.trim());

            const url = `${adminPanelBackendPath}/Owner/Report/GetMembershipReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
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

            if (!response.ok) {
                setWarningMessage(result?.message || translations.servererror);
                setShowWarning(true);
                return;
            }

            const records = result.rows || [];
            if (records.length === 0) {
                setWarningMessage(translations.norecordsfound );
                setShowWarning(true);
                return;
            }

            const curDetails = result.currencyDetails || {};
            const fmt = (val, rowCurrency = null) =>
                formatCurrencyFromDetails(val || 0, rowCurrency || curDetails, reportTableCurrencyOptions);

            const formatProvider = (provider) => {
                if (!provider) return '';
                const key = String(provider).toLowerCase();
                if (key === 'paypal') return 'PayPal';
                if (key === 'stripe') return 'Stripe';
                return key.charAt(0).toUpperCase() + key.slice(1);
            };

            if (activeTab === 'orders') {
                exportTableData({
                    format,
                    title: `${translations.membershipreport } - ${translations.memberorders }`,
                    filename: 'membership_report_orders',
                    headers: [
                        translations.orderno ,
                        translations.membercode ,
                        translations.membershipplan ,
                        translations.customer ,
                        translations.ordertype ,
                        translations.subtotal ,
                        translations.saved ,
                        translations.totalamount ,
                        translations.datetime ,
                    ],
                    rows: records.map((r) => [
                        `#${r.orderno ?? ''}`,
                        r.memberCode || '-',
                        r.planname || '-',
                        r.customername || '-',
                        r.ordertype || '-',
                        fmt(r.subtotalprice, r.currencyDetails),
                        `- ${fmt(r.membershipSavings, r.currencyDetails)}`,
                        fmt(r.totalprice, r.currencyDetails),
                        r.orderdate || r.createdAt || '-',
                    ]),
                });
            } else if (activeTab === 'payments') {
                exportTableData({
                    format,
                    title: `${translations.membershipreport } - ${translations.paymenthistory }`,
                    filename: 'membership_report_payments',
                    headers: [
                        translations.invoiceno ,
                        translations.transactionid ,
                        translations.membercode ,
                        translations.membershipplan ,
                        translations.customer ,
                        translations.method ,
                        translations.status ,
                        translations.Amount ,
                        translations.datetime ,
                    ],
                    rows: records.map((r) => {
                        const providerLabel = formatProvider(r.provider);
                        return [
                            r.invoiceNo || '-',
                            r.transactionRef || '-',
                            r.memberCode || '-',
                            r.planname || '-',
                            r.customername || '-',
                            providerLabel ? `${r.paymentMethod} - ${providerLabel}` : r.paymentMethod,
                            r.paymentStatus || 'Paid',
                            fmt(r.totalAmount, r.currencyDetails),
                            r.paidAt || '-',
                        ];
                    }),
                });
            } else {
                exportTableData({
                    format,
                    title: `${translations.membershipreport } - ${translations.planroibreakdown }`,
                    filename: 'membership_report_plans',
                    headers: [
                        translations.membershipplan ,
                        translations.plantype ,
                        translations.Price ,
                        translations.activemembers ,
                        translations.newenrollments ,
                        translations.membershiprevenue ,
                        translations.memberorders ,
                        translations.revenue ,
                        translations.membersavings ,
                        translations.netroi ,
                    ],
                    rows: records.map((r) => [
                        r.planname,
                        r.planType === 'auto_tier'
                            ? (translations.autotiermembership )
                            : (translations.paidmembership ),
                        r.planType === 'auto_tier'
                            ? (translations.free )
                            : fmt(r.price || 0, r.currencyDetails),
                        r.activeMembers || 0,
                        r.newEnrollments || 0,
                        fmt(r.subscriptionRevenue, r.currencyDetails),
                        r.memberOrders || 0,
                        fmt(r.memberOrderRevenue || 0, r.currencyDetails),
                        `- ${fmt(r.totalSavingsGiven, r.currencyDetails)}`,
                        fmt(r.netValue, r.currencyDetails),
                    ]),
                });
            }
        } catch (err) {
            console.error('Export failed:', err);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setExportLoading(false);
        }
    };

    const hasExportPermission = canExport('membershipReport') || canExport('membership');

    return (
        <div className="MembershipReport-container">
            <div className="membershipreport-container">
                <h6 className="membershipreport-headingname">
                    {translations.membershipreport }
                </h6>

                <div className="membershipreport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && showWarning && (
                        <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />
                    )}

                    <div className="membershipreport-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            <div className="report-filter-bar">
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={planOptions}
                                        selectedValue={selectedPlanId}
                                        onValueChange={(val) => setSelectedPlanId(val || 'all')}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allplans }
                                        showSearch={availablePlans.length > 5}
                                    />
                                </div>
                            </div>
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

                    <GetMembershipReport
                        searchValue={searchQuery}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        dateFilter={dateFilter}
                        selectedPlanId={selectedPlanId}
                        activeTab={activeTab}
                        onTabChange={setActiveTab}
                        onAvailablePlansChange={setAvailablePlans}
                    />
                </div>
            </div>
        </div>
    );
};

export default MembershipReport;