import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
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
import '../../../Scss/Report/ExpenseAndIncomeReport/getexpenseandincomereport.scss';

const GetExpenseAndIncomereport = ({ searchValue, selectedFiscalYear, selectedBranch }) => {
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
        totalIncome: 0,
        totalExpense: 0,
        netBalance: 0,
        posIncome: 0,
        otherIncome: 0,
        totalTransactions: 0,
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
                    totalIncome: 0,
                    totalExpense: 0,
                    netBalance: 0,
                    posIncome: 0,
                    otherIncome: 0,
                    totalTransactions: 0,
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
                    `${adminPanelBackendPath}/Owner/Report/GetExpenseAndIncomeReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`,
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
                        totalIncome: 0,
                        totalExpense: 0,
                        netBalance: 0,
                        posIncome: 0,
                        otherIncome: 0,
                        totalTransactions: 0,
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
                console.log('Error fetching expense and income report data:', error);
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
            <div className="ei-kpi-grid">
                <div className="kpi-card income">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalincome}</span>
                        <span className="kpi-value">{formatAmount(summary.totalIncome)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>
                <div className="kpi-card expenses">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalexpense}</span>
                        <span className="kpi-value">{formatAmount(summary.totalExpense)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingDownIcon />
                    </div>
                </div>
                <div className={`kpi-card ${summary.netBalance >= 0 ? 'positive' : 'negative'}`}>
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.netbalance}</span>
                        <span className="kpi-value">{formatAmount(summary.netBalance)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <AccountBalanceWalletIcon />
                    </div>
                </div>
            </div>

            {/* Monthly Trend Table */}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={4} rows={8} />
            ) : (
                    <table className="expenseandincometable">
                        <thead>
                            <tr>
                                <th onClick={() => sortData('month')}>
                                    {translations.date} {renderSortIcon('month')}
                                </th>
                                <th onClick={() => sortData('totalIncome')}>
                                    {translations.totalincome} {renderSortIcon('totalIncome')}
                                </th>
                                <th onClick={() => sortData('totalExpense')}>
                                    {translations.totalexpense} {renderSortIcon('totalExpense')}
                                </th>
                                <th onClick={() => sortData('netBalance')}>
                                    {translations.netbalance} {renderSortIcon('netBalance')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleRows.length > 0 ? (
                                visibleRows.map((r, i) => (
                                    <tr key={r.key || i}>
                                        <td>{r.month}</td>
                                        <td className="font-semibold text-success-color">
                                            {formatAmount(r.totalIncome)}
                                        </td>
                                        <td className="font-semibold text-danger-color">
                                            {formatAmount(r.totalExpense)}
                                        </td>
                                        <td className={`font-bold ${r.netBalance >= 0 ? 'text-success-color' : 'text-danger-color'}`}>
                                            {formatAmount(r.netBalance)}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={4}>{translations.norecordfound}</td>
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

export default GetExpenseAndIncomereport;
