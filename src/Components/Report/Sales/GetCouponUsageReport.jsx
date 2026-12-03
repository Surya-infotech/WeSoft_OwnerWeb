import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { Tooltip } from '@mui/material';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import useDebounce from '../../../Hooks/useDebounce';

const GetCouponUsageReport = ({
    searchValue,
    selectedFiscalYear,
    selectedBranch,
    dateFilter: externalDateFilter,
    selectedCouponId = 'all',
    onAvailableCouponsChange,
}) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const debouncedSearch = useDebounce(searchValue, 350);

    const [orders, setOrders] = useState([]);
    const [kpis, setKpis] = useState({
        totalRedemptions: 0,
        totalDiscountGiven: 0,
        averageDiscount: 0,
        totalOrderRevenue: 0,
        uniqueCouponsUsed: 0,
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
    }, [debouncedSearch, dateFilter, selectedBranch, selectedFiscalYear, selectedCouponId]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchReportData = async () => {
            if (!selectedBranch || !selectedFiscalYear) {
                setOrders([]);
                setKpis({
                    totalRedemptions: 0,
                    totalDiscountGiven: 0,
                    averageDiscount: 0,
                    totalOrderRevenue: 0,
                    uniqueCouponsUsed: 0,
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
                });

                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
                if (selectedCouponId && selectedCouponId !== 'all') {
                    params.append('couponId', selectedCouponId);
                }
                if (debouncedSearch && debouncedSearch.trim()) {
                    params.append('search', debouncedSearch.trim());
                }

                const url = `${adminPanelBackendPath}/Owner/Report/GetCouponUsageReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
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
                    setOrders(Array.isArray(result.orders) ? result.orders : []);
                    setKpis(
                        result.kpis ||
                        result.summary || {
                            totalRedemptions: 0,
                            totalDiscountGiven: 0,
                            averageDiscount: 0,
                            totalOrderRevenue: 0,
                            uniqueCouponsUsed: 0,
                        }
                    );
                    setCurrencyDetails(result.currencyDetails || {});
                    setTotalRecords(result.totalRecords || 0);
                    setTotalPages(result.totalPages || 1);
                    if (typeof onAvailableCouponsChange === 'function' && Array.isArray(result.availableCoupons)) {
                        onAvailableCouponsChange(result.availableCoupons);
                    }
                } else {
                    setOrders([]);
                    setTotalRecords(0);
                    setTotalPages(1);
                    if (response.status === 403 && result?.code === 'MODULE_LOCKED') {
                        setWarningMessage(translations.couponmodulelockeddesc || result.message);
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
        selectedCouponId,
        debouncedSearch,
        currentPage,
        pageSize,
        sortBy,
        sortDirection,
        onAvailableCouponsChange,
        translations.servererror,
        translations.couponmodulelockeddesc,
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

    const formatAmount = (amount) =>
        formatCurrencyFromDetails(amount || 0, currencyDetails, reportTableCurrencyOptions);

    return (
        <div>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            <div className="kpi-summary-cards">
                <div className="kpi-card highlight">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalredemptions}</span>
                        <span className="kpi-value">{kpis.totalRedemptions || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <LocalOfferIcon />
                    </div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totaldiscountgiven}</span>
                        <span className="kpi-value">{formatAmount(kpis.totalDiscountGiven || 0)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <ReceiptLongIcon />
                    </div>
                </div>

                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.averagediscount}</span>
                        <span className="kpi-value">{formatAmount(kpis.averageDiscount || 0)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>

                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalrevenue}</span>
                        <span className="kpi-value">{formatAmount(kpis.totalOrderRevenue || 0)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <MonetizationOnIcon />
                    </div>
                </div>
            </div>

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton rows={6} columns={8} />
                ) : (
                    <table className="couponusagereporttable">
                        <thead>
                            <tr>
                                <th onClick={() => handleSort('orderno')}>
                                    {translations.orderno} {renderSortIcon('orderno')}
                                </th>
                                <th onClick={() => handleSort('couponcode')}>
                                    {translations.couponcode} {renderSortIcon('couponcode')}
                                </th>
                                <th onClick={() => handleSort('customername')}>
                                    {translations.customer} {renderSortIcon('customername')}
                                </th>
                                <th onClick={() => handleSort('ordertype')}>
                                    {translations.ordertype} {renderSortIcon('ordertype')}
                                </th>
                                <th onClick={() => handleSort('subtotalprice')}>
                                    {translations.subtotal} {renderSortIcon('subtotalprice')}
                                </th>
                                <th>
                                    {translations.membershipdiscount }
                                </th>
                                <th onClick={() => handleSort('discountAmount')}>
                                    {translations.discount} {renderSortIcon('discountAmount')}
                                </th>
                                <th onClick={() => handleSort('totalprice')}>
                                    {translations.totalamount} {renderSortIcon('totalprice')}
                                </th>
                                <th onClick={() => handleSort('rawDate')}>
                                    {translations.datetime} {renderSortIcon('rawDate')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.length === 0 ? (
                                <tr>
                                    <td colSpan="9" style={{ textAlign: 'center', padding: '24px' }}>
                                        {translations.norecordsfound}
                                    </td>
                                </tr>
                            ) : (
                                orders.map((ord) => (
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
                                        <td>
                                            <span className="coupon-code-pill">
                                                {ord.couponcode || ord.coupon?.couponcode || '-'}
                                            </span>
                                        </td>
                                        <td>{ord.customername || '-'}</td>
                                        <td>{ord.ordertype || '-'}</td>
                                        <td>
                                            <div>{formatAmount(ord.subtotalprice)}</div>
                                            {Number(ord.membershipDiscountAmount || 0) > 0 && (
                                                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                                    {translations.aftermembership }: {formatAmount(ord.afterMembershipSubtotal ?? Math.max(0, (Number(ord.subtotalprice) || 0) - Number(ord.membershipDiscountAmount || 0)))}
                                                </div>
                                            )}
                                        </td>
                                        <td>
                                            {Number(ord.membershipDiscountAmount || 0) > 0 ? (
                                                <div>
                                                    <span style={{ color: '#0d9488', fontWeight: 600 }}>
                                                        - {formatAmount(ord.membershipDiscountAmount)}
                                                    </span>
                                                    {ord.membership?.memberCode && (
                                                        <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                                            {ord.membership.memberCode}
                                                        </div>
                                                    )}
                                                </div>
                                            ) : '-'}
                                        </td>
                                        <td className="discount-amount-cell">
                                            - {formatAmount(ord.discountAmount ?? ord.coupon?.discountamount ?? 0)}
                                        </td>
                                        <td>
                                            <strong>{formatAmount(ord.totalprice)}</strong>
                                        </td>
                                        <td>{ord.orderdate || ord.createdAt || '-'}</td>
                                    </tr>
                                ))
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

export default GetCouponUsageReport;