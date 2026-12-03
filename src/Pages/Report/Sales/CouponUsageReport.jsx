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
import GetCouponUsageReport from '../../../Components/Report/Sales/GetCouponUsageReport';
import { exportTableData } from '../../../utils/exportTableData';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import '../../../Scss/Report/CouponUsageReport/couponusagereport.scss';

const CouponUsageReport = () => {
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();

    const [searchQuery, setSearchQuery] = useState('');
    const [dateFilter, setDateFilter] = useState({ fromDate: null, toDate: null });
    const [selectedCouponId, setSelectedCouponId] = useState(searchParams.get('couponId') || 'all');
    const [availableCoupons, setAvailableCoupons] = useState([]);
    const [exportLoading, setExportLoading] = useState(false);
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.couponusagereport) {
            document.title = `${translations.couponusagereport} | ${softwareName}`;
        }
    }, [translations, softwareName]);

    useEffect(() => {
        const paramCouponId = searchParams.get('couponId');
        if (paramCouponId) {
            setSelectedCouponId(paramCouponId);
        }
    }, [searchParams]);

    useEffect(() => {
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
                navigate(`${location.pathname}${location.search}`, { replace: true, state: newState });
            }
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);

    const couponOptions = useMemo(
        () => [
            { value: 'all', label: translations.allcoupons || translations.all },
            ...availableCoupons.map((c) => ({
                value: String(c._id),
                label: `${c.couponcode} - ${c.couponname}`,
            })),
        ],
        [availableCoupons, translations]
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
            let url = `${adminPanelBackendPath}/Owner/Report/GetCouponUsageReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
            const params = new URLSearchParams();
            if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
            if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
            if (selectedCouponId && selectedCouponId !== 'all') params.append('couponId', selectedCouponId);
            if (searchQuery.trim()) params.append('search', searchQuery.trim());
            params.append('all', 'true');
            url += `?${params.toString()}`;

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

            const records = result.orders || [];
            if (records.length === 0) {
                setWarningMessage(translations.nocouponredemptionsfoundtoexport);
                setShowWarning(true);
                return;
            }

            const curDetails = result.currencyDetails || {};
            exportTableData({
                format,
                title: translations.couponusagereport,
                headers: [
                    translations.orderno,
                    translations.couponcode,
                    translations.customer,
                    translations.ordertype,
                    translations.subtotal,
                    translations.membershipdiscount ,
                    translations.discount,
                    translations.totalamount,
                    translations.datetime,
                ],
                rows: records.map((r) => {
                    const rowCurrency = r.currencysymbol ? r : curDetails;
                    const memDisc = Number(r.membershipDiscountAmount || 0) || 0;
                    return [
                        `#${r.orderno ?? ''}`,
                        r.couponcode || r.coupon?.couponcode || '-',
                        r.customername || '-',
                        r.ordertype || '-',
                        formatCurrencyFromDetails(r.subtotalprice || 0, rowCurrency, reportTableCurrencyOptions),
                        memDisc > 0 ? `- ${formatCurrencyFromDetails(memDisc, rowCurrency, reportTableCurrencyOptions)}` : '-',
                        `- ${formatCurrencyFromDetails(r.discountAmount ?? r.coupon?.discountamount ?? 0, rowCurrency, reportTableCurrencyOptions)}`,
                        formatCurrencyFromDetails(r.totalprice || 0, rowCurrency, reportTableCurrencyOptions),
                        r.orderdate || r.createdAt || '-',
                    ];
                }),
            });
        } catch (err) {
            console.error('Export failed:', err);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setExportLoading(false);
        }
    };

    const hasExportPermission = canExport('couponUsageReport') || canExport('coupon');

    return (
        <div className="CouponUsageReport-container">
            <div className="couponusagereport-container">
                <h6 className="couponusagereport-headingname">
                    {translations.couponusagereport}
                </h6>

                <div className="couponusagereport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && showWarning && (
                        <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />
                    )}

                    <div className="couponusagereport-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            <div className="report-filter-bar">
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={couponOptions}
                                        selectedValue={selectedCouponId}
                                        onValueChange={(val) => setSelectedCouponId(val || 'all')}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allcoupons}
                                        showSearch={availableCoupons.length > 5}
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

                    <GetCouponUsageReport
                        searchValue={searchQuery}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        dateFilter={dateFilter}
                        selectedCouponId={selectedCouponId}
                        onAvailableCouponsChange={setAvailableCoupons}
                    />
                </div>
            </div>
        </div>
    );
};

export default CouponUsageReport;
