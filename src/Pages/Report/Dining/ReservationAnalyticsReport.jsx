import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GetReservationAnalyticsReport from '../../../Components/Report/Dining/GetReservationAnalyticsReport';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import { useLanguage } from '../../../Context/useLanguage';
import usePermissions from '../../../Hooks/usePermissions';
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../Custom/AlertMessage';
import ExportButton from '../../Custom/ExportButton';
import SearchInput from '../../Custom/SearchInput';
import WarningModal from '../../Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import { exportTableData } from '../../../utils/exportTableData';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import ReportDateFilter from '../../../Components/Report/ReportDateFilter';
import '../../../Scss/Report/ReservationAnalyticsReport/reservationanalyticsreport.scss';

const ReservationAnalyticsReport = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [dateFilter, setDateFilter] = useState({ fromDate: null, toDate: null });
    const [exportLoading, setExportLoading] = useState(false);
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        const titleText = translations.tablereservationnoshowanalyticsreport;
        if (titleText) document.title = titleText + " | " + softwareName;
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
            if (branchToSet !== undefined || fiscalYearToSet !== undefined) {
                navigate(location.pathname, { replace: true, state: newState });
            }
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setExportLoading(true);
            let url = `${adminPanelBackendPath}/Owner/Report/GetReservationAnalyticsReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
            const params = new URLSearchParams();
            if (dateFilter?.fromDate) params.append('fromDate', dateFilter.fromDate);
            if (dateFilter?.toDate) params.append('toDate', dateFilter.toDate);
            if (params.toString()) url += `?${params.toString()}`;

            const response = await fetch(
                url,
                {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                }
            );

            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                const data = result?.reservations || [];
                if (data.length === 0) {
                    setWarningMessage(translations.noreservationsfoundtoexport);
                    setShowWarning(true);
                    return;
                }

                const exportColumns = [
                    { header: translations.resvno, key: 'reservationid' },
                    { header: translations.guestname, key: 'customername' },
                    { header: translations.phone, key: 'phone' },
                    { header: translations.area, key: 'areaname' },
                    { header: translations.tableno, key: 'tableno' },
                    { header: translations.date, key: 'reservationdate' },
                    { header: translations.time, key: 'reservationtime' },
                    { header: translations.guests, key: 'guest' },
                    { header: translations.status, key: 'status' },
                    { header: translations.cancellationreason, key: 'cancelreason' },
                ];

                await exportTableData({
                    data,
                    columns: exportColumns,
                    fileName: `Reservation_Analytics_Report_${selectedFiscalYear}`,
                    format,
                    title: translations.reservationanalyticsreport,
                });
            } else {
                setWarningMessage(result.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="ReservationAnalyticsReport-container">
            <div className="reservationanalyticsreport-container">
                <h6 className="reservationanalyticsreport-headingname">
                    {translations.reservationanalyticsreport}
                </h6>

                <div className="reservationanalyticsreport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

                    <div className="reservationanalyticsreport-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                                placeholder={translations.searchPlaceholder}
                            />
                            <ReportDateFilter onDateChange={(df) => setDateFilter(df)} />
                        </div>
                        {canExport('reservationAnalyticsReport') && (
                            <ExportButton onExport={handleExport} loading={exportLoading} disabled={!canExport('reservationAnalyticsReport') || exportLoading} />
                        )}
                    </div>

                    <GetReservationAnalyticsReport
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        dateFilter={dateFilter}
                        setDateFilter={setDateFilter}
                    />
                </div>
            </div>
        </div>
    );
};

export default ReservationAnalyticsReport;
