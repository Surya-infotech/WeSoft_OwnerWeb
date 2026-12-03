import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import PercentIcon from '@mui/icons-material/Percent';
import { useEffect, useState } from 'react';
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
import '../../../Scss/Report/ProfitAndLossReport/getprofitandlossreport.scss';

const GetProfitAndLossreport = ({ searchValue, selectedFiscalYear, selectedBranch }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [currencyDetails, setCurrencyDetails] = useState({});
    const [summary, setSummary] = useState({
        totalOperatingRevenue: 0,
        totalExpenses: 0,
        netProfit: 0,
        profitMargin: 0,
    });
    const [monthlyRows, setMonthlyRows] = useState([]);

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('key');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    const debouncedSearch = useDebounce(searchValue, 300);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedFiscalYear, selectedBranch, debouncedSearch]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setMonthlyRows([]);
                setSummary({
                    totalOperatingRevenue: 0,
                    totalExpenses: 0,
                    netProfit: 0,
                    profitMargin: 0,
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
                });
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                const response = await fetch(
                    `${adminPanelBackendPath}/Owner/Report/GetProfitAndLossReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`,
                    {
                        method: 'GET',
                        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                    }
                );

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    const curDetails = result?.currencyDetails || {};
                    setCurrencyDetails(curDetails);
                    setSummary(result?.summary || {
                        totalOperatingRevenue: 0,
                        totalExpenses: 0,
                        netProfit: 0,
                        profitMargin: 0,
                    });
                    const summaryData = (result?.monthlySummary || []).map((item) => ({
                        ...curDetails,
                        ...item,
                    }));
                    setMonthlyRows(summaryData);
                    if (typeof result.totalRecords === 'number') {
                        setTotalRecords(result.totalRecords);
                        setTotalPages(result.totalPages || 1);
                    } else {
                        setTotalRecords(summaryData.length);
                        setTotalPages(Math.ceil(summaryData.length / pageSize) || 1);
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
                console.log('Error fetching profit and loss report data:', error);
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, translations]);

    const formatAmount = (val) => formatCurrencyFromDetails(val || 0, monthlyRows[0] || currencyDetails || {}, reportTableCurrencyOptions);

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

    const visibleRows = monthlyRows;

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* KPI Cards */}
            <div className="pnl-kpi-grid">
                <div className="kpi-card revenue">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.operatingrevenue}</span>
                        <span className="kpi-value">{formatAmount(summary.totalOperatingRevenue)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>
                <div className="kpi-card expenses">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totaloperatingexpenses}</span>
                        <span className="kpi-value">{formatAmount(summary.totalExpenses)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingDownIcon />
                    </div>
                </div>
                <div className={`kpi-card ${summary.netProfit >= 0 ? 'positive' : 'negative'}`}>
                    <div className="kpi-info">
                        <span className="kpi-title">{summary.netProfit >= 0 ? translations.netprofit : translations.netloss}</span>
                        <span className="kpi-value">{formatAmount(summary.netProfit)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <AccountBalanceWalletIcon />
                    </div>
                </div>
                <div className={`kpi-card ${summary.profitMargin >= 0 ? 'positive' : 'negative'}`}>
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.profitmargin}</span>
                        <span className="kpi-value">{summary.profitMargin}%</span>
                    </div>
                    <div className="kpi-icon-box">
                        <PercentIcon />
                    </div>
                </div>
            </div>

            {/* Monthly Trend Table */}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={6} rows={8} />
            ) : (
                    <table className="profitandlosstable">
                        <thead>
                            <tr>
                                <th onClick={() => sortData('month')}>
                                    {translations.date} {renderSortIcon('month')}
                                </th>
                                <th onClick={() => sortData('totalRevenue')}>
                                    {translations.operatingrevenue} {renderSortIcon('totalRevenue')}
                                </th>
                                <th onClick={() => sortData('totalDiscount')}>
                                    {translations.discount } {renderSortIcon('totalDiscount')}
                                </th>
                                <th onClick={() => sortData('expenses')}>
                                    {translations.totaloperatingexpenses} {renderSortIcon('expenses')}
                                </th>
                                <th onClick={() => sortData('netProfit')}>
                                    {translations.netprofit} {renderSortIcon('netProfit')}
                                </th>
                                <th onClick={() => sortData('margin')}>
                                    {translations.profitmargin} {renderSortIcon('margin')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleRows.length > 0 ? (
                                visibleRows.map((r, i) => (
                                    <tr key={r.key || i}>
                                        <td>{r.month}</td>
                                        <td>{formatAmount(r.totalRevenue)}</td>
                                        <td>
                                            <div>{formatAmount(r.totalDiscount || 0)}</div>
                                            {(Number(r.membershipDiscount || 0) > 0 || Number(r.couponDiscount || 0) > 0) && (
                                                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                                    {(translations.membershipdiscount )} {formatAmount(r.membershipDiscount || 0)} · {(translations.coupon )} {formatAmount(r.couponDiscount || 0)}
                                                </div>
                                            )}
                                        </td>
                                        <td>{formatAmount(r.expenses)}</td>
                                        <td className={`font-semibold ${r.netProfit >= 0 ? 'text-success-color' : 'text-danger-color'}`}>
                                            {formatAmount(r.netProfit)}
                                        </td>
                                        <td>
                                            <span className={`badge-status ${r.margin >= 0 ? 'positive' : 'negative'}`}>
                                                {r.margin}%
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={6}>{translations.noplrecordsfound}</td>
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

export default GetProfitAndLossreport;