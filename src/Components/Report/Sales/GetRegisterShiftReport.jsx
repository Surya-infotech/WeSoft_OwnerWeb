import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import PointOfSaleIcon from '@mui/icons-material/PointOfSale';
import PaymentsIcon from '@mui/icons-material/Payments';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import PrintIcon from '@mui/icons-material/Print';
import CloseIcon from '@mui/icons-material/Close';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/Report/RegisterShiftReport/getregistershiftreport.scss';
import useDebounce from '../../../Hooks/useDebounce';

const GetRegisterShiftReport = ({
    searchValue,
    selectedFiscalYear,
    selectedBranch,
    dateFilter: externalDateFilter,
    selectedStation = 'all',
    selectedStatus = 'all',
}) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const debouncedSearch = useDebounce(searchValue, 350);
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [rows, setRows] = useState([]);
    const [overallTotals, setOverallTotals] = useState(null);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [serverTotalRecords, setServerTotalRecords] = useState(0);
    const [serverTotalPages, setServerTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('openedAt');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);

    // Modal state for viewing a specific shift Z-Report slip
    const [selectedZReport, setSelectedZReport] = useState(null);

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter, selectedStation, selectedStatus, debouncedSearch]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchData = async () => {
            if (!selectedBranch || !selectedFiscalYear) {
                setRows([]);
                setOverallTotals(null);
                setServerTotalRecords(0);
                setServerTotalPages(1);
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetRegisterShiftReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams({
                    page: String(currentPage),
                    limit: String(pageSize),
                });
                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
                if (selectedStation && selectedStation !== 'all') params.append('posStationId', selectedStation);
                if (selectedStatus && selectedStatus !== 'all') params.append('status', selectedStatus);
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());

                url += `?${params.toString()}`;

                const response = await fetch(url, {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    const curDetails = result?.currencyDetails || {};
                    setCurrencyDetails(curDetails);
                    setOverallTotals(result?.overallTotals || null);
                    const list = (result?.registerShiftSummary || result?.shifts || []).map((item) => ({
                        ...curDetails,
                        ...item,
                    }));
                    setRows(list);
                    if (result && typeof result.totalRecords === 'number') {
                        setServerTotalRecords(result.totalRecords);
                        setServerTotalPages(result.totalPages || 1);
                    } else {
                        setServerTotalRecords(list.length);
                        setServerTotalPages(Math.ceil(list.length / pageSize) || 1);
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
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedFiscalYear, selectedBranch, dateFilter, selectedStation, selectedStatus, debouncedSearch, currentPage, pageSize, translations]);

    const formatAmount = (amount) =>
        formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);

    const sortData = (column) => {
        const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(direction);

        const sorted = [...rows].sort((a, b) => {
            const va = a[column];
            const vb = b[column];
            if (column === 'openedAt' || column === 'closedAt') {
                const timeA = va ? new Date(va).getTime() : 0;
                const timeB = vb ? new Date(vb).getTime() : 0;
                return direction === 'asc' ? timeA - timeB : timeB - timeA;
            }
            if (column === 'shiftNo' || column === 'openingFloat' || column === 'totalCashSales' || column === 'expectedCash' || column === 'actualCountedCash' || column === 'discrepancy') {
                const numA = Number(va) || 0;
                const numB = Number(vb) || 0;
                return direction === 'asc' ? numA - numB : numB - numA;
            }
            return direction === 'asc'
                ? String(va || '').localeCompare(String(vb || ''))
                : String(vb || '').localeCompare(String(va || ''));
        });
        setRows(sorted);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const totalPages = serverTotalPages;
    const paginatedRows = rows;

    const netDiscrepancyVal = (overallTotals || {}).totalDiscrepancy || 0;
    const isZReportClosed = String(selectedZReport?.status || '').toUpperCase() === 'CLOSED';

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {loading ? (
                <TableSkeleton columns={8} rows={8} />
            ) : (
                <>
                    {/* KPI Summary Cards Styled Exactly Like Other Reports */}
                    <div className="kpi-summary-cards">
                        <div className="kpi-card highlight">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.totalshifts}</span>
                                <span className="kpi-value">{(overallTotals || {}).totalShifts || 0}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <PointOfSaleIcon />
                            </div>
                        </div>

                        <div className="kpi-card positive">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.cashsales}</span>
                                <span className="kpi-value">{formatAmount((overallTotals || {}).totalCashSales || 0)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <PaymentsIcon />
                            </div>
                        </div>

                        <div className="kpi-card primary">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.expectedcash}</span>
                                <span className="kpi-value">{formatAmount((overallTotals || {}).totalExpectedCash || 0)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <ReceiptLongIcon />
                            </div>
                        </div>

                        <div className="kpi-card cash">
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.countedcash}</span>
                                <span className="kpi-value">{formatAmount((overallTotals || {}).totalActualCountedCash || 0)}</span>
                            </div>
                            <div className="kpi-icon-box">
                                <AttachMoneyIcon />
                            </div>
                        </div>

                        <div className={`kpi-card ${netDiscrepancyVal < 0 ? 'danger' : 'positive'}`}>
                            <div className="kpi-info">
                                <span className="kpi-title">{translations.discrepancy}</span>
                                <span className="kpi-value">
                                    {netDiscrepancyVal > 0 && "+"}
                                    {formatAmount(netDiscrepancyVal)}
                                </span>
                            </div>
                            <div className="kpi-icon-box">
                                <AttachMoneyIcon />
                            </div>
                        </div>
                    </div>

                    {/* Table Container */}
                    <div className="tablediv">
                        <table className="registershiftreporttable">
                            <thead>
                                <tr>
                                    <th onClick={() => sortData('shiftNo')} className="sortable-th">
                                        {translations.shiftno} {renderSortIcon('shiftNo')}
                                    </th>
                                    <th onClick={() => sortData('posstationname')} className="sortable-th">
                                        {translations.posstation} {renderSortIcon('posstationname')}
                                    </th>
                                    <th onClick={() => sortData('openedByEmployeeName')} className="sortable-th">
                                        {translations.shiftoperator} {renderSortIcon('openedByEmployeeName')}
                                    </th>
                                    <th onClick={() => sortData('openedAt')} className="sortable-th">
                                        {translations.openedat} {renderSortIcon('openedAt')}
                                    </th>
                                    <th onClick={() => sortData('closedAt')} className="sortable-th">
                                        {translations.closedat} {renderSortIcon('closedAt')}
                                    </th>
                                    <th onClick={() => sortData('openingFloat')} className="sortable-th">
                                        {translations.openingfloat} {renderSortIcon('openingFloat')}
                                    </th>
                                    <th onClick={() => sortData('totalCashSales')} className="sortable-th">
                                        {translations.cashsales} {renderSortIcon('totalCashSales')}
                                    </th>
                                    <th onClick={() => sortData('expectedCash')} className="sortable-th">
                                        {translations.expectedcash} {renderSortIcon('expectedCash')}
                                    </th>
                                    <th onClick={() => sortData('actualCountedCash')} className="sortable-th">
                                        {translations.countedcash} {renderSortIcon('actualCountedCash')}
                                    </th>
                                    <th onClick={() => sortData('discrepancy')} className="sortable-th">
                                        {translations.discrepancy} {renderSortIcon('discrepancy')}
                                    </th>
                                    <th onClick={() => sortData('status')} className="sortable-th">
                                        {translations.status} {renderSortIcon('status')}
                                    </th>
                                    <th>{translations.action}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedRows.length > 0 ? (
                                    paginatedRows.map((row) => {
                                        const isClosed = String(row.status || '').toUpperCase() === "CLOSED";
                                        const disc = row.discrepancy !== undefined ? row.discrepancy : 0;
                                        const openedStr = row.formattedOpenedAt || (row.openedAt ? new Date(row.openedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : '—');
                                        const closedStr = row.formattedClosedAt || (row.closedAt ? new Date(row.closedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : '—');

                                        return (
                                            <tr key={row._id}>
                                                <td className="font-semibold">#{row.shiftNo || 1}</td>
                                                <td>{row.posstationname || 'Counter Station'}</td>
                                                <td>{row.openedByEmployeeName || 'POS Operator'}</td>
                                                <td>{openedStr}</td>
                                                <td>{closedStr}</td>
                                                <td>{formatAmount(row.openingFloat ?? 0)}</td>
                                                <td>
                                                    <span className="badge-metric cash">{formatAmount(row.totalCashSales ?? 0)}</span>
                                                </td>
                                                <td className="font-semibold">{formatAmount(row.expectedCash ?? 0)}</td>
                                                <td>
                                                    {isClosed ? formatAmount(row.actualCountedCash ?? 0) : '—'}
                                                </td>
                                                <td>
                                                    {isClosed ? (
                                                        <span
                                                            className={`badge-metric ${disc === 0 ? 'cash' : disc > 0 ? 'online' : 'warning'}`}
                                                        >
                                                            {disc === 0 && `${formatAmount(0)} (${translations.balanced})`}
                                                            {disc > 0 && `+${formatAmount(disc)} (${translations.surplus})`}
                                                            {disc < 0 && `-${formatAmount(Math.abs(disc))} (${translations.shortage})`}
                                                        </span>
                                                    ) : (
                                                        <span className="badge-metric pending">
                                                            {translations.inprogress}
                                                        </span>
                                                    )}
                                                </td>
                                                <td>
                                                    <span
                                                        className={`badge-metric ${isClosed ? 'cash' : 'online'}`}
                                                    >
                                                        {isClosed ? (translations.closed) : (translations.open)}
                                                    </span>
                                                </td>
                                                <td>
                                                    {isClosed ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedZReport(row)}
                                                            className="btn-table-action z-report"
                                                            title={translations.viewprintzreport}
                                                        >
                                                            <PrintIcon />
                                                            <span>{translations.zreport}</span>
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedZReport(row)}
                                                            className="btn-table-action x-report"
                                                            title={translations.viewprintxreport}
                                                        >
                                                            <ReceiptLongIcon />
                                                            <span>{translations.xreport}</span>
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan="12" className="no-records-cell">
                                            {translations.norecordsfound}
                                        </td>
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
                        totalRecords={serverTotalRecords}
                    />

                    {/* Z-Report Modal */}
                    {selectedZReport && (
                        <div
                            className="zreport-modal-backdrop"
                            onClick={() => setSelectedZReport(null)}
                        >
                            <div
                                className="zreport-modal-dialog"
                                onClick={(e) => e.stopPropagation()}
                                style={{ maxHeight: "90vh", display: "flex", flexDirection: "column" }}
                            >
                                <div className="zreport-modal-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                                    <div className="zreport-header-title" style={{ display: "flex", alignItems: "center", gap: "8px", marginRight: "auto" }}>
                                        {isZReportClosed ? (
                                            <PrintIcon className="icon-closed" />
                                        ) : (
                                            <ReceiptLongIcon className="icon-open" />
                                        )}
                                        <h5 style={{ margin: 0, textAlign: "left" }}>
                                            {translations.shift} #{selectedZReport.shiftNo} {isZReportClosed ? translations.zreportslip : translations.xreportslip}
                                        </h5>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedZReport(null)}
                                        className="zreport-btn-close"
                                        style={{ marginLeft: "auto" }}
                                    >
                                        <CloseIcon fontSize="small" />
                                    </button>
                                </div>

                                <div id="z-report-printable-slip-report" className="zreport-printable-slip" style={{ overflowY: "auto", flex: "1 1 auto", maxHeight: "calc(90vh - 145px)" }}>
                                    <div className="slip-header-block">
                                        <div className="slip-main-title">
                                            {isZReportClosed ? `*** ${translations.zreport} ***` : `*** ${translations.xreport} ***`}
                                        </div>
                                        <div className={`slip-sub-title ${isZReportClosed ? 'closed' : 'open'}`}>
                                            {isZReportClosed ? translations.endofdaycashreconciliation : translations.livemidshiftdrawerreading}
                                        </div>
                                        <div className="slip-station-text">{translations.station}: {selectedZReport.posstationname}</div>
                                    </div>

                                    <div className="slip-line-item">
                                        <span>{translations.shift}:</span>
                                        <strong>#{selectedZReport.shiftNo}</strong>
                                    </div>
                                    <div className="slip-line-item">
                                        <span>{translations.status}:</span>
                                        <strong className={`slip-status-text ${isZReportClosed ? 'closed' : 'open'}`}>
                                            {isZReportClosed ? translations.closed : translations.open}
                                        </strong>
                                    </div>
                                    <div className="slip-line-item">
                                        <span>{translations.opened}:</span>
                                        <span>{selectedZReport.formattedOpenedAt || (selectedZReport.openedAt ? new Date(selectedZReport.openedAt).toLocaleTimeString() : '—')} ({selectedZReport.openedByEmployeeName || translations.shiftoperator})</span>
                                    </div>
                                    {isZReportClosed && (
                                        <div className="slip-line-item">
                                            <span>{translations.closed}:</span>
                                            <span>{selectedZReport.formattedClosedAt || (selectedZReport.closedAt ? new Date(selectedZReport.closedAt).toLocaleTimeString() : '—')} ({selectedZReport.closedByEmployeeName || translations.shiftoperator})</span>
                                        </div>
                                    )}

                                    <div className="slip-dashed-divider" />

                                    <div className="slip-section-header slip-section-heading" style={{ textAlign: "left", display: "block", width: "100%", marginBottom: "4px" }}>{translations.salesbreakdown}:</div>
                                    <div className="slip-line-item">
                                        <span>{translations.cashsales}:</span>
                                        <strong>{formatAmount(selectedZReport.totalCashSales ?? 0)}</strong>
                                    </div>
                                    <div className="slip-line-item">
                                        <span>{translations.cardsales}:</span>
                                        <strong>{formatAmount(selectedZReport.totalCardSales ?? 0)}</strong>
                                    </div>
                                    <div className="slip-line-item">
                                        <span>{translations.onlinesales}:</span>
                                        <strong>{formatAmount(selectedZReport.totalOnlineSales ?? 0)}</strong>
                                    </div>
                                    <div className="slip-line-item slip-subtotal-row">
                                        <strong>{translations.grosssales}:</strong>
                                        <strong>{formatAmount(selectedZReport.totalGrossSales ?? ((selectedZReport.totalCashSales || 0) + (selectedZReport.totalCardSales || 0) + (selectedZReport.totalOnlineSales || 0)))}</strong>
                                    </div>
                                    {Number(selectedZReport.totalRefunds || 0) > 0 && (
                                        <div className="slip-line-item">
                                            <span>(-) {translations.totalrefunds}:</span>
                                            <strong style={{ color: '#dc2626' }}>-{formatAmount(selectedZReport.totalRefunds)}</strong>
                                        </div>
                                    )}
                                    {Number(selectedZReport.totalRefunds || 0) > 0 && (
                                        <div className="slip-line-item slip-subtotal-row">
                                            <strong>{translations.netsales}:</strong>
                                            <strong>{formatAmount(Math.max(0, (selectedZReport.totalGrossSales ?? ((selectedZReport.totalCashSales || 0) + (selectedZReport.totalCardSales || 0) + (selectedZReport.totalOnlineSales || 0))) - (selectedZReport.totalRefunds || 0)))}</strong>
                                        </div>
                                    )}
                                    <div className="slip-line-item slip-orders-count-row">
                                        <span>{translations.totalpaidorders}:</span>
                                        <span>{selectedZReport.totalOrdersCount ?? 0}</span>
                                    </div>

                                    <div className="slip-dashed-divider" />

                                    <div className="slip-section-header slip-section-heading" style={{ textAlign: "left", display: "block", width: "100%", marginBottom: "4px" }}>{translations.cashreconciliation}:</div>
                                    <div className="slip-line-item">
                                        <span>{translations.openingfloat}:</span>
                                        <span>{formatAmount(selectedZReport.openingFloat ?? 0)}</span>
                                    </div>
                                    <div className="slip-line-item">
                                        <span>(+) {translations.cashsales}:</span>
                                        <span>+{formatAmount(selectedZReport.totalCashSales ?? 0)}</span>
                                    </div>
                                    {((selectedZReport.cashMovements || []).filter(cm => cm.type === "CASH_IN").reduce((sum, cm) => sum + (Number(cm.amount) || 0), 0) > 0) && (
                                        <div className="slip-line-item">
                                            <span>(+) {translations.cashin}:</span>
                                            <span>+{formatAmount((selectedZReport.cashMovements || []).filter(cm => cm.type === "CASH_IN").reduce((sum, cm) => sum + (Number(cm.amount) || 0), 0))}</span>
                                        </div>
                                    )}
                                    {((selectedZReport.cashMovements || []).filter(cm => cm.type === "CASH_OUT").reduce((sum, cm) => sum + (Number(cm.amount) || 0), 0) > 0) && (
                                        <div className="slip-line-item">
                                            <span>(-) {translations.cashout}:</span>
                                            <span>-{formatAmount((selectedZReport.cashMovements || []).filter(cm => cm.type === "CASH_OUT").reduce((sum, cm) => sum + (Number(cm.amount) || 0), 0))}</span>
                                        </div>
                                    )}
                                    {Number(selectedZReport.totalCashRefunds || 0) > 0 && (
                                        <div className="slip-line-item">
                                            <span>(-) {translations.cashrefunds}:</span>
                                            <span>-{formatAmount(selectedZReport.totalCashRefunds)}</span>
                                        </div>
                                    )}
                                    <div className="slip-line-item slip-subtotal-row">
                                        <strong>{translations.expectedcash}:</strong>
                                        <strong>{formatAmount(selectedZReport.expectedCash ?? 0)}</strong>
                                    </div>

                                    {isZReportClosed ? (
                                        <>
                                            <div className="slip-line-item">
                                                <strong>{translations.actualcountedcashlabel}:</strong>
                                                <strong>{formatAmount(selectedZReport.actualCountedCash ?? 0)}</strong>
                                            </div>

                                            <div className="slip-discrepancy-row">
                                                <span>{translations.discrepancy}:</span>
                                                <span className={`disc-val ${(selectedZReport.discrepancy || 0) === 0 ? 'balanced' : (selectedZReport.discrepancy || 0) > 0 ? 'surplus' : 'short'}`}>
                                                    {(selectedZReport.discrepancy || 0) === 0 && `${formatAmount(0)} (${translations.balanced})`}
                                                    {(selectedZReport.discrepancy || 0) > 0 && `+${formatAmount(selectedZReport.discrepancy)} (${translations.surplus})`}
                                                    {(selectedZReport.discrepancy || 0) < 0 && `-${formatAmount(Math.abs(selectedZReport.discrepancy))} (${translations.shortage})`}
                                                </span>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="slip-open-notice">
                                            ℹ️ {translations.shiftopennotice}
                                        </div>
                                    )}

                                    {selectedZReport.closingNotes && (
                                        <div className="slip-closing-note">
                                            {translations.note}: &ldquo;{selectedZReport.closingNotes}&rdquo;
                                        </div>
                                    )}

                                    <div className="slip-footer-tag">
                                        {isZReportClosed ? translations.auditedrecord : translations.livereading}
                                    </div>
                                </div>

                                <div className="zreport-modal-footer" style={{ flexShrink: 0 }}>
                                    <button
                                        type="button"
                                        onClick={() => window.print()}
                                        className="btn btn-secondary btn-print-slip"
                                    >
                                        <PrintIcon fontSize="small" />
                                        <span>{translations.printslip}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedZReport(null)}
                                        className="btn btn-primary btn-close-modal"
                                    >
                                        {translations.close}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}
        </>
    );
};

export default GetRegisterShiftReport;