import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import ReceiptIcon from '@mui/icons-material/Receipt';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import { useEffect, useState, useMemo } from 'react';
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
import '../../../Scss/Report/PaymentModeReport/getpaymentmodereport.scss';

const GetPaymentModereport = ({ searchValue, selectedFiscalYear, selectedBranch, dateFilter: externalDateFilter }) => {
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
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('totalAmount');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    const debouncedSearch = useDebounce(searchValue, 300);

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter, debouncedSearch]);

    const kpiSummary = useMemo(() => {
        let totalCollected = 0;
        let totalOrders = 0;
        let topMethod = '-';
        let maxAmt = -1;
        const activeRows = rows.filter((r) => Number(r.totalOrders || 0) > 0);
        rows.forEach((r) => {
            const amt = Number(r.totalAmount || r.totalGrandTotal || 0);
            const ords = Number(r.totalOrders || 0);
            totalCollected += amt;
            totalOrders += ords;
            if (amt > maxAmt && ords > 0) {
                maxAmt = amt;
                topMethod = r.paymentmethod || '-';
            }
        });
        return {
            totalCollected,
            totalOrders,
            topMethod,
            totalMethods: activeRows.length > 0 ? activeRows.length : rows.length,
        };
    }, [rows]);

    const formatAmount = (val) => formatCurrencyFromDetails(val, rows[0] || currencyDetails || {}, reportTableCurrencyOptions);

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
                let url = `${adminPanelBackendPath}/Owner/Report/GetPaymentModeReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams({
                    page: String(currentPage),
                    limit: String(pageSize),
                });
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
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
                    const summary = (result?.paymentModeSummary || []).map((item) => ({
                        ...curDetails,
                        ...item,
                        totalSubtotal: item.totalSubtotalAmount ?? item.totalSubtotal ?? 0,
                    }));

                    setRows(summary);
                    if (typeof result.totalRecords === 'number') {
                        setTotalRecords(result.totalRecords);
                        setTotalPages(result.totalPages || 1);
                    } else {
                        setTotalRecords(summary.length);
                        setTotalPages(Math.ceil(summary.length / pageSize) || 1);
                    }
                } else {
                    const errorMessages = {
                        'Owner not found': translations.ownernotfound,
                        'Server error': translations.servererror,
                    };
                    setWarningMessage(errorMessages[result.message] || result.message);
                    setShowWarning(true);
                }
            } catch (error) {
                console.log('Error fetching payment mode report data:', error);
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, translations]);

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

    const visible = rows;

    const getTranslatedMethod = (method) => {
        if (!method || method === '-') return '-';
        const key = String(method).trim().toLowerCase().replace(/[\s_-]+/g, '');
        if (key === 'cash') return translations.cash;
        if (key === 'online') return translations.online;
        if (key === 'card') return translations.card;
        if (key === 'banktransfer') return translations.banktransfer;
        if (key === 'upi') return translations.upi;
        return method;
    };

    const getMethodClass = (method) => {
        return String(method || '')
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-');
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            
            <div className="kpi-summary-cards">
                <div className="kpi-card revenue">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalrevenue}</span>
                        <span className="kpi-value">{formatAmount(kpiSummary.totalCollected)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <AttachMoneyIcon />
                    </div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totaltransactions}</span>
                        <span className="kpi-value">{kpiSummary.totalOrders}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <ReceiptIcon />
                    </div>
                </div>
                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.toppaymentmethod}</span>
                        <span className="kpi-value">{getTranslatedMethod(kpiSummary.topMethod)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CreditCardIcon />
                    </div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.paymentmethodbreakdown}</span>
                        <span className="kpi-value">{kpiSummary.totalMethods}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <AccountBalanceWalletIcon />
                    </div>
                </div>
            </div>

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={8} rows={8} />
            ) : (
                    <table className="paymentmodereporttable">
                        <thead>
                            <tr>
                                <th onClick={() => sortData('paymentmethod')}>
                                    {translations.paymentmethod} {renderSortIcon('paymentmethod')}
                                </th>
                                <th onClick={() => sortData('totalOrders')} className="text-end">
                                    {translations.totalorders} {renderSortIcon('totalOrders')}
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
                                <th onClick={() => sortData('totalExpense')} className="text-end">
                                    {translations.totalexpense} {renderSortIcon('totalExpense')}
                                </th>
                                <th onClick={() => sortData('netAmount')} className="text-end">
                                    {translations.netbalance} {renderSortIcon('netAmount')}
                                </th>
                                <th onClick={() => sortData('percentage')} className="text-end">
                                    {translations.revenuepercentage} {renderSortIcon('percentage')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {visible.length > 0 ? (
                                visible.map((row, index) => (
                                    <tr key={`${row.paymentmethod}-${index}`}>
                                        <td>
                                            <span className={`payment-method-badge ${getMethodClass(row.paymentmethod)}`}>
                                                {getTranslatedMethod(row.paymentmethod)}
                                            </span>
                                        </td>
                                        <td className="text-end">{row.totalOrders}</td>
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
                                        <td className="text-end font-semibold text-success-color">
                                            {formatCurrencyFromDetails(row.totalAmount, row, reportTableCurrencyOptions)}
                                        </td>
                                        <td className="text-end font-semibold text-danger-color">
                                            {formatCurrencyFromDetails(row.totalExpense || 0, row, reportTableCurrencyOptions)}
                                        </td>
                                        <td className={`text-end font-bold ${(row.netAmount ?? row.totalAmount) >= 0 ? 'text-success-color' : 'text-danger-color'}`}>
                                            {formatCurrencyFromDetails(row.netAmount ?? row.totalAmount, row, reportTableCurrencyOptions)}
                                        </td>
                                        <td className="text-end">{row.percentage}%</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="8">{translations.norecordsfound}</td>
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

export default GetPaymentModereport;