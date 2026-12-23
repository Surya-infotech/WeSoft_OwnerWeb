import ExportButton from '../Custom/ExportButton';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import AllTableReservation from '../../Components/Home/TableReservation/AllTableReservation';
import HostReservationModal from '../../Components/Home/TableReservation/HostReservationModal';
import PayByQrLinkModal from '../../Components/Home/Order/PayByQrLinkModal';
import AddIcon from '@mui/icons-material/Add';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import AlertMessage from '../../Pages/Custom/AlertMessage';
import WarningModal from '../../Pages/Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import "../../Scss/Home/TableReservation/tablereservation.scss";
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import usePermissions from '../../Hooks/usePermissions';

const TableReservation = () => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const location = useLocation();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);
    const [refreshTrigger, setRefreshTrigger] = useState(0);
    const [showNewBookingModal, setShowNewBookingModal] = useState(false);
    const [depositLinkContext, setDepositLinkContext] = useState(null);
    const { logoutUser, ownerId } = useAuth();
    const { canAdd, canExport } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.tablereservation) document.title = translations.tablereservation + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true, state: { ...location.state, message: undefined } });
        }
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true, state: { ...location.state, warning: undefined } });
        }

        if (location.state) {
            let newState = { ...location.state };
            let branchToSet = undefined;
            let fiscalYearToSet = undefined;

            if (location.state.selectedBranchId) {
                branchToSet = location.state.selectedBranchId;
                newState.selectedBranchId = undefined;
            }
            if (location.state.selectedFiscalYearId) {
                fiscalYearToSet = location.state.selectedFiscalYearId;
                newState.selectedFiscalYearId = undefined;
            }

            if (branchToSet !== undefined) setSelectedBranch(branchToSet);
            if (fiscalYearToSet !== undefined) setSelectedFiscalYear(fiscalYearToSet);
            if (branchToSet !== undefined || fiscalYearToSet !== undefined) navigate(location.pathname, { replace: true, state: newState });
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);

    const statusTranslations = {
        Pending: translations.pending,
        'Pending Payment': translations.pendingpayment,
        Confirmed: translations.confirmed,
        Rejected: translations.rejected,
        Cancelled: translations.cancelled,
        Expired: translations.expired,
        'No Show': translations.noshow,
        Seated: translations.seated,
        Completed: translations.completed,
    };
    const reservationTypeTranslations = {
        quickseat: translations.quickseat,
        pickspot: translations.pickspot,
    };

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/GetAllTableReservations/${ownerId}/${selectedFiscalYear}/${selectedBranch}?all=true`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }
            if (!response.ok) {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setExportLoading(false);
                return;
            }
            const data = result.tablereservations || result || [];
            const reservations = Array.isArray(data) ? data : [];

            exportTableData({
                format,
                title: translations.tablereservation,
                headers: [
                    translations.reservationno,
                    translations.reservationdatetime,
                    translations.customername,
                    translations.guest,
                    translations.areaname,
                    translations.tableno,
                    translations.reservationtype,
                    translations.status,
                ],
                rows: reservations.map((r) => [
                    r.reservationid != null ? `#${r.reservationid}` : "",
                    [r.reservationdate, r.reservationtime].filter(Boolean).join(" ") || "-",
                    r.customername || "",
                    r.guest != null ? String(r.guest) : "-",
                    r.areaname || "-",
                    r.tableno != null ? String(r.tableno) : "-",
                    reservationTypeTranslations[r.reservationtype] || r.reservationtype || "-",
                    statusTranslations[r.status] || r.status || "-",
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="TableReservation-container">
            <div className="tablereservation-container">
                <h6 className="tablereservation-headingname">{translations.tablereservation}</h6>
                <div className="tablereservation-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
                    <div className="tablereservation-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        <div className="tablereservation-top-actions">
                            {canAdd('tableReservation') && (
                                <button
                                    type="button"
                                    className="new-host-booking-btn"
                                    onClick={() => {
                                        if (!selectedBranch || !selectedFiscalYear) {
                                            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
                                            return;
                                        }
                                        setShowNewBookingModal(true);
                                    }}
                                >
                                    <AddIcon fontSize="small" />
                                    {translations.newbooking}
                                </button>
                            )}
                            {canExport('tableReservation') && <ExportButton onExport={handleExport} disabled={exportLoading} />}
                        </div>
                    </div>
                    <AllTableReservation
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        refreshTrigger={refreshTrigger}
                    />
                    <HostReservationModal
                        open={showNewBookingModal}
                        onClose={() => setShowNewBookingModal(false)}
                        ownerId={ownerId}
                        branchId={selectedBranch}
                        fiscalYearId={selectedFiscalYear}
                        token={token}
                        backendUrl={adminPanelBackendPath}
                        onCreated={(result) => {
                            setShowNewBookingModal(false);
                            setRefreshTrigger((c) => c + 1);
                            if (result?.paymentLink?.transactionRef && result?.reservation?._id) {
                                setDepositLinkContext({
                                    reservationId: result.reservation._id,
                                    reservationNo: result.reservation.reservationid,
                                    formattedAmount: `${result.paymentLink.currencySymbol || "$"}${Number(result.paymentLink.amount || 0).toFixed(2)}`,
                                    preGeneratedLinkData: result.paymentLink,
                                });
                            } else {
                                setAlertMessage(result?.message || `Reservation #${result?.reservation?.reservationid || ""} created.`);
                            }
                        }}
                        onError={(msg) => setWarningMessage(msg)}
                    />
                    <PayByQrLinkModal
                        open={Boolean(depositLinkContext)}
                        onClose={() => setDepositLinkContext(null)}
                        mode="reservation_deposit"
                        ownerId={ownerId}
                        orderId={depositLinkContext?.reservationId}
                        orderNo={depositLinkContext?.reservationNo}
                        formattedAmount={depositLinkContext?.formattedAmount}
                        preGeneratedLinkData={depositLinkContext?.preGeneratedLinkData}
                        token={token}
                        backendUrl={adminPanelBackendPath}
                        channel="owner_panel"
                        collectedByName="Owner"
                        onPaymentSuccess={() => {
                            setAlertMessage(`${translations.depositconfirmedforreservation} #${depositLinkContext?.reservationNo || ""}.`);
                            setRefreshTrigger((c) => c + 1);
                        }}
                    />
                </div>
            </div>
        </div>
    );
};

export default TableReservation;