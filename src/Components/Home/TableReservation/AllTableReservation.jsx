import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import Tooltip from '@mui/material/Tooltip';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import '../../../Scss/Home/TableReservation/alltablereservation.scss';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import useDebounce from '../../../Hooks/useDebounce';

const AllTableReservation = ({ searchValue = "", selectedFiscalYear, selectedBranch }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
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
    }, [navigate, selectedFiscalYear, selectedBranch, ownerId, token, logoutUser, adminPanelBackendPath, translations, currentPage, pageSize, sortColumn, sortDirection, debouncedSearch]);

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
        'Confirmed': translations.confirmed,
        'Rejected': translations.rejected,
        'Cancelled': translations.cancelled,
        'No Show': translations.noshow,
        'Seated': translations.seated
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
                                                style={{
                                                    display: "inline-block",
                                                    marginLeft: 6,
                                                    padding: "1px 7px",
                                                    borderRadius: 999,
                                                    fontSize: 11,
                                                    fontWeight: 700,
                                                    color: "#fff",
                                                    backgroundColor: reservation.membership.badgeColor || "#0d9488",
                                                }}
                                            >
                                                {reservation.membership.badgeText || "VIP"}
                                                {reservation.membership.priorityReservation ? " · Priority" : ""}
                                            </span>
                                        ) : null}
                                    </td>
                                    <td>{reservation.guest || '-'}</td>
                                    <td>{reservation.areaname || '-'}</td>
                                    <td>
                                        {reservation.tableno ? (
                                            reservation.tableno
                                        ) : ['Pending', 'Confirmed'].includes(reservation.status) ? (
                                            <span
                                                style={{
                                                    display: "inline-block",
                                                    padding: "2px 8px",
                                                    borderRadius: 999,
                                                    fontSize: 11,
                                                    fontWeight: 700,
                                                    backgroundColor: "#FEF3C7",
                                                    color: "#B45309",
                                                }}
                                            >
                                                {translations.unassigned }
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
                                        <div style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                                            <span className={`status ${reservation.status?.replace(/\s+/g, '-').toLowerCase()}`}>
                                                {statusTranslations[reservation.status]}
                                            </span>
                                            {reservation.linkedOrderNo != null && (
                                                <span
                                                    style={{
                                                        display: "inline-block",
                                                        padding: "2px 8px",
                                                        borderRadius: 999,
                                                        fontSize: 11,
                                                        fontWeight: 700,
                                                        backgroundColor: "#CCFBF1",
                                                        color: "#0F766E",
                                                    }}
                                                >
                                                    #{reservation.linkedOrderNo}
                                                </span>
                                            )}
                                            {reservation.graceInfo?.graceStatus === 'grace_expired' && (
                                                <span
                                                    style={{
                                                        display: "inline-block",
                                                        padding: "2px 8px",
                                                        borderRadius: 999,
                                                        fontSize: 11,
                                                        fontWeight: 700,
                                                        backgroundColor: "#FEE2E2",
                                                        color: "#B91C1C",
                                                    }}
                                                >
                                                    {translations.graceexpired } ({reservation.graceInfo.minutesOverdue}m)
                                                </span>
                                            )}
                                            {reservation.graceInfo?.graceStatus === 'in_grace' && (
                                                <span
                                                    style={{
                                                        display: "inline-block",
                                                        padding: "2px 8px",
                                                        borderRadius: 999,
                                                        fontSize: 11,
                                                        fontWeight: 700,
                                                        backgroundColor: "#FEF3C7",
                                                        color: "#B45309",
                                                    }}
                                                >
                                                    {translations.gracewindowleft }: {reservation.graceInfo.minutesRemaining}m
                                                </span>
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