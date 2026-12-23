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
import PaymentsIcon from '@mui/icons-material/Payments';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import GppGoodIcon from '@mui/icons-material/GppGood';
import ReplayIcon from '@mui/icons-material/Replay';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import usePermissions from '../../../Hooks/usePermissions';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import FloorPlanCanvas from '../../ManageTables/FloorPlan/FloorPlanCanvas';
import PayByQrLinkModal from '../../Home/Order/PayByQrLinkModal';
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
    const { canView } = usePermissions();
    const canViewCustomer = canView('customer');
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
    const [showCollectDepositModal, setShowCollectDepositModal] = useState(false);
    const [collectMethod, setCollectMethod] = useState("Cash");
    const [collectingDeposit, setCollectingDeposit] = useState(false);
    const [showPayLinkModal, setShowPayLinkModal] = useState(false);
    const [showWaiveModal, setShowWaiveModal] = useState(false);
    const [waiveManagerPin, setWaiveManagerPin] = useState("");
    const [waiveReason, setWaiveReason] = useState("");
    const [waivingDeposit, setWaivingDeposit] = useState(false);
    const [showCancelModal, setShowCancelModal] = useState(false);
    const [cancellationReason, setCancellationReason] = useState("");
    const [cancelOverrideEnabled, setCancelOverrideEnabled] = useState(false);
    const [cancelOverridePin, setCancelOverridePin] = useState("");
    const [cancelOverrideAmount, setCancelOverrideAmount] = useState("");
    const [showRefundModal, setShowRefundModal] = useState(false);
    const [refundAmountInput, setRefundAmountInput] = useState("");
    const [refundManagerPin, setRefundManagerPin] = useState("");
    const [refundReasonInput, setRefundReasonInput] = useState("");
    const [processingRefund, setProcessingRefund] = useState(false);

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
                if (result.refundFailed) {
                    setWarningMessage(result.refundError || result.message || translations.reservationcancelledrefundfailed);
                    setShowWarning(true);
                } else {
                    setAlertMessage(result.message || translations.reservationstatusupdatedsuccessfully);
                }
                setShowRejectModal(false);
                setRejectionReason("");
                setShowCancelModal(false);
                setCancellationReason("");
                setCancelOverrideEnabled(false);
                setCancelOverridePin("");
                setCancelOverrideAmount("");
                setOccupiedPromptOpen(false);
                fetchReservationDetail();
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
            setWarningMessage(translations.pleaseselecttable);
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
                setAlertMessage(translations.tableassignedsuccess);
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

    const handleOpenCancelModal = () => {
        const dep = reservation?.deposit || {};
        const remaining = Math.max(0, Number(dep.amount || 0) - Number(dep.refundedAmount || 0));
        setCancellationReason("");
        setCancelOverrideEnabled(false);
        setCancelOverridePin("");
        setCancelOverrideAmount(remaining > 0 ? String(remaining.toFixed(2)) : "");
        setShowCancelModal(true);
    };

    const handleCancelSubmit = async () => {
        if (!cancellationReason.trim()) {
            setWarningMessage(translations.pleaseentercancellationreason);
            setShowWarning(true);
            return;
        }
        const extra = {};
        if (cancelOverrideEnabled) {
            if (!cancelOverridePin.trim()) {
                setWarningMessage(translations.managerpingoodwillrequired);
                setShowWarning(true);
                return;
            }
            extra.isManagerOverride = true;
            extra.managerPin = cancelOverridePin.trim();
            extra.overrideReason = cancellationReason.trim();
            if (cancelOverrideAmount !== "" && Number(cancelOverrideAmount) >= 0) {
                extra.overrideAmount = Number(cancelOverrideAmount);
            }
        }
        await handleUpdateStatus('Cancelled', cancellationReason.trim(), 'cancel', extra);
    };

    const handleOpenGoodwillRefundModal = () => {
        const dep = reservation?.deposit || {};
        const remaining = Math.max(0, Number(dep.amount || 0) - Number(dep.refundedAmount || 0));
        setRefundAmountInput(remaining > 0 ? String(remaining.toFixed(2)) : "");
        setRefundManagerPin("");
        setRefundReasonInput("");
        setShowRefundModal(true);
    };

    const handleRetryRefund = async () => {
        if (!reservation?._id || !CheckToken(token, logoutUser, navigate)) return;
        setProcessingRefund(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/RefundReservationDeposit/${ownerId}/${reservation._id}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify({ isRetry: true }),
            });
            const result = await response.json().catch(() => ({}));
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setAlertMessage(result.message || translations.depositrefundretriedsuccess);
                await fetchReservationDetail();
            } else {
                setWarningMessage(result?.message || translations.servererror);
                setShowWarning(true);
                await fetchReservationDetail();
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setProcessingRefund(false);
        }
    };

    const handleGoodwillRefundSubmit = async () => {
        if (!reservation?._id || !CheckToken(token, logoutUser, navigate)) return;
        if (!refundManagerPin.trim()) {
            setWarningMessage(translations.managerpinoverrideerr);
            setShowWarning(true);
            return;
        }
        if (!refundReasonInput.trim()) {
            setWarningMessage(translations.reasonoverrideerr);
            setShowWarning(true);
            return;
        }
        setProcessingRefund(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/RefundReservationDeposit/${ownerId}/${reservation._id}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify({
                    amount: refundAmountInput !== "" ? Number(refundAmountInput) : null,
                    managerPin: refundManagerPin.trim(),
                    reason: refundReasonInput.trim(),
                    isRetry: false,
                }),
            });
            const result = await response.json().catch(() => ({}));
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setShowRefundModal(false);
                setAlertMessage(result.message || translations.depositrefundprocessedsuccess);
                await fetchReservationDetail();
            } else {
                setWarningMessage(result?.message || translations.servererror);
                setShowWarning(true);
                await fetchReservationDetail();
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setProcessingRefund(false);
        }
    };

    const handleCollectDepositSubmit = async () => {
        if (!reservation?._id || !CheckToken(token, logoutUser, navigate)) return;
        setCollectingDeposit(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/CollectReservationDeposit/${ownerId}/${reservation._id}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify({ paymentMethod: collectMethod, collectedByName: "Owner" }),
            });
            const result = await response.json().catch(() => ({}));
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setShowCollectDepositModal(false);
                setAlertMessage(result.message || translations.depositcollecteddesk);
                await fetchReservationDetail();
            } else {
                setWarningMessage(result?.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setCollectingDeposit(false);
        }
    };

    const handleWaiveDepositSubmit = async () => {
        if (!reservation?._id || !CheckToken(token, logoutUser, navigate)) return;
        if (!waiveManagerPin.trim()) {
            setWarningMessage(translations.managerpinwaiveerr);
            setShowWarning(true);
            return;
        }
        if (!waiveReason.trim()) {
            setWarningMessage(translations.reasonwaiveerr);
            setShowWarning(true);
            return;
        }
        setWaivingDeposit(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/WaiveReservationDeposit/${ownerId}/${reservation._id}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify({
                    managerPin: waiveManagerPin.trim(),
                    waiveReason: waiveReason.trim(),
                }),
            });
            const result = await response.json().catch(() => ({}));
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setShowWaiveModal(false);
                setWaiveManagerPin("");
                setWaiveReason("");
                setAlertMessage(result.message || translations.reservationdepositwaived);
                await fetchReservationDetail();
            } else {
                setWarningMessage(result?.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setWaivingDeposit(false);
        }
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
                                        ? (translations.changetable)
                                        : (translations.assigntable)}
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
                                        {translations.takeorderinpos}
                                    </button>
                                    <button
                                        type="button"
                                        className="status-button assign-table-button"
                                        onClick={() => navigate('/Home/TableOrders')}
                                    >
                                        <TableBarIcon />
                                        {translations.tableorders}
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
                                    <button
                                        type="button"
                                        className="status-button reject-button"
                                        onClick={handleOpenCancelModal}
                                        disabled={updating}
                                    >
                                        <CancelIcon />
                                        {translations.cancelreservation || translations.cancel}
                                    </button>
                                </>
                            )}
                            {['Pending', 'Pending Payment'].includes(reservation?.status) && (
                                <button
                                    type="button"
                                    className="status-button reject-button"
                                    onClick={handleOpenCancelModal}
                                    disabled={updating}
                                >
                                    <CancelIcon />
                                    {translations.cancelreservation || translations.cancel}
                                </button>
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
                                        {statusTranslations[reservation.status] || reservation.status}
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
                                                ? `${translations.graceexpiredbanner} (${reservation.graceInfo.minutesOverdue}m overdue · grace: ${reservation.graceInfo.noShowGraceMinutes}m).`
                                                : `${translations.graceactivebanner} (${reservation.graceInfo.minutesRemaining}m remaining · grace: ${reservation.graceInfo.noShowGraceMinutes}m).`}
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
                                                className="detail-vip-badge"
                                                style={{ backgroundColor: reservation.membership.badgeColor || "#0d9488" }}
                                            >
                                                {reservation.membership.badgeText || "VIP"}
                                                {reservation.membership.planname ? ` · ${reservation.membership.planname}` : ""}
                                            </span>
                                        ) : null}
                                        {canViewCustomer && (reservation.customerMongoId || reservation.customerid > 0 || reservation.phone) && (
                                            <button
                                                type="button"
                                                className="detail-guest360-btn"
                                                onClick={() => {
                                                    if (reservation.customerMongoId) {
                                                        navigate(`/Management/Customer/${reservation.customerMongoId}`);
                                                        return;
                                                    }
                                                    const cid = reservation.customerid > 0 ? reservation.customerid : 0;
                                                    const phoneParam = reservation.phone ? `?phone=${encodeURIComponent(reservation.phone)}` : '';
                                                    navigate(`/Management/Customer/${cid}${phoneParam}`);
                                                }}
                                            >
                                                {translations.guest360badge}°
                                            </button>
                                        )}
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
                                                {reservation.capacity ? ` (${reservation.capacity} ${translations.seats})` : ''}
                                                {reservation.tableAssignedBy ? ` · ${reservation.tableAssignedBy}` : ''}
                                            </p>
                                        )}
                                    </div>
                                ) : (
                                    <div className="detail-row">
                                        <p className="detail-unassigned-note">
                                            <TableBarIcon className="icon-table" />
                                            {translations.tableunassignednote}
                                        </p>
                                    </div>
                                )}

                                {reservation.linkedOrderNo != null && (
                                    <div className="detail-row">
                                        <p className="detail-linked-order-row">
                                            <PointOfSaleIcon className="icon-pos" />
                                            {translations.orderno}: #{reservation.linkedOrderNo}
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

                                {(reservation.deposit?.required || (reservation.deposit?.status && reservation.deposit.status !== 'not_required')) && (() => {
                                    const dep = reservation.deposit || {};
                                    const sym = dep.currency ? `${dep.currency} ` : '$';
                                    const amtText = `${sym}${Number(dep.amount || 0).toFixed(2)}`;
                                    const isWaived = dep.required && Number(dep.amount) === 0 && Boolean(dep.refundReason);
                                    const isPendingPay = dep.status === 'pending_payment';
                                    const depBadgeMap = {
                                        paid: { label: translations.paid, cls: 'is-paid' },
                                        applied_to_bill: { label: translations.appliedtobill, cls: 'is-applied' },
                                        pending_payment: { label: translations.pendingpayment, cls: 'is-pending' },
                                        partially_refunded: { label: translations.partiallyrefunded, cls: 'is-refunded' },
                                        refunded: { label: translations.refunded, cls: 'is-refunded' },
                                        forfeited: { label: translations.forfeited, cls: 'is-forfeited' },
                                        not_required: { label: isWaived ? translations.waived : translations.notrequired, cls: 'is-waived' },
                                    };
                                    const badge = depBadgeMap[dep.status || 'not_required'] || depBadgeMap.not_required;
                                    const policy = dep.policySnapshot || {};
                                    return (
                                        <div className="deposit-detail-box">
                                            <div className="deposit-detail-top">
                                                <div className="deposit-detail-title">
                                                    <PaymentsIcon />
                                                    <span>{translations.bookingdeposit}</span>
                                                    <span className={`deposit-status-pill ${badge.cls}`}>
                                                        {badge.label}
                                                    </span>
                                                </div>
                                                <div className="deposit-amount-val">
                                                    {isWaived ? translations.waived : amtText}
                                                </div>
                                            </div>

                                            <div className="deposit-meta-grid">
                                                {dep.paymentMethod ? (
                                                    <span><strong>{translations.method}:</strong> {dep.paymentMethod}{dep.paymentProvider ? ` (${dep.paymentProvider})` : ''}</span>
                                                ) : null}
                                                {dep.transactionRef ? (
                                                    <span><strong>{translations.reference}:</strong> {dep.transactionRef}</span>
                                                ) : null}
                                                {dep.holdExpiresAtUtc && isPendingPay ? (
                                                    <span><strong>{translations.holduntil}:</strong> {new Date(dep.holdExpiresAtUtc).toLocaleString()}</span>
                                                ) : null}
                                                {Number(dep.refundedAmount) > 0 ? (
                                                    <span>
                                                        <strong>{translations.refundedcolon}:</strong> {sym}{Number(dep.refundedAmount).toFixed(2)}
                                                        {dep.refundMethod ? ` (${dep.refundMethod})` : ''}
                                                        {dep.providerRefundId ? ` · ${translations.reference}: ${dep.providerRefundId}` : ''}
                                                    </span>
                                                ) : null}
                                                {dep.refundReason ? (
                                                    <span><strong>{isWaived ? translations.waivereason : translations.refundpolicynote}:</strong> {dep.refundReason}{dep.refundedByName ? ` · ${dep.refundedByName}` : ''}</span>
                                                ) : null}
                                                {dep.refundStatus === 'failed' ? (
                                                    <span className="detail-refund-failed">
                                                        <strong>{translations.gatewayrefundfailedlabel}:</strong> {dep.refundError || translations.retrymanualrefundhint}
                                                    </span>
                                                ) : null}
                                                {policy.freeCancellationHoursBefore != null ? (
                                                    <span>
                                                        <strong>{translations.policy}:</strong> {translations.freecancelbefore} &ge; {policy.freeCancellationHoursBefore}h
                                                        {policy.partialRefundHoursBefore != null ? ` · ${policy.partialRefundPercent || 0}% ${translations.refundgeq} ≥ ${policy.partialRefundHoursBefore}h` : ''}
                                                        {policy.forfeitOnNoShow ? ` · ${translations.noshowforfeited}` : ''}
                                                    </span>
                                                ) : null}
                                            </div>

                                            {isPendingPay && !['Cancelled', 'Rejected', 'Expired', 'Completed'].includes(reservation.status) && (
                                                <div className="deposit-host-actions">
                                                    <button
                                                        type="button"
                                                        className="deposit-btn desk-btn"
                                                        onClick={() => { setCollectMethod("Cash"); setShowCollectDepositModal(true); }}
                                                    >
                                                        <PaymentsIcon fontSize="small" /> {translations.collectcashcard}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="deposit-btn link-btn"
                                                        onClick={() => setShowPayLinkModal(true)}
                                                    >
                                                        <QrCode2Icon fontSize="small" /> {translations.sendpaymentlinkqr}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="deposit-btn waive-btn"
                                                        onClick={() => { setWaiveManagerPin(""); setWaiveReason(""); setShowWaiveModal(true); }}
                                                    >
                                                        <GppGoodIcon fontSize="small" /> {translations.waivemanagerpin}
                                                    </button>
                                                </div>
                                            )}

                                            {!isPendingPay && dep.required && Number(dep.amount) > 0 && (dep.refundStatus === 'failed' || (['paid', 'partially_refunded', 'forfeited'].includes(dep.status) && Number(dep.refundedAmount || 0) < Number(dep.amount) && ['Cancelled', 'Rejected', 'No Show'].includes(reservation.status))) && (
                                                <div className="deposit-host-actions">
                                                    {dep.refundStatus === 'failed' && (
                                                        <button
                                                            type="button"
                                                            className="deposit-btn retry-btn"
                                                            onClick={handleRetryRefund}
                                                            disabled={processingRefund}
                                                        >
                                                            <ReplayIcon fontSize="small" />
                                                            {processingRefund ? translations.retrying : translations.retryrefund}
                                                        </button>
                                                    )}
                                                    {['paid', 'partially_refunded', 'forfeited'].includes(dep.status) && Number(dep.refundedAmount || 0) < Number(dep.amount) && (
                                                        <button
                                                            type="button"
                                                            className="deposit-btn waive-btn"
                                                            onClick={handleOpenGoodwillRefundModal}
                                                            disabled={processingRefund}
                                                        >
                                                            <GppGoodIcon fontSize="small" />
                                                            {translations.issuegoodwillrefundpin}
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}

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
                                                ? (translations.assigntablebeforeconfirm)
                                                : (translations.assignspecifictable)}
                                        </h4>
                                        <p className="floor-assign-sub">
                                            #{reservation?.reservationid} · {reservation?.reservationdate} {reservation?.reservationtime}
                                            {reservation?.guest ? ` · ${reservation.guest} ${translations.guest}` : ''}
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
                                        <span>{translations.combinetables}</span>
                                    </label>
                                    <label className="floor-checkbox-label">
                                        <input
                                            type="checkbox"
                                            checked={allowCapacityOverride}
                                            onChange={(e) => setAllowCapacityOverride(e.target.checked)}
                                        />
                                        <span>{translations.overridecapacity}</span>
                                    </label>
                                    {selectedTablesSummary.picked.length > 0 && (
                                        <span className="floor-selected-pill">
                                            {translations.selected}: {selectedTablesSummary.label} ({selectedTablesSummary.totalCap} {translations.seats})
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
                                            ? (translations.updating)
                                            : confirmAfterAssign
                                                ? (translations.assignandconfirm)
                                                : (translations.assigntable)}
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
                                <h4>{translations.tableoccupiedtitle}</h4>
                                <p className="occupied-modal-desc">
                                    {translations.tableoccupiedprompt}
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
                                        {translations.changetable}
                                    </button>
                                    <button
                                        type="button"
                                        className="modal-submit-btn seat-anyway-btn"
                                        onClick={() => handleUpdateStatus('Seated', '', 'seated', { forceSeat: true })}
                                        disabled={updating}
                                    >
                                        {updatingAction === 'seated' ? translations.updating : (translations.forceseat)}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {showCollectDepositModal && reservation && (
                        <div className="deposit-modal-backdrop" onClick={() => !collectingDeposit && setShowCollectDepositModal(false)}>
                            <div className="deposit-modal-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
                                <div className="deposit-modal-head">
                                    <h5>{translations.collectdepositdesk}</h5>
                                    <button
                                        type="button"
                                        className="btn-close-modal"
                                        onClick={() => setShowCollectDepositModal(false)}
                                        disabled={collectingDeposit}
                                        aria-label={translations.close}
                                    >
                                        <CloseIcon fontSize="small" />
                                    </button>
                                </div>
                                <div className="deposit-modal-body">
                                    <div className="deposit-modal-summary">
                                        <span>{translations.reservation} #{reservation.reservationid}</span>
                                        <strong>
                                            {reservation.deposit?.currency ? `${reservation.deposit.currency} ` : '$'}
                                            {Number(reservation.deposit?.amount || 0).toFixed(2)}
                                        </strong>
                                    </div>
                                    <div className="form-group">
                                        <label>
                                            {translations.paymentmethod} <span className="required-asterisk">*</span>
                                        </label>
                                        <div className="deposit-method-pills">
                                            {['Cash', 'Card'].map((method) => (
                                                <button
                                                    key={method}
                                                    type="button"
                                                    className={`deposit-method-pill ${collectMethod === method ? 'active' : ''}`}
                                                    onClick={() => setCollectMethod(method)}
                                                >
                                                    {method === 'Cash' ? translations.cash : translations.card}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <div className="deposit-modal-foot">
                                    <button
                                        type="button"
                                        className="cancelbtn"
                                        onClick={() => setShowCollectDepositModal(false)}
                                        disabled={collectingDeposit}
                                    >
                                        {translations.cancel}
                                    </button>
                                    <button
                                        type="button"
                                        className="savebtn"
                                        onClick={handleCollectDepositSubmit}
                                        disabled={collectingDeposit}
                                    >
                                        {collectingDeposit ? translations.updating : `${translations.markpaid} (${collectMethod === 'Cash' ? translations.cash : translations.card})`}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {showWaiveModal && reservation && (
                        <div className="deposit-modal-backdrop" onClick={() => !waivingDeposit && setShowWaiveModal(false)}>
                            <div className="deposit-modal-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
                                <div className="deposit-modal-head">
                                    <h5>{translations.waivedepositapproval}</h5>
                                    <button
                                        type="button"
                                        className="btn-close-modal"
                                        onClick={() => setShowWaiveModal(false)}
                                        disabled={waivingDeposit}
                                        aria-label={translations.close}
                                    >
                                        <CloseIcon fontSize="small" />
                                    </button>
                                </div>
                                <div className="deposit-modal-body">
                                    <div className="form-group">
                                        <label htmlFor="waiveManagerPin">
                                            {translations.managerpin} <span className="required-asterisk">*</span>
                                        </label>
                                        <input
                                            id="waiveManagerPin"
                                            type="password"
                                            className="form-control"
                                            value={waiveManagerPin}
                                            onChange={(e) => setWaiveManagerPin(e.target.value)}
                                            placeholder={translations.entermanagerpin}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="waiveReasonInput">
                                            {translations.waivereason} <span className="required-asterisk">*</span>
                                        </label>
                                        <textarea
                                            id="waiveReasonInput"
                                            className="form-control"
                                            value={waiveReason}
                                            onChange={(e) => setWaiveReason(e.target.value)}
                                            placeholder={translations.enterwaivereason}
                                            rows={3}
                                        />
                                    </div>
                                </div>
                                <div className="deposit-modal-foot">
                                    <button
                                        type="button"
                                        className="cancelbtn"
                                        onClick={() => setShowWaiveModal(false)}
                                        disabled={waivingDeposit}
                                    >
                                        {translations.cancel}
                                    </button>
                                    <button
                                        type="button"
                                        className="savebtn"
                                        onClick={handleWaiveDepositSubmit}
                                        disabled={waivingDeposit}
                                    >
                                        {waivingDeposit ? translations.updating : translations.waivedeposit}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {showCancelModal && reservation && (() => {
                        const dep = reservation.deposit || {};
                        const sym = dep.currency ? `${dep.currency} ` : '$';
                        const preview = reservation.cancellationRefundPreview;
                        const isPaidDeposit = dep.required && Number(dep.amount) > 0 && dep.status === 'paid';
                        return (
                            <div className="deposit-modal-backdrop" onClick={() => !updating && setShowCancelModal(false)}>
                                <div className="deposit-modal-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
                                    <div className="deposit-modal-head">
                                        <h5>{translations.cancelreservation} #{reservation.reservationid}</h5>
                                        <button
                                            type="button"
                                            className="btn-close-modal"
                                            onClick={() => setShowCancelModal(false)}
                                            disabled={updating}
                                            aria-label={translations.close}
                                        >
                                            <CloseIcon fontSize="small" />
                                        </button>
                                    </div>
                                    <div className="deposit-modal-body">
                                        {isPaidDeposit && preview && (
                                            <div className="deposit-modal-summary deposit-refund-preview-box">
                                                <div>
                                                    <strong>{translations.policyrefundestimate} ({preview.policyRefundPercent}%)</strong>
                                                    <div className="deposit-refund-preview-sub">
                                                        {preview.policyRefundPercent === 100
                                                            ? `${translations.fullautorefund} (${Math.max(0, Number(preview.hoursBeforeSlot || 0)).toFixed(1)}${translations.hoursbeforeslot})`
                                                            : preview.policyRefundPercent > 0
                                                                ? `${translations.partialpolicyrefund} (${Math.max(0, Number(preview.hoursBeforeSlot || 0)).toFixed(1)}${translations.hoursbeforeslot})`
                                                                : translations.outsiderefundwindow}
                                                    </div>
                                                </div>
                                                <strong>{sym}{Number(preview.policyRefundAmount || 0).toFixed(2)}</strong>
                                            </div>
                                        )}

                                        <div className="form-group">
                                            <label htmlFor="ownerCancelReasonInput">
                                                {translations.cancellationreason} <span className="required-asterisk">*</span>
                                            </label>
                                            <textarea
                                                id="ownerCancelReasonInput"
                                                className="form-control"
                                                value={cancellationReason}
                                                onChange={(e) => setCancellationReason(e.target.value)}
                                                placeholder={translations.entercancelreservationreason}
                                                rows={3}
                                            />
                                        </div>

                                        {isPaidDeposit && (
                                            <div className="deposit-override-section">
                                                <label className="deposit-override-toggle">
                                                    <input
                                                        type="checkbox"
                                                        checked={cancelOverrideEnabled}
                                                        onChange={(e) => setCancelOverrideEnabled(e.target.checked)}
                                                    />
                                                    <span>{translations.managerpinoverridegoodwill}</span>
                                                </label>

                                                {cancelOverrideEnabled && (
                                                    <div className="deposit-override-fields">
                                                        <div className="form-group">
                                                            <label htmlFor="cancelOverrideAmountInput">
                                                                {translations.customrefundamount} ({dep.currency || '$'})
                                                            </label>
                                                            <input
                                                                id="cancelOverrideAmountInput"
                                                                type="number"
                                                                min="0"
                                                                max={Number(dep.amount || 0)}
                                                                step="0.01"
                                                                className="form-control"
                                                                value={cancelOverrideAmount}
                                                                onChange={(e) => setCancelOverrideAmount(e.target.value)}
                                                                placeholder={translations.entercustomrefundamount}
                                                            />
                                                        </div>
                                                        <div className="form-group">
                                                            <label htmlFor="cancelOverridePinInput">
                                                                {translations.managerpin} <span className="required-asterisk">*</span>
                                                            </label>
                                                            <input
                                                                id="cancelOverridePinInput"
                                                                type="password"
                                                                className="form-control"
                                                                value={cancelOverridePin}
                                                                onChange={(e) => setCancelOverridePin(e.target.value)}
                                                                placeholder={translations.entermanagerpin}
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <div className="deposit-modal-foot">
                                        <button
                                            type="button"
                                            className="cancelbtn"
                                            onClick={() => setShowCancelModal(false)}
                                            disabled={updating}
                                        >
                                            {translations.close}
                                        </button>
                                        <button
                                            type="button"
                                            className="savebtn"
                                            onClick={handleCancelSubmit}
                                            disabled={updating}
                                        >
                                            {updating ? translations.updating : translations.confirmcancel}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })()}

                    {showRefundModal && reservation && (() => {
                        const dep = reservation.deposit || {};
                        const maxRemaining = Math.max(0, Number(dep.amount || 0) - Number(dep.refundedAmount || 0));
                        return (
                            <div className="deposit-modal-backdrop" onClick={() => !processingRefund && setShowRefundModal(false)}>
                                <div className="deposit-modal-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
                                    <div className="deposit-modal-head">
                                        <h5>{translations.goodwillrefundapproval}</h5>
                                        <button
                                            type="button"
                                            className="btn-close-modal"
                                            onClick={() => setShowRefundModal(false)}
                                            disabled={processingRefund}
                                            aria-label={translations.close}
                                        >
                                            <CloseIcon fontSize="small" />
                                        </button>
                                    </div>
                                    <div className="deposit-modal-body">
                                        <div className="deposit-modal-summary">
                                            <span>{translations.remainingrefundabledeposit}</span>
                                            <strong>
                                                {dep.currency ? `${dep.currency} ` : '$'}{maxRemaining.toFixed(2)}
                                            </strong>
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="goodwillRefundAmountInput">
                                                {translations.refundamount} <span className="required-asterisk">*</span>
                                            </label>
                                            <input
                                                id="goodwillRefundAmountInput"
                                                type="number"
                                                min="0.01"
                                                max={maxRemaining}
                                                step="0.01"
                                                className="form-control"
                                                value={refundAmountInput}
                                                onChange={(e) => setRefundAmountInput(e.target.value)}
                                                placeholder={translations.enterrefundamount}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="goodwillManagerPin">
                                                {translations.managerpin} <span className="required-asterisk">*</span>
                                            </label>
                                            <input
                                                id="goodwillManagerPin"
                                                type="password"
                                                className="form-control"
                                                value={refundManagerPin}
                                                onChange={(e) => setRefundManagerPin(e.target.value)}
                                                placeholder={translations.entermanagerpin}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="goodwillReasonInput">
                                                {translations.refundreason} <span className="required-asterisk">*</span>
                                            </label>
                                            <textarea
                                                id="goodwillReasonInput"
                                                className="form-control"
                                                value={refundReasonInput}
                                                onChange={(e) => setRefundReasonInput(e.target.value)}
                                                placeholder={translations.entergoodwillrefundreason}
                                                rows={3}
                                            />
                                        </div>
                                    </div>
                                    <div className="deposit-modal-foot">
                                        <button
                                            type="button"
                                            className="cancelbtn"
                                            onClick={() => setShowRefundModal(false)}
                                            disabled={processingRefund}
                                        >
                                            {translations.cancel}
                                        </button>
                                        <button
                                            type="button"
                                            className="savebtn"
                                            onClick={handleGoodwillRefundSubmit}
                                            disabled={processingRefund}
                                        >
                                            {processingRefund ? translations.updating : translations.issuerefundbtn}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })()}

                    <PayByQrLinkModal
                        open={showPayLinkModal}
                        onClose={() => setShowPayLinkModal(false)}
                        mode="reservation_deposit"
                        ownerId={ownerId}
                        orderId={reservation?._id}
                        orderNo={reservation?.reservationid}
                        formattedAmount={`${reservation?.deposit?.currency ? `${reservation.deposit.currency} ` : '$'}${Number(reservation?.deposit?.amount || 0).toFixed(2)}`}
                        token={token}
                        backendUrl={adminPanelBackendPath}
                        channel="owner_panel"
                        collectedByName="Owner"
                        onPaymentSuccess={() => {
                            setAlertMessage(translations.depositpaymentconfirmed);
                            fetchReservationDetail();
                        }}
                    />
                </div>
            </div>
        </div>
    </>);
};

export default TableReservationDetails;