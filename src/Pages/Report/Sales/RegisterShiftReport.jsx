import { useEffect, useState, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GetRegisterShiftReport from '../../../Components/Report/Sales/GetRegisterShiftReport';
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
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import ReportDateFilter from '../../../Components/Report/ReportDateFilter';
import Dropdown from '../../../Components/Dropdown/Dropdown';
import '../../../Scss/Report/RegisterShiftReport/registershiftreport.scss';

const RegisterShiftReport = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [exportLoading, setExportLoading] = useState(false);
    const [dateFilter, setDateFilter] = useState({ fromDate: null, toDate: null });
    const [selectedStation, setSelectedStation] = useState('all');
    const [selectedStatus, setSelectedStatus] = useState('all');
    const [stations, setStations] = useState([]);

    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        const title = translations.RegisterShiftReport;
        document.title = `${title} | ${softwareName}`;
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

    // Fetch stations for branch station dropdown
    const fetchStations = useCallback(async () => {
        if (!selectedBranch || !ownerId || !token) return;
        try {
            const res = await fetch(`${adminPanelBackendPath}/Owner/Main/GetPosStations/${ownerId}/${selectedBranch}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser)) return;
            if (res.ok) {
                setStations(data.stations || []);
            }
        } catch {
            // Keep empty list on error
        }
    }, [adminPanelBackendPath, ownerId, selectedBranch, token, logoutUser]);

    useEffect(() => {
        fetchStations();
    }, [fetchStations]);

    const stationOptions = useMemo(() => [
        { value: 'all', label: translations.allposstations },
        ...(stations || []).map((st) => ({
            value: String(st.posstationid || st._id),
            label: st.posstationname,
        })),
    ], [stations, translations]);

    const statusOptions = useMemo(() => [
        { value: 'all', label: translations.allstatuses },
        { value: 'Closed', label: translations.closedonly },
        { value: 'Open', label: translations.openonly },
    ], [translations]);

    const formatAmount = (amount, currencyDetails) =>
        formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            let url = `${adminPanelBackendPath}/Owner/Report/GetRegisterShiftReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
            const params = new URLSearchParams();
            params.append('all', 'true');
            if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
            if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
            if (selectedStation && selectedStation !== 'all') params.append('posStationId', selectedStation);
            if (selectedStatus && selectedStatus !== 'all') params.append('status', selectedStatus);
            if (searchValue && searchValue.trim()) params.append('search', searchValue.trim());

            if (params.toString()) url += `?${params.toString()}`;

            const response = await fetch(url, {
                method: 'GET',
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }
            if (!response.ok) {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Server error': translations.servererror,
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setExportLoading(false);
                return;
            }

            const currencyDetails = result?.currencyDetails || {};
            const shifts = result?.registerShiftSummary || result?.shifts || [];

            exportTableData({
                format,
                title: translations.RegisterShiftReport,
                headers: [
                    translations.shiftno,
                    translations.posstation,
                    translations.shiftoperator,
                    translations.openedat,
                    translations.closedat,
                    translations.openingfloat,
                    translations.cashsales,
                    translations.expectedcash,
                    translations.countedcash,
                    translations.discrepancy,
                    translations.status,
                    translations.notes,
                ],
                rows: shifts.map((row) => [
                    `#${row.shiftNo || 1}`,
                    row.posstationname || 'Counter Station',
                    row.openedByEmployeeName || 'POS Operator',
                    row.formattedOpenedAt || (row.openedAt ? new Date(row.openedAt).toLocaleString() : '—'),
                    row.formattedClosedAt || (row.closedAt ? new Date(row.closedAt).toLocaleString() : '—'),
                    formatAmount(row.openingFloat ?? 0, currencyDetails),
                    formatAmount(row.totalCashSales ?? 0, currencyDetails),
                    formatAmount(row.expectedCash ?? 0, currencyDetails),
                    String(row.status || '').toUpperCase() === 'CLOSED' ? formatAmount(row.actualCountedCash ?? 0, currencyDetails) : '—',
                    String(row.status || '').toUpperCase() === 'CLOSED' ? formatAmount(row.discrepancy ?? 0, currencyDetails) : '—',
                    row.status,
                    row.closingNotes || '',
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="RegisterShiftReport-container">
            <div className="RegisterShiftreport-container">
                <h6 className="RegisterShiftreport-headingname">
                    {translations.RegisterShiftReport}
                </h6>
                <div className="RegisterShiftreport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

                    <div className="RegisterShiftreport-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />

                            <ReportDateFilter onDateChange={(df) => setDateFilter(df)} />

                            {/* Custom Styled Dropdowns Matching Standard Reports */}
                            <div className="report-filter-bar">
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={stationOptions}
                                        selectedValue={selectedStation}
                                        onValueChange={(val) => setSelectedStation(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allposstations}
                                        showSearch={false}
                                    />
                                </div>

                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={statusOptions}
                                        selectedValue={selectedStatus}
                                        onValueChange={(val) => setSelectedStatus(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allstatuses}
                                        showSearch={false}
                                    />
                                </div>
                            </div>
                        </div>

                        {(canExport('registerShiftReport') || canExport('dayCloseReport')) && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>

                    <GetRegisterShiftReport
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        dateFilter={dateFilter}
                        selectedStation={selectedStation}
                        selectedStatus={selectedStatus}
                    />
                </div>
            </div>
        </div>
    );
};

export default RegisterShiftReport;