import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import PaymentsIcon from '@mui/icons-material/Payments';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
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
import ReservationDepositsSummaryBlock from '../Dining/ReservationDepositsSummaryBlock';
import DiscountSummaryCell from '../../Common/DiscountSummaryCell';
import '../../../Scss/Report/DayCloseReport/getdayclosereport.scss';

const GetDayClosereport = ({
    searchValue,
    selectedFiscalYear,
    selectedBranch,
    dateFilter: externalDateFilter,
}) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [rows, setRows] = useState([]);
    const [overallTotals, setOverallTotals] = useState(null);
    const [depositSummary, setDepositSummary] = useState(null);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('rawDate');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    const debouncedSearch = useDebounce(searchValue, 300);

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter, debouncedSearch]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setRows([]);
                setOverallTotals(null);
                setDepositSummary(null);
                setTotalRecords(0);
                setTotalPages(1);
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetDayCloseReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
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
                    setOverallTotals(result?.overallTotals || null);
                    setDepositSummary(result?.depositSummary || null);

                    const list = (result?.dayCloseSummary || []).map((item) => ({
                        ...curDetails,
                        ...item,
                    }));
                    setRows(list);
                    if (typeof result.totalRecords === 'number') {
                        setTotalRecords(result.totalRecords);
                        setTotalPages(result.totalPages || 1);
                    } else {
                        setTotalRecords(list.length);
                        setTotalPages(Math.ceil(list.length / pageSize) || 1);
                    }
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
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, translations]);

    const formatAmount = (amount) =>
        formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);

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

    const paginatedRows = rows;

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {loading ? (
                <TableSkeleton columns={8} rows={8} />
            ) : (
                <>
                    <div className="kpi-summary-cards">
                        <div className="kpi-card highlight">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.netsales}</span>
                                <span className="kpi-value">{formatAmount((overallTotals || {}).netSales || 0)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <AttachMoneyIcon />
                            </div>
                        </div>
                        <div className="kpi-card">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.cashsales}</span>
                                <span className="kpi-value">{formatAmount((overallTotals || {}).cashSales || 0)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <PaymentsIcon />
                            </div>
                        </div>
                        <div className="kpi-card">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.onlinesales}</span>
                                <span className="kpi-value">{formatAmount((overallTotals || {}).onlineSales || 0)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <CreditCardIcon />
                            </div>
                        </div>
                        <div className="kpi-card">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.totaltax}</span>
                                <span className="kpi-value">{formatAmount((overallTotals || {}).totalTax || 0)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <ReceiptLongIcon />
                            </div>
                        </div>
                    </div>

                    <ReservationDepositsSummaryBlock
                        summary={depositSummary}
                        currencyDetails={currencyDetails}
                        translations={translations}
                    />

                    <div className="tablediv">
                        <table className="dayclosereporttable">
                            <thead>
                                <tr>
                                    <th onClick={() => sortData('rawDate')}>
                                        {translations.date} {renderSortIcon('rawDate')}
                                    </th>
                                    <th onClick={() => sortData('totalOrders')}>
                                        {translations.totalorders} {renderSortIcon('totalOrders')}
                                    </th>
                                    <th onClick={() => sortData('grossSales')}>
                                        {translations.grosssales} {renderSortIcon('grossSales')}
                                    </th>
                                    <th onClick={() => sortData('totalDiscount')}>
                                        {translations.discount} {renderSortIcon('totalDiscount')}
                                    </th>
                                    <th onClick={() => sortData('totalTax')}>
                                        {translations.totaltax} {renderSortIcon('totalTax')}
                                    </th>
                                    <th onClick={() => sortData('additionalCharges')}>
                                        {translations.charges} {renderSortIcon('additionalCharges')}
                                    </th>
                                    <th onClick={() => sortData('netSales')}>
                                        {translations.netsales} {renderSortIcon('netSales')}
                                    </th>
                                    <th onClick={() => sortData('cashSales')}>
                                        {translations.cashsales} {renderSortIcon('cashSales')}
                                    </th>
                                    <th onClick={() => sortData('onlineSales')}>
                                        {translations.onlinesales} {renderSortIcon('onlineSales')}
                                    </th>
                                    <th onClick={() => sortData('totalExpense')}>
                                        {translations.totalexpense} {renderSortIcon('totalExpense')}
                                    </th>
                                    <th onClick={() => sortData('netDailyBalance')}>
                                        {translations.netbalance} {renderSortIcon('netDailyBalance')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedRows.length > 0 ? (
                                    paginatedRows.map((row, idx) => (
                                        <tr key={row.rawDate || idx}>
                                            <td className="font-semibold">{row.date}</td>
                                            <td>{row.totalOrders}</td>
                                            <td>{formatAmount(row.grossSales)}</td>
                                            <td>
                                                <DiscountSummaryCell
                                                    data={row}
                                                    formatAmount={formatAmount}
                                                    translations={translations}
                                                    showMinus={false}
                                                />
                                            </td>
                                            <td>{formatAmount(row.totalTax)}</td>
                                            <td>{formatAmount(row.additionalCharges)}</td>
                                            <td className="font-semibold text-primary-color">{formatAmount(row.netSales)}</td>
                                            <td><span className="badge-metric cash">{formatAmount(row.cashSales)}</span></td>
                                            <td><span className="badge-metric online">{formatAmount(row.onlineSales)}</span></td>
                                            <td className="font-semibold text-danger-color">{formatAmount(row.totalExpense)}</td>
                                            <td className={`font-bold ${(row.netDailyBalance ?? row.netSales) >= 0 ? 'text-success-color' : 'text-danger-color'}`}>
                                                {formatAmount(row.netDailyBalance ?? row.netSales)}
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="11">{translations.norecordsfound}</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <Pagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        onPageChange={(page) => setCurrentPage(page)}
                        pageSizeOptions={[10, 15, 20, 50]}
                        selectedPageSize={pageSize}
                        onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}
                        totalRecords={totalRecords}
                    />
                </>
            )}
        </>
    );
};

export default GetDayClosereport;