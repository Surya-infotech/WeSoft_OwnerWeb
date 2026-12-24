import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import Tooltip from '@mui/material/Tooltip';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import usePermissions from '../../../Hooks/usePermissions';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import '../../../Scss/Home/TableReservation/alltablereservation.scss';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import useDebounce from '../../../Hooks/useDebounce';

const AllTableReservation = ({ searchValue = "", selectedFiscalYear, selectedBranch, refreshTrigger = 0 }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { canView } = usePermissions();
    const canViewCustomer = canView('customer');
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [reservations, setReservations] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState("reservationid");
    const [sortDirection, setSortDirection] = useState("desc");
    const [loading, setLoading] = useState(true);

    const debouncedSearch = useDebounce(searchValue, 350);

    // Reset pagination to page 1 whenever search, branch, fiscal year, or page size changes
    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, selectedFiscalYear, selectedBranch, pageSize]);

    const fetchReservations = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedFiscalYear || !selectedBranch) {
            setReservations([]);
            setTotalRecords(0);
            setTotalPages(1);
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            const queryParams = new URLSearchParams();
            queryParams.set("page", currentPage);
            queryParams.set("limit", pageSize);
            if (sortColumn) queryParams.set("sortBy", sortColumn);
            if (sortDirection) queryParams.set("order", sortDirection);
            if (debouncedSearch?.trim()) queryParams.set("search", debouncedSearch.trim());

            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/GetAllTableReservations/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${queryParams.toString()}`, {
                method: 'GET',
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });

            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                if (result && typeof result.totalRecords === "number") {
                    setReservations(Array.isArray(result.tablereservations) ? result.tablereservations : (Array.isArray(result.data) ? result.data : []));
                    setTotalRecords(result.totalRecords);
                    setTotalPages(result.totalPages || 1);
                } else if (Array.isArray(result.tablereservations)) {
                    setReservations(result.tablereservations);
                    setTotalRecords(result.tablereservations.length);
                    setTotalPages(Math.ceil(result.tablereservations.length / pageSize) || 1);
                } else if (Array.isArray(result)) {
                    setReservations(result);
                    setTotalRecords(result.length);
                    setTotalPages(Math.ceil(result.length / pageSize) || 1);
                } else {
                    setReservations([]);
                    setTotalRecords(0);
                    setTotalPages(1);
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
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
    }, [navigate, selectedFiscalYear, selectedBranch, ownerId, token, logoutUser, adminPanelBackendPath, translations, currentPage, pageSize, sortColumn, sortDirection, debouncedSearch, refreshTrigger]);

    useEffect(() => {
        fetchReservations();
    }, [fetchReservations]);

    const sortReservations = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const statusTranslations = {
        'Pending': translations.pending,
        'Pending Payment': translations.pendingpayment,
        'Confirmed': translations.confirmed,
        'Rejected': translations.rejected,
        'Cancelled': translations.cancelled,
        'Expired': translations.expired,
        'No Show': translations.noshow,
        'Seated': translations.seated,
        'Completed': translations.completed
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const reservationTypeTranslations = {
        'quickseat': translations.quickseat,
        'pickspot': translations.pickspot
    };

    const visibleReservations = reservations;
    const handleReservationClick = (id) => navigate(`/Home/TableReservationDetails/${id}`);
    const handleGuest360Click = (e, reservation) => {
        e.stopPropagation();
        if (reservation?.customerMongoId) {
            navigate(`/Management/Customer/${reservation.customerMongoId}`);
            return;
        }
        const cid = reservation?.customerid != null && Number(reservation.customerid) > 0 ? Number(reservation.customerid) : 0;
        const phoneParam = reservation?.phone ? `?phone=${encodeURIComponent(reservation.phone)}` : '';
        if (!cid && !phoneParam) return;
        navigate(`/Management/Customer/${cid}${phoneParam}`);
    };

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={8} rows={8} />
            ) : (
                <table className="reservationtable">
                    <thead>
                        <tr>
                            <th onClick={() => sortReservations('reservationid')}>{translations.reservationno} {renderSortIcon('reservationid')}</th>
                            <th>{translations.reservationdatetime}</th>
                            <th onClick={() => sortReservations('customername')}>{translations.Customer} {renderSortIcon('customername')}</th>
                            <th onClick={() => sortReservations('guest')}>{translations.guest} {renderSortIcon('guest')}</th>
                            <th onClick={() => sortReservations('areaname')}>{translations.area} {renderSortIcon('areaname')}</th>
                            <th>{translations.tableno}</th>
                            <th onClick={() => sortReservations('reservationtype')}>{translations.reservationtype} {renderSortIcon('reservationtype')}</th>
                            <th onClick={() => sortReservations('status')}>{translations.status} {renderSortIcon('status')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleReservations.length > 0 ? (
                            visibleReservations.map((reservation, index) => (
                                <tr key={index}>
                                    <td onClick={() => handleReservationClick(reservation._id)} className="tdclick">
                                        <Tooltip title={translations.viewreservationdetails} arrow>
                                            <span>#{reservation.reservationid}</span>
                                        </Tooltip>
                                    </td>
                                    <td>{reservation.reservationdate} {reservation.reservationtime}</td>
                                    <td>
                                        <span>{reservation.customername}</span>
                                        {reservation.membership && (reservation.membership.planname || reservation.membership.badgeText || reservation.membership.priorityReservation) ? (
                                            <span
                                                className="res-vip-badge"
                                                style={{ backgroundColor: reservation.membership.badgeColor || "#6200EA" }}
                                            >
                                                {reservation.membership.badgeText || "VIP"}
                                                {reservation.membership.priorityReservation ? " · Priority" : ""}
                                            </span>
                                        ) : null}
                                        {canViewCustomer && (reservation.customerMongoId || reservation.customerid > 0 || reservation.phone) && (
                                            <Tooltip title={translations.view360profile} arrow>
                                                <button
                                                    type="button"
                                                    className="res-guest360-btn"
                                                    onClick={(e) => handleGuest360Click(e, reservation)}
                                                >
                                                    {translations.guest360badge}
                                                </button>
                                            </Tooltip>
                                        )}
                                    </td>
                                    <td>{reservation.guest || '-'}</td>
                                    <td>{reservation.areaname || '-'}</td>
                                    <td>
                                        {reservation.tableno ? (
                                            reservation.tableno
                                        ) : ['Pending', 'Confirmed'].includes(reservation.status) ? (
                                            <span className="res-pill is-amber">
                                                {translations.unassigned}
                                            </span>
                                        ) : (
                                            '-'
                                        )}
                                    </td>
                                    <td>
                                        <span className={`reservation-type ${reservation.reservationtype?.toLowerCase()}`}>
                                            {reservationTypeTranslations[reservation.reservationtype]}
                                        </span>
                                    </td>
                                    <td>
                                        <div className="status-cell-stack">
                                            <span className={`status ${reservation.status?.replace(/\s+/g, '-').toLowerCase()}`}>
                                                {statusTranslations[reservation.status] || reservation.status}
                                            </span>
                                            {(reservation.linkedOrderNo != null || reservation.graceInfo?.graceStatus === 'grace_expired' || reservation.graceInfo?.graceStatus === 'in_grace' || reservation.deposit?.required) && (
                                                <div className="status-sub-badges">
                                                    {reservation.deposit?.required && (() => {
                                                        const dep = reservation.deposit;
                                                        const sym = dep.currencySymbol || (dep.currency ? `${dep.currency} ` : '$');
                                                        const amt = Number(dep.amount || 0).toFixed(2);
                                                        if (dep.status === 'paid' || dep.status === 'applied_to_bill') {
                                                            return (
                                                                <span className="res-pill is-green">
                                                                    {dep.status === 'applied_to_bill' ? translations.depositappliedbadge : translations.depositpaid} · {sym}{amt}
                                                                </span>
                                                            );
                                                        }
                                                        if (dep.status === 'pending_payment') {
                                                            return (
                                                                <span className="res-pill is-amber">
                                                                    {translations.depositduebadge} · {sym}{amt}
                                                                </span>
                                                            );
                                                        }
                                                        if (dep.status === 'refunded' || dep.status === 'partially_refunded') {
                                                            return (
                                                                <span className="res-pill is-indigo">
                                                                    {dep.status === 'refunded' ? translations.depositrefundedbadge : translations.partialrefundbadge} · {sym}{Number(dep.refundedAmount || amt).toFixed(2)}
                                                                </span>
                                                            );
                                                        }
                                                        if (dep.status === 'forfeited') {
                                                            return (
                                                                <span className="res-pill is-red">
                                                                    {translations.depositforfeitedbadge} · {sym}{amt}
                                                                </span>
                                                            );
                                                        }
                                                        if (Number(dep.amount) === 0 && dep.refundReason) {
                                                            return (
                                                                <span className="res-pill is-sky">
                                                                    {translations.depositwaivedbadge}
                                                                </span>
                                                            );
                                                        }
                                                        return null;
                                                    })()}
                                                    {reservation.linkedOrderNo != null && (
                                                        <span className="res-pill is-teal">
                                                            #{reservation.linkedOrderNo}
                                                        </span>
                                                    )}
                                                    {reservation.graceInfo?.graceStatus === 'grace_expired' && (
                                                        <span className="res-pill is-red">
                                                            {translations.graceexpired} ({reservation.graceInfo.minutesOverdue}m)
                                                        </span>
                                                    )}
                                                    {reservation.graceInfo?.graceStatus === 'in_grace' && (
                                                        <span className="res-pill is-amber">
                                                            {translations.gracewindowleft}: {reservation.graceInfo.minutesRemaining}m
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="8">{translations.noreservationsfound}</td>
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
    </>);
};

export default AllTableReservation;