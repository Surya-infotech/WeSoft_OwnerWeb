import { useCallback, useEffect, useMemo, useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import HistoryIcon from "@mui/icons-material/History";
import LockIcon from "@mui/icons-material/Lock";
import ScheduleIcon from "@mui/icons-material/Schedule";
import AccessTimeFilledIcon from "@mui/icons-material/AccessTimeFilled";
import PendingActionsIcon from "@mui/icons-material/PendingActions";
import WorkHistoryIcon from "@mui/icons-material/WorkHistory";
import MoreTimeIcon from "@mui/icons-material/MoreTime";
import { IconButton, Tooltip } from "@mui/material";
import { jsPDF } from "jspdf";
import { useLanguage } from "../../Context/useLanguage";
import { useAuth } from "../../Middleware/Auth";
import { useBranchFiscal } from "../../Context/BranchFiscalContext";
import usePermissions from "../../Hooks/usePermissions";
import useSubscriptionModules from "../../Hooks/useSubscriptionModules";
import HrmsLockedCard from "../../Components/HRMS/HrmsLockedCard";
import Dropdown from "../../Components/Dropdown/Dropdown";
import AlertMessage from "../Custom/AlertMessage";
import WarningModal from "../Custom/WarningModal";
import SearchInput from "../Custom/SearchInput";
import ExportButton from "../Custom/ExportButton";
import LoadingSpinner from "../Custom/LoadingSpinner";
import Pagination from "../Custom/Pagination";
import PlaceholderEmployeeImage from "../../asset/profileplaceholder.png";
import CheckToken from "../../utils/CheckToken";
import HandleUnauthorized from "../../utils/HandleUnauthorized";
import { exportTableData } from "../../utils/exportTableData";
import getTranslatedEmployeeRole from "../../utils/getTranslatedEmployeeRole";
import { formatStaffDate, formatStaffDateTime, localDateTimeToUtcIso, toDatePickerFormat } from "../../utils/staffDateTimeFormat";
import "../../Scss/Report/ReportDateFilter.scss";
import "../../Scss/HRMS/Attendance/attendance.scss";

const toDateInputStr = (dateObj) => {
  if (!dateObj) return "";
  const d = new Date(dateObj);
  if (isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const toDatetimeLocalInput = (utcStr, timeZone = "UTC") => {
  if (!utcStr) return "";
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date(utcStr));
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const hr = map.hour === "24" ? "00" : map.hour;
    return `${map.year}-${map.month}-${map.day}T${hr}:${map.minute}`;
  } catch {
    return new Date(utcStr).toISOString().slice(0, 16);
  }
};

const toTimePickerFormat = (timeFormat = "HH:mm") => {
  const raw = String(timeFormat || "").trim();
  return /a/i.test(raw) || raw.startsWith("h") ? "hh:mm aa" : "HH:mm";
};

const parseLocalDateTimeToDate = (str) => {
  if (!str) return null;
  const [datePart, timePart = "00:00"] = String(str).split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh, mm] = timePart.split(":").map(Number);
  if (!y || !m || !d) return null;
  const parsed = new Date(y, m - 1, d, Number.isFinite(hh) ? hh : 0, Number.isFinite(mm) ? mm : 0, 0, 0);
  return isNaN(parsed.getTime()) ? null : parsed;
};

