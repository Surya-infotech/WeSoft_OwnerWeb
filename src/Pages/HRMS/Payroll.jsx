import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/Download';
import LockIcon from '@mui/icons-material/Lock';
import PaidIcon from '@mui/icons-material/Paid';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import ScheduleIcon from '@mui/icons-material/Schedule';
import { IconButton, Tooltip } from '@mui/material';
import Dropdown from '../../Components/Dropdown/Dropdown';
import HrmsLockedCard from '../../Components/HRMS/HrmsLockedCard';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import { useLanguage } from '../../Context/useLanguage';
import usePermissions from '../../Hooks/usePermissions';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';
import { useAuth } from '../../Middleware/Auth';
import AlertMessage from '../Custom/AlertMessage';
import DeleteButton from '../Custom/DeleteButton';
import DeleteModal from '../Custom/DeleteModal';
import EditButton from '../Custom/EditButton';
import LoadingSpinner from '../Custom/LoadingSpinner';
import Pagination from '../Custom/Pagination';
import SearchInput from '../Custom/SearchInput';
import TableSkeleton from '../Custom/TableSkeleton';
import WarningModal from '../Custom/WarningModal';
import CheckToken from '../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../utils/FormatCurrency';
import getTranslatedEmployeeRole from '../../utils/getTranslatedEmployeeRole';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { downloadPayslipPdf } from '../../utils/payslipPdfGenerator';
import { formatDecimalHoursToHm, formatStaffDate, toDatePickerFormat } from '../../utils/staffDateTimeFormat';
import '../../Scss/HRMS/Payroll/payroll.scss';

const parseYmdToDate = (ymd) => {
    if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(String(ymd).trim())) return null;
    const [y, m, d] = String(ymd).trim().split('-').map(Number);
    return new Date(y, m - 1, d);
};

