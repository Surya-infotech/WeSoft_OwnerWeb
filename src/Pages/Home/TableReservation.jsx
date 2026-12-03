import ExportButton from '../Custom/ExportButton';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import AllTableReservation from '../../Components/Home/TableReservation/AllTableReservation';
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
    const { logoutUser, ownerId } = useAuth();
    const { canExport } = usePermissions();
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
        Confirmed: translations.confirmed,
        Rejected: translations.rejected,
        Cancelled: translations.cancelled,
        'No Show': translations.noshow,
        Seated: translations.seated,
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
                        {canExport('tableReservation') && <ExportButton onExport={handleExport} disabled={exportLoading} />}
                    </div>
                    <AllTableReservation searchValue={searchValue} selectedFiscalYear={selectedFiscalYear} selectedBranch={selectedBranch} />
                </div>
            </div>
        </div>
    );
};

export default TableReservation;