const formatDateToLocalDateTime = (dateObj) => {
  if (!dateObj || isNaN(dateObj.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}T${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`;
};

const formatMinsToHoursText = (mins = 0) => {
  const safe = Math.max(0, Math.round(Number(mins) || 0));
  const hrs = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${hrs}h ${String(rem).padStart(2, "0")}m`;
};

const AttendanceTimesheets = () => {
  const { translations } = useLanguage();
  const { logoutUser, ownerId, token } = useAuth();
  const { selectedBranch, branches } = useBranchFiscal();
  const { canView, canExport, loading: permLoading } = usePermissions();
  const canViewTimesheets = canView("view_timesheets");
  const canEditTimesheets = canView("edit_timesheets");
  const canExportTimesheets = canExport("timesheets") || canViewTimesheets;
  const { hasHrmsAccess, loading: subLoading } = useSubscriptionModules();
  const backendUrl = import.meta.env.VITE_BACKEND_URL;
  const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return d;
  });
  const [toDate, setToDate] = useState(() => new Date());
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchValue, setSearchValue] = useState("");

  const [loading, setLoading] = useState(true);
  const [exportLoading, setExportLoading] = useState(false);
  const [approving, setApproving] = useState(false);
  const [records, setRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [summary, setSummary] = useState({
    totalRecords: 0,
    clockedInCount: 0,
    onBreakCount: 0,
    needsReviewCount: 0,
    approvedCount: 0,
    totalWorkedMinutes: 0,
    totalOvertimeMinutes: 0,
  });
  const [timeZone, setTimeZone] = useState("UTC");
  const [dateFormat, setDateFormat] = useState("DD/MM/YYYY");
  const [timeFormat, setTimeFormat] = useState("HH:mm");
  const [selectedIds, setSelectedIds] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [alertMessage, setAlertMessage] = useState("");
  const [warningMessage, setWarningMessage] = useState("");

  // Adjust modal & Audit history modal state
  const [editRecord, setEditRecord] = useState(null);
  const [auditRecord, setAuditRecord] = useState(null);
  const [editClockIn, setEditClockIn] = useState("");
  const [editClockOut, setEditClockOut] = useState("");
  const [editStatus, setEditStatus] = useState("clocked_out");
  const [editReason, setEditReason] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    if (translations.attendancetimesheets) {
      document.title = `${translations.attendancetimesheets} | ${softwareName}`;
    }
  }, [translations, softwareName]);

  useEffect(() => {
    setEmployeeFilter("all");
  }, [selectedBranch]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedBranch, fromDate, toDate, employeeFilter, statusFilter, searchValue, pageSize]);

  const fetchTimesheets = useCallback(async () => {
    if (subLoading || !hasHrmsAccess) {
      setLoading(false);
      return;
    }
    if (!selectedBranch || !ownerId) {
      setLoading(false);
      return;
    }
    if (!CheckToken(token, logoutUser)) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set("fromDate", toDateInputStr(fromDate));
      if (toDate) params.set("toDate", toDateInputStr(toDate));
      if (employeeFilter && employeeFilter !== "all") params.set("employeeId", employeeFilter);
      if (statusFilter && statusFilter !== "all") params.set("status", statusFilter);
      if (searchValue.trim()) params.set("search", searchValue.trim());

      const res = await fetch(
        `${backendUrl}/Owner/HRMS/Timesheets/${ownerId}/${selectedBranch}?${params.toString()}`,
        {
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
        }
      );
      const data = await res.json();
      if (HandleUnauthorized(data, logoutUser)) return;
      if (res.ok) {
        setRecords(Array.isArray(data.records) ? data.records : []);
        setEmployees(Array.isArray(data.employees) ? data.employees : []);
        if (data.summary) setSummary(data.summary);
        setTimeZone(data.timeZone || "UTC");
        setDateFormat(data.dateFormat || "DD/MM/YYYY");
        setTimeFormat(data.timeFormat || "HH:mm");
        setSelectedIds([]);
      } else {
        setWarningMessage(data?.message || translations.servererror);
      }
    } catch {
      setWarningMessage(translations.servererror);
    } finally {
      setLoading(false);
    }
  }, [backendUrl, ownerId, selectedBranch, token, logoutUser, fromDate, toDate, employeeFilter, statusFilter, searchValue, translations.servererror, subLoading, hasHrmsAccess]);

  useEffect(() => {
    fetchTimesheets();
  }, [fetchTimesheets]);

  const statusOptions = useMemo(
    () => [
      { id: "all", name: translations.allstatuses },
      { id: "clocked_in", name: translations.statusclockedin },
      { id: "on_break", name: translations.statusonbreak },
      { id: "clocked_out", name: translations.statusclockedout },
      { id: "needs_review", name: translations.statusneedsreview },
      { id: "approved", name: translations.statusapproved },
      { id: "locked", name: translations.statuslocked },
    ],
    [translations]
  );

  const employeeOptions = useMemo(
    () => [
      { id: "all", name: translations.allemployees },
      ...employees.map((e) => ({ id: String(e.employeeid), name: e.employeeName })),
    ],
    [employees, translations.allemployees]
  );

  const statusLabelMap = useMemo(
    () => ({
      clocked_in: translations.statusclockedin,
      on_break: translations.statusonbreak,
      clocked_out: translations.statusclockedout,
      needs_review: translations.statusneedsreview,
      approved: translations.statusapproved,
      locked: translations.statuslocked,
    }),
    [translations]
  );

  const formatAuditAction = useCallback(
    (action) => {
      const raw = String(action || "").trim();
      if (!raw) return "-";
      const actionMap = {
        clock_in: translations.clockin,
        start_break: translations.startbreak,
        end_break: translations.endbreak,
        clock_out: translations.clockout,
        adjust: translations.adjusttimesheet,
        approve: translations.approve,
        auto_flag_missing_clock_out: translations.autoflagmissingclockout,
      };
      if (actionMap[raw]) return actionMap[raw];
      return raw
        .replace(/_/g, " ")
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
    },
    [translations]
  );

  const methodLabelMap = useMemo(
    () => ({
      pos_pin: translations.methodpospin,
      mobile_app: translations.methodmobileapp,
      manager_manual: translations.methodmanagermanual,
    }),
    [translations]
  );

  const totalRecords = records.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));

  const paginatedRecords = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return records.slice(startIndex, startIndex + pageSize);
  }, [records, currentPage, pageSize]);

  const approvableRecords = useMemo(
    () => paginatedRecords.filter((r) => r.status === "clocked_out" || r.status === "needs_review"),
    [paginatedRecords]
  );

  const toggleSelectRow = (attendanceId) => {
    setSelectedIds((prev) =>
      prev.includes(attendanceId) ? prev.filter((id) => id !== attendanceId) : [...prev, attendanceId]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === approvableRecords.length && approvableRecords.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(approvableRecords.map((r) => r.attendanceId));
    }
  };

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return;
    if (!CheckToken(token, logoutUser)) return;
    setApproving(true);
    try {
      const res = await fetch(`${backendUrl}/Owner/HRMS/ApproveTimesheets/${ownerId}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
        body: JSON.stringify({ attendanceIds: selectedIds }),
      });
      const data = await res.json();
      if (HandleUnauthorized(data, logoutUser)) return;
      if (res.ok) {
        setAlertMessage(translations.timesheetsapprovedsuccess);
        fetchTimesheets();
      } else {
        setWarningMessage(data?.message || translations.servererror);
      }
    } catch {
      setWarningMessage(translations.servererror);
    } finally {
      setApproving(false);
    }
  };

  const openAdjustModal = (rec) => {
    setEditRecord(rec);
    setEditClockIn(toDatetimeLocalInput(rec.clockInUtc, timeZone));
    setEditClockOut(rec.clockOutUtc ? toDatetimeLocalInput(rec.clockOutUtc, timeZone) : "");
    setEditStatus(rec.status === "needs_review" ? "needs_review" : rec.status === "approved" ? "approved" : "clocked_out");
    setEditReason("");
  };

  const handleSaveAdjustment = async (e) => {
    e.preventDefault();
    if (!editRecord) return;
    if (!editReason.trim()) {
      setWarningMessage(translations.editreasonrequired);
      return;
    }
    if (!CheckToken(token, logoutUser)) return;

    setSavingEdit(true);
    try {
      const payload = {
        clockInUtc: editClockIn ? localDateTimeToUtcIso(editClockIn, timeZone) : undefined,
        clockOutUtc: editClockOut ? localDateTimeToUtcIso(editClockOut, timeZone) : null,
        status: editStatus,
        reason: editReason.trim(),
      };

      const res = await fetch(
        `${backendUrl}/Owner/HRMS/AdjustTimesheet/${ownerId}/${editRecord.attendanceId}`,
        {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (HandleUnauthorized(data, logoutUser)) return;
      if (res.ok) {
        setEditRecord(null);
        setAlertMessage(translations.timesheetadjustedsuccess);
        fetchTimesheets();
      } else {
        setWarningMessage(data?.message || translations.servererror);
      }
    } catch {
      setWarningMessage(translations.servererror);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleExport = async (format) => {
    if (!selectedBranch) {
      setWarningMessage(translations.branchselect);
      return;
    }
    setExportLoading(true);
    try {
      const headers = [
        translations.employeename,
        translations.role,
        translations.shiftdate,
        translations.clockin,
        translations.clockout,
        translations.method,
        translations.breaks,
        translations.regularhours,
        translations.overtimehours,
        translations.workedhours,
        translations.status,
      ];

      const rows = records.map((r) => [
        r.employeeName,
        getTranslatedEmployeeRole(r.role, translations) || r.role,
        r.shiftDateFormatted || formatStaffDate(r.shiftDateLocal, dateFormat),
        r.clockInLocal,
        r.clockOutLocal || "-",
        methodLabelMap[r.clockInMethod] || r.clockInMethod,
        `${r.paidBreakMinutes || 0}m / ${r.unpaidBreakMinutes || 0}m`,
        formatMinsToHoursText(r.regularMinutes),
        formatMinsToHoursText(r.overtimeMinutes),
        formatMinsToHoursText(r.totalWorkedMinutes),
        statusLabelMap[r.status] || r.status,
      ]);

      if (String(format).toLowerCase() === "pdf") {
        const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
        const branchName = (branches || []).find((b) => String(b.branchid) === String(selectedBranch))?.branchname || "";
        doc.setFontSize(14);
        doc.text(`${translations.attendancetimesheets}${branchName ? ` - ${branchName}` : ""}`, 14, 14);
        doc.setFontSize(9);
        doc.text(`${formatStaffDate(toDateInputStr(fromDate), dateFormat)} -> ${formatStaffDate(toDateInputStr(toDate), dateFormat)} (${timeZone})`, 14, 20);

        let y = 28;
        const colWidths = [38, 22, 22, 30, 30, 22, 22, 22, 22, 22, 24];
        doc.setFont(undefined, "bold");
        doc.setFontSize(8);
        let x = 14;
        headers.forEach((h, i) => {
          doc.text(String(h).slice(0, 18), x, y);
          x += colWidths[i] || 24;
        });
        y += 4;
        doc.line(14, y, 283, y);
        y += 5;

        doc.setFont(undefined, "normal");
        rows.forEach((row) => {
          if (y > 195) {
            doc.addPage();
            y = 18;
          }
          let rx = 14;
          row.forEach((cell, i) => {
            doc.text(String(cell ?? "-").slice(0, 22), rx, y);
            rx += colWidths[i] || 24;
          });
          y += 6;
        });

        doc.save(`Timesheets_${toDateInputStr(new Date())}.pdf`);
      } else {
        await exportTableData({
          format,
          title: translations.attendancetimesheets,
          headers,
          rows,
        });
      }
    } catch {
      setWarningMessage(translations.servererror);
    } finally {
      setExportLoading(false);
    }
  };

  return (
    <div className="Attendance-container">
      {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
      <div className="attendance-container">
        <h6 className="attendance-headingname">{translations.attendancetimesheets}</h6>

        <div className="attendance-card">
          {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}

          {!subLoading && !hasHrmsAccess ? (
            <HrmsLockedCard />
          ) : !permLoading && !canViewTimesheets ? (
            <div className="alert alert-warning mb-0">
              {translations.nopermission}
            </div>
          ) : (
            <>
              {/* Toolbar & Filters */}
              <div className="attendance-toolbar">
                <div className="search-filter-wrapper attendance-filters">
                  <SearchInput
                    placeholder={translations.searchPlaceholder}
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                  />

                  <div className="report-filter-bar">
                    <div className="filter-dropdown-wrapper">
                      <Dropdown
                        options={employeeOptions}
                        selectedValue={employeeFilter}
                        onValueChange={(val) => setEmployeeFilter(val || "all")}
                        labelKey="name"
                        valueKey="id"
                        showSearch={employeeOptions.length > 5}
                        placeholder={translations.allemployees}
                      />
                    </div>

                    <div className="filter-dropdown-wrapper">
                      <Dropdown
                        options={statusOptions}
                        selectedValue={statusFilter}
                        onValueChange={(val) => setStatusFilter(val || "all")}
                        labelKey="name"
                        valueKey="id"
                        showSearch={false}
                        placeholder={translations.allstatuses}
                      />
                    </div>
                  </div>

                  <div className="filter-date-group">
                    <DatePicker
                      selected={fromDate}
                      onChange={(d) => setFromDate(d)}
                      dateFormat={toDatePickerFormat(dateFormat)}
                      placeholderText={translations.startdateplaceholder}
                      className="date-picker-input"
                    />
                    <span className="date-sep">–</span>
                    <DatePicker
                      selected={toDate}
                      onChange={(d) => setToDate(d)}
                      dateFormat={toDatePickerFormat(dateFormat)}
                      placeholderText={translations.enddateplaceholder}
                      className="date-picker-input"
                    />
                  </div>
                </div>

                <div className="attendance-actions">
                  {canEditTimesheets && (
                    <button
                      type="button"
                      className="btn btn-success bulk-approve-btn"
                      disabled={approving || selectedIds.length === 0}
                      onClick={handleBulkApprove}
                    >
                      <CheckCircleOutlineIcon fontSize="small" />
                      <span>
                        {translations.approveselected} ({selectedIds.length})
                      </span>
                    </button>
                  )}

                  {canExportTimesheets && (
                    <ExportButton
                      onExport={handleExport}
                      disabled={exportLoading || records.length === 0}
                      options={[
                        { label: "CSV", value: "csv" },
                        { label: "Excel", value: "excel" },
                        { label: "PDF", value: "pdf" },
                      ]}
                    />
                  )}
                </div>
              </div>

              {/* Summary KPI Row */}
              <div className="kpi-summary-cards">
                <div className="kpi-card highlight">
                  <div className="kpi-info">
                    <span className="kpi-title">{translations.totalshifts}</span>
                    <span className="kpi-value">{summary.totalRecords || 0}</span>
                  </div>
                  <div className="kpi-icon-box">
                    <ScheduleIcon />
                  </div>
                </div>
                <div className="kpi-card positive">
                  <div className="kpi-info">
                    <span className="kpi-title">{translations.activenow}</span>
                    <span className="kpi-value">{(summary.clockedInCount || 0) + (summary.onBreakCount || 0)}</span>
                  </div>
                  <div className="kpi-icon-box">
                    <AccessTimeFilledIcon />
                  </div>
                </div>
                <div className="kpi-card warning">
                  <div className="kpi-info">
                    <span className="kpi-title">{translations.statusneedsreview}</span>
                    <span className="kpi-value">{summary.needsReviewCount || 0}</span>
                  </div>
                  <div className="kpi-icon-box">
                    <PendingActionsIcon />
                  </div>
                </div>
                <div className="kpi-card success">
                  <div className="kpi-info">
                    <span className="kpi-title">{translations.statusapproved}</span>
                    <span className="kpi-value">{summary.approvedCount || 0}</span>
                  </div>
                  <div className="kpi-icon-box">
                    <CheckCircleOutlineIcon />
                  </div>
                </div>
                <div className="kpi-card info">
                  <div className="kpi-info">
                    <span className="kpi-title">{translations.totalworkedhours}</span>
                    <span className="kpi-value">{formatMinsToHoursText(summary.totalWorkedMinutes)}</span>
                  </div>
                  <div className="kpi-icon-box">
                    <WorkHistoryIcon />
                  </div>
                </div>
                <div className="kpi-card danger">
                  <div className="kpi-info">
                    <span className="kpi-title">{translations.overtimehours}</span>
                    <span className="kpi-value">{formatMinsToHoursText(summary.totalOvertimeMinutes)}</span>
                  </div>
                  <div className="kpi-icon-box">
                    <MoreTimeIcon />
                  </div>
                </div>
              </div>

              {/* Timesheets Table */}
              {loading ? (
                <LoadingSpinner type="table" columns={canEditTimesheets ? 10 : 9} rows={6} hasAvatar />
              ) : (
                <>
                  <div className="tablediv">
                    <table className="attendancetable">
                      <thead>
                        <tr>
                          {canEditTimesheets && (
                            <th className="th-check">
                              <input
                                type="checkbox"
                                className="attendance-checkbox"
                                checked={approvableRecords.length > 0 && selectedIds.length === approvableRecords.length}
                                ref={(el) => {
                                  if (el) {
                                    el.indeterminate =
                                      selectedIds.length > 0 && selectedIds.length < approvableRecords.length;
                                  }
                                }}
                                disabled={approvableRecords.length === 0}
                                onChange={toggleSelectAll}
                              />
                            </th>
                          )}
                          <th>{translations.Employee}</th>
                          <th>{translations.shiftdate}</th>
                          <th>{translations.clockin} / {translations.clockout}</th>
                          <th>{translations.breaks}</th>
                          <th>{translations.regularhours}</th>
                          <th>{translations.overtimehours}</th>
                          <th>{translations.workedhours}</th>
                          <th>{translations.status}</th>
                          <th>{translations.actions}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedRecords.length > 0 ? (
                          paginatedRecords.map((rec) => {
                            const isApprovable = rec.status === "clocked_out" || rec.status === "needs_review";
                            const isLocked = rec.status === "locked";
                            const isSelected = selectedIds.includes(rec.attendanceId);
                            return (
                              <tr key={rec.attendanceId} className={isSelected ? "attendance-row--selected" : ""}>
                                {canEditTimesheets && (
                                  <td className="td-check">
                                    <input
                                      type="checkbox"
                                      className="attendance-checkbox"
                                      disabled={!isApprovable}
                                      checked={isSelected}
                                      onChange={() => toggleSelectRow(rec.attendanceId)}
                                    />
                                  </td>
                                )}
                                <td>
                                  <div className="emp-cell">
                                    <img
                                      src={rec.profileurl || PlaceholderEmployeeImage}
                                      alt={rec.employeeName}
                                      className="emp-thumb"
                                    />
                                    <div className="emp-meta">
                                      <strong>{rec.employeeName}</strong>
                                      <span>
                                        {getTranslatedEmployeeRole(rec.role, translations) || rec.role}
                                        {rec.empid ? ` · ${rec.empid}` : ""}
                                      </span>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <div className="shift-date-cell">
                                    <strong>{rec.shiftDateFormatted || formatStaffDate(rec.shiftDateLocal, dateFormat)}</strong>
                                    <span className="method-chip">
                                      {methodLabelMap[rec.clockInMethod] || rec.clockInMethod}
                                    </span>
                                  </div>
                                </td>
                                <td>
                                  <div className="punch-times-cell">
                                    <span>{rec.clockInUtc ? formatStaffDateTime(rec.clockInUtc, dateFormat, timeFormat, timeZone) : (rec.clockInLocal || "—")}</span>
                                    <span className="out-time">{rec.clockOutUtc ? formatStaffDateTime(rec.clockOutUtc, dateFormat, timeFormat, timeZone) : (rec.clockOutLocal || "—")}</span>
                                  </div>
                                </td>
                                <td>
                                  <Tooltip title={`${rec.paidBreakMinutes || 0}m ${translations.paid} / ${rec.unpaidBreakMinutes || 0}m ${translations.unpaid}`} arrow>
                                    <div className="breaks-cell">
                                      <span>{rec.breaks?.length || 0}</span>
                                      <small>
                                        {rec.paidBreakMinutes || 0}m {translations.paid} / {rec.unpaidBreakMinutes || 0}m {translations.unpaid}
                                      </small>
                                    </div>
                                  </Tooltip>
                                </td>
                                <td>{formatMinsToHoursText(rec.regularMinutes)}</td>
                                <td>{formatMinsToHoursText(rec.overtimeMinutes)}</td>
                                <td>
                                  <strong>{formatMinsToHoursText(rec.totalWorkedMinutes)}</strong>
                                </td>
                                <td>
                                  <span className={`att-status-badge ${rec.status}`}>
                                    {statusLabelMap[rec.status] || rec.status}
                                  </span>
                                </td>
                                <td>
                                  <div className="action-btns">
                                    {canEditTimesheets && (
                                      <Tooltip title={isLocked ? translations.statuslocked : translations.adjusttimesheet}>
                                        <span>
                                          <IconButton
                                            size="small"
                                            disabled={isLocked}
                                            onClick={() => openAdjustModal(rec)}
                                          >
                                            {isLocked ? <LockIcon fontSize="small" /> : <EditOutlinedIcon fontSize="small" />}
                                          </IconButton>
                                        </span>
                                      </Tooltip>
                                    )}
                                    {rec.auditLogs?.length > 1 && (
                                      <Tooltip title={`${rec.auditLogs.length} ${translations.auditlogs}`}>
                                        <span
                                          className="audit-count-chip"
                                          role="button"
                                          tabIndex={0}
                                          onClick={() => setAuditRecord(rec)}
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter" || e.key === " ") {
                                              e.preventDefault();
                                              setAuditRecord(rec);
                                            }
                                          }}
                                        >
                                          <HistoryIcon fontSize="inherit" />
                                          {rec.auditLogs.length}
                                        </span>
                                      </Tooltip>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={canEditTimesheets ? 10 : 9}>{translations.notimesheetsfound}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={(page) => setCurrentPage(page)}
                    pageSizeOptions={[10, 15, 20, 50]}
                    selectedPageSize={pageSize}
                    onPageSizeChange={(size) => {
                      setPageSize(size);
                      setCurrentPage(1);
                    }}
                    totalRecords={totalRecords}
                  />
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Adjust Timesheet Modal */}
      {editRecord && (
        <>
          <div className="modal fade show attendance-adjust-modal" tabIndex="-1" role="dialog" aria-modal="true" onClick={() => setEditRecord(null)}>
            <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">
                    {translations.adjusttimesheet} · {editRecord.employeeName}
                  </h5>
                  <button
                    type="button"
                    className="btn-close closebtn"
                    onClick={() => setEditRecord(null)}
                    aria-label={translations.close}
                  />
                </div>

                <form onSubmit={handleSaveAdjustment}>
                  <div className="modal-body">
                    <div className="adjust-grid">
                      <div className="form-group">
                        <label htmlFor="adjustClockIn">{translations.clockin} ({timeZone})</label>
                        <DatePicker
                          id="adjustClockIn"
                          selected={parseLocalDateTimeToDate(editClockIn)}
                          onChange={(d) => setEditClockIn(formatDateToLocalDateTime(d))}
                          showTimeSelect
                          timeIntervals={5}
                          timeCaption={translations.time}
                          dateFormat={`${toDatePickerFormat(dateFormat)} ${toTimePickerFormat(timeFormat)}`}
                          timeFormat={toTimePickerFormat(timeFormat)}
                          placeholderText={translations.selectdate}
                          autoComplete="off"
                          popperPlacement="bottom-start"
                          popperClassName="attendance-datepicker-popper"
                          portalId="react-datepicker-portal"
                          required
                        />
                      </div>

                      <div className="form-group">
                        <label htmlFor="adjustClockOut">{translations.clockout} ({timeZone})</label>
                        <DatePicker
                          id="adjustClockOut"
                          selected={parseLocalDateTimeToDate(editClockOut)}
                          onChange={(d) => setEditClockOut(formatDateToLocalDateTime(d))}
                          showTimeSelect
                          timeIntervals={5}
                          timeCaption={translations.time}
                          dateFormat={`${toDatePickerFormat(dateFormat)} ${toTimePickerFormat(timeFormat)}`}
                          timeFormat={toTimePickerFormat(timeFormat)}
                          minDate={parseLocalDateTimeToDate(editClockIn)}
                          placeholderText={translations.selectdate}
                          autoComplete="off"
                          popperPlacement="bottom-start"
                          popperClassName="attendance-datepicker-popper"
                          portalId="react-datepicker-portal"
                          isClearable
                        />
                      </div>

                      <div className="form-group">
                        <Dropdown
                          label={translations.status}
                          options={statusOptions.filter((s) => s.id !== "all" && s.id !== "locked" && s.id !== "clocked_in" && s.id !== "on_break")}
                          selectedValue={editStatus}
                          onValueChange={(val) => setEditStatus(val)}
                          labelKey="name"
                          valueKey="id"
                          showSearch={false}
                        />
                      </div>

                      <div className="form-group">
                        <label>
                          {translations.editreason} <span className="text-danger">*</span>
                        </label>
                        <input
                          type="text"
                          placeholder={translations.editreasonplaceholder}
                          value={editReason}
                          onChange={(e) => setEditReason(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  </div>

                  <div className="modal-footer">
                    <button type="button" className="btn btn-secondary cancelbtn" onClick={() => setEditRecord(null)}>
                      {translations.cancel}
                    </button>
                    <button type="submit" className="btn btn-success submit-btn" disabled={savingEdit}>
                      {savingEdit ? translations.saving : translations.save}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
          <div className="modal-backdrop fade show attendance-adjust-backdrop" onClick={() => setEditRecord(null)} />
        </>
      )}

      {/* Read-Only Audit History Modal */}
      {auditRecord && (
        <>
          <div className="modal fade show attendance-adjust-modal" tabIndex="-1" role="dialog" aria-modal="true" onClick={() => setAuditRecord(null)}>
            <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">
                    {translations.auditlogs} · {auditRecord.employeeName}
                  </h5>
                  <button
                    type="button"
                    className="btn-close closebtn"
                    onClick={() => setAuditRecord(null)}
                    aria-label={translations.close}
                  />
                </div>

                <div className="modal-body">
                  <div className="audit-history-section is-standalone">
                    {Array.isArray(auditRecord.auditLogs) && auditRecord.auditLogs.length > 0 ? (
                      <div className="audit-list">
                        {[...auditRecord.auditLogs].reverse().map((log, idx) => (
                          <div key={idx} className="audit-row">
                            <div className="audit-meta">
                              <strong>{formatAuditAction(log.action)}</strong>
                              <span>{log.editedByName || log.editedBy}</span>
                              <small>{formatStaffDateTime(log.editedAtUtc, dateFormat, timeFormat, timeZone)}</small>
                            </div>
                            <p>{log.reason || "—"}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted mb-0">{translations.norecordsfound}</p>
                    )}
                  </div>
                </div>

                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary cancelbtn" onClick={() => setAuditRecord(null)}>
                    {translations.close}
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="modal-backdrop fade show attendance-adjust-backdrop" onClick={() => setAuditRecord(null)} />
        </>
      )}
    </div>
  );
};

export default AttendanceTimesheets;