import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { Tooltip } from '@mui/material';
import CardMembershipIcon from '@mui/icons-material/CardMembership';
import GroupsIcon from '@mui/icons-material/Groups';
import SavingsIcon from '@mui/icons-material/Savings';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import DiscountSummaryCell from '../../Common/DiscountSummaryCell';
import useDebounce from '../../../Hooks/useDebounce';

const GetMembershipReport = ({
    searchValue,
    selectedFiscalYear,
    selectedBranch,
    dateFilter: externalDateFilter,
    selectedPlanId = 'all',
    activeTab = 'orders',
    onTabChange,
    onAvailablePlansChange,
}) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const debouncedSearch = useDebounce(searchValue, 350);

    const [rows, setRows] = useState([]);
    const [kpis, setKpis] = useState({
        membershipRevenue: 0,
        activeMembers: 0,
        newEnrollments: 0,
        memberOrdersCount: 0,
        memberOrderRevenue: 0,
        totalSavingsGiven: 0,
        netRoi: 0,
        paymentsCount: 0,
        planBreakdownCount: 0,
    });
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortBy, setSortBy] = useState('rawDate');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');

    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, dateFilter, selectedBranch, selectedFiscalYear, selectedPlanId, activeTab]);

    useEffect(() => {
        setSortBy(activeTab === 'plans' ? 'subscriptionRevenue' : 'rawDate');
        setSortDirection('desc');
    }, [activeTab]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchReportData = async () => {
            if (!selectedBranch || !selectedFiscalYear) {
                setRows([]);
                setKpis({
                    membershipRevenue: 0,
                    activeMembers: 0,
                    newEnrollments: 0,
                    memberOrdersCount: 0,
                    memberOrderRevenue: 0,
                    totalSavingsGiven: 0,
                    netRoi: 0,
                    paymentsCount: 0,
                    planBreakdownCount: 0,
                });
                setTotalRecords(0);
                setTotalPages(1);
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                const params = new URLSearchParams({
                    page: String(currentPage),
                    limit: String(pageSize),
                    sortBy,
                    order: sortDirection,
                    tab: activeTab,
                });

                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
                if (selectedPlanId && selectedPlanId !== 'all') {
                    params.append('planId', selectedPlanId);
                }
                if (debouncedSearch && debouncedSearch.trim()) {
                    params.append('search', debouncedSearch.trim());
                }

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

                if (response.ok) {
                    setRows(Array.isArray(result.rows) ? result.rows : []);
                    setKpis(result.kpis || result.summary || {});
                    setCurrencyDetails(result.currencyDetails || {});
                    setTotalRecords(result.totalRecords || 0);
                    setTotalPages(result.totalPages || 1);
                    if (typeof onAvailablePlansChange === 'function' && Array.isArray(result.availablePlans)) {
                        onAvailablePlansChange(result.availablePlans);
                    }
                } else {
                    setRows([]);
                    setTotalRecords(0);
                    setTotalPages(1);
                    if (response.status === 403 && result?.code === 'MODULE_LOCKED') {
                        setWarningMessage(translations.membershipmodulelockeddesc || result.message);
                    } else {
                        setWarningMessage(result?.message || translations.servererror);
                    }
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchReportData();
    }, [
        adminPanelBackendPath,
        ownerId,
        token,
        logoutUser,
        navigate,
        selectedFiscalYear,
        selectedBranch,
        dateFilter,
        selectedPlanId,
        activeTab,
        debouncedSearch,
        currentPage,
        pageSize,
        sortBy,
        sortDirection,
        onAvailablePlansChange,
        translations.servererror,
        translations.membershipmodulelockeddesc,
    ]);

    const handleSort = (column) => {
        if (sortBy === column) {
            setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortBy(column);
            setSortDirection('desc');
        }
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortBy !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const formatAmount = (amount, rowCurrencyDetails = null) =>
        formatCurrencyFromDetails(
            amount || 0,
            rowCurrencyDetails || currencyDetails,
            reportTableCurrencyOptions
        );

    const formatProvider = (provider) => {
        if (!provider) return '';
        const key = String(provider).toLowerCase();
        if (key === 'paypal') return 'PayPal';
        if (key === 'stripe') return 'Stripe';
        return key.charAt(0).toUpperCase() + key.slice(1);
    };

    const colSpanCount = activeTab === 'orders' ? 9 : activeTab === 'payments' ? 8 : 10;

    return (
        <div>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            <div className="kpi-summary-cards">
                <div className="kpi-card highlight">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.membershiprevenue}</span>
                        <span className="kpi-value">{formatAmount(kpis.membershipRevenue || 0)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CardMembershipIcon />
                    </div>
                </div>

                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.activemembers}</span>
                        <span className="kpi-value">{kpis.activeMembers || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <GroupsIcon />
                    </div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.membersavings}</span>
                        <span className="kpi-value">{formatAmount(kpis.totalSavingsGiven || 0)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <SavingsIcon />
                    </div>
                </div>

                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.netroi}</span>
                        <span className="kpi-value">{formatAmount(kpis.netRoi || 0)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>
            </div>

            {typeof onTabChange === 'function' && (
                <div className="membershipreport-tabs">
                    <button
                        type="button"
                        className={`report-tab-pill ${activeTab === 'orders' ? 'active' : ''}`}
                        onClick={() => onTabChange('orders')}
                    >
                        <span>{translations.memberorders}</span>
                        <span className="tab-count-badge">{kpis.memberOrdersCount || 0}</span>
                    </button>
                    <button
                        type="button"
                        className={`report-tab-pill ${activeTab === 'payments' ? 'active' : ''}`}
                        onClick={() => onTabChange('payments')}
                    >
                        <span>{translations.paymenthistory}</span>
                        <span className="tab-count-badge">{kpis.paymentsCount || 0}</span>
                    </button>
                    <button
                        type="button"
                        className={`report-tab-pill ${activeTab === 'plans' ? 'active' : ''}`}
                        onClick={() => onTabChange('plans')}
                    >
                        <span>{translations.planroibreakdown}</span>
                        <span className="tab-count-badge">{kpis.planBreakdownCount || 0}</span>
                    </button>
                </div>
            )}

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton rows={6} columns={colSpanCount} />
                ) : (
                    <table className="membershipreporttable">
                        <thead>
                            {activeTab === 'orders' ? (
                                <tr>
                                    <th onClick={() => handleSort('orderno')}>{translations.orderno} {renderSortIcon('orderno')}</th>
                                    <th onClick={() => handleSort('memberCode')}>{translations.membercode} {renderSortIcon('memberCode')}</th>
                                    <th onClick={() => handleSort('planname')}>{translations.membershipplan} {renderSortIcon('planname')}</th>
                                    <th onClick={() => handleSort('customername')}>{translations.customer} {renderSortIcon('customername')}</th>
                                    <th onClick={() => handleSort('ordertype')}>{translations.ordertype} {renderSortIcon('ordertype')}</th>
                                    <th onClick={() => handleSort('subtotalprice')}>{translations.subtotal} {renderSortIcon('subtotalprice')}</th>
                                    <th onClick={() => handleSort('totalDiscount')}>{translations.discount} {renderSortIcon('totalDiscount')}</th>
                                    <th onClick={() => handleSort('totalprice')}>{translations.totalamount} {renderSortIcon('totalprice')}</th>
                                    <th onClick={() => handleSort('rawDate')}>{translations.datetime} {renderSortIcon('rawDate')}</th>
                                </tr>
                            ) : activeTab === 'payments' ? (
                                <tr>
                                    <th onClick={() => handleSort('invoiceNo')}>{translations.invoiceno} {renderSortIcon('invoiceNo')}</th>
                                    <th onClick={() => handleSort('memberCode')}>{translations.membercode} {renderSortIcon('memberCode')}</th>
                                    <th onClick={() => handleSort('planname')}>{translations.membershipplan} {renderSortIcon('planname')}</th>
                                    <th onClick={() => handleSort('customername')}>{translations.customer} {renderSortIcon('customername')}</th>
                                    <th onClick={() => handleSort('paymentMethod')}>{translations.method} {renderSortIcon('paymentMethod')}</th>
                                    <th onClick={() => handleSort('paymentStatus')}>{translations.status} {renderSortIcon('paymentStatus')}</th>
                                    <th onClick={() => handleSort('totalAmount')}>{translations.Amount} {renderSortIcon('totalAmount')}</th>
                                    <th onClick={() => handleSort('rawDate')}>{translations.datetime} {renderSortIcon('rawDate')}</th>
                                </tr>
                            ) : (
                                <tr>
                                    <th onClick={() => handleSort('planname')}>{translations.membershipplan} {renderSortIcon('planname')}</th>
                                    <th onClick={() => handleSort('planType')}>{translations.plantype} {renderSortIcon('planType')}</th>
                                    <th onClick={() => handleSort('price')}>{translations.Price} {renderSortIcon('price')}</th>
                                    <th onClick={() => handleSort('activeMembers')}>{translations.activemembers} {renderSortIcon('activeMembers')}</th>
                                    <th onClick={() => handleSort('newEnrollments')}>{translations.newenrollments} {renderSortIcon('newEnrollments')}</th>
                                    <th onClick={() => handleSort('subscriptionRevenue')}>{translations.membershiprevenue} {renderSortIcon('subscriptionRevenue')}</th>
                                    <th onClick={() => handleSort('memberOrders')}>{translations.memberorders} {renderSortIcon('memberOrders')}</th>
                                    <th onClick={() => handleSort('memberOrderRevenue')}>{translations.revenue} {renderSortIcon('memberOrderRevenue')}</th>
                                    <th onClick={() => handleSort('totalSavingsGiven')}>{translations.membersavings} {renderSortIcon('totalSavingsGiven')}</th>
                                    <th onClick={() => handleSort('netValue')}>{translations.netroi} {renderSortIcon('netValue')}</th>
                                </tr>
                            )}
                        </thead>
                        <tbody>
                            {rows.length === 0 ? (
                                <tr>
                                    <td colSpan={colSpanCount} className="membership-empty-cell">
                                        {translations.norecordsfound}
                                    </td>
                                </tr>
                            ) : activeTab === 'orders' ? (
                                rows.map((ord) => (
                                    <tr key={ord._id}>
                                        <td>
                                            <Tooltip title={translations.vieworderdetails} arrow>
                                                <button
                                                    type="button"
                                                    className="order-link-btn"
                                                    onClick={() => navigate(`/Home/OrderDetail/${ord._id}`)}
                                                >
                                                    #{ord.orderno}
                                                </button>
                                            </Tooltip>
                                        </td>
                                        <td><span className="member-code-pill">{ord.memberCode}</span></td>
                                        <td className="cell-primary-text">{ord.planname || '-'}</td>
                                        <td>{ord.customername || '-'}</td>
                                        <td>{ord.ordertype || '-'}</td>
                                        <td>{formatAmount(ord.subtotalprice, ord.currencyDetails)}</td>
                                        <td>
                                            <DiscountSummaryCell
                                                data={ord}
                                                formatAmount={(amt) => formatAmount(amt, ord.currencyDetails)}
                                                translations={translations}
                                            />
                                        </td>
                                        <td><strong>{formatAmount(ord.totalprice, ord.currencyDetails)}</strong></td>
                                        <td>{ord.orderdate || ord.createdAt || '-'}</td>
                                    </tr>
                                ))
                            ) : activeTab === 'payments' ? (
                                rows.map((pay) => {
                                    const providerLabel = formatProvider(pay.provider);
                                    const isRefunded = String(pay.paymentStatus || '').toLowerCase() === 'refunded';
                                    return (
                                        <tr key={pay._id}>
                                            <td>
                                                <div className="cell-primary-text">{pay.invoiceNo || pay.transactionRef || '-'}</div>
                                                {pay.invoiceNo && pay.transactionRef && (
                                                    <div className="cell-subtext">{pay.transactionRef}</div>
                                                )}
                                            </td>
                                            <td><span className="member-code-pill">{pay.memberCode || '-'}</span></td>
                                            <td className="cell-primary-text">{pay.planname || '-'}</td>
                                            <td>{pay.customername || '-'}</td>
                                            <td>
                                                {providerLabel ? `${pay.paymentMethod} · ${providerLabel}` : pay.paymentMethod}
                                            </td>
                                            <td>
                                                <span className={`payment-status-pill ${isRefunded ? 'status-refunded' : 'status-paid'}`}>
                                                    {pay.paymentStatus || 'Paid'}
                                                </span>
                                            </td>
                                            <td>
                                                <strong>{formatAmount(pay.totalAmount, pay.currencyDetails)}</strong>
                                                {Number(pay.taxAmount || 0) > 0 && (
                                                    <div className="cell-subtext">
                                                        {formatAmount(pay.baseAmount, pay.currencyDetails)} + {formatAmount(pay.taxAmount, pay.currencyDetails)} {translations.tax}
                                                    </div>
                                                )}
                                            </td>
                                            <td>{pay.paidAt || '-'}</td>
                                        </tr>
                                    );
                                })
                            ) : (
                                rows.map((p) => {
                                    const isAuto = p.planType === 'auto_tier';
                                    const netVal = Number(p.netValue || 0);
                                    return (
                                        <tr key={p.planid}>
                                            <td className="cell-primary-text">{p.planname}</td>
                                            <td>
                                                <span className={`plan-type-badge ${isAuto ? 'type-auto' : 'type-paid'}`}>
                                                    {isAuto
                                                        ? (translations.autotiermembership)
                                                        : (translations.paidmembership)}
                                                </span>
                                            </td>
                                            <td>
                                                {isAuto
                                                    ? (translations.free)
                                                    : formatAmount(p.price || 0, p.currencyDetails)}
                                            </td>
                                            <td>{p.activeMembers || 0}</td>
                                            <td>{p.newEnrollments || 0}</td>
                                            <td><strong>{formatAmount(p.subscriptionRevenue, p.currencyDetails)}</strong></td>
                                            <td>{p.memberOrders || 0}</td>
                                            <td>{formatAmount(p.memberOrderRevenue || 0, p.currencyDetails)}</td>
                                            <td className="discount-amount-cell">- {formatAmount(p.totalSavingsGiven, p.currencyDetails)}</td>
                                            <td className={netVal >= 0 ? 'positive-roi-cell' : 'negative-roi-cell'}>
                                                {formatAmount(netVal, p.currencyDetails)}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(page) => setCurrentPage(page)}
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={pageSize}
                onPageSizeChange={(newSize) => {
                    setPageSize(newSize);
                    setCurrentPage(1);
                }}
                totalRecords={totalRecords}
            />
        </div>
    );
};

export default GetMembershipReport;