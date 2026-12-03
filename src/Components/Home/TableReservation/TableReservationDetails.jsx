import PersonIcon from '@mui/icons-material/Person';
import EventIcon from '@mui/icons-material/Event';
import GroupIcon from '@mui/icons-material/Group';
import TableBarIcon from '@mui/icons-material/TableBar';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import NotesIcon from '@mui/icons-material/Notes';
import PhoneIcon from '@mui/icons-material/Phone';
import StorefrontIcon from '@mui/icons-material/Storefront';
import LocationCityIcon from '@mui/icons-material/LocationCity';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import PersonOffIcon from '@mui/icons-material/PersonOff';
import EventSeatIcon from '@mui/icons-material/EventSeat';
import MapIcon from '@mui/icons-material/Map';
import PointOfSaleIcon from '@mui/icons-material/PointOfSale';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CloseIcon from '@mui/icons-material/Close';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import FloorPlanCanvas from '../../ManageTables/FloorPlan/FloorPlanCanvas';
import '../../../Scss/Home/TableReservation/tablereservationdetails.scss';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';

const TableReservationDetails = () => {
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { id } = useParams();
    const { logoutUser, ownerId } = useAuth();
    const { setSelectedBranch } = useBranchFiscal();
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [reservation, setReservation] = useState(null);
    const [loading, setLoading] = useState(true);
    const [statusLogs, setStatusLogs] = useState([]);
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [updating, setUpdating] = useState(false);
    const [updatingAction, setUpdatingAction] = useState(null);
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [rejectionReason, setRejectionReason] = useState("");
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [floorLoading, setFloorLoading] = useState(false);
    const [floorAvailability, setFloorAvailability] = useState({ areas: [], tables: [] });
    const [selectedTableIds, setSelectedTableIds] = useState([]);
    const [combineTables, setCombineTables] = useState(false);
    const [allowCapacityOverride, setAllowCapacityOverride] = useState(false);
    const [assigningTable, setAssigningTable] = useState(false);
    const [confirmAfterAssign, setConfirmAfterAssign] = useState(false);
    const [occupiedPromptOpen, setOccupiedPromptOpen] = useState(false);

    const fetchReservationDetail = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setLoading(true);
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/GetTableReservationDetail/${ownerId}/${id}`, {
                method: 'GET',
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();

            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                const reservationData = result.reservation || result.tablereservation || result;
                setReservation(reservationData);
                setStatusLogs(reservationData?.statusLogs || []);
            }
            else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Table reservation not found": translations.tablereservationnotfound,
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
    }, [navigate, id, ownerId, logoutUser, adminPanelBackendPath, token, translations]);

    useEffect(() => {
        fetchReservationDetail();
    }, [fetchReservationDetail]);

    useEffect(() => {
        if (reservation?.reservationid && translations.reservationdetails) {
            document.title = `#${reservation.reservationid} ${translations.reservationdetails} | ${softwareName}`;
        }
    }, [reservation?.reservationid, translations.reservationdetails, softwareName]);

    const handleShowStatusModal = () => setShowStatusModal(true);

    const openAssignTableModal = useCallback(async (withAutoConfirm = false) => {
        if (!reservation?.branchid || !CheckToken(token, logoutUser, navigate)) return;
        setConfirmAfterAssign(withAutoConfirm);
        setShowAssignModal(true);
        setFloorLoading(true);

        const existingIds = Array.isArray(reservation.assignedTables) && reservation.assignedTables.length > 0
            ? reservation.assignedTables.map((t) => Number(t.tableid)).filter(Boolean)
            : (reservation.tableid ? [Number(reservation.tableid)] : []);
        setSelectedTableIds(existingIds);
        setCombineTables(existingIds.length > 1);
        setAllowCapacityOverride(false);

        try {
            const params = new URLSearchParams({
                date: reservation.reservationdate || '',
                time: reservation.reservationtime || '',
                guests: String(reservation.guest || 0),
                excludeReservationId: reservation._id || '',
                mode: 'staff',
            });
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/ManageTable/GetReservationFloorAvailability/${ownerId}/${reservation.branchid}?${params.toString()}`,
                {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setFloorAvailability({
                    areas: Array.isArray(data.areas) ? data.areas : [],
                    tables: Array.isArray(data.tables) ? data.tables : [],
                });
            } else {
                setFloorAvailability({ areas: [], tables: [] });
                setWarningMessage(data?.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setFloorLoading(false);
        }
    }, [reservation, token, logoutUser, navigate, adminPanelBackendPath, ownerId, translations.servererror]);

    const selectedTablesSummary = useMemo(() => {
        const picked = (floorAvailability.tables || []).filter((t) => selectedTableIds.includes(Number(t.tableid)));
        const totalCap = picked.reduce((acc, t) => acc + (Number(t.capacity) || 0), 0);
        return {
            picked,
            totalCap,
            label: picked.map((t) => t.tableno).join(', '),
        };
    }, [floorAvailability.tables, selectedTableIds]);

    const handleUpdateStatus = async (newStatus, reason = "", actionType = "", extraBody = {}) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setUpdating(true);
            setUpdatingAction(actionType);
            const bodyData = { status: newStatus, ...extraBody };
            if (reason) {
                bodyData.rejectionReason = reason;
            }
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/UpdateTableReservationStatus/${ownerId}/${id}`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify(bodyData)
            });
            const result = await response.json();

            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                const updatedReservation = result.reservation || result.tablereservation || result;
                setReservation(prev => ({
                    ...prev,
                    ...(typeof updatedReservation === 'object' ? updatedReservation : {}),
                    status: newStatus,
                    cancelreason: reason || prev.cancelreason,
                }));
                if (updatedReservation?.statusLogs) {
                    setStatusLogs(updatedReservation.statusLogs);
                }
                setAlertMessage(translations.reservationstatusupdatedsuccessfully);
                setShowRejectModal(false);
                setRejectionReason("");
                setOccupiedPromptOpen(false);
            } else if (response.status === 409 && result.code === 'TABLE_CURRENTLY_OCCUPIED') {
                setOccupiedPromptOpen(true);
            } else if (response.status === 409 && result.code === 'SLOT_TABLE_CONFLICT') {
                setWarningMessage(result.message || translations.servererror);
                setShowWarning(true);
                openAssignTableModal(newStatus === 'Confirmed');
            } else if (response.status === 400 && result.code === 'TABLE_REQUIRED_FOR_SEATING') {
                setWarningMessage(result.message);
                setShowWarning(true);
                openAssignTableModal(false);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Table reservation not found": translations.tablereservationnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(result.message || errorMessages[result.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setUpdating(false);
            setUpdatingAction(null);
        }
    };

    const handleSubmitTableAssignment = async () => {
        if (!selectedTableIds.length) {
            setWarningMessage(translations.pleaseselecttable );
            setShowWarning(true);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setAssigningTable(true);
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Home/AssignReservationTable/${ownerId}/${id}`,
                {
                    method: 'PUT',
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                    body: JSON.stringify({
                        tableIds: selectedTableIds,
                        allowCapacityOverride,
                    }),
                }
            );
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                const updatedRes = result.reservation || result;
                setReservation(updatedRes);
                if (Array.isArray(updatedRes?.statusLogs)) {
                    setStatusLogs(updatedRes.statusLogs);
                }
                setShowAssignModal(false);
                setAlertMessage(translations.tableassignedsuccess );
                if (confirmAfterAssign && updatedRes?.status === 'Pending') {
                    setConfirmAfterAssign(false);
                    await handleUpdateStatus('Confirmed', '', 'confirm');
                } else {
                    setConfirmAfterAssign(false);
                }
            } else {
                setWarningMessage(result?.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setAssigningTable(false);
        }
    };

    const handleConfirm = () => {
        if (!reservation?.tableid && (!Array.isArray(reservation?.assignedTables) || reservation.assignedTables.length === 0)) {
            openAssignTableModal(true);
            return;
        }
        handleUpdateStatus('Confirmed', '', 'confirm');
    };
    const handleReject = () => setShowRejectModal(true);
    const handleRejectSubmit = () => handleUpdateStatus('Rejected', rejectionReason, 'reject');
    const handleNoShow = () => handleUpdateStatus('No Show', '', 'noshow');
    const handleSeated = () => handleUpdateStatus('Seated', '', 'seated');

    const statusTranslations = {
        'Pending': translations.pending,
        'Confirmed': translations.confirmed,
        'Rejected': translations.rejected,
        'Cancelled': translations.cancelled,
        'No Show': translations.noshow,
        'Seated': translations.seated
    };

    const reservationTypeTranslations = {
        'quickseat': translations.quickseat,
        'pickspot': translations.pickspot
    };

    return (<>
        {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="TableReservationDetail-container">
            <div className="reservationdetail-container">
                <div className="reservationdetail-page-head">
                    <h6 className="reservationdetail-headingname">{translations.reservationdetails}</h6>
                    <button
                        type="button"
                        className="reservationdetail-back"
                        onClick={() => navigate('/Home/TableReservation')}
                    >
                        <ArrowBackIcon className="reservationdetail-back-icon" aria-hidden />
                        {translations.back}
                    </button>
                </div>
                <div className="reservationdetail-form-container">
                    <div className="button-container">
                        <div className="right-buttons">
                            <button className="status-button" onClick={handleShowStatusModal}>
                                {translations.viewstatus}
                            </button>
                            {['Pending', 'Confirmed'].includes(reservation?.status) && (
                                <button
                                    type="button"
                                    className="status-button assign-table-button"
                                    onClick={() => openAssignTableModal(false)}
                                    disabled={updating}
                                >
                                    <MapIcon />
                                    {reservation?.tableno
                                        ? (translations.changetable )
                                        : (translations.assigntable )}
                                </button>
                            )}
                            {reservation?.status === 'Seated' && (
                                <>
                                    <button
                                        type="button"
                                        className="status-button confirm-button"
                                        onClick={() => {
                                            if (reservation?.branchid) {
                                                setSelectedBranch(reservation.branchid);
                                            }
                                            const tableIds = Array.isArray(reservation.assignedTables) && reservation.assignedTables.length > 0
                                                ? reservation.assignedTables.map((t) => Number(t.tableid)).filter(Boolean)
                                                : (reservation.tableid ? [Number(reservation.tableid)] : []);
                                            navigate('/Home/POS', {
                                                state: {
                                                    prefillReservation: {
                                                        reservationid: reservation.reservationid,
                                                        branchid: reservation.branchid,
                                                        phone: reservation.phone || "",
                                                        customername: reservation.customername || "",
                                                        tableIds,
                                                    },
                                                },
                                            });
                                        }}
                                    >
                                        <PointOfSaleIcon />
                                        {translations.takeorderinpos }
                                    </button>
                                    <button
                                        type="button"
                                        className="status-button assign-table-button"
                                        onClick={() => navigate('/Home/TableOrders')}
                                    >
                                        <TableBarIcon />
                                        {translations.tableorders }
                                    </button>
                                </>
                            )}
                            {reservation?.status === 'Pending' && (
                                <>
                                    <button
                                        type="button"
                                        className="status-button confirm-button"
                                        onClick={handleConfirm}
                                        disabled={updating}
                                    >
                                        <CheckCircleIcon />
                                        {updatingAction === 'confirm' ? (translations.updating) : (translations.confirm)}
                                    </button>
                                    <button
                                        type="button"
                                        className="status-button reject-button"
                                        onClick={handleReject}
                                        disabled={updating}
                                    >
                                        <CancelIcon />
                                        {translations.reject}
                                    </button>
                                </>
                            )}
                            {reservation?.status === 'Confirmed' && (
                                <>
                                    <button
                                        type="button"
                                        className="status-button seated-button"
                                        onClick={handleSeated}
                                        disabled={updating}
                                    >
                                        <EventSeatIcon />
                                        {updatingAction === 'seated' ? (translations.updating) : (translations.seated)}
                                    </button>
                                    <button
                                        type="button"
                                        className={`status-button noshow-button ${reservation?.graceInfo?.isGraceExpired ? 'noshow-urgent' : ''}`}
                                        onClick={handleNoShow}
                                        disabled={updating}
                                    >
                                        <PersonOffIcon />
                                        {updatingAction === 'noshow' ? (translations.updating) : (translations.noshow)}
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    {loading ? (
                        <LoadingSpinner type="detail" />
                    ) : reservation && (
                        <div className="reservationdetail-card">
                            <div className="reservation-header-row">
                                <div className="reservation-header-title">
                                    <span className="reservation-number-title">
                                        {translations.reservation} #{reservation.reservationid}
                                    </span>
                                </div>
                                <div className="status-group">
                                    <span className={`status ${reservation.status?.replace(/\s+/g, '-').toLowerCase()}`}>
                                        {statusTranslations[reservation.status]}
                                    </span>
                                    <span className={`reservation-type ${reservation.reservationtype?.toLowerCase()}`}>
                                        {reservationTypeTranslations[reservation.reservationtype]}
                                    </span>
                                </div>
                            </div>

                            <div className="detail-section">
                                {(reservation.graceInfo?.isGraceExpired || reservation.graceInfo?.isWithinGrace) && (
                                    <div className={`detail-row grace-alert-row ${reservation.graceInfo.isGraceExpired ? 'expired' : 'active'}`}>
                                        <p>
                                            <PersonOffIcon className="icon-grace" />
                                            {reservation.graceInfo.isGraceExpired
                                                ? `${translations.graceexpiredbanner } (${reservation.graceInfo.minutesOverdue}m overdue · grace: ${reservation.graceInfo.noShowGraceMinutes}m).`
                                                : `${translations.graceactivebanner } (${reservation.graceInfo.minutesRemaining}m remaining · grace: ${reservation.graceInfo.noShowGraceMinutes}m).`}
                                        </p>
                                    </div>
                                )}
                                <div className="detail-row date-time-row">
                                    <p>
                                        <EventIcon className="icon-event" />
                                        {reservation.reservationdate} {reservation.reservationtime}
                                    </p>
                                    {reservation.guest && (
                                        <p className="right-aligned">
                                            <GroupIcon className="icon-group" />
                                            {reservation.guest} {reservation.guest === 1 ? 'Guest' : 'Guests'}
                                        </p>
                                    )}
                                </div>

                                <div className="detail-row">
                                    <p>
                                        <PersonIcon className="icon-person" />
                                        {reservation.customername || '-'}
                                        {reservation.membership && (reservation.membership.planname || reservation.membership.badgeText || reservation.membership.priorityReservation) ? (
                                            <span
                                                style={{
                                                    display: "inline-block",
                                                    marginLeft: 8,
                                                    padding: "2px 8px",
                                                    borderRadius: 999,
                                                    fontSize: 11,
                                                    fontWeight: 700,
                                                    color: "#fff",
                                                    backgroundColor: reservation.membership.badgeColor || "#0d9488",
                                                }}
                                            >
                                                {reservation.membership.badgeText || "VIP"}
                                                {reservation.membership.planname ? ` · ${reservation.membership.planname}` : ""}
                                            </span>
                                        ) : null}
                                    </p>
                                    <p className="right-aligned">
                                        <PhoneIcon className="icon-phone" />
                                        {reservation.phone || '-'}
                                    </p>
                                </div>

                                <div className="detail-row">
                                    <p>
                                        <StorefrontIcon className="icon-store" />
                                        {reservation.businessname}
                                    </p>
                                    <p className="right-aligned">
                                        <LocationCityIcon className="icon-city" />
                                        {reservation.branchname}
                                    </p>
                                </div>

                                {(reservation.areaname || reservation.tableno) ? (
                                    <div className="detail-row">
                                        {reservation.areaname && (
                                            <p>
                                                <LocationOnIcon className="icon-location" />
                                                {reservation.areaname}
                                            </p>
                                        )}
                                        {reservation.tableno && (
                                            <p className="right-aligned">
                                                <TableBarIcon className="icon-table" />
                                                {reservation.tableno}
                                                {reservation.capacity ? ` (${reservation.capacity} ${translations.seats })` : ''}
                                                {reservation.tableAssignedBy ? ` · ${reservation.tableAssignedBy}` : ''}
                                            </p>
                                        )}
                                    </div>
                                ) : (
                                    <div className="detail-row">
                                        <p style={{ color: '#b45309', fontWeight: 600 }}>
                                            <TableBarIcon className="icon-table" />
                                            {translations.tableunassignednote }
                                        </p>
                                    </div>
                                )}

                                {reservation.linkedOrderNo != null && (
                                    <div className="detail-row">
                                        <p style={{ color: '#0f766e', fontWeight: 700 }}>
                                            <PointOfSaleIcon style={{ color: '#0d9488' }} />
                                            {translations.orderno }: #{reservation.linkedOrderNo}
                                        </p>
                                    </div>
                                )}

                                {reservation.specialnotes && (
                                    <div className="detail-row special-notes">
                                        <p>
                                            <NotesIcon className="icon-notes" />
                                            {reservation.specialnotes}
                                        </p>
                                    </div>
                                )}

                                {reservation.cancelreason && (reservation.status === 'Rejected' || reservation.status === 'Cancelled') && (
                                    <div className="detail-row rejection-reason">
                                        <div className="rejection-reason-content">
                                            <div className="rejection-reason-title">
                                                <CancelIcon className="icon-cancel" />
                                                <strong>
                                                    {reservation.status === 'Rejected'
                                                        ? (translations.rejectionreason)
                                                        : (translations.cancellationreason)}:
                                                </strong>
                                            </div>
                                            <p className="rejection-reason-text">
                                                {reservation.cancelreason}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {showStatusModal && (
                        <div className="modal-overlay" onClick={() => setShowStatusModal(false)}>
                            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                                <h4>{translations.statushistory}</h4>
                                <div className="step-progress">
                                    {statusLogs.length > 0 ? (
                                        statusLogs.map((log, index) => (
                                            <div key={index} className={`step ${log.newStatus?.replace(/\s+/g, '-').toLowerCase() || ''}`}>
                                                <div className="circle"></div>
                                                <div className="step-content">
                                                    <p className={`log-status ${log.newStatus?.replace(/\s+/g, '-').toLowerCase() || ''}`}>
                                                        {statusTranslations[log.newStatus] || log.newStatus}
                                                    </p>
                                                    <p className="log-time">{log.updatedAt}</p>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <p>{translations.nostatushistoryfoundreservation}</p>
                                    )}
                                </div>
                                <button onClick={() => setShowStatusModal(false)}>{translations.close}</button>
                            </div>
                        </div>
                    )}

                    {showRejectModal && (
                        <div className="modal-overlay" onClick={() => { setShowRejectModal(false); setRejectionReason(""); }}>
                            <div className="modal-content reject-modal" onClick={(e) => e.stopPropagation()}>
                                <h4>
                                    <CancelIcon />
                                    {translations.rejectreservation}
                                </h4>
                                <div className="reject-form">
                                    <label htmlFor="rejectionReason">
                                        {translations.rejectionreason}
                                    </label>
                                    <textarea
                                        id="rejectionReason"
                                        value={rejectionReason}
                                        onChange={(e) => setRejectionReason(e.target.value)}
                                        placeholder={translations.enterrejectionreason}
                                        rows={4}
                                    />
                                </div>
                                <div className="modal-buttons">
                                    <button
                                        className="modal-cancel-btn"
                                        onClick={() => { setShowRejectModal(false); setRejectionReason(""); }}
                                        disabled={updating}
                                    >
                                        {translations.close}
                                    </button>
                                    <button
                                        className="modal-submit-btn"
                                        onClick={handleRejectSubmit}
                                        disabled={updating}
                                    >
                                        {updating ? (translations.updating) : (translations.submit)}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {showAssignModal && (
                        <div className="modal-overlay" onClick={() => { setShowAssignModal(false); setConfirmAfterAssign(false); }}>
                            <div className="modal-content floor-assign-modal" onClick={(e) => e.stopPropagation()}>
                                <div className="floor-assign-top">
                                    <div className="floor-assign-title-wrap">
                                        <h4>
                                            <MapIcon />
                                            {confirmAfterAssign
                                                ? (translations.assigntablebeforeconfirm )
                                                : (translations.assignspecifictable )}
                                        </h4>
                                        <p className="floor-assign-sub">
                                            #{reservation?.reservationid} · {reservation?.reservationdate} {reservation?.reservationtime}
                                            {reservation?.guest ? ` · ${reservation.guest} ${translations.guest }` : ''}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        className="floor-close-icon"
                                        onClick={() => { setShowAssignModal(false); setConfirmAfterAssign(false); }}
                                    >
                                        <CloseIcon fontSize="small" />
                                    </button>
                                </div>

                                <div className="floor-assign-options">
                                    <label className="floor-checkbox-label">
                                        <input
                                            type="checkbox"
                                            checked={combineTables}
                                            onChange={(e) => {
                                                const checked = e.target.checked;
                                                setCombineTables(checked);
                                                if (!checked && selectedTableIds.length > 1) {
                                                    setSelectedTableIds([selectedTableIds[0]]);
                                                }
                                            }}
                                        />
                                        <span>{translations.combinetables }</span>
                                    </label>
                                    <label className="floor-checkbox-label">
                                        <input
                                            type="checkbox"
                                            checked={allowCapacityOverride}
                                            onChange={(e) => setAllowCapacityOverride(e.target.checked)}
                                        />
                                        <span>{translations.overridecapacity }</span>
                                    </label>
                                    {selectedTablesSummary.picked.length > 0 && (
                                        <span className="floor-selected-pill">
                                            {translations.selected }: {selectedTablesSummary.label} ({selectedTablesSummary.totalCap} {translations.seats })
                                        </span>
                                    )}
                                </div>

                                <div className="floor-assign-body">
                                    {floorLoading ? (
                                        <LoadingSpinner type="form" fields={4} />
                                    ) : (
                                        <FloorPlanCanvas
                                            mode="picker"
                                            areas={floorAvailability.areas}
                                            tables={floorAvailability.tables}
                                            selectedTableIds={selectedTableIds}
                                            onSelectionChange={setSelectedTableIds}
                                            allowMultiSelect={combineTables}
                                            allowUnderCapacitySelect={allowCapacityOverride || combineTables}
                                            compact
                                        />
                                    )}
                                </div>

                                <div className="modal-buttons">
                                    <button
                                        type="button"
                                        className="modal-cancel-btn"
                                        onClick={() => { setShowAssignModal(false); setConfirmAfterAssign(false); }}
                                        disabled={assigningTable}
                                    >
                                        {translations.cancel}
                                    </button>
                                    <button
                                        type="button"
                                        className="modal-submit-btn assign-submit"
                                        onClick={handleSubmitTableAssignment}
                                        disabled={assigningTable || selectedTableIds.length === 0}
                                    >
                                        {assigningTable
                                            ? (translations.updating )
                                            : confirmAfterAssign
                                                ? (translations.assignandconfirm )
                                                : (translations.assigntable )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {occupiedPromptOpen && (
                        <div className="modal-overlay" onClick={() => setOccupiedPromptOpen(false)}>
                            <div className="modal-content occupied-modal" onClick={(e) => e.stopPropagation()}>
                                <div className="occupied-modal-icon">
                                    <WarningAmberIcon />
                                </div>
                                <h4>{translations.tableoccupiedtitle }</h4>
                                <p className="occupied-modal-desc">
                                    {translations.tableoccupiedprompt }
                                </p>
                                <div className="modal-buttons">
                                    <button
                                        type="button"
                                        className="modal-cancel-btn"
                                        onClick={() => {
                                            setOccupiedPromptOpen(false);
                                            openAssignTableModal(false);
                                        }}
                                    >
                                        {translations.changetable }
                                    </button>
                                    <button
                                        type="button"
                                        className="modal-submit-btn seat-anyway-btn"
                                        onClick={() => handleUpdateStatus('Seated', '', 'seated', { forceSeat: true })}
                                        disabled={updating}
                                    >
                                        {updatingAction === 'seated' ? translations.updating : (translations.forceseat )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    </>);
};

export default TableReservationDetails;