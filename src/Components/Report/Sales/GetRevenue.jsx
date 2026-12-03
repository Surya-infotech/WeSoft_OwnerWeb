import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import ShoppingBagIcon from '@mui/icons-material/ShoppingBag';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import Tooltip from '@mui/material/Tooltip';
import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from "react-router-dom";
import useDebounce from '../../../Hooks/useDebounce';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import '../../../Scss/Report/Revenue/getrevenue.scss';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';

const GetRevenue = ({
    searchValue,
    selectedFiscalYear,
    selectedBranch,
    dateFilter: externalDateFilter,
}) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState("");
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [revenueData, setRevenueData] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [serverSummary, setServerSummary] = useState(null);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [loading, setLoading] = useState(true);

    const debouncedSearch = useDebounce(searchValue, 300);

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter, debouncedSearch]);

    const kpiSummary = useMemo(() => {
        if (serverSummary) return serverSummary;
        let totalRevenue = 0;
        let totalTax = 0;
        let totalCouponDiscount = 0;
        let totalMembershipDiscount = 0;
        revenueData.forEach((order) => {
            totalRevenue += Number(order.totalprice) || 0;
            totalTax += Number(order.totaltax) || 0;
            totalCouponDiscount += Number(order.couponDiscount ?? order.discountAmount ?? order.coupon?.discountamount ?? 0);
            totalMembershipDiscount += Number(order.membershipDiscount ?? order.membershipDiscountAmount ?? 0);
        });
        const totalDiscount = totalCouponDiscount + totalMembershipDiscount;
        const totalOrders = revenueData.length;
        const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
        return {
            totalRevenue,
            totalTax,
            totalCouponDiscount,
            totalMembershipDiscount,
            totalDiscount,
            totalOrders,
            avgOrderValue,
        };
    }, [revenueData, serverSummary]);

    const formatAmount = (val) => formatCurrencyFromDetails(val, revenueData[0] || currencyDetails || {}, reportTableCurrencyOptions);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        const fetchRevenueData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setRevenueData([]);
                setTotalRecords(0);
                setTotalPages(1);
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetRevenueData/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams({
                    page: String(currentPage),
                    limit: String(pageSize),
                });
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    const sortBy = sortColumn === 'orderDateFormatted' ? 'createdAt' : sortColumn;
                    params.append('sortBy', sortBy);
                    params.append('order', sortDirection);
                }
                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
                url += `?${params.toString()}`;

                const response = await fetch(url, {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;
                if (response.ok) {
                    const curDetails = result.currencyDetails || {};
                    setCurrencyDetails(curDetails);
                    if (result.summary) setServerSummary(result.summary);
                    const orders = Array.isArray(result.orders) ? result.orders : [];
                    setRevenueData(orders.map((order) => ({ ...curDetails, ...order })));
                    if (typeof result.totalRecords === 'number') {
                        setTotalRecords(result.totalRecords);
                        setTotalPages(result.totalPages || 1);
                    } else {
                        setTotalRecords(orders.length);
                        setTotalPages(Math.ceil(orders.length / pageSize) || 1);
                    }
                }
                else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[result.message] || result.message);
                    setShowWarning(true);
                }
            } catch (error) {
                console.log("Error fetching revenue data:", error);
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchRevenueData();
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, translations]);

    const sortOrders = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const visibleOrders = revenueData;

    const handleOrderClick = (id) => navigate(`/Home/OrderDetail/${id}`);

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="kpi-summary-cards">
            <div className="kpi-card revenue">
                <div className="kpi-info">
                    <span className="kpi-title">{translations.totalrevenue}</span>
                    <span className="kpi-value">{formatAmount(kpiSummary.totalRevenue)}</span>
                </div>
                <div className="kpi-icon-box">
                    <AttachMoneyIcon />
                </div>
            </div>
            <div className="kpi-card">
                <div className="kpi-info">
                    <span className="kpi-title">{translations.totalorders}</span>
                    <span className="kpi-value">{kpiSummary.totalOrders}</span>
                </div>
                <div className="kpi-icon-box">
                    <ShoppingBagIcon />
                </div>
            </div>
            <div className="kpi-card">
                <div className="kpi-info">
                    <span className="kpi-title">{translations.discount }</span>
                    <span className="kpi-value">{formatAmount(kpiSummary.totalDiscount || 0)}</span>
                    {(Number(kpiSummary.totalMembershipDiscount || 0) > 0 || Number(kpiSummary.totalCouponDiscount || 0) > 0) && (
                        <span style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                            {(translations.membershipdiscount )} {formatAmount(kpiSummary.totalMembershipDiscount || 0)} · {(translations.coupon )} {formatAmount(kpiSummary.totalCouponDiscount || 0)}
                        </span>
                    )}
                </div>
                <div className="kpi-icon-box">
                    <ReceiptLongIcon />
                </div>
            </div>
            <div className="kpi-card">
                <div className="kpi-info">
                    <span className="kpi-title">{translations.totaltax}</span>
                    <span className="kpi-value">{formatAmount(kpiSummary.totalTax)}</span>
                </div>
                <div className="kpi-icon-box">
                    <ReceiptLongIcon />
                </div>
            </div>
            <div className="kpi-card positive">
                <div className="kpi-info">
                    <span className="kpi-title">{translations.avgordervalue}</span>
                    <span className="kpi-value">{formatAmount(kpiSummary.avgOrderValue)}</span>
                </div>
                <div className="kpi-icon-box">
                    <TrendingUpIcon />
                </div>
            </div>
        </div>

        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={9} rows={8} />
            ) : (
                <table className="revenuetable">
                    <thead>
                        <tr>
                            <th onClick={() => sortOrders('orderno')}>{translations.orderno} {renderSortIcon('orderno')}</th>
                            <th onClick={() => sortOrders('orderDateFormatted')}>{translations.orderdate} {renderSortIcon('orderDateFormatted')}</th>
                            <th onClick={() => sortOrders('customername')}>{translations.Customer} {renderSortIcon('customername')}</th>
                            <th onClick={() => sortOrders('subtotalprice')}>{translations.orderamount} {renderSortIcon('subtotalprice')}</th>
                            <th onClick={() => sortOrders('membershipDiscountAmount')}>{translations.membershipdiscount } {renderSortIcon('membershipDiscountAmount')}</th>
                            <th onClick={() => sortOrders('discountAmount')}>{translations.coupondiscount || translations.discount} {renderSortIcon('discountAmount')}</th>
                            <th>{translations.charges }</th>
                            <th onClick={() => sortOrders('totaltax')}>{translations.tax} {renderSortIcon('totaltax')}</th>
                            <th onClick={() => sortOrders('totalprice')}>{translations.totalamount} {renderSortIcon('totalprice')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleOrders.length > 0 ? (
                            visibleOrders.map((order, index) => {
                                const memDisc = Number(order.membershipDiscount ?? order.membershipDiscountAmount ?? 0) || 0;
                                const allowSave = Number(order.membership?.allowanceSavings || 0) || 0;
                                const planSave = Number(order.membership?.discountamount || 0) || 0;
                                const cpDisc = Number(order.couponDiscount ?? order.discountAmount ?? order.coupon?.discountamount ?? 0) || 0;
                                const chargesVal = Number(order.chargesTotal || 0) || 0;
                                const roVal = Number(order.roundoffAmount || 0) || 0;
                                const netSub = order.netSubtotal != null
                                    ? Number(order.netSubtotal)
                                    : Math.max(0, (Number(order.subtotalprice) || 0) - memDisc - cpDisc);

                                return (
                                    <tr key={index}>
                                        <td onClick={() => handleOrderClick(order._id)} className="tdclick">
                                            <Tooltip title={translations.vieworderdetails} arrow>
                                                <span>#{order.orderno}</span>
                                            </Tooltip>
                                        </td>
                                        <td>{order.orderDateFormatted}</td>
                                        <td>{order.customername || '-'}</td>
                                        <td>
                                            <div>{formatCurrencyFromDetails(order.subtotalprice, order, reportTableCurrencyOptions)}</div>
                                            {(memDisc > 0 || cpDisc > 0) && (
                                                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                                                    {translations.netsubtotal }: {formatCurrencyFromDetails(netSub, order, reportTableCurrencyOptions)}
                                                </div>
                                            )}
                                        </td>
                                        <td>
                                            {memDisc > 0 || order.membership?.memberCode ? (
                                                <div>
                                                    <span style={{ color: '#0d9488', fontWeight: 600 }}>
                                                        {memDisc > 0
                                                            ? `- ${formatCurrencyFromDetails(memDisc, order, reportTableCurrencyOptions)}`
                                                            : (translations.freedelivery )}
                                                    </span>
                                                    {(order.membership?.memberCode || (allowSave > 0 && planSave > 0)) && (
                                                        <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                                            {order.membership?.memberCode || ''}
                                                            {allowSave > 0 && planSave > 0
                                                                ? `${order.membership?.memberCode ? ' · ' : ''}${formatCurrencyFromDetails(allowSave, order, reportTableCurrencyOptions)} + ${formatCurrencyFromDetails(planSave, order, reportTableCurrencyOptions)}`
                                                                : ''}
                                                        </div>
                                                    )}
                                                </div>
                                            ) : '-'}
                                        </td>
                                        <td>
                                            {cpDisc > 0 ? (
                                                <div>
                                                    <span style={{ color: '#059669', fontWeight: 600 }}>
                                                        - {formatCurrencyFromDetails(cpDisc, order, reportTableCurrencyOptions)}
                                                    </span>
                                                    {order.coupon?.couponcode && (
                                                        <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                                            {order.coupon.couponcode}
                                                        </div>
                                                    )}
                                                </div>
                                            ) : '-'}
                                        </td>
                                        <td>
                                            {chargesVal > 0 || roVal !== 0 ? (
                                                <div>
                                                    <div>{formatCurrencyFromDetails(chargesVal, order, reportTableCurrencyOptions)}</div>
                                                    {roVal !== 0 && (
                                                        <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                                            {translations.roundoff }: {roVal > 0 ? '+' : '-'}{formatCurrencyFromDetails(Math.abs(roVal), order, reportTableCurrencyOptions)}
                                                        </div>
                                                    )}
                                                </div>
                                            ) : '-'}
                                        </td>
                                        <td>{formatCurrencyFromDetails(order.totaltax, order, reportTableCurrencyOptions)}</td>
                                        <td><strong>{formatCurrencyFromDetails(order.totalprice, order, reportTableCurrencyOptions)}</strong></td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td colSpan="9">{translations.norecordsfound}</td>
                            </tr>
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
            onPageSizeChange={(size) => setPageSize(size)}
            totalRecords={totalRecords}
        />
    </>);
};

export default GetRevenue;