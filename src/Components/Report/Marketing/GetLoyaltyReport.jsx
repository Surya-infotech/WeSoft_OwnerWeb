import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { Tooltip } from '@mui/material';
import StarsIcon from '@mui/icons-material/Stars';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import RedeemIcon from '@mui/icons-material/Redeem';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import SavingsOutlinedIcon from '@mui/icons-material/SavingsOutlined';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import ViewButton from '../../../Pages/Custom/ViewButton';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import { formatDisplayPhone } from '../../../utils/formatPhone';
import useDebounce from '../../../Hooks/useDebounce';

const DEFAULT_DATE_FILTER = { fromDate: null, toDate: null };

const DEFAULT_KPIS = {
    pointsIssued: 0,
    pointsRedeemed: 0,
    pointsExpired: 0,
    activeAccountsCount: 0,
    activeOutstandingPoints: 0,
    activeLiabilityValue: 0,
    ordersWithLoyaltyDiscount: 0,
    totalLoyaltyDiscountGiven: 0,
    ledgerCount: 0,
    holdersCount: 0,
};

const GetLoyaltyReport = ({
    searchValue,
    selectedFiscalYear,
    selectedBranch,
    dateFilter: externalDateFilter,
    selectedType = 'all',
    activeTab = 'ledger',
    onTabChange,
}) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const debouncedSearch = useDebounce(searchValue, 350);

    const [rows, setRows] = useState([]);
    const [kpis, setKpis] = useState(DEFAULT_KPIS);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortBy, setSortBy] = useState('rawDate');
    const [sortDirection, setSortDirection] = useState('desc');
    const [loading, setLoading] = useState(true);
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const [selectedRowForReason, setSelectedRowForReason] = useState(null);

    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token =
        localStorage.getItem(tokenname) ||
        localStorage.getItem(import.meta.env.VITE_MANAGERTOKEN_NAME);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const dateFilter = externalDateFilter || DEFAULT_DATE_FILTER;

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, dateFilter, selectedBranch, selectedFiscalYear, selectedType, activeTab]);

    useEffect(() => {
        setSortBy(activeTab === 'holders' ? 'availablePoints' : 'rawDate');
        setSortDirection('desc');
    }, [activeTab]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const controller = new AbortController();

        const fetchReportData = async () => {
            if (!selectedBranch || !selectedFiscalYear) {
                setRows([]);
                setKpis(DEFAULT_KPIS);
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
                    sortBy,
                    order: sortDirection,
                    tab: activeTab,
                });

                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
                if (activeTab === 'ledger' && selectedType && selectedType !== 'all') {
                    params.append('type', selectedType);
                }
                if (debouncedSearch && debouncedSearch.trim()) {
                    params.append('search', debouncedSearch.trim());
                }

                const url = `${adminPanelBackendPath}/Owner/Report/GetLoyaltyReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
                const response = await fetch(url, {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                    signal: controller.signal,
                });

                const result = await response.json().catch(() => ({}));
                if (controller.signal.aborted) return;
                if (HandleUnauthorized(result, logoutUser, navigate)) return;

                if (response.ok) {
                    setRows(Array.isArray(result.rows) ? result.rows : []);
                    setKpis(result.kpis || result.summary || DEFAULT_KPIS);
                    setCurrencyDetails(result.currencyDetails || {});
                    setTotalRecords(result.totalRecords || 0);
                    setTotalPages(result.totalPages || 1);
                } else {
                    setRows([]);
                    setKpis(DEFAULT_KPIS);
                    setTotalRecords(0);
                    setTotalPages(1);
                    if (response.status === 403 && result?.code === 'MODULE_LOCKED') {
                        setWarningMessage(translations.loyaltymodulelockeddesc || result.message);
                    } else {
                        setWarningMessage(result?.message || translations.servererror);
                    }
                    setShowWarning(true);
                }
            } catch (err) {
                if (err?.name === 'AbortError') return;
                setRows([]);
                setKpis(DEFAULT_KPIS);
                setTotalRecords(0);
                setTotalPages(1);
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        fetchReportData();
        return () => controller.abort();
    }, [
        adminPanelBackendPath,
        ownerId,
        token,
        logoutUser,
        navigate,
        selectedFiscalYear,
        selectedBranch,
        dateFilter,
        selectedType,
        activeTab,
        debouncedSearch,
        currentPage,
        pageSize,
        sortBy,
        sortDirection,
        translations.servererror,
        translations.loyaltymodulelockeddesc,
    ]);

    const handleSort = (column) => {
        if (sortBy === column) {
            setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortBy(column);
            setSortDirection('desc');
        }
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortBy !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const formatAmount = (amount) =>
        formatCurrencyFromDetails(amount || 0, currencyDetails, reportTableCurrencyOptions);

    const getTypeLabel = (tp) => translations[`loyaltytype_${tp}`] || tp;

    const colSpanCount = activeTab === 'ledger' ? 7 : 6;

    return (
        <div>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            <div className="kpi-summary-cards">
                <div className="kpi-card positive">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.loyaltypointsissued}</span>
                        <span className="kpi-value">{kpis.pointsIssued || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <TrendingUpIcon />
                    </div>
                </div>

                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.loyaltypointsredeemed}</span>
                        <span className="kpi-value">{kpis.pointsRedeemed || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <RedeemIcon />
                    </div>
                </div>

                <div className="kpi-card danger">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.loyaltypointsexpired}</span>
                        <span className="kpi-value">{kpis.pointsExpired || 0}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <EventBusyIcon />
                    </div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.loyaltyactivelibility}</span>
                        <span className="kpi-value">{kpis.activeOutstandingPoints || 0}</span>
                        <span className="kpi-sub">≈ {formatAmount(kpis.activeLiabilityValue || 0)}</span>
                    </div>
                    <div className="kpi-icon-box">
                        <StarsIcon />
                    </div>
                </div>

                <div className="kpi-card highlight">
                    <div className="kpi-info">
                        <span className="kpi-title">{translations.loyaltydiscountgiven}</span>
                        <span className="kpi-value">{formatAmount(kpis.totalLoyaltyDiscountGiven || 0)}</span>
                        <span className="kpi-sub">
                            {kpis.ordersWithLoyaltyDiscount || 0} {translations.orders}
                        </span>
                    </div>
                    <div className="kpi-icon-box">
                        <SavingsOutlinedIcon />
                    </div>
                </div>
            </div>

            {typeof onTabChange === 'function' && (
                <div className="loyaltyreport-tabs">
                    <button
                        type="button"
                        className={`report-tab-pill ${activeTab === 'ledger' ? 'active' : ''}`}
                        onClick={() => onTabChange('ledger')}
                    >
                        <span>{translations.loyaltyledgerhistory}</span>
                        <span className="tab-count-badge">{kpis.ledgerCount || 0}</span>
                    </button>
                    <button
                        type="button"
                        className={`report-tab-pill ${activeTab === 'holders' ? 'active' : ''}`}
                        onClick={() => onTabChange('holders')}
                    >
                        <span>{translations.loyaltytopholders}</span>
                        <span className="tab-count-badge">{kpis.holdersCount || 0}</span>
                    </button>
                </div>
            )}

            <div className="tablediv">
                {loading ? (
                    <TableSkeleton rows={6} columns={colSpanCount} />
                ) : (
                    <table className="loyaltyreporttable">
                        <thead>
                            {activeTab === 'ledger' ? (
                                <tr>
                                    <th onClick={() => handleSort('rawDate')}>
                                        {translations.datetime} {renderSortIcon('rawDate')}
                                    </th>
                                    <th onClick={() => handleSort('customername')}>
                                        {translations.customer} {renderSortIcon('customername')}
                                    </th>
                                    <th onClick={() => handleSort('type')}>
                                        {translations.type} {renderSortIcon('type')}
                                    </th>
                                    <th onClick={() => handleSort('pointsDelta')}>
                                        {translations.loyaltypointsdelta} {renderSortIcon('pointsDelta')}
                                    </th>
                                    <th onClick={() => handleSort('balanceAfter')}>
                                        {translations.loyaltybalanceafter} {renderSortIcon('balanceAfter')}
                                    </th>
                                    <th onClick={() => handleSort('orderno')}>
                                        {translations.orderno} {renderSortIcon('orderno')}
                                    </th>
                                    <th>{translations.loyaltyauditreason}</th>
                                </tr>
                            ) : (
                                <tr>
                                    <th onClick={() => handleSort('customername')}>
                                        {translations.customer} {renderSortIcon('customername')}
                                    </th>
                                    <th onClick={() => handleSort('customerphone')}>
                                        {translations.phonenumber} {renderSortIcon('customerphone')}
                                    </th>
                                    <th onClick={() => handleSort('availablePoints')}>
                                        {translations.loyaltyavailablebalance} {renderSortIcon('availablePoints')}
                                    </th>
                                    <th onClick={() => handleSort('periodEarned')}>
                                        {translations.loyaltypointsissued} {renderSortIcon('periodEarned')}
                                    </th>
                                    <th onClick={() => handleSort('periodRedeemed')}>
                                        {translations.loyaltypointsredeemed} {renderSortIcon('periodRedeemed')}
                                    </th>
                                    <th onClick={() => handleSort('estimatedLiabilityValue')}>
                                        {translations.loyaltyliabilityvalue} {renderSortIcon('estimatedLiabilityValue')}
                                    </th>
                                </tr>
                            )}
                        </thead>
                        <tbody>
                            {rows.length === 0 ? (
                                <tr>
                                    <td colSpan={colSpanCount} className="marketingreport-empty-cell">
                                        {translations.norecordsfound}
                                    </td>
                                </tr>
                            ) : activeTab === 'ledger' ? (
                                rows.map((row) => {
                                    const delta = Number(row.pointsDelta || 0);
                                    return (
                                        <tr key={row._id || row.ledgerId}>
                                            <td>{row.createdAtFormatted || row.createdAt || '-'}</td>
                                            <td>
                                                <div className="cell-primary-text">
                                                    {row.customername || formatDisplayPhone(row.customerphone)}
                                                </div>
                                                {row.customerphone && row.customerphone !== '-' && (
                                                    <div className="cell-subtext">{formatDisplayPhone(row.customerphone)}</div>
                                                )}
                                            </td>
                                            <td>
                                                <span className={`badge-pill ${row.type}`}>
                                                    {getTypeLabel(row.type)}
                                                </span>
                                            </td>
                                            <td className={delta >= 0 ? 'delta-positive' : 'delta-negative'}>
                                                {delta > 0 ? `+${delta}` : delta}
                                            </td>
                                            <td>{row.balanceAfter ?? 0}</td>
                                            <td>
                                                {row.orderno ? (
                                                    row.orderId ? (
                                                        <Tooltip title={translations.vieworderdetails} arrow>
                                                            <button
                                                                type="button"
                                                                className="order-link-btn"
                                                                onClick={() => navigate(`/Home/OrderDetail/${row.orderId}`)}
                                                            >
                                                                #{row.orderno}
                                                            </button>
                                                        </Tooltip>
                                                    ) : (
                                                        `#${row.orderno}`
                                                    )
                                                ) : (
                                                    '-'
                                                )}
                                            </td>
                                            <td>
                                                <div className="action-buttons-cell">
                                                    <ViewButton
                                                        tooltipTitle={translations.viewdetails}
                                                        onClick={() => setSelectedRowForReason(row)}
                                                    />
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                rows.map((h) => (
                                    <tr key={h._id || h.accountId || h.customerphone}>
                                        <td className="cell-primary-text">{h.customername || formatDisplayPhone(h.customerphone)}</td>
                                        <td>{formatDisplayPhone(h.customerphone)}</td>
                                        <td>
                                            <strong>{h.availablePoints || 0}</strong> {translations.loyaltypointsabbr}
                                        </td>
                                        <td className="delta-positive">+{h.periodEarned || 0}</td>
                                        <td>{h.periodRedeemed || 0}</td>
                                        <td>
                                            <strong>{formatAmount(h.estimatedLiabilityValue || 0)}</strong>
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
                onPageSizeChange={(newSize) => {
                    setPageSize(newSize);
                    setCurrentPage(1);
                }}
                totalRecords={totalRecords}
            />

            {selectedRowForReason && (
                <>
                    <div className="modal fade show loyalty-reason-modal" tabIndex="-1" onClick={() => setSelectedRowForReason(null)}>
                        <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
                            <div className="modal-content">
                                <div className="modal-header">
                                    <h5 className="modal-title">
                                        {translations.loyaltyauditreason} - {translations.viewdetails}
                                    </h5>
                                    <button
                                        type="button"
                                        className="btn-close closebtn"
                                        onClick={() => setSelectedRowForReason(null)}
                                        aria-label={translations.close}
                                    />
                                </div>
                                <div className="modal-body loyalty-reason-detail-body">
                                    <div className="detail-hero-card">
                                        <div className="detail-hero-info">
                                            <h4 className="detail-hero-title">
                                                {selectedRowForReason.customername || formatDisplayPhone(selectedRowForReason.customerphone) || '—'}
                                            </h4>
                                            {selectedRowForReason.customerphone && selectedRowForReason.customerphone !== '-' && (
                                                <span className="detail-hero-sub">
                                                    {formatDisplayPhone(selectedRowForReason.customerphone)}
                                                </span>
                                            )}
                                        </div>
                                        <div className="detail-hero-status">
                                            <span className={`badge-pill ${selectedRowForReason.type}`}>
                                                {getTypeLabel(selectedRowForReason.type)}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="detail-grid">
                                        <div className="detail-item">
                                            <span className="detail-label">{translations.datetime}</span>
                                            <span className="detail-value">
                                                {selectedRowForReason.createdAtFormatted || selectedRowForReason.createdAt || '—'}
                                            </span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">{translations.orderno}</span>
                                            <span className="detail-value">
                                                {selectedRowForReason.orderno ? `#${selectedRowForReason.orderno}` : '—'}
                                            </span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">{translations.loyaltypointsdelta}</span>
                                            <span className={`detail-value ${Number(selectedRowForReason.pointsDelta || 0) >= 0 ? 'delta-positive' : 'delta-negative'}`}>
                                                {Number(selectedRowForReason.pointsDelta || 0) > 0
                                                    ? `+${Number(selectedRowForReason.pointsDelta || 0)}`
                                                    : Number(selectedRowForReason.pointsDelta || 0)}
                                            </span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">{translations.loyaltybalanceafter}</span>
                                            <span className="detail-value">
                                                {selectedRowForReason.balanceAfter ?? 0} {translations.loyaltypointsabbr}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="detail-description-box">
                                        <span className="detail-label">{translations.loyaltyauditreason}</span>
                                        <p className="detail-description-text">
                                            {selectedRowForReason.reason || translations.noreasonspecified}
                                        </p>
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        onClick={() => setSelectedRowForReason(null)}
                                    >
                                        {translations.close}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="modal-backdrop fade show modal-backdrop-top" onClick={() => setSelectedRowForReason(null)} />
                </>
            )}
        </div>
    );
};

export default GetLoyaltyReport;
