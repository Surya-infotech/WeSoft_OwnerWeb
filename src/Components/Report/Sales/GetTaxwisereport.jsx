import { ArrowDownward, ArrowUpward, Percent, UnfoldMore } from '@mui/icons-material';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import { Typography } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import '../../../Scss/Report/TaxWise/gettaxwisereport.scss';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import {
    buildTaxColumns,
    formatTaxCellValue,
    getMonthTaxAmountByColumn,
    resolveMonthLabel,
    resolveTaxReportCountLabels,
    resolveSubscriptionCount,
    resolveTaxAmount,
} from '../../../utils/taxReportHelpers';

const GetTaxwiseReport = ({ selectedFiscalYear, selectedBranch }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [taxWiseRows, setTaxWiseRows] = useState([]);
    const [monthlyRows, setMonthlyRows] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState('asc');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedFiscalYear, selectedBranch]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchTaxReportData = async () => {
            if (!selectedFiscalYear || !selectedBranch) {
                setTaxWiseRows([]);
                setMonthlyRows([]);
                setCurrencyDetails({});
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
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                const url = `${adminPanelBackendPath}/Owner/Report/GetTaxReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;

                const response = await fetch(url, {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    const curDetails = result.currencyDetails || {};
                    setCurrencyDetails(curDetails);
                    const rawTaxWise = Array.isArray(result.taxWiseSummary) ? result.taxWiseSummary : [];
                    const rawMonthly = Array.isArray(result.monthlyTaxSummary) ? result.monthlyTaxSummary : [];
                    setTaxWiseRows(rawTaxWise.map((row) => ({ ...curDetails, ...row })));
                    setMonthlyRows(rawMonthly.map((row) => ({ ...curDetails, ...row })));
                    if (typeof result.totalRecords === 'number') {
                        setTotalRecords(result.totalRecords);
                        setTotalPages(result.totalPages || 1);
                    } else {
                        setTotalRecords(rawMonthly.length);
                        setTotalPages(Math.ceil(rawMonthly.length / pageSize) || 1);
                    }
                } else {
                    const errorMessages = {
                        'Owner not found': translations.ownernotfound,
                        'Server error': translations.servererror,
                    };
                    setWarningMessage(errorMessages[result.message] || result.message);
                    setShowWarning(true);
                    setTaxWiseRows([]);
                    setMonthlyRows([]);
                    setCurrencyDetails({});
                }
            } catch (error) {
                console.log('Error fetching tax report data:', error);
                setWarningMessage(translations.servererror);
                setShowWarning(true);
                setTaxWiseRows([]);
                setMonthlyRows([]);
                setCurrencyDetails({});
            } finally {
                setLoading(false);
            }
        };

        fetchTaxReportData();
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, currentPage, pageSize, sortColumn, sortDirection, translations]);

    const taxColumns = useMemo(() => buildTaxColumns(taxWiseRows, monthlyRows), [taxWiseRows, monthlyRows]);

    const countLabels = useMemo(
        () => resolveTaxReportCountLabels(taxWiseRows, monthlyRows, translations),
        [taxWiseRows, monthlyRows, translations],
    );

    const resolveTaxAmountForRow = resolveTaxAmount;
    const resolveSubscriptionCountForRow = resolveSubscriptionCount;
    const resolveMonthLabelForRow = (row) => resolveMonthLabel(row, translations);

    const sortMonthlyRows = (column) => {
        const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const visibleMonthlyRows = monthlyRows;
    const monthlyTableColSpan = 3 + taxColumns.length;

    const effectiveCurrency = useMemo(() => {
        return monthlyRows[0] || taxWiseRows[0] || currencyDetails || {};
    }, [monthlyRows, taxWiseRows, currencyDetails]);

    const formatTaxCell = (amount) => formatTaxCellValue(amount, effectiveCurrency);

    const formatSummaryAmount = (amount) => {
        const num = Number(amount) || 0;
        return formatCurrencyFromDetails(num, effectiveCurrency, reportTableCurrencyOptions);
    };

    const totalTaxCollected = useMemo(() => {
        return taxWiseRows.reduce((sum, r) => sum + (Number(resolveTaxAmountForRow(r)) || 0), 0);
    }, [taxWiseRows]);

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {loading ? (
                <TableSkeleton columns={4} rows={8} />
            ) : (
                <div className="tax-report-content">
                    <div className="tax-wise-cards-container">
                        <div className="kpi-card revenue">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.totaltaxcollected}</span>
                                <span className="kpi-value">{formatSummaryAmount(totalTaxCollected)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <ReceiptLongIcon />
                            </div>
                        </div>
                        {taxWiseRows.map((row, index) => (
                            <div
                                key={`${row.taxname ?? ''}-${row.taxid ?? ''}-${index}`}
                                className="kpi-card"
                            >
                                <div className="kpi-info">
                                    <span className="kpi-title">{row.taxname ?? '—'}</span>
                                    <span className="kpi-value">{formatSummaryAmount(resolveTaxAmountForRow(row))}</span>
                                </div>
                                <div className="kpi-icon-box">
                                    <Percent />
                                </div>
                            </div>
                        ))}
                    </div>

                    <Typography variant="h6" className="tax-report-section-title">
                        {translations.monthlytaxsummary}
                    </Typography>
                    <div className="tablediv">
                        <table className="taxreporttable">
                            <thead>
                                <tr>
                                    <th onClick={() => sortMonthlyRows('month')}>
                                        {translations.Month} {renderSortIcon('month')}
                                    </th>
                                    {taxColumns.map((col) => (
                                        <th key={col.key} onClick={() => sortMonthlyRows(`tax-${col.key}`)}>
                                            {col.taxname} {renderSortIcon(`tax-${col.key}`)}
                                        </th>
                                    ))}
                                    <th onClick={() => sortMonthlyRows('totalTaxAmount')}>
                                        {translations.totaltax} {renderSortIcon('totalTaxAmount')}
                                    </th>
                                    <th onClick={() => sortMonthlyRows('count')}>
                                        {countLabels.monthlyTableHeader} {renderSortIcon('count')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {visibleMonthlyRows.length > 0 ? (
                                    visibleMonthlyRows.map((row, index) => (
                                        <tr key={row.month ?? index} className="month-tax-row">
                                            <td className="month-cell">{resolveMonthLabelForRow(row)}</td>
                                            {taxColumns.map((col) => (
                                                <td key={col.key}>{formatTaxCell(getMonthTaxAmountByColumn(row, col))}</td>
                                            ))}
                                            <td className="total-tax-cell">{formatTaxCell(resolveTaxAmountForRow(row))}</td>
                                            <td>{resolveSubscriptionCountForRow(row)}</td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={monthlyTableColSpan}>{translations.norecordsfound}</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
            {!loading && (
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
            )}
        </>
    );
};

export default GetTaxwiseReport;