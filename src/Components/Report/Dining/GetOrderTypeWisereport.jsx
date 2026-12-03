import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import ShoppingBagIcon from '@mui/icons-material/ShoppingBag';
import FastfoodIcon from '@mui/icons-material/Fastfood';
import DeliveryDiningIcon from '@mui/icons-material/DeliveryDining';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDebounce from '../../../Hooks/useDebounce';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/Report/OrderTypeReport/getordertypewisereport.scss';

const GetOrderTypeWisereport = ({ searchValue, selectedFiscalYear, selectedBranch, dateFilter: externalDateFilter }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [rows, setRows] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };
    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('totalAmount');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter.fromDate, dateFilter.toDate, selectedFiscalYear, selectedBranch, debouncedSearch]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setRows([]);
                setTotalRecords(0);
                setTotalPages(1);
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetOrderTypeWiseReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams();
                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
                params.append('page', String(currentPage));
                params.append('limit', String(pageSize));
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                url += `?${params.toString()}`;

                const response = await fetch(url, {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    const curDetails = result?.currencyDetails || {};
                    setCurrencyDetails(curDetails);
                    const summary = (result?.orderTypeSummary || []).map((item) => ({
                        ...curDetails,
                        ...item,
                        itemsSold: item.totalItemsSold ?? item.itemsSold ?? 0,
                        totalSubtotal: item.totalSubtotalAmount ?? item.totalSubtotal ?? 0,
                        avgOrderValue: item.averageOrderValue ?? item.avgOrderValue ?? 0,
                    }));

                    setRows(summary);
                    setTotalRecords(result.totalRecords !== undefined ? result.totalRecords : summary.length);
                    setTotalPages(result.totalPages !== undefined ? result.totalPages : Math.ceil((result.totalRecords || summary.length) / pageSize) || 1);
                } else {
                    const errorMessages = {
                        'Owner not found': translations.ownernotfound,
                        'Server error': translations.servererror,
                    };
                    setWarningMessage(errorMessages[result.message] || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter.fromDate, dateFilter.toDate, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection]);

    const sortData = (column) => {
        const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const kpiSummary = useMemo(() => {
        let totalRevenue = 0;
        let totalOrders = 0;
        let totalItems = 0;
        let topType = { name: '-', amount: 0 };
        const currDetails = rows[0] || currencyDetails || {};

        rows.forEach((row) => {
            const rev = Number(row.totalAmount) || 0;
            const ord = Number(row.totalOrders) || 0;
            const items = Number(row.itemsSold) || 0;
            totalRevenue += rev;
            totalOrders += ord;
            totalItems += items;
            if (rev > topType.amount) {
                topType = { name: row.ordertype, amount: rev };
            }
        });

        return {
            totalRevenue,
            totalOrders,
            totalItems,
            topTypeName: topType.name,
            currencyDetails: currDetails,
        };
    }, [rows, currencyDetails]);

    const getOrderTypeBadgeClass = (type) => {
        const lower = String(type || '').toLowerCase().replace(/\s+/g, '-');
        return `order-type-badge ${lower}`;
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            
            {!loading && (
                <div className="kpi-summary-cards">
                    <div className="kpi-card revenue">
                        <div className="kpi-info">
                            <div className="kpi-title">{translations.totalrevenue}</div>
                            <div className="kpi-value revenue">
                                {formatCurrencyFromDetails(kpiSummary.totalRevenue, kpiSummary.currencyDetails, reportTableCurrencyOptions)}
                            </div>
                        </div>
                        <div className="kpi-icon-box">
                            <AttachMoneyIcon />
                        </div>
                    </div>
                    <div className="kpi-card">
                        <div className="kpi-info">
                            <div className="kpi-title">{translations.totalorders}</div>
                            <div className="kpi-value highlight">{kpiSummary.totalOrders.toLocaleString()}</div>
                        </div>
                        <div className="kpi-icon-box">
                            <ShoppingBagIcon />
                        </div>
                    </div>
                    <div className="kpi-card">
                        <div className="kpi-info">
                            <div className="kpi-title">{translations.itemsold}</div>
                            <div className="kpi-value info">{kpiSummary.totalItems.toLocaleString()}</div>
                        </div>
                        <div className="kpi-icon-box">
                            <FastfoodIcon />
                        </div>
                    </div>
                    <div className="kpi-card">
                        <div className="kpi-info">
                            <div className="kpi-title">{translations.topordertype}</div>
                            <div className="kpi-value primary">{kpiSummary.topTypeName}</div>
                        </div>
                        <div className="kpi-icon-box">
                            <DeliveryDiningIcon />
                        </div>
                    </div>
                </div>
            )}

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={9} rows={8} />
            ) : (
                    <table className="ordertypereporttable">
                        <thead>
                            <tr>
                                <th onClick={() => sortData('ordertype')}>
                                    {translations.ordertype} {renderSortIcon('ordertype')}
                                </th>
                                <th onClick={() => sortData('totalOrders')} className="text-end">
                                    {translations.totalorders} {renderSortIcon('totalOrders')}
                                </th>
                                <th onClick={() => sortData('itemsSold')} className="text-end">
                                    {translations.itemsold} {renderSortIcon('itemsSold')}
                                </th>
                                <th onClick={() => sortData('totalSubtotal')} className="text-end">
                                    {translations.orderamount} {renderSortIcon('totalSubtotal')}
                                </th>
                                <th onClick={() => sortData('totalDiscount')} className="text-end">
                                    {translations.discount } {renderSortIcon('totalDiscount')}
                                </th>
                                <th onClick={() => sortData('totalTax')} className="text-end">
                                    {translations.totaltax} {renderSortIcon('totalTax')}
                                </th>
                                <th onClick={() => sortData('totalAmount')} className="text-end">
                                    {translations.totalamount} {renderSortIcon('totalAmount')}
                                </th>
                                <th onClick={() => sortData('avgOrderValue')} className="text-end">
                                    {translations.avgordervalue || translations.averageordervalue} {renderSortIcon('avgOrderValue')}
                                </th>
                                <th onClick={() => sortData('percentage')} className="text-end">
                                    {translations.revenuepercentage} {renderSortIcon('percentage')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.length > 0 ? (
                                rows.map((row, index) => (
                                    <tr key={`${row.ordertype}-${index}`}>
                                        <td>
                                            <span className={getOrderTypeBadgeClass(row.ordertype)}>
                                                {row.ordertype}
                                            </span>
                                        </td>
                                        <td className="text-end">{row.totalOrders}</td>
                                        <td className="text-end">{row.itemsSold}</td>
                                        <td className="text-end">
                                            {formatCurrencyFromDetails(row.totalSubtotal, row, reportTableCurrencyOptions)}
                                        </td>
                                        <td className="text-end">
                                            <div>{formatCurrencyFromDetails(row.totalDiscount || 0, row, reportTableCurrencyOptions)}</div>
                                            {(Number(row.totalMembershipDiscount || 0) > 0 || Number(row.totalCouponDiscount || 0) > 0) && (
                                                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                                    {(translations.membershipdiscount )} {formatCurrencyFromDetails(row.totalMembershipDiscount || 0, row, reportTableCurrencyOptions)} · {(translations.coupon )} {formatCurrencyFromDetails(row.totalCouponDiscount || 0, row, reportTableCurrencyOptions)}
                                                </div>
                                            )}
                                        </td>
                                        <td className="text-end">
                                            {formatCurrencyFromDetails(row.totalTax, row, reportTableCurrencyOptions)}
                                        </td>
                                        <td className="text-end font-semibold">
                                            {formatCurrencyFromDetails(row.totalAmount, row, reportTableCurrencyOptions)}
                                        </td>
                                        <td className="text-end">
                                            {formatCurrencyFromDetails(row.avgOrderValue, row, reportTableCurrencyOptions)}
                                        </td>
                                        <td className="text-end">{row.percentage}%</td>
                                    </tr>
                                ))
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
                onPageSizeChange={(size) => {
                    setPageSize(size);
                    setCurrentPage(1);
                }}
                totalRecords={totalRecords}
            />
        </>
    );
};

export default GetOrderTypeWisereport;
