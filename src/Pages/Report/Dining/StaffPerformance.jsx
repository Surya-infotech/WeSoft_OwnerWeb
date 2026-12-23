import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import Dropdown from '../../../Components/Dropdown/Dropdown';
import GetStaffPerformancereport from '../../../Components/Report/Dining/GetStaffPerformancereport';
import ReportDateFilter from '../../../Components/Report/ReportDateFilter';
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
import getTranslatedEmployeeRole from '../../../utils/getTranslatedEmployeeRole';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/Report/StaffPerformanceReport/staffperformancereport.scss';

const formatHoursText = (hoursVal = 0) => {
    const mins = Math.max(0, Math.round((Number(hoursVal) || 0) * 60));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${String(m).padStart(2, '0')}m`;
};

const StaffPerformance = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canView, canExport, loading: permLoading } = usePermissions();
    const canViewReport = canView('view_staff_performance');
    const { selectedBranch, selectedFiscalYear, branches, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [attribution, setAttribution] = useState('creator');
    const [roleFilter, setRoleFilter] = useState('all');
    const [dateFilter, setDateFilter] = useState({ fromDate: null, toDate: null });
    const [exportLoading, setExportLoading] = useState(false);
    const { logoutUser, ownerId, token } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const roleOptions = useMemo(
        () => [
            { id: 'all', name: translations.allroles },
            { id: 'waiters', name: translations.waiters },
            { id: 'cashiers', name: translations.cashiers },
            { id: 'drivers', name: translations.drivers },
        ],
        [translations]
    );

    useEffect(() => {
        if (translations.staffperformancereport) {
            document.title = `${translations.staffperformancereport} | ${softwareName}`;
        }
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
            const newState = { ...location.state };
            let branchToSet;
            let fiscalYearToSet;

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

    const formatAmount = (amount, currencyDetails) =>
        formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setExportLoading(true);
            const params = new URLSearchParams({
                all: 'true',
                attribution,
                role: roleFilter,
            });
            if (dateFilter?.fromDate) params.append('fromDate', dateFilter.fromDate);
            if (dateFilter?.toDate) params.append('toDate', dateFilter.toDate);
            if (searchValue && searchValue.trim()) params.append('search', searchValue.trim());

            const url = `${adminPanelBackendPath}/Owner/Report/GetStaffPerformanceReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${params.toString()}`;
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
                const currencyDetails = result?.currencyDetails || {};
                const data = result?.staffSummary || [];

                if (data.length === 0) {
                    setWarningMessage(translations.nostaffperformancefound);
                    setShowWarning(true);
                    return;
                }

                const headers = [
                    translations.staffname,
                    translations.role,
                    translations.ordersserved,
                    translations.totalitems,
                    translations.grosssales,
                    translations.discount,
                    translations.netsales || translations.revenue,
                    translations.avgticketsize,
                    translations.voidsandrefunds,
                    translations.workedhours,
                    translations.salesperhour,
                ];

                const rows = data.map((item) => [
                    item.employeeName || '-',
                    getTranslatedEmployeeRole(item.role, translations) || item.role || '-',
                    item.totalOrders || 0,
                    item.totalItems || 0,
                    formatAmount(item.grossSales, currencyDetails),
                    formatAmount(item.totalDiscountsIssued, currencyDetails),
                    formatAmount(item.netSales ?? item.totalSales, currencyDetails),
                    formatAmount(item.averageTicketValue ?? item.avgTicketSize, currencyDetails),
                    `${item.voidsAndRefundsCount || 0} (${formatAmount((item.voidAmount || 0) + (item.refundAmount || 0), currencyDetails)})`,
                    formatHoursText(item.workedHours),
                    formatAmount(item.salesPerLaborHour, currencyDetails),
                ]);

                if (String(format).toLowerCase() === 'pdf') {
                    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
                    const branchName = (branches || []).find((b) => String(b.branchid) === String(selectedBranch))?.branchname || '';
                    doc.setFontSize(14);
                    doc.text(`${translations.staffperformancereport}${branchName ? ` - ${branchName}` : ''}`, 14, 14);
                    doc.setFontSize(9);
                    const modeLabel = attribution === 'cashier'
                        ? translations.paymentcashier
                        : translations.ordertaker;
                    doc.text(`${modeLabel}${dateFilter?.fromDate ? ` | ${dateFilter.fromDate} - ${dateFilter.toDate || ''}` : ''}`, 14, 20);

                    let y = 28;
                    const colWidths = [34, 22, 16, 14, 26, 26, 26, 24, 34, 22, 24];
                    doc.setFont(undefined, 'bold');
                    doc.setFontSize(8);
                    let x = 14;
                    headers.forEach((h, i) => {
                        doc.text(String(h || '').slice(0, 18), x, y);
                        x += colWidths[i] || 24;
                    });
                    y += 4;
                    doc.line(14, y, 283, y);
                    y += 5;

                    doc.setFont(undefined, 'normal');
                    rows.forEach((row) => {
                        if (y > 195) {
                            doc.addPage();
                            y = 18;
                        }
                        let rx = 14;
                        row.forEach((cell, i) => {
                            doc.text(String(cell ?? '-').slice(0, 22), rx, y);
                            rx += colWidths[i] || 24;
                        });
                        y += 6;
                    });

                    doc.save(`StaffPerformance_${new Date().toISOString().slice(0, 10)}.pdf`);
                } else {
                    await exportTableData({
                        format,
                        title: translations.staffperformancereport,
                        headers,
                        rows,
                    });
                }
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
        <div className="StaffPerformance-container">
            <div className="staffperformance-container">
                <h6 className="staffperformance-headingname">{translations.staffperformancereport}</h6>
                <div className="staffperformance-form-container">
                    {!permLoading && !canViewReport ? (
                        <div className="alert alert-warning mb-0">
                            {translations.nopermission}
                        </div>
                    ) : (
                        <>
                            <div className="staffperformance-header">
                                <div className="search-filter-wrapper">
                                    <SearchInput
                                        placeholder={translations.searchPlaceholder}
                                        value={searchValue}
                                        onChange={(e) => setSearchValue(e.target.value)}
                                    />
                                    <ReportDateFilter onDateChange={(df) => setDateFilter(df)} />
                                    <div className="report-filter-bar">
                                        <div className="filter-dropdown-wrapper">
                                            <Dropdown
                                                options={roleOptions}
                                                selectedValue={roleFilter}
                                                onValueChange={(val) => setRoleFilter(val || 'all')}
                                                labelKey="name"
                                                valueKey="id"
                                                placeholder={translations.allroles}
                                                showSearch={false}
                                            />
                                        </div>
                                    </div>
                                </div>
                                {canExport('staffPerformanceReport') && (
                                    <ExportButton
                                        onExport={handleExport}
                                        disabled={exportLoading}
                                        options={[
                                            { label: 'CSV', value: 'csv' },
                                            { label: 'Excel', value: 'excel' },
                                            { label: 'PDF', value: 'pdf' },
                                        ]}
                                    />
                                )}
                            </div>
                            <GetStaffPerformancereport
                                searchValue={searchValue}
                                selectedFiscalYear={selectedFiscalYear}
                                selectedBranch={selectedBranch}
                                dateFilter={dateFilter}
                                attribution={attribution}
                                onAttributionChange={setAttribution}
                                roleFilter={roleFilter}
                            />
                        </>
                    )}
                </div>
            </div>

            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
        </div>
    );
};

export default StaffPerformance;
