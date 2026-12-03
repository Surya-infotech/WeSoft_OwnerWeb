import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import ShoppingBagIcon from '@mui/icons-material/ShoppingBag';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from "react-router-dom";
import useDebounce from '../../../Hooks/useDebounce';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import '../../../Scss/Report/DateReport/getdatewisereport.scss';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';

const GetDatewiseReport = ({ searchValue, selectedFiscalYear, selectedBranch, dateFilter: externalDateFilter }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState("");
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [dateReportRawData, setDateReportRawData] = useState([]);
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
        let totalOrders = 0;
        let totalTax = 0;
        dateReportRawData.forEach((d) => {
            totalRevenue += Number(d.totalAmount || 0);
            totalOrders += Number(d.totalOrders || 0);
            totalTax += Number(d.totalTax || 0);
        });
        const daysCount = dateReportRawData.length;
        const avgDailySales = daysCount > 0 ? totalRevenue / daysCount : 0;
        return { totalRevenue, totalOrders, totalTax, avgDailySales };
    }, [dateReportRawData, serverSummary]);

    const formatAmount = (val) => formatCurrencyFromDetails(val, dateReportRawData[0] || currencyDetails || {}, reportTableCurrencyOptions);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchDateReportData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setDateReportRawData([]);
                setTotalRecords(0);
                setTotalPages(1);
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetDatewiseReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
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
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    const curDetails = result.currencyDetails || {};
                    setCurrencyDetails(curDetails);
                    if (result.summary) setServerSummary(result.summary);
                    const reports = Array.isArray(result.dateWiseReports)
                        ? result.dateWiseReports
                        : Object.keys(result.dateWiseSummary || {}).map((dateKey) => ({
                            date: dateKey,
                            ...(result.dateWiseSummary[dateKey] || {}),
                        }));
                    setDateReportRawData(reports.map((item) => ({ ...curDetails, ...item })));
                    if (typeof result.totalRecords === 'number') {
                        setTotalRecords(result.totalRecords);
                        setTotalPages(result.totalPages || 1);
                    } else {
                        setTotalRecords(reports.length);
                        setTotalPages(Math.ceil(reports.length / pageSize) || 1);
                    }
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[result.message] || translations.servererror);
                    setShowWarning(true);
                }
            } catch (error) {
                console.log("Error fetching datewise report data:", error);
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchDateReportData();
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, translations]);

    const sortData = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const visibleDateReports = dateReportRawData;

    return (
        <>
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
                        <span className="kpi-title">{translations.totaltax}</span>
                        <span className="kpi-value">{formatAmount(kpiSummary.totalTax)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <ReceiptLongIcon />
                    </div>
                </div>
                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.avgdailysales}</span>
                        <span className="kpi-value">{formatAmount(kpiSummary.avgDailySales)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CalendarMonthIcon />
                    </div>
                </div>
            </div>

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={8} rows={8} />
            ) : (
                    <table className="datewisereporttable">
                        <thead>
                            <tr>
                                <th onClick={() => sortData('date')}>{translations.date} {renderSortIcon('date')}</th>
                                <th onClick={() => sortData('totalOrders')}>{translations.totalorders} {renderSortIcon('totalOrders')}</th>
                                <th onClick={() => sortData('totalSubtotalAmount')}>{translations.orderamount} {renderSortIcon('totalSubtotalAmount')}</th>
                                <th onClick={() => sortData('totalDiscount')}>{translations.discount } {renderSortIcon('totalDiscount')}</th>
                                <th onClick={() => sortData('totalTax')}>{translations.totaltax} {renderSortIcon('totalTax')}</th>
                                <th onClick={() => sortData('totalAmount')}>{translations.totalamount} {renderSortIcon('totalAmount')}</th>
                                <th onClick={() => sortData('totalExpense')}>{translations.totalexpense} {renderSortIcon('totalExpense')}</th>
                                <th onClick={() => sortData('netBalance')}>{translations.netbalance} {renderSortIcon('netBalance')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleDateReports.length > 0 ? (
                                visibleDateReports.map((item, index) => (
                                    <tr key={index}>
                                        <td>{item.date}</td>
                                        <td>{item.totalOrders}</td>
                                        <td>{formatCurrencyFromDetails(item.totalSubtotalAmount, item, reportTableCurrencyOptions)}</td>
                                        <td>
                                            <div>{formatCurrencyFromDetails(item.totalDiscount || 0, item, reportTableCurrencyOptions)}</div>
                                            {(Number(item.totalMembershipDiscount || 0) > 0 || Number(item.totalCouponDiscount || 0) > 0) && (
                                                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                                    {(translations.membershipdiscount )} {formatCurrencyFromDetails(item.totalMembershipDiscount || 0, item, reportTableCurrencyOptions)} · {(translations.coupon )} {formatCurrencyFromDetails(item.totalCouponDiscount || 0, item, reportTableCurrencyOptions)}
                                                </div>
                                            )}
                                        </td>
                                        <td>{formatCurrencyFromDetails(item.totalTax, item, reportTableCurrencyOptions)}</td>
                                        <td className="font-semibold text-success-color">{formatCurrencyFromDetails(item.totalAmount, item, reportTableCurrencyOptions)}</td>
                                        <td className="font-semibold text-danger-color">{formatCurrencyFromDetails(item.totalExpense || 0, item, reportTableCurrencyOptions)}</td>
                                        <td className={`font-bold ${(item.netBalance ?? item.totalAmount) >= 0 ? 'text-success-color' : 'text-danger-color'}`}>
                                            {formatCurrencyFromDetails(item.netBalance ?? item.totalAmount, item, reportTableCurrencyOptions)}
                                        </td>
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
                onPageSizeChange={(size) => setPageSize(size)}
                totalRecords={totalRecords}
            />
        </>
    );
};

export default GetDatewiseReport;