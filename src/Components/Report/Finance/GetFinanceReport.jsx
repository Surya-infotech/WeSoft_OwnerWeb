import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDebounce from '../../../Hooks/useDebounce';
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import CategoryIcon from '@mui/icons-material/Category';
import PaymentsIcon from '@mui/icons-material/Payments';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { formatCurrencyFromDetails } from '../../../utils/FormatCurrency';
import '../../../Scss/Report/FinanceReport/getfinancereport.scss';

const GetFinanceReport = ({
    searchValue,
    selectedFiscalYear,
    selectedBranch,
    dateFilter: externalDateFilter,
    onDataLoaded,
    activeView = 'transactions',
    onViewChange
}) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    const [currencyDetails, setCurrencyDetails] = useState({});
    const [summary, setSummary] = useState({
        totalIncome: 0,
        totalExpense: 0,
        netBalance: 0,
        incomeCount: 0,
        expenseCount: 0,
        totalTransactions: 0
    });
    const [transactions, setTransactions] = useState([]);
    const [categoryBreakdown, setCategoryBreakdown] = useState([]);
    const [paymentMethodBreakdown, setPaymentMethodBreakdown] = useState([]);

    const debouncedSearch = useDebounce(searchValue, 300);
    const [viewMode, setViewMode] = useState(activeView);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('transactiondate');
    const [sortDirection, setSortDirection] = useState('desc');

    const handleViewChange = (mode) => {
        setViewMode(mode);
        setCurrentPage(1);
        if (mode === 'transactions') {
            setSortColumn('transactiondate');
            setSortDirection('desc');
        } else if (mode === 'categories') {
            setSortColumn('totalAmount');
            setSortDirection('desc');
        } else if (mode === 'paymentmethods') {
            setSortColumn('total');
            setSortDirection('desc');
        }
        if (onViewChange) onViewChange(mode);
    };

    const formatAmount = (amt) =>
        formatCurrencyFromDetails(amt, currencyDetails);

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? (
            <ArrowUpward fontSize="small" />
        ) : (
            <ArrowDownward fontSize="small" />
        );
    };

    const fetchReport = async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedFiscalYear || !selectedBranch) {
            setTransactions([]);
            setCategoryBreakdown([]);
            setPaymentMethodBreakdown([]);
            setTotalRecords(0);
            setTotalPages(1);
            setSummary({
                totalIncome: 0,
                totalExpense: 0,
                netBalance: 0,
                incomeCount: 0,
                expenseCount: 0,
                totalTransactions: 0
            });
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            let url = `${adminPanelBackendPath}/Owner/Report/GetFinanceReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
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
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin'
                }
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                const curDetails = result.currencyDetails || {};
                const sum = result.summary || {
                    totalIncome: 0,
                    totalExpense: 0,
                    netBalance: 0,
                    incomeCount: 0,
                    expenseCount: 0,
                    totalTransactions: 0
                };
                const txList = Array.isArray(result.transactions) ? result.transactions : [];
                const catList = Array.isArray(result.categoryBreakdown) ? result.categoryBreakdown : [];
                const payList = Array.isArray(result.paymentMethodBreakdown) ? result.paymentMethodBreakdown : [];

                setCurrencyDetails(curDetails);
                setSummary(sum);
                setTransactions(txList);
                setCategoryBreakdown(catList);
                setPaymentMethodBreakdown(payList);
                setTotalRecords(result.totalRecords !== undefined ? result.totalRecords : sum.totalTransactions || txList.length);
                setTotalPages(result.totalPages !== undefined ? result.totalPages : Math.ceil((result.totalRecords || txList.length) / pageSize) || 1);

                if (onDataLoaded) {
                    onDataLoaded({
                        currencyDetails: curDetails,
                        summary: sum,
                        transactions: txList,
                        categoryBreakdown: catList,
                        paymentMethodBreakdown: payList
                    });
                }
            } else {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Server error': translations.servererror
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

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter.fromDate, dateFilter.toDate, debouncedSearch]);

    useEffect(() => {
        fetchReport();
    }, [selectedBranch, selectedFiscalYear, ownerId, token, dateFilter.fromDate, dateFilter.toDate, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection]);

    const sortData = (column) => {
        const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    // Filter & Sort active view data
    const query = (debouncedSearch || '').toLowerCase().trim();

    let visibleItems = [];
    let displayedTotalRecords = totalRecords;
    let displayedTotalPages = totalPages;

    if (viewMode === 'transactions') {
        visibleItems = transactions;
        displayedTotalRecords = totalRecords;
        displayedTotalPages = totalPages;
    } else if (viewMode === 'categories') {
        const filtered = categoryBreakdown.filter(c => {
            if (!query) return true;
            const typeTranslation = (c.type === 'income' ? translations.income : translations.expense) || '';
            return (
                (c.categoryname && c.categoryname.toLowerCase().includes(query)) ||
                (c.type && c.type.toLowerCase().includes(query)) ||
                (typeTranslation && typeTranslation.toLowerCase().includes(query))
            );
        });

        const sorted = [...filtered].sort((a, b) => {
            let valA = a[sortColumn];
            let valB = b[sortColumn];

            if (sortColumn === 'totalAmount' || sortColumn === 'count') {
                valA = Number(valA) || 0;
                valB = Number(valB) || 0;
                return sortDirection === 'asc' ? valA - valB : valB - valA;
            }
            if (typeof valA === 'string') valA = valA.toLowerCase();
            if (typeof valB === 'string') valB = valB.toLowerCase();
            if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
            if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });
        displayedTotalRecords = sorted.length;
        displayedTotalPages = Math.ceil(displayedTotalRecords / pageSize) || 1;
        visibleItems = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    } else if (viewMode === 'paymentmethods') {
        const filtered = paymentMethodBreakdown.filter(p => {
            if (!query) return true;
            return p.method && p.method.toLowerCase().includes(query);
        });

        const sorted = [...filtered].sort((a, b) => {
            let valA = a[sortColumn];
            let valB = b[sortColumn];

            if (['income', 'expense', 'total', 'net', 'count'].includes(sortColumn)) {
                valA = Number(valA) || 0;
                valB = Number(valB) || 0;
                return sortDirection === 'asc' ? valA - valB : valB - valA;
            }
            if (typeof valA === 'string') valA = valA.toLowerCase();
            if (typeof valB === 'string') valB = valB.toLowerCase();
            if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
            if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });
        displayedTotalRecords = sorted.length;
        displayedTotalPages = Math.ceil(displayedTotalRecords / pageSize) || 1;
        visibleItems = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    }

    useEffect(() => {
        if (currentPage > displayedTotalPages && displayedTotalPages > 0) {
            setCurrentPage(displayedTotalPages);
        }
    }, [displayedTotalPages, currentPage]);

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            {/* KPI Cards Grid */}
            <div className="finance-kpi-grid">
                <div className="kpi-card income">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalincome}</span>
                        <span className="kpi-value positive">{formatAmount(summary.totalIncome)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>

                <div className="kpi-card expenses">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.totalexpense}</span>
                        <span className="kpi-value negative">{formatAmount(summary.totalExpense)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingDownIcon />
                    </div>
                </div>

                <div className={`kpi-card ${summary.netBalance >= 0 ? 'balance-positive' : 'balance-negative'}`}>
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.netbalance}</span>
                        <span className={`kpi-value ${summary.netBalance >= 0 ? 'positive' : 'negative'}`}>
                            {formatAmount(summary.netBalance)}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <AccountBalanceWalletIcon />
                    </div>
                </div>

                <div className="kpi-card transactions-count warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.alltransactions}</span>
                        <span className="kpi-value warning">{summary.totalTransactions}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <ReceiptLongIcon />
                    </div>
                </div>
            </div>

            {/* View Mode Switcher Pills */}
            <div className="finance-view-tabs">
                <button
                    type="button"
                    className={`finance-tab-btn ${viewMode === 'transactions' ? 'active' : ''}`}
                    onClick={() => handleViewChange('transactions')}
                >
                    <ReceiptLongIcon />
                    <span>{translations.alltransactions}</span>
                    <span className="tab-badge">{transactions.length}</span>
                </button>

                <button
                    type="button"
                    className={`finance-tab-btn ${viewMode === 'categories' ? 'active' : ''}`}
                    onClick={() => handleViewChange('categories')}
                >
                    <CategoryIcon />
                    <span>{translations.categorybreakdown}</span>
                    <span className="tab-badge">{categoryBreakdown.length}</span>
                </button>

                <button
                    type="button"
                    className={`finance-tab-btn ${viewMode === 'paymentmethods' ? 'active' : ''}`}
                    onClick={() => handleViewChange('paymentmethods')}
                >
                    <PaymentsIcon />
                    <span>{translations.paymentmodebreakdown}</span>
                    <span className="tab-badge">{paymentMethodBreakdown.length}</span>
                </button>
            </div>

            {/* Main Table */}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={8} rows={8} />
            ) : (
                    <table className="financereporttable">
                        <thead>
                            {viewMode === 'transactions' && (
                                <tr>
                                    <th onClick={() => sortData('transactiondate')}>
                                        {translations.date} {renderSortIcon('transactiondate')}
                                    </th>
                                    <th onClick={() => sortData('type')}>
                                        {translations.transactiontype} {renderSortIcon('type')}
                                    </th>
                                    <th onClick={() => sortData('categoryname')}>
                                        {translations.category} {renderSortIcon('categoryname')}
                                    </th>
                                    <th onClick={() => sortData('amount')}>
                                        {translations.transactionamount} {renderSortIcon('amount')}
                                    </th>
                                    <th onClick={() => sortData('paymentmethod')}>
                                        {translations.paymentmethod} {renderSortIcon('paymentmethod')}
                                    </th>
                                    <th>{translations.paidtoorreceivedfrom}</th>
                                    <th>{translations.referenceno}</th>
                                </tr>
                            )}

                            {viewMode === 'categories' && (
                                <tr>
                                    <th onClick={() => sortData('categoryname')}>
                                        {translations.category} {renderSortIcon('categoryname')}
                                    </th>
                                    <th onClick={() => sortData('type')}>
                                        {translations.transactiontype} {renderSortIcon('type')}
                                    </th>
                                    <th onClick={() => sortData('totalAmount')}>
                                        {translations.transactionamount} {renderSortIcon('totalAmount')}
                                    </th>
                                    <th onClick={() => sortData('count')}>
                                        {translations.alltransactions} {renderSortIcon('count')}
                                    </th>
                                </tr>
                            )}

                            {viewMode === 'paymentmethods' && (
                                <tr>
                                    <th onClick={() => sortData('method')}>
                                        {translations.paymentmethod} {renderSortIcon('method')}
                                    </th>
                                    <th onClick={() => sortData('income')}>
                                        {translations.totalincome} {renderSortIcon('income')}
                                    </th>
                                    <th onClick={() => sortData('expense')}>
                                        {translations.totalexpense} {renderSortIcon('expense')}
                                    </th>
                                    <th onClick={() => sortData('net')}>
                                        {translations.netbalance} {renderSortIcon('net')}
                                    </th>
                                    <th onClick={() => sortData('count')}>
                                        {translations.alltransactions} {renderSortIcon('count')}
                                    </th>
                                </tr>
                            )}
                        </thead>
                        <tbody>
                            {visibleItems.length > 0 ? (
                                <>
                                    {viewMode === 'transactions' &&
                                        visibleItems.map((item) => (
                                            <tr key={item._id || item.transactionid}>
                                                <td>{item.transactiondate}</td>
                                                <td>
                                                    <span className={`type-badge ${item.type}`}>
                                                        {item.type === 'income' ? translations.income : translations.expense}
                                                    </span>
                                                </td>
                                                <td>{item.categoryname}</td>
                                                <td className={item.type === 'income' ? 'font-bold text-success-color' : 'font-bold text-danger-color'}>
                                                    {item.type === 'income' ? '+' : '-'}{formatAmount(item.amount)}
                                                </td>
                                                <td>{item.paymentmethod}</td>
                                                <td>{item.paidtoorreceivedfrom || '-'}</td>
                                                <td>{item.referenceno || '-'}</td>
                                            </tr>
                                        ))}

                                    {viewMode === 'categories' &&
                                        visibleItems.map((cat, idx) => (
                                            <tr key={`${cat.categoryid}_${cat.type}_${idx}`}>
                                                <td className="font-semibold">{cat.categoryname}</td>
                                                <td>
                                                    <span className={`type-badge ${cat.type}`}>
                                                        {cat.type === 'income' ? translations.income : translations.expense}
                                                    </span>
                                                </td>
                                                <td className={cat.type === 'income' ? 'font-bold text-success-color' : 'font-bold text-danger-color'}>
                                                    {formatAmount(cat.totalAmount)}
                                                </td>
                                                <td>{cat.count}</td>
                                            </tr>
                                        ))}

                                    {viewMode === 'paymentmethods' &&
                                        visibleItems.map((pay) => (
                                            <tr key={pay.method}>
                                                <td className="font-semibold">{pay.method}</td>
                                                <td className="font-semibold text-success-color">
                                                    {formatAmount(pay.income)}
                                                </td>
                                                <td className="font-semibold text-danger-color">
                                                    {formatAmount(pay.expense)}
                                                </td>
                                                <td className={`font-bold ${pay.net >= 0 ? 'text-success-color' : 'text-danger-color'}`}>
                                                    {formatAmount(pay.net)}
                                                </td>
                                                <td>{pay.count}</td>
                                            </tr>
                                        ))}
                                </>
                            ) : (
                                <tr>
                                    <td colSpan={viewMode === 'transactions' ? 7 : (viewMode === 'categories' ? 4 : 5)}>
                                        {translations.norecordfound}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            <Pagination
                currentPage={currentPage}
                totalPages={displayedTotalPages}
                onPageChange={(page) => setCurrentPage(page)}
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={pageSize}
                onPageSizeChange={(size) => {
                    setPageSize(size);
                    setCurrentPage(1);
                }}
                totalRecords={displayedTotalRecords}
            />
        </>
    );
};

export default GetFinanceReport;
