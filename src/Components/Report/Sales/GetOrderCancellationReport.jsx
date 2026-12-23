import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import CancelIcon from '@mui/icons-material/Cancel';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import PercentIcon from '@mui/icons-material/Percent';
import MoneyOffIcon from '@mui/icons-material/MoneyOff';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDebounce from '../../../Hooks/useDebounce';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import Pagination from '../../../Pages/Custom/Pagination';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import ViewButton from '../../../Pages/Custom/ViewButton';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import DiscountSummaryCell from '../../Common/DiscountSummaryCell';
import '../../../Scss/Pages/Custom/deletemodal.scss';
import '../../../Scss/Report/OrderCancellationReport/ordercancellationreport.scss';

const GetOrderCancellationReport = ({ searchValue, selectedFiscalYear, selectedBranch, dateFilter: externalDateFilter }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [rows, setRows] = useState([]);
    const [kpis, setKpis] = useState({
        totalOrders: 0,
        cancelledCount: 0,
        cancellationRate: 0,
        totalLostRevenue: 0,
        totalRefundedAmount: 0,
        totalVoidAmount: 0,
    });
    const [currencyDetails, setCurrencyDetails] = useState({});

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('rawDate');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);
    const [selectedOrderForReason, setSelectedOrderForReason] = useState(null);

    const fromDate = externalDateFilter?.fromDate || '';
    const toDate = externalDateFilter?.toDate || '';

    const debouncedSearch = useDebounce(searchValue, 300);

    useEffect(() => {
        setCurrentPage(1);
    }, [fromDate, toDate, selectedFiscalYear, selectedBranch, debouncedSearch]);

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
                let url = `${adminPanelBackendPath}/Owner/Report/GetOrderCancellationReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams({
                    page: String(currentPage),
                    limit: String(pageSize),
                });
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                if (fromDate) params.append('fromDate', fromDate);
                if (toDate) params.append('toDate', toDate);
                url += `?${params.toString()}`;

                const response = await fetch(url, {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    setCurrencyDetails(result?.currencyDetails || {});
                    setKpis(result?.kpis || {});
                    const list = result?.cancelledOrders || [];
                    setRows(list);
                    if (typeof result.totalRecords === 'number') {
                        setTotalRecords(result.totalRecords);
                        setTotalPages(result.totalPages || 1);
                    } else {
                        setTotalRecords(list.length);
                        setTotalPages(Math.ceil(list.length / pageSize) || 1);
                    }
                } else {
                    setWarningMessage(result.message || translations.servererror);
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
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, fromDate, toDate, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, translations]);

    const formatAmount = (amount) => formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);

    const sortData = (column) => {
        const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="inherit" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="inherit" /> : <ArrowDownward fontSize="inherit" />;
    };

    const paginatedRows = rows;

    return (
        <div className="ordercancellation-report-content">
            {/* KPI Cards */}
            <div className="kpi-summary-cards">
                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.cancelledorders}</span>
                        <span className="kpi-value">{kpis.cancelledCount ?? rows.length}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <CancelIcon />
                    </div>
                </div>
                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.cancellationrate}</span>
                        <span className="kpi-value">{kpis.cancellationRate ?? 0}%</span>
                    </div>
                    <div className="kpi-icon-box">
                        <PercentIcon />
                    </div>
                </div>
                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.lostrevenue}</span>
                        <span className="kpi-value">{formatAmount(kpis.totalLostRevenue ?? 0)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <MoneyOffIcon />
                    </div>
                </div>
                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.refundedamount}</span>
                        <span className="kpi-value">{formatAmount(kpis.totalRefundedAmount ?? 0)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <MonetizationOnIcon />
                    </div>
                </div>
                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.voidamount}</span>
                        <span className="kpi-value">
                            {formatAmount(kpis.totalVoidedAmount ?? kpis.totalVoidAmount ?? 0)}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <MoneyOffIcon />
                    </div>
                </div>
            </div>

            {/* Cancelled Orders Table */}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={9} rows={8} />
                ) : (
                    <table className="ordercancellationtable">
                        <thead>
                            <tr>
                                <th onClick={() => sortData('orderno')}>
                                    {translations.orderno} {renderSortIcon('orderno')}
                                </th>
                                <th onClick={() => sortData('customername')}>
                                    {translations.customer} {renderSortIcon('customername')}
                                </th>
                                <th onClick={() => sortData('rawDate')}>
                                    {translations.datetime} {renderSortIcon('rawDate')}
                                </th>
                                <th onClick={() => sortData('ordertype')}>
                                    {translations.ordertype} {renderSortIcon('ordertype')}
                                </th>
                                <th onClick={() => sortData('cancelledby')}>
                                    {translations.cancelledby} {renderSortIcon('cancelledby')}
                                </th>
                                <th onClick={() => sortData('paymentstatus')}>
                                    {translations.paymentimpact} {renderSortIcon('paymentstatus')}
                                </th>
                                <th onClick={() => sortData('totalDiscount')}>
                                    {translations.discount} {renderSortIcon('totalDiscount')}
                                </th>
                                <th onClick={() => sortData('totalprice')}>
                                    {translations.cancellationamount} {renderSortIcon('totalprice')}
                                </th>
                                <th>{translations.reason}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedRows.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="text-center">{translations.nocancelledordersfound}</td>
                                </tr>
                            ) : (
                                paginatedRows.map((row) => (
                                    <tr key={row._id}>
                                        <td className="font-semibold">#{row.orderno}</td>
                                        <td>{row.customername}</td>
                                        <td>{row.cancelledat || row.orderdate || "-"}</td>
                                        <td>{row.ordertype}</td>
                                        <td>{row.cancelledby}</td>
                                        <td>
                                            <span className={`status-badge ${row.paymentstatus}`}>
                                                {row.paymentstatus}
                                            </span>
                                        </td>
                                        <td>
                                            <DiscountSummaryCell
                                                data={row}
                                                formatAmount={formatAmount}
                                                translations={translations}
                                            />
                                        </td>
                                        <td className="font-semibold">{formatAmount(row.totalprice)}</td>
                                        <td>
                                            <div className="action-buttons-cell">
                                                <ViewButton onClick={() => setSelectedOrderForReason(row)} />
                                            </div>
                                        </td>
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
                onPageSizeChange={(newSize) => { setPageSize(newSize); setCurrentPage(1); }}
                totalRecords={totalRecords}
            />

            {/* Cancellation Reason Modal */}
            {selectedOrderForReason && (
                <>
                    <div className="modal fade show cancellation-reason-modal" tabIndex="-1">
                        <div className="modal-dialog modal-dialog-centered">
                            <div className="modal-content">
                                <div className="modal-header">
                                    <h5 className="modal-title">
                                        {translations.cancellationdetails}
                                    </h5>
                                    <button
                                        type="button"
                                        className="btn-close closebtn"
                                        onClick={() => setSelectedOrderForReason(null)}
                                        aria-label={translations.close}
                                    />
                                </div>
                                <div className="modal-body cancellation-reason-modal-body">
                                    <div className="order-summary-box">
                                        <div className="order-summary-item">
                                            <span className="summary-label">{translations.orderno}</span>
                                            <span className="summary-value font-semibold">#{selectedOrderForReason.orderno}</span>
                                        </div>
                                        <div className="order-summary-item">
                                            <span className="summary-label">{translations.customer}</span>
                                            <span className="summary-value">{selectedOrderForReason.customername || "—"}</span>
                                        </div>
                                        <div className="order-summary-item">
                                            <span className="summary-label">{translations.datetime}</span>
                                            <span className="summary-value">{selectedOrderForReason.cancelledat || selectedOrderForReason.orderdate || "—"}</span>
                                        </div>
                                        <div className="order-summary-item">
                                            <span className="summary-label">{translations.ordertype}</span>
                                            <span className="summary-value">{selectedOrderForReason.ordertype || "—"}</span>
                                        </div>
                                        <div className="order-summary-item">
                                            <span className="summary-label">{translations.cancelledby}</span>
                                            <span className="summary-value">{selectedOrderForReason.cancelledby || "—"}</span>
                                        </div>
                                        <div className="order-summary-item">
                                            <span className="summary-label">{translations.cancellationamount}</span>
                                            <span className="summary-value font-semibold">{formatAmount(selectedOrderForReason.totalprice)}</span>
                                        </div>
                                        <div className="order-summary-item">
                                            <span className="summary-label">{translations.paymentimpact}</span>
                                            <span className="summary-value">
                                                <span className={`status-badge ${selectedOrderForReason.paymentstatus}`}>
                                                    {selectedOrderForReason.paymentstatus}
                                                </span>
                                            </span>
                                        </div>
                                    </div>

                                    <div className="cancellation-reason-box">
                                        <div className="reason-label-row">
                                            <span className="reason-title">{translations.cancellationreason}</span>
                                        </div>
                                        <div className="reason-text-content">
                                            {selectedOrderForReason.cancelreason || translations.noreasonspecified}
                                        </div>
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        onClick={() => setSelectedOrderForReason(null)}
                                    >
                                        {translations.close}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="modal-backdrop fade show modal-backdrop-top" onClick={() => setSelectedOrderForReason(null)}></div>
                </>
            )}

            {showWarning && (
                <WarningModal
                    message={warningMessage}
                    onClose={() => setShowWarning(false)}
                />
            )}
        </div>
    );
};

export default GetOrderCancellationReport;