const toIsoInputDate = (d) => {
    const dt = d instanceof Date ? d : new Date(d);
    if (isNaN(dt.getTime())) return '';
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

const getPresetDates = (freq, translations = {}) => {
    const now = new Date();
    if (freq === 'daily') {
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        return {
            start: toIsoInputDate(today),
            end: toIsoInputDate(today),
            label: `${today.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} ${translations.daily}`,
        };
    }
    if (freq === 'weekly') {
        const day = now.getDay();
        const mondayOffset = day === 0 ? -6 : 1 - day;
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset);
        const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
        return {
            start: toIsoInputDate(start),
            end: toIsoInputDate(end),
            label: `${start.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })} - ${translations.weekly}`,
        };
    }
    if (freq === 'biweekly') {
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13);
        return {
            start: toIsoInputDate(start),
            end: toIsoInputDate(end),
            label: `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
        };
    }
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return {
        start: toIsoInputDate(start),
        end: toIsoInputDate(end),
        label: `${start.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })} ${translations.monthly}`,
    };
};

const PAY_TYPE_KEYS = {
    hourly: 'hourly',
    monthly_salary: 'monthlysalary',
    daily_wage: 'dailywage',
};

const Payroll = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId, token } = useAuth();
    const { selectedBranch, branches } = useBranchFiscal();
    const { canView, loading: permLoading } = usePermissions();
    const canViewPayroll = canView('payroll') || canView('run_payroll');
    const canRunPayroll = canView('run_payroll');
    const { hasHrmsAccess, loading: subLoading } = useSubscriptionModules();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    const [activeView, setActiveView] = useState('runs'); // 'runs' | 'wizard'
    const [wizardStep, setWizardStep] = useState(1); // 1: Period, 2: Readiness, 3: Preview/Edit, 4: Finalize/Export

    const initialPreset = useMemo(() => getPresetDates('monthly', translations), [translations]);
    const [frequency, setFrequency] = useState('monthly');
    const [periodStartDate, setPeriodStartDate] = useState(initialPreset.start);
    const [periodEndDate, setPeriodEndDate] = useState(initialPreset.end);
    const [periodName, setPeriodName] = useState(initialPreset.label);

    const [runs, setRuns] = useState([]);
    const [currencyDetails, setCurrencyDetails] = useState({});
    const [dateFormat, setDateFormat] = useState('DD/MM/YYYY');
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchValue, setSearchValue] = useState('');
    const [runsPage, setRunsPage] = useState(1);
    const [runsPageSize, setRunsPageSize] = useState(10);

    const [readiness, setReadiness] = useState(null);
    const [activeRun, setActiveRun] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [payrollEmployees, setPayrollEmployees] = useState([]);
    const [loadingEmployees, setLoadingEmployees] = useState(false);
    const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);
    const frequencyRef = useRef(frequency);
    frequencyRef.current = frequency;

    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [deleteTargetRun, setDeleteTargetRun] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Edit Bonus/Deduction Modal State
    const [editingEntry, setEditingEntry] = useState(null);
    const [editBonuses, setEditBonuses] = useState('0');
    const [editBonusNotes, setEditBonusNotes] = useState('');
    const [editDeduction, setEditDeduction] = useState('0');
    const [editDeductionNotes, setEditDeductionNotes] = useState('');

    useEffect(() => {
        if (translations.payroll) {
            document.title = `${translations.payroll} | ${softwareName}`;
        }
    }, [translations.payroll, softwareName]);

    const formatAmount = useCallback(
        (val) => formatCurrencyFromDetails(val || 0, currencyDetails, reportTableCurrencyOptions),
        [currencyDetails]
    );

    const fetchRuns = useCallback(async () => {
        if (subLoading || !hasHrmsAccess) {
            setLoading(false);
            return;
        }
        if (!selectedBranch || !ownerId) {
            setLoading(false);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;

        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (statusFilter && statusFilter !== 'all') params.append('status', statusFilter);
            if (searchValue && searchValue.trim()) params.append('search', searchValue.trim());

            const res = await fetch(
                `${backendUrl}/Owner/HRMS/Payroll/Runs/${ownerId}/${selectedBranch}?${params.toString()}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok) {
                setRuns(Array.isArray(data.runs) ? data.runs : []);
                if (data.currencyDetails) setCurrencyDetails(data.currencyDetails);
                if (data.dateFormat) setDateFormat(data.dateFormat);
            } else {
                setWarningMessage(data?.message || translations.servererror);
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setLoading(false);
        }
    }, [backendUrl, ownerId, selectedBranch, token, logoutUser, navigate, statusFilter, searchValue, subLoading, hasHrmsAccess, translations.servererror]);

    const fetchPayrollEmployees = useCallback(async () => {
        if (subLoading || !hasHrmsAccess || !canRunPayroll || !selectedBranch || !ownerId) {
            setPayrollEmployees([]);
            setSelectedEmployeeIds([]);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;

        setLoadingEmployees(true);
        try {
            const res = await fetch(
                `${backendUrl}/Owner/HRMS/Payroll/Employees/${ownerId}/${selectedBranch}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok) {
                const list = Array.isArray(data.employees) ? data.employees : [];
                setPayrollEmployees(list);
                const activeFreq = frequencyRef.current;
                setSelectedEmployeeIds(
                    list.filter((e) => e.payFrequency === activeFreq).map((e) => e.employeeid)
                );
            }
        } catch {
            // Non-blocking: backend still filters by frequency if list fails to load
        } finally {
            setLoadingEmployees(false);
        }
    }, [backendUrl, ownerId, selectedBranch, token, logoutUser, navigate, subLoading, hasHrmsAccess, canRunPayroll]);

    useEffect(() => {
        setActiveView('runs');
        setWizardStep(1);
        setActiveRun(null);
        setReadiness(null);
        setEditingEntry(null);
        setDeleteTargetRun(null);
        setRunsPage(1);
    }, [selectedBranch]);

    useEffect(() => {
        fetchRuns();
    }, [fetchRuns]);

    useEffect(() => {
        fetchPayrollEmployees();
    }, [fetchPayrollEmployees]);

    const effectiveWizardStep =
        (wizardStep === 2 && !readiness) || ((wizardStep === 3 || wizardStep === 4) && !activeRun)
            ? 1
            : wizardStep;

    const handleFrequencyChange = (nextFreq) => {
        const cleanFreq = nextFreq || 'monthly';
        setFrequency(cleanFreq);
        const preset = getPresetDates(cleanFreq, translations);
        setPeriodStartDate(preset.start);
        setPeriodEndDate(preset.end);
        setPeriodName(preset.label);
        setSelectedEmployeeIds(
            payrollEmployees
                .filter((e) => e.payFrequency === cleanFreq)
                .map((e) => e.employeeid)
        );
    };

    const toggleEmployeeSelection = (employeeid) => {
        setSelectedEmployeeIds((prev) =>
            prev.includes(employeeid)
                ? prev.filter((id) => id !== employeeid)
                : [...prev, employeeid]
        );
    };

    const handleCheckReadiness = async () => {
        if (!selectedBranch) {
            setWarningMessage(translations.branchselect);
            return;
        }
        if (!periodStartDate || !periodEndDate || periodEndDate < periodStartDate) {
            setWarningMessage(translations.selectvalidpayrollperiod);
            return;
        }
        if (payrollEmployees.length > 0 && selectedEmployeeIds.length === 0) {
            setWarningMessage(translations.selectatleastoneemployee);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setSubmitting(true);
        try {
            const params = new URLSearchParams({
                periodStartDate,
                periodEndDate,
                frequency,
                ...(selectedEmployeeIds.length > 0 && { employeeIds: selectedEmployeeIds.join(',') }),
            });
            const res = await fetch(
                `${backendUrl}/Owner/HRMS/Payroll/Readiness/${ownerId}/${selectedBranch}?${params.toString()}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok) {
                setReadiness(data);
                if (data.currencyDetails) setCurrencyDetails(data.currencyDetails);
                setWizardStep(2);
            } else {
                setWarningMessage(data?.message || translations.servererror);
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setSubmitting(false);
        }
    };

    const handleGenerateDraft = async () => {
        if (payrollEmployees.length > 0 && selectedEmployeeIds.length === 0) {
            setWarningMessage(translations.selectatleastoneemployee);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setSubmitting(true);
        try {
            const res = await fetch(`${backendUrl}/Owner/HRMS/Payroll/GenerateDraft/${ownerId}/${selectedBranch}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
                body: JSON.stringify({
                    periodStartDate,
                    periodEndDate,
                    frequency,
                    periodName,
                    ...(payrollEmployees.length > 0 && { employeeIds: selectedEmployeeIds }),
                }),
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok && data.payrollRun) {
                setActiveRun(data.payrollRun);
                if (data.currencyDetails) setCurrencyDetails(data.currencyDetails);
                if (data.readiness) setReadiness(data.readiness);
                setWizardStep(3);
                setAlertMessage(data.message);
                fetchRuns();
            } else {
                setWarningMessage(data?.message || translations.servererror);
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setSubmitting(false);
        }
    };

    const openRunInWizard = async (run) => {
        if (!run) return;
        setActiveRun(run);
        setActiveView('wizard');
        setWizardStep(run.status === 'draft' ? 3 : 4);
    };

    const openEditEntryModal = (entry) => {
        setEditingEntry(entry);
        setEditBonuses(String(entry.bonuses ?? 0));
        setEditBonusNotes(entry.bonusNotes || '');
        setEditDeduction(String(entry.advanceOrOtherDeduction ?? 0));
        setEditDeductionNotes(entry.deductionNotes || '');
    };

    const handleSaveEntryAdjustment = async (e) => {
        e.preventDefault();
        if (!activeRun || !editingEntry) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        setSubmitting(true);
        try {
            const res = await fetch(
                `${backendUrl}/Owner/HRMS/Payroll/UpdateEntry/${ownerId}/${activeRun.payrollRunId}/${editingEntry.employeeid}`,
                {
                    method: 'PUT',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                    body: JSON.stringify({
                        bonuses: Math.max(0, Number(editBonuses) || 0),
                        bonusNotes: editBonusNotes.trim(),
                        advanceOrOtherDeduction: Math.max(0, Number(editDeduction) || 0),
                        deductionNotes: editDeductionNotes.trim(),
                    }),
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok && data.payrollRun) {
                setActiveRun(data.payrollRun);
                setEditingEntry(null);
                setAlertMessage(data.message);
                fetchRuns();
            } else {
                setWarningMessage(data?.message || translations.servererror);
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setSubmitting(false);
        }
    };

    const handleFinalizeRun = async () => {
        if (!activeRun) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        setSubmitting(true);
        try {
            const res = await fetch(`${backendUrl}/Owner/HRMS/Payroll/Finalize/${ownerId}/${activeRun.payrollRunId}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok && data.payrollRun) {
                setActiveRun(data.payrollRun);
                setWizardStep(4);
                setAlertMessage(data.message);
                fetchRuns();
            } else {
                setWarningMessage(data?.message || translations.servererror);
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setSubmitting(false);
        }
    };

    const handleMarkPaid = async () => {
        if (!activeRun) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        setSubmitting(true);
        try {
            const res = await fetch(`${backendUrl}/Owner/HRMS/Payroll/MarkPaid/${ownerId}/${activeRun.payrollRunId}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok && data.payrollRun) {
                setActiveRun(data.payrollRun);
                setAlertMessage(data.message);
                fetchRuns();
            } else {
                setWarningMessage(data?.message || translations.servererror);
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteDraft = async (payrollRunId) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setIsDeleting(true);
        try {
            const res = await fetch(`${backendUrl}/Owner/HRMS/Payroll/Run/${ownerId}/${payrollRunId}`, {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok) {
                setAlertMessage(data.message);
                if (activeRun?.payrollRunId === payrollRunId) {
                    setActiveRun(null);
                    setActiveView('runs');
                }
                fetchRuns();
            } else {
                setWarningMessage(data?.message || translations.servererror);
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setIsDeleting(false);
            setDeleteTargetRun(null);
        }
    };

    const handleExportBankCsv = async () => {
        if (!activeRun || !CheckToken(token, logoutUser, navigate)) return;
        try {
            const res = await fetch(`${backendUrl}/Owner/HRMS/Payroll/ExportBankCsv/${ownerId}/${activeRun.payrollRunId}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'x-user': 'admin',
                },
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                if (HandleUnauthorized(err, logoutUser, navigate)) return;
                setWarningMessage(err.message || translations.servererror);
                return;
            }
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `bank_payout_${activeRun.payrollRunId}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch {
            setWarningMessage(translations.servererror);
        }
    };

    const handleDownloadPayslipPdf = (entry) => {
        if (!activeRun || !entry) return;
        const activeBranch = (branches || []).find((b) => String(b.branchid) === String(selectedBranch)) || {};
        downloadPayslipPdf({
            activeRun,
            entry,
            branchName: activeBranch.branchname || '',
            businessName: activeBranch.businessname || '',
            currencyDetails,
            dateFormat,
            translations,
            softwareName,
        });
    };

    const renderPayrollNote = (label, amount, note, variant) => {
        if (!note) return null;
        return (
            <Tooltip
                title={
                    <div className="payroll-note-tooltip">
                        <div className="tooltip-title">
                            <span>{label}</span>
                            <span className={`tooltip-amount ${variant}`}>{formatAmount(amount)}</span>
                        </div>
                        <div className="tooltip-body">{note}</div>
                    </div>
                }
                arrow
                placement="top"
            >
                <div className="sub-meta sub-meta--note">{note}</div>
            </Tooltip>
        );
    };

    const frequencyOptions = useMemo(
        () => [
            { id: 'daily', name: translations.daily },
            { id: 'weekly', name: translations.weekly },
            { id: 'biweekly', name: translations.biweekly },
            { id: 'monthly', name: translations.monthly },
        ],
        [translations]
    );

    const statusOptions = useMemo(
        () => [
            { id: 'all', name: translations.allstatuses },
            { id: 'draft', name: translations.draftstatus },
            { id: 'finalized', name: translations.finalizedstatus },
            { id: 'paid', name: translations.paidstatus },
        ],
        [translations]
    );

    const totalRunsRecords = runs.length;
    const totalRunsPages = Math.max(1, Math.ceil(totalRunsRecords / runsPageSize));
    const visibleRuns = useMemo(() => {
        const start = (runsPage - 1) * runsPageSize;
        return runs.slice(start, start + runsPageSize);
    }, [runs, runsPage, runsPageSize]);

    const startNewWizard = () => {
        setActiveRun(null);
        setReadiness(null);
        setWizardStep(1);
        setActiveView('wizard');
        if (payrollEmployees.length > 0) {
            setSelectedEmployeeIds(
                payrollEmployees
                    .filter((e) => e.payFrequency === frequency)
                    .map((e) => e.employeeid)
            );
        } else {
            fetchPayrollEmployees();
        }
    };

    return (
        <div className="Payroll-container">
            <div className="payroll-container">
                <h6 className="payroll-headingname">{translations.payroll}</h6>
                {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
                <DeleteModal
                    open={Boolean(deleteTargetRun)}
                    onClose={() => setDeleteTargetRun(null)}
                    onDelete={() => deleteTargetRun && handleDeleteDraft(deleteTargetRun.payrollRunId)}
                    headingname={translations.delete}
                    name={deleteTargetRun?.periodName || deleteTargetRun?.payrollRunId}
                    message={translations.payroll}
                    isLoading={isDeleting}
                />

                {!subLoading && !hasHrmsAccess ? (
                    <div className="payroll-form-container">
                        <HrmsLockedCard />
                    </div>
                ) : !permLoading && !canViewPayroll ? (
                    <div className="payroll-form-container">
                        <div className="alert alert-warning mb-0">
                            {translations.nopermission}
                        </div>
                    </div>
                ) : (
                    <div className="tabs-container">
                        <div className="horizontal-tabs" role="tablist">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeView === 'runs'}
                                className={`tab-button ${activeView === 'runs' ? 'active' : ''}`}
                                onClick={() => setActiveView('runs')}
                            >
                                <ReceiptLongIcon fontSize="small" />
                                <span>{translations.payrollruns}</span>
                            </button>
                            {canRunPayroll && (
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={activeView === 'wizard'}
                                    className={`tab-button ${activeView === 'wizard' ? 'active' : ''}`}
                                    onClick={startNewWizard}
                                >
                                    <PaidIcon fontSize="small" />
                                    <span>{translations.generatepayroll}</span>
                                </button>
                            )}
                        </div>

                        <div className="tab-content">
                            <div className="tab-content-body">

                                {activeView === 'runs' ? (
                                    <>
                                        <div className="payroll-header">
                                            <div className="search-filter-wrapper">
                                                <SearchInput
                                                    placeholder={translations.searchPlaceholder}
                                                    value={searchValue}
                                                    onChange={(e) => {
                                                        setSearchValue(e.target.value);
                                                        setRunsPage(1);
                                                    }}
                                                />
                                                <div className="report-filter-bar">
                                                    <div className="filter-dropdown-wrapper">
                                                        <Dropdown
                                                            options={statusOptions}
                                                            selectedValue={statusFilter}
                                                            onValueChange={(val) => {
                                                                setStatusFilter(val || 'all');
                                                                setRunsPage(1);
                                                            }}
                                                            labelKey="name"
                                                            valueKey="id"
                                                            showSearch={false}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="tablediv">
                                            {loading ? (
                                                <TableSkeleton columns={7} rows={6} />
                                            ) : (
                                                <table className="payrolltable">
                                                    <thead>
                                                        <tr>
                                                            <th>{translations.periodname}</th>
                                                            <th>{translations.payfrequency}</th>
                                                            <th>{translations.Employee}</th>
                                                            <th>{translations.grosspay}</th>
                                                            <th>{translations.netpay}</th>
                                                            <th>{translations.status}</th>
                                                            <th>{translations.action}</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {visibleRuns.length > 0 ? (
                                                            visibleRuns.map((run) => (
                                                                <tr key={run.payrollRunId}>
                                                                    <td>
                                                                        <strong>{run.periodName}</strong>
                                                                        <div className="sub-meta">
                                                                            {formatStaffDate(run.periodStartDate, dateFormat)} → {formatStaffDate(run.periodEndDate, dateFormat)}
                                                                        </div>
                                                                    </td>
                                                                    <td className="payroll-freq-cell">{translations[run.frequency] || run.frequency}</td>
                                                                    <td>{run.totals?.employeeCount ?? run.entries?.length ?? 0}</td>
                                                                    <td>{formatAmount(run.totals?.totalGrossPay)}</td>
                                                                    <td className="font-semibold text-primary-color">
                                                                        {formatAmount(run.totals?.totalNetPay)}
                                                                    </td>
                                                                    <td>
                                                                        <span className={`status-pill ${run.status}`}>
                                                                            {translations[`${run.status}status`] || run.status}
                                                                        </span>
                                                                    </td>
                                                                    <td>
                                                                        <div className="row-actions">
                                                                            <Tooltip title={translations.view}>
                                                                                <IconButton size="small" onClick={() => openRunInWizard(run)}>
                                                                                    <ReceiptLongIcon fontSize="small" />
                                                                                </IconButton>
                                                                            </Tooltip>
                                                                            {run.status === 'draft' && canRunPayroll && (
                                                                                <DeleteButton onClick={() => setDeleteTargetRun(run)} />
                                                                            )}
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            ))
                                                        ) : (
                                                            <tr>
                                                                <td colSpan={7}>{translations.nopayrollrunsfound}</td>
                                                            </tr>
                                                        )}
                                                    </tbody>
                                                </table>
                                            )}
                                        </div>
                                        <Pagination
                                            currentPage={runsPage}
                                            totalPages={totalRunsPages}
                                            onPageChange={(page) => setRunsPage(page)}
                                            pageSizeOptions={[10, 15, 20, 50]}
                                            selectedPageSize={runsPageSize}
                                            onPageSizeChange={(size) => {
                                                setRunsPageSize(size);
                                                setRunsPage(1);
                                            }}
                                            totalRecords={totalRunsRecords}
                                        />
                                    </>
                                ) : (
                                    <>
                                        {/* 4-Step Payroll Wizard Stepper */}
                                        <div className="payroll-stepper">
                                            {[
                                                { step: 1, label: translations.selectperiod },
                                                { step: 2, label: translations.timesheetreadiness },
                                                { step: 3, label: translations.adjustpreviewnetpay },
                                                { step: 4, label: translations.finalizepayslipsbankcsv },
                                            ].map((s) => (
                                                <div
                                                    key={s.step}
                                                    className={`stepper-item ${effectiveWizardStep === s.step ? 'active' : effectiveWizardStep > s.step ? 'completed' : ''}`}
                                                >
                                                    <span className="step-num">{s.step}</span>
                                                    <span>{s.label}</span>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Step 1: Select Period */}
                                        {effectiveWizardStep === 1 && (
                                            <div className="payroll-wizard-card">
                                                <h6>1. {translations.periodname}</h6>
                                                <div className="form-row">
                                                    <div className="form-group">
                                                        <label htmlFor="payrollPeriodName">{translations.periodname}</label>
                                                        <input
                                                            id="payrollPeriodName"
                                                            type="text"
                                                            value={periodName}
                                                            onChange={(e) => setPeriodName(e.target.value)}
                                                            placeholder={translations.periodnameplaceholder}
                                                        />
                                                    </div>
                                                    <div className="form-group">
                                                        <Dropdown
                                                            label={translations.payfrequency}
                                                            options={frequencyOptions}
                                                            selectedValue={frequency}
                                                            onValueChange={handleFrequencyChange}
                                                            labelKey="name"
                                                            valueKey="id"
                                                            showSearch={false}
                                                        />
                                                    </div>
                                                </div>
                                                <div className="form-row">
                                                    <div className="form-group">
                                                        <label htmlFor="payrollStart">{translations.periodstart}</label>
                                                        <DatePicker
                                                            id="payrollStart"
                                                            selected={parseYmdToDate(periodStartDate)}
                                                            onChange={(d) => setPeriodStartDate(d ? toIsoInputDate(d) : '')}
                                                            dateFormat={toDatePickerFormat(dateFormat)}
                                                            placeholderText={translations.selectdate}
                                                            className="form-control"
                                                            autoComplete="off"
                                                            popperPlacement="bottom-start"
                                                            portalId="react-datepicker-portal"
                                                        />
                                                    </div>
                                                    <div className="form-group">
                                                        <label htmlFor="payrollEnd">{translations.periodend}</label>
                                                        <DatePicker
                                                            id="payrollEnd"
                                                            selected={parseYmdToDate(periodEndDate)}
                                                            onChange={(d) => setPeriodEndDate(d ? toIsoInputDate(d) : '')}
                                                            dateFormat={toDatePickerFormat(dateFormat)}
                                                            placeholderText={translations.selectdate}
                                                            className="form-control"
                                                            autoComplete="off"
                                                            popperPlacement="bottom-start"
                                                            portalId="react-datepicker-portal"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="payroll-emp-selector">
                                                    <div className="payroll-emp-selector-head">
                                                        <div className="payroll-emp-selector-title">
                                                            <span>{translations.employeesincluded}</span>
                                                            <span className="emp-count-pill">
                                                                {selectedEmployeeIds.length} / {payrollEmployees.length}
                                                            </span>
                                                        </div>
                                                        <div className="payroll-emp-selector-actions">
                                                            <button
                                                                type="button"
                                                                className="emp-filter-btn"
                                                                onClick={() =>
                                                                    setSelectedEmployeeIds(
                                                                        payrollEmployees
                                                                            .filter((e) => e.payFrequency === frequency)
                                                                            .map((e) => e.employeeid)
                                                                    )
                                                                }
                                                            >
                                                                {translations.matchingfrequency}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="emp-filter-btn"
                                                                onClick={() =>
                                                                    setSelectedEmployeeIds(payrollEmployees.map((e) => e.employeeid))
                                                                }
                                                            >
                                                                {translations.selectall}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="emp-filter-btn"
                                                                onClick={() => setSelectedEmployeeIds([])}
                                                            >
                                                                {translations.clear}
                                                            </button>
                                                        </div>
                                                    </div>
                                                    {loadingEmployees ? (
                                                        <div className="payroll-emp-empty">
                                                            <LoadingSpinner type="button" />
                                                        </div>
                                                    ) : payrollEmployees.length === 0 ? (
                                                        <div className="payroll-emp-empty">{translations.nopayrollemployees}</div>
                                                    ) : (
                                                        <div className="payroll-emp-grid">
                                                            {payrollEmployees.map((emp) => {
                                                                const isChecked = selectedEmployeeIds.includes(emp.employeeid);
                                                                const isMatch = emp.payFrequency === frequency;
                                                                return (
                                                                    <label
                                                                        key={emp.employeeid}
                                                                        className={`payroll-emp-option ${isChecked ? 'is-selected' : ''}`}
                                                                    >
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={isChecked}
                                                                            onChange={() => toggleEmployeeSelection(emp.employeeid)}
                                                                        />
                                                                        <div className="payroll-emp-info">
                                                                            <div className="payroll-emp-name">{emp.employeeName}</div>
                                                                            <div className="payroll-emp-meta">
                                                                                <span>{getTranslatedEmployeeRole(emp.role, translations) || emp.role}</span>
                                                                                <span>·</span>
                                                                                <span>{translations[PAY_TYPE_KEYS[emp.payType]] || emp.payType}</span>
                                                                            </div>
                                                                        </div>
                                                                        <span className={`payroll-emp-freq ${isMatch ? 'is-match' : ''}`}>
                                                                            {translations[emp.payFrequency] || emp.payFrequency}
                                                                        </span>
                                                                    </label>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="wizard-actions">
                                                    <button type="button" className="cancelbtn" onClick={() => setActiveView('runs')}>
                                                        {translations.cancel}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="submit-btn"
                                                        disabled={submitting}
                                                        onClick={handleCheckReadiness}
                                                    >
                                                        {translations.checkreadiness}
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {/* Step 2: Review Timesheet Readiness */}
                                        {effectiveWizardStep === 2 && readiness && (
                                            <div className="payroll-wizard-card">
                                                <h6>2. {translations.timesheetreadiness}</h6>
                                                <div className="payroll-kpi-grid">
                                                    <div className="staff-kpi-card kpi-card highlight">
                                                        <div className="kpi-info">
                                                            <span className="kpi-title">{translations.approvedtimesheets}</span>
                                                            <span className="kpi-value">{readiness.approvedUnlockedCount || 0}</span>
                                                        </div>
                                                        <div className="kpi-icon-box highlight">
                                                            <CheckCircleOutlineIcon />
                                                        </div>
                                                    </div>
                                                    <div className="staff-kpi-card kpi-card info">
                                                        <div className="kpi-info">
                                                            <span className="kpi-title">{translations.clockedout}</span>
                                                            <span className="kpi-value">{readiness.clockedOutCount || 0}</span>
                                                        </div>
                                                        <div className="kpi-icon-box">
                                                            <ScheduleIcon />
                                                        </div>
                                                    </div>
                                                    <div className="staff-kpi-card kpi-card warning">
                                                        <div className="kpi-info">
                                                            <span className="kpi-title">{translations.needsreview}</span>
                                                            <span className="kpi-value">{readiness.needsReviewCount || 0}</span>
                                                        </div>
                                                        <div className="kpi-icon-box">
                                                            <PendingActionsIcon />
                                                        </div>
                                                    </div>
                                                    <div className="staff-kpi-card kpi-card danger">
                                                        <div className="kpi-info">
                                                            <span className="kpi-title">{translations.lockedtimesheets}</span>
                                                            <span className="kpi-value">{readiness.lockedCount || 0}</span>
                                                        </div>
                                                        <div className="kpi-icon-box">
                                                            <LockIcon />
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className={`readiness-banner ${readiness.readyToGenerate ? 'ready' : 'warning'}`}>
                                                    {readiness.readyToGenerate ? (
                                                        <span>{translations.payrollreadystatus}</span>
                                                    ) : (
                                                        <>
                                                            <strong>{translations.payrollunapprovedwarning}</strong>
                                                            <ul>
                                                                {(readiness.warnings || []).map((w, idx) => (
                                                                    <li key={idx}>{w}</li>
                                                                ))}
                                                            </ul>
                                                        </>
                                                    )}
                                                </div>

                                                <div className="wizard-actions">
                                                    <button type="button" className="cancelbtn" onClick={() => setWizardStep(1)}>
                                                        {translations.back}
                                                    </button>
                                                    {!readiness.readyToGenerate && (
                                                        <Link className="secondary-btn" to="/HRMS/Attendance">
                                                            {translations.openattendance}
                                                        </Link>
                                                    )}
                                                    {canRunPayroll && (
                                                        <button
                                                            type="button"
                                                            className="submit-btn"
                                                            disabled={submitting}
                                                            onClick={handleGenerateDraft}
                                                        >
                                                            {submitting ? <LoadingSpinner type="button" /> : translations.generatepayroll}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {/* Step 3 & Step 4: Active Run Breakdown + Finalize / Payslips / Bank CSV */}
                                        {(effectiveWizardStep === 3 || effectiveWizardStep === 4) && activeRun && (
                                            <>
                                                <div className="payroll-kpi-grid">
                                                    <div className="kpi-card positive">
                                                        <div className="kpi-info">
                                                            <span className="kpi-title">{translations.regularhours}</span>
                                                            <span className="kpi-value">
                                                                {formatDecimalHoursToHm(activeRun.totals?.totalRegularHours)} / {formatDecimalHoursToHm(activeRun.totals?.totalOvertimeHours)}
                                                            </span>
                                                        </div>
                                                        <div className="kpi-icon-box">
                                                            <ScheduleIcon />
                                                        </div>
                                                    </div>
                                                    <div className="kpi-card info">
                                                        <div className="kpi-info">
                                                            <span className="kpi-title">{translations.grosspay}</span>
                                                            <span className="kpi-value">{formatAmount(activeRun.totals?.totalGrossPay)}</span>
                                                        </div>
                                                        <div className="kpi-icon-box">
                                                            <PaymentsOutlinedIcon />
                                                        </div>
                                                    </div>
                                                    <div className="kpi-card warning">
                                                        <div className="kpi-info">
                                                            <span className="kpi-title">{translations.taxamount}</span>
                                                            <span className="kpi-value">
                                                                {formatAmount((activeRun.totals?.totalTaxes || 0) + (activeRun.totals?.totalDeductions || 0))}
                                                            </span>
                                                        </div>
                                                        <div className="kpi-icon-box">
                                                            <ReceiptLongIcon />
                                                        </div>
                                                    </div>
                                                    <div className="kpi-card primary">
                                                        <div className="kpi-info">
                                                            <span className="kpi-title">{translations.netpay}</span>
                                                            <span className="kpi-value">{formatAmount(activeRun.totals?.totalNetPay)}</span>
                                                        </div>
                                                        <div className="kpi-icon-box primary">
                                                            <PaidIcon />
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="payroll-toolbar">
                                                    <div className="toolbar-left">
                                                        <button type="button" className="payroll-back" onClick={() => setActiveView('runs')}>
                                                            <ArrowBackIcon className="payroll-back-icon" aria-hidden />
                                                            {translations.back}
                                                        </button>
                                                        <span className={`status-pill status-pill--run ${activeRun.status}`}>
                                                            {activeRun.payrollRunId} · {translations[`${activeRun.status}status`] || activeRun.status}
                                                        </span>
                                                        {activeRun.periodName && (
                                                            <span className="payroll-run-period">
                                                                {activeRun.periodName}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="toolbar-right">
                                                        <button type="button" className="secondary-btn" onClick={handleExportBankCsv}>
                                                            <DownloadIcon fontSize="small" />
                                                            <span>{translations.exportbankcsv}</span>
                                                        </button>
                                                        {activeRun.status === 'draft' && canRunPayroll && (
                                                            <button
                                                                type="button"
                                                                className="submit-btn"
                                                                disabled={submitting}
                                                                onClick={handleFinalizeRun}
                                                            >
                                                                {translations.finalizepayroll}
                                                            </button>
                                                        )}
                                                        {activeRun.status === 'finalized' && canRunPayroll && (
                                                            <button
                                                                type="button"
                                                                className="submit-btn"
                                                                disabled={submitting}
                                                                onClick={handleMarkPaid}
                                                            >
                                                                {translations.markpaid}
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="tablediv">
                                                    <table className="payrolltable">
                                                        <thead>
                                                            <tr>
                                                                <th>{translations.employeename}</th>
                                                                <th>{translations.paytype}</th>
                                                                <th>{translations.regularhours}</th>
                                                                <th>{translations.regularpay}</th>
                                                                <th>{translations.overtimepay}</th>
                                                                <th>{translations.bonuses}</th>
                                                                <th>{translations.taxamount}</th>
                                                                <th>{translations.otherdeductions}</th>
                                                                <th>{translations.netpay}</th>
                                                                <th>{translations.action}</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {(activeRun.entries || []).map((entry) => (
                                                                <tr key={entry.employeeid}>
                                                                    <td>
                                                                        <strong>{entry.employeeName}</strong>
                                                                        <div className="sub-meta">
                                                                            {getTranslatedEmployeeRole(entry.role, translations) || entry.role}
                                                                        </div>
                                                                    </td>
                                                                    <td>
                                                                        <div>{translations[PAY_TYPE_KEYS[entry.payType]] || entry.payType}</div>
                                                                        <div className="sub-meta">{formatAmount(entry.baseRate)}</div>
                                                                    </td>
                                                                    <td>
                                                                        <Tooltip
                                                                            title={`${Number(entry.regularHours || 0).toFixed(2)}h / ${Number(entry.overtimeHours || 0).toFixed(2)}h`}
                                                                            arrow
                                                                            disableHoverListener={Number(entry.regularHours || 0) === 0 && Number(entry.overtimeHours || 0) === 0}
                                                                        >
                                                                            <span>
                                                                                {formatDecimalHoursToHm(entry.regularHours)} / {formatDecimalHoursToHm(entry.overtimeHours)}
                                                                            </span>
                                                                        </Tooltip>
                                                                    </td>
                                                                    <td>{formatAmount(entry.regularPay)}</td>
                                                                    <td>{formatAmount(entry.overtimePay)}</td>
                                                                    <td className="payroll-note-cell">
                                                                        <div>{formatAmount(entry.bonuses)}</div>
                                                                        {renderPayrollNote(translations.bonusnotes, entry.bonuses, entry.bonusNotes, 'is-bonus')}
                                                                    </td>
                                                                    <td>
                                                                        <div>{formatAmount(entry.taxAmount)}</div>
                                                                        <div className="sub-meta">{entry.taxPercent || 0}%</div>
                                                                    </td>
                                                                    <td className="payroll-note-cell">
                                                                        <div>{formatAmount(entry.advanceOrOtherDeduction)}</div>
                                                                        {renderPayrollNote(translations.deductionnotes, entry.advanceOrOtherDeduction, entry.deductionNotes, 'is-deduction')}
                                                                    </td>
                                                                    <td className="font-semibold text-primary-color">
                                                                        {formatAmount(entry.netPay)}
                                                                    </td>
                                                                    <td>
                                                                        <div className="row-actions">
                                                                            {activeRun.status === 'draft' && canRunPayroll && (
                                                                                <EditButton onClick={() => openEditEntryModal(entry)} />
                                                                            )}
                                                                            <Tooltip title={translations.downloadpayslip}>
                                                                                <IconButton size="small" onClick={() => handleDownloadPayslipPdf(entry)}>
                                                                                    <PictureAsPdfIcon fontSize="small" color="primary" />
                                                                                </IconButton>
                                                                            </Tooltip>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Edit Bonus / Deduction Modal */}
            {editingEntry && (
                <div className="modal fade show payroll-modal-backdrop" tabIndex="-1" onClick={() => setEditingEntry(null)}>
                    <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-content">
                            <div className="payroll-modal-head">
                                <h5>{translations.adjustpayentry} · {editingEntry.employeeName}</h5>
                                <IconButton size="small" onClick={() => setEditingEntry(null)}>
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </div>
                            <form onSubmit={handleSaveEntryAdjustment} autoComplete="off">
                                <div className="modal-body">
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label htmlFor="editBonuses">{translations.bonuses}</label>
                                            <input
                                                id="editBonuses"
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={editBonuses}
                                                onChange={(e) => setEditBonuses(e.target.value)}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="editBonusNotes">{translations.bonusnotes}</label>
                                            <input
                                                id="editBonusNotes"
                                                type="text"
                                                value={editBonusNotes}
                                                onChange={(e) => setEditBonusNotes(e.target.value)}
                                                placeholder={translations.optionalnoteplaceholder}
                                            />
                                        </div>
                                    </div>
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label htmlFor="editDeduction">{translations.otherdeductions}</label>
                                            <input
                                                id="editDeduction"
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={editDeduction}
                                                onChange={(e) => setEditDeduction(e.target.value)}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="editDeductionNotes">{translations.deductionnotes}</label>
                                            <input
                                                id="editDeductionNotes"
                                                type="text"
                                                value={editDeductionNotes}
                                                onChange={(e) => setEditDeductionNotes(e.target.value)}
                                                placeholder={translations.optionalnoteplaceholder}
                                            />
                                        </div>
                                    </div>
                                </div>
                                <div className="payroll-modal-foot">
                                    <button type="button" className="btn btn-secondary cancelbtn" onClick={() => setEditingEntry(null)}>
                                        {translations.cancel}
                                    </button>
                                    <button type="submit" className="btn btn-success submit-btn" disabled={submitting}>
                                        {translations.savechanges}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Payroll;
