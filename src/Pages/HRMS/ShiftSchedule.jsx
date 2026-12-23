import { useCallback, useEffect, useMemo, useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import PercentIcon from "@mui/icons-material/Percent";
import PublishIcon from "@mui/icons-material/Publish";
import ScheduleIcon from "@mui/icons-material/Schedule";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import PendingActionsIcon from "@mui/icons-material/PendingActions";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import { IconButton, Tooltip } from "@mui/material";
import { useBranchFiscal } from "../../Context/BranchFiscalContext";
import { useLanguage } from "../../Context/useLanguage";
import { useAuth } from "../../Middleware/Auth";
import usePermissions from "../../Hooks/usePermissions";
import useSubscriptionModules from "../../Hooks/useSubscriptionModules";
import HrmsLockedCard from "../../Components/HRMS/HrmsLockedCard";
import Dropdown from "../../Components/Dropdown/Dropdown";
import AlertMessage from "../Custom/AlertMessage";
import LoadingSpinner from "../Custom/LoadingSpinner";
import Pagination from "../Custom/Pagination";
import SearchInput from "../Custom/SearchInput";
import ViewButton from "../Custom/ViewButton";
import WarningModal from "../Custom/WarningModal";
import CheckToken from "../../utils/CheckToken";
import { formatCurrencyFromDetails } from "../../utils/FormatCurrency";
import getTranslatedEmployeeRole from "../../utils/getTranslatedEmployeeRole";
import HandleUnauthorized from "../../utils/HandleUnauthorized";
import { formatStaffDate, formatStaffTime } from "../../utils/staffDateTimeFormat";
import PlaceholderEmployeeImage from "../../asset/profileplaceholder.png";
import "../../Scss/Pages/Custom/deletemodal.scss";
import "../../Scss/Report/ReportDateFilter.scss";
import "../../Scss/HRMS/Shifts/shiftschedule.scss";

const SHIFT_COLORS = ["#0284c7", "#16a34a", "#9333ea", "#d97706", "#dc2626", "#0f766e"];

const toMondayDateStr = (dateObj = new Date()) => {
  const d = new Date(dateObj);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};

const shiftWeekByDays = (dateStr, deltaDays) => {
  const [y, m, d] = String(dateStr).split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
};

const formatWeekdayShort = (dateStr) => {
  const [y, m, d] = String(dateStr).split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
};

const formatMinsText = (mins = 0) => {
  const safe = Math.max(0, Math.round(Number(mins) || 0));
  const hrs = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${hrs}h ${String(rem).padStart(2, "0")}m`;
};

const ShiftSchedule = () => {
  const { translations } = useLanguage();
  const { logoutUser, ownerId, token } = useAuth();
  const { selectedBranch } = useBranchFiscal();
  const { canView, loading: permLoading } = usePermissions();
  const canViewRoster = canView("shiftRoster");
  const canManageRoster = canView("manage_shift_roster");
  const { hasHrmsAccess, hasAiAccess, loading: subLoading } = useSubscriptionModules();
  const [aiStaffingHint, setAiStaffingHint] = useState(null);
  const backendUrl = import.meta.env.VITE_BACKEND_URL;
  const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

  const [activeTab, setActiveTab] = useState("roster");
  const [weekStart, setWeekStart] = useState(() => toMondayDateStr(new Date()));
  const [roleFilter, setRoleFilter] = useState("all");
  const [searchValue, setSearchValue] = useState("");
  const [requestStatusFilter, setRequestStatusFilter] = useState("all");
  const [requestsPage, setRequestsPage] = useState(1);
  const [requestsPageSize, setRequestsPageSize] = useState(10);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rosterData, setRosterData] = useState({
    weekStart: "",
    weekEnd: "",
    dates: [],
    timeZone: "UTC",
    dateFormat: "DD/MM/YYYY",
    timeFormat: "HH:mm",
    currencyDetails: {},
    summary: {
      totalScheduledMinutes: 0,
      totalScheduledHours: 0,
      estimatedLaborCost: 0,
      projectedSales: 0,
      laborPercent: 0,
      draftCount: 0,
      publishedCount: 0,
      pendingRequestCount: 0,
    },
    employees: [],
    templates: [],
    shifts: [],
    leaves: [],
  });
  const [requestsData, setRequestsData] = useState({ leaves: [], swaps: [] });

  const [alertMessage, setAlertMessage] = useState("");
  const [warningMessage, setWarningMessage] = useState("");

  // Assign / Edit Shift Modal state
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [shiftEmp, setShiftEmp] = useState(null);
  const [shiftDate, setShiftDate] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("custom");
  const [startTimeLocal, setStartTimeLocal] = useState("09:00");
  const [endTimeLocal, setEndTimeLocal] = useState("17:00");
  const [breakMinutes, setBreakMinutes] = useState("30");
  const [shiftColor, setShiftColor] = useState(SHIFT_COLORS[0]);
  const [shiftStatus, setShiftStatus] = useState("draft");
  const [shiftNotes, setShiftNotes] = useState("");

  // Review Request Modal state
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewNote, setReviewNote] = useState("");
  const [reassignEmpId, setReassignEmpId] = useState("");
  const [copyConfirmOpen, setCopyConfirmOpen] = useState(false);
  const [reasonModalRequest, setReasonModalRequest] = useState(null);

  useEffect(() => {
    if (translations.shiftscheduling) {
      document.title = `${translations.shiftscheduling} | ${softwareName}`;
    }
  }, [translations.shiftscheduling, softwareName]);

  const fetchRosterAndRequests = useCallback(async () => {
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
      const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "x-user": "admin",
      };
      const [rosterRes, reqRes] = await Promise.all([
        fetch(
          `${backendUrl}/Owner/HRMS/WeeklyRoster/${ownerId}/${selectedBranch}?weekStart=${encodeURIComponent(weekStart)}`,
          { headers }
        ),
        fetch(`${backendUrl}/Owner/HRMS/Requests/${ownerId}/${selectedBranch}`, { headers }),
      ]);
      const [rosterJson, reqJson] = await Promise.all([rosterRes.json(), reqRes.json()]);
      if (HandleUnauthorized(rosterJson, logoutUser) || HandleUnauthorized(reqJson, logoutUser)) return;

      if (rosterRes.ok) {
        setRosterData((prev) => ({ ...prev, ...rosterJson }));
      } else {
        setWarningMessage(rosterJson?.message || translations.servererror);
      }
      if (reqRes.ok) {
        setRequestsData({
          leaves: Array.isArray(reqJson.leaves) ? reqJson.leaves : [],
          swaps: Array.isArray(reqJson.swaps) ? reqJson.swaps : [],
        });
      }
    } catch {
      setWarningMessage(translations.servererror);
    } finally {
      setLoading(false);
    }
  }, [backendUrl, ownerId, selectedBranch, token, logoutUser, weekStart, translations.servererror, subLoading, hasHrmsAccess]);

  useEffect(() => {
    fetchRosterAndRequests();
  }, [fetchRosterAndRequests]);

  useEffect(() => {
    if (!hasAiAccess || !ownerId || !token || !selectedBranch) {
      setAiStaffingHint(null);
      return;
    }
    const fetchHint = async () => {
      try {
        const res = await fetch(
          `${backendUrl}/Owner/AI/Insights/${ownerId}/${selectedBranch}?status=active&insightType=STAFFING_PLAN`,
          { headers: { Authorization: `Bearer ${token}`, "x-user": "admin" } }
        );
        const json = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(json.insights) && json.insights.length > 0) {
          setAiStaffingHint(json.insights[0]);
        } else {
          setAiStaffingHint(null);
        }
      } catch {
        setAiStaffingHint(null);
      }
    };
    fetchHint();
  }, [backendUrl, hasAiAccess, ownerId, selectedBranch, token]);

  const roleOptions = useMemo(() => {
    const uniqueRoles = Array.from(
      new Set((rosterData.employees || []).map((e) => e.role).filter(Boolean))
    );
    return [
      { id: "all", name: translations.allroles },
      ...uniqueRoles.map((r) => ({ id: r, name: getTranslatedEmployeeRole(r, translations) || r })),
    ];
  }, [rosterData.employees, translations]);

  const filteredEmployees = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    return (rosterData.employees || []).filter((emp) => {
      if (roleFilter !== "all" && emp.role !== roleFilter) return false;
      if (q) {
        const hay = `${emp.employeeName} ${emp.role} ${emp.empid}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rosterData.employees, roleFilter, searchValue]);

  const openAssignModal = (emp, dateStr, existing = null) => {
    setShiftEmp(emp);
    setShiftDate(dateStr);
    if (existing) {
      setEditingShift(existing);
      setSelectedTemplateId(existing.templateId || "custom");
      setStartTimeLocal(existing.startTimeLocal || "09:00");
      setEndTimeLocal(existing.endTimeLocal || "17:00");
      setBreakMinutes(String(existing.breakMinutes ?? 0));
      setShiftColor(existing.color || SHIFT_COLORS[0]);
      setShiftStatus(existing.status === "published" ? "published" : "draft");
      setShiftNotes(existing.notes || "");
    } else {
      setEditingShift(null);
      setSelectedTemplateId("custom");
      setStartTimeLocal("09:00");
      setEndTimeLocal("17:00");
      setBreakMinutes("30");
      setShiftColor(SHIFT_COLORS[0]);
      setShiftStatus("draft");
      setShiftNotes("");
    }
    setShiftModalOpen(true);
  };

  const handleSelectTemplateInModal = (tplId) => {
    const val = tplId || "custom";
    setSelectedTemplateId(val);
    if (val !== "custom") {
      const tpl = (rosterData.templates || []).find((t) => t.templateId === val);
      if (tpl) {
        setStartTimeLocal(tpl.startTimeLocal);
        setEndTimeLocal(tpl.endTimeLocal);
        setBreakMinutes(String(tpl.breakMinutes || 0));
        setShiftColor(tpl.color || SHIFT_COLORS[0]);
      }
    }
  };

  const handleSaveShift = async (e) => {
    e.preventDefault();
    if (!shiftEmp || !shiftDate) return;
    if (!CheckToken(token, logoutUser)) return;
    setSubmitting(true);
    try {
      const selectedTpl = (rosterData.templates || []).find((t) => t.templateId === selectedTemplateId);
      const res = await fetch(`${backendUrl}/Owner/HRMS/AssignShift/${ownerId}/${selectedBranch}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "x-user": "admin",
        },
        body: JSON.stringify({
          shiftScheduleId: editingShift?.shiftScheduleId || null,
          employeeid: shiftEmp.employeeid,
          shiftDate,
          startTimeLocal,
          endTimeLocal,
          breakMinutes: Number(breakMinutes || 0),
          templateId: selectedTpl ? selectedTpl.templateId : null,
          templateName: selectedTpl ? selectedTpl.name : "",
          color: shiftColor,
          status: shiftStatus,
          notes: shiftNotes,
        }),
      });
      const data = await res.json();
      if (HandleUnauthorized(data, logoutUser)) return;
      if (!res.ok) {
        setWarningMessage(data?.message || translations.servererror);
      } else {
        setAlertMessage(data?.weeklyWarning ? `${data.message}. ${data.weeklyWarning}` : data.message);
        setShiftModalOpen(false);
        fetchRosterAndRequests();
      }
    } catch {
      setWarningMessage(translations.servererror);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteShift = async () => {
    if (!editingShift) return;
    if (!CheckToken(token, logoutUser)) return;
    setSubmitting(true);
    try {
      const res = await fetch(
        `${backendUrl}/Owner/HRMS/Shift/${ownerId}/${selectedBranch}/${editingShift.shiftScheduleId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}`, "x-user": "admin" },
        }
      );
      const data = await res.json();
      if (HandleUnauthorized(data, logoutUser)) return;
      if (res.ok) {
        setAlertMessage(data.message);
        setShiftModalOpen(false);
        fetchRosterAndRequests();
      } else {
        setWarningMessage(data?.message || translations.servererror);
      }
    } catch {
      setWarningMessage(translations.servererror);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyPreviousWeek = async () => {
    if (!CheckToken(token, logoutUser)) return;
    setCopyConfirmOpen(false);
    setSubmitting(true);
    try {
      const res = await fetch(`${backendUrl}/Owner/HRMS/CopyPreviousWeek/${ownerId}/${selectedBranch}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "x-user": "admin",
        },
        body: JSON.stringify({ weekStart }),
      });
      const data = await res.json();
      if (HandleUnauthorized(data, logoutUser)) return;
      if (res.ok) {
        if (Number(data?.copiedCount || 0) === 0) {
          setWarningMessage(data.message);
        } else {
          setAlertMessage(data.message);
        }
        fetchRosterAndRequests();
      } else {
        setWarningMessage(data?.message || translations.servererror);
      }
    } catch {
      setWarningMessage(translations.servererror);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishWeek = async () => {
    if (!CheckToken(token, logoutUser)) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${backendUrl}/Owner/HRMS/PublishWeek/${ownerId}/${selectedBranch}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "x-user": "admin",
        },
        body: JSON.stringify({ weekStart }),
      });
      const data = await res.json();
      if (HandleUnauthorized(data, logoutUser)) return;
      if (res.ok) {
        setAlertMessage(data.message);
        fetchRosterAndRequests();
      } else {
        setWarningMessage(data?.message || translations.servererror);
      }
    } catch {
      setWarningMessage(translations.servererror);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReview = async (decision) => {
    if (!reviewModal) return;
    if (!CheckToken(token, logoutUser)) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${backendUrl}/Owner/HRMS/ReviewRequest/${ownerId}/${selectedBranch}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "x-user": "admin",
        },
        body: JSON.stringify({
          requestType: reviewModal.requestType,
          requestId: reviewModal.requestId,
          decision,
          reviewNote,
          reassignEmployeeId: reviewModal.requestType === "swap" && reassignEmpId ? Number(reassignEmpId) : null,
        }),
      });
      const data = await res.json();
      if (HandleUnauthorized(data, logoutUser)) return;
      if (res.ok) {
        setAlertMessage(data.message);
        setReviewModal(null);
        setReviewNote("");
        setReassignEmpId("");
        fetchRosterAndRequests();
      } else {
        setWarningMessage(data?.message || translations.servererror);
      }
    } catch {
      setWarningMessage(translations.servererror);
    } finally {
      setSubmitting(false);
    }
  };

  const activeDateFormat = rosterData.dateFormat || "DD/MM/YYYY";
  const activeTimeFormat = rosterData.timeFormat || "HH:mm";

  const combinedRequests = useMemo(() => {
    const leaveRows = (requestsData.leaves || []).map((l) => ({
      requestType: "leave",
      requestId: l.leaveRequestId,
      employeeName: l.employeeName,
      role: l.role,
      detail: `${l.leaveType?.replace("_", " ")} (${formatStaffDate(l.startDate, activeDateFormat)} → ${formatStaffDate(l.endDate, activeDateFormat)})`,
      reason: l.reason || "-",
      status: l.status,
      reviewNote: l.reviewNote || "",
      createdAt: l.createdAt,
      raw: l,
    }));
    const swapRows = (requestsData.swaps || []).map((s) => ({
      requestType: "swap",
      requestId: s.swapRequestId,
      employeeName: s.requesterName,
      role: s.requesterRole,
      detail: s.shift
        ? `${formatStaffDate(s.shift.shiftDate, activeDateFormat)} (${formatStaffTime(s.shift.startTimeLocal, activeTimeFormat)} - ${formatStaffTime(s.shift.endTimeLocal, activeTimeFormat)})${s.targetName ? ` → ${s.targetName}` : ""}`
        : s.shiftScheduleId,
      reason: s.reason || "-",
      status: s.status,
      reviewNote: s.reviewNote || "",
      createdAt: s.createdAt,
      raw: s,
    }));

    return [...leaveRows, ...swapRows]
      .filter((r) => (requestStatusFilter === "all" ? true : r.status === requestStatusFilter))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [requestsData, requestStatusFilter, activeDateFormat, activeTimeFormat]);

  const totalRequestRecords = combinedRequests.length;
  const totalRequestPages = Math.max(1, Math.ceil(totalRequestRecords / requestsPageSize));

  useEffect(() => {
    setRequestsPage(1);
  }, [selectedBranch, requestStatusFilter]);

  useEffect(() => {
    if (requestsPage > totalRequestPages) {
      setRequestsPage(totalRequestPages);
    }
  }, [requestsPage, totalRequestPages]);

  const visibleRequests = useMemo(() => {
    const start = (requestsPage - 1) * requestsPageSize;
    return combinedRequests.slice(start, start + requestsPageSize);
  }, [combinedRequests, requestsPage, requestsPageSize]);

  const pendingApprovalsCount = useMemo(
    () =>
      (requestsData.leaves || []).filter((l) => l.status === "pending").length +
      (requestsData.swaps || []).filter((s) => s.status === "pending").length,
    [requestsData]
  );

  const templateDropdownOptions = useMemo(
    () => [
      { id: "custom", name: translations.customshift },
      ...(rosterData.templates || []).map((t) => ({
        id: t.templateId,
        name: `${t.name} (${formatStaffTime(t.startTimeLocal, activeTimeFormat)} - ${formatStaffTime(t.endTimeLocal, activeTimeFormat)})`,
      })),
    ],
    [rosterData.templates, translations.customshift, activeTimeFormat]
  );

  const reassignOptions = useMemo(
    () => [
      { id: "", name: translations.keepunchanged },
      ...(rosterData.employees || []).map((e) => ({
        id: String(e.employeeid),
        name: `${e.employeeName} (${getTranslatedEmployeeRole(e.role, translations) || e.role})`,
      })),
    ],
    [rosterData.employees, translations]
  );

  const requestStatusOptions = useMemo(
    () => [
      { id: "all", name: translations.allstatuses },
      { id: "pending", name: translations.pending },
      { id: "approved", name: translations.approved },
      { id: "rejected", name: translations.rejected },
    ],
    [translations]
  );

  const statusBadgeLabelMap = useMemo(
    () => ({
      draft: translations.draftstatus,
      published: translations.publishedstatus,
      swap_requested: translations.swaprequestedstatus,
    }),
    [translations]
  );

  return (
    <div className="ShiftSchedule-container">
      {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
      <div className="shiftschedule-container">
        <h6 className="shiftschedule-headingname">{translations.shiftscheduling}</h6>

        {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}

        {!subLoading && !hasHrmsAccess ? (
          <div className="shiftschedule-card">
            <HrmsLockedCard />
          </div>
        ) : !permLoading && !canViewRoster ? (
          <div className="shiftschedule-card">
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
                aria-selected={activeTab === "roster"}
                className={`tab-button ${activeTab === "roster" ? "active" : ""}`}
                onClick={() => setActiveTab("roster")}
              >
                <CalendarMonthOutlinedIcon fontSize="small" />
                <span>{translations.weeklyroster}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "approvals"}
                className={`tab-button ${activeTab === "approvals" ? "active" : ""}`}
                onClick={() => setActiveTab("approvals")}
              >
                <PendingActionsIcon fontSize="small" />
                <span>{translations.leaveandswaps}</span>
                {pendingApprovalsCount > 0 && <span className="pending-badge">{pendingApprovalsCount}</span>}
              </button>
            </div>

            <div className="tab-content">
              <div className="tab-content-body">

                {aiStaffingHint && (
                  <div
                    className={`ai-staffing-banner severity-${aiStaffingHint.severity || "info"}`}
                    role="status"
                  >
                    <div className="ai-staffing-banner-main">
                      <div className="ai-staffing-icon-box" aria-hidden="true">
                        <AutoAwesomeIcon fontSize="small" />
                      </div>
                      <div className="ai-staffing-content">
                        <div className="ai-staffing-title-row">
                          <span className="ai-staffing-badge">
                            {translations.aiassistant}
                          </span>
                          <h6 className="ai-staffing-title">{aiStaffingHint.title}</h6>
                        </div>
                        <p className="ai-staffing-summary">{aiStaffingHint.summary}</p>
                      </div>
                    </div>
                    <div className="ai-staffing-actions">
                      <button
                        type="button"
                        className="ai-staffing-copilot-btn"
                        onClick={() =>
                          window.dispatchEvent(
                            new CustomEvent("savoryops:open-ai-copilot", {
                              detail: {
                                prompt: `${aiStaffingHint.title}: ${aiStaffingHint.summary}`,
                              },
                            })
                          )
                        }
                      >
                        <AutoAwesomeIcon fontSize="small" />
                        <span>{translations.askcopilot}</span>
                      </button>
                      <Tooltip title={translations.close} arrow>
                        <button
                          type="button"
                          className="ai-staffing-dismiss-btn"
                          aria-label={translations.close}
                          onClick={() => setAiStaffingHint(null)}
                        >
                          <CloseIcon fontSize="small" />
                        </button>
                      </Tooltip>
                    </div>
                  </div>
                )}

                {/* 4 KPI Summary Cards */}
                <div className="kpi-summary-cards">
                  <div className="kpi-card highlight">
                    <div className="kpi-info">
                      <span className="kpi-title">{translations.totalscheduledhours}</span>
                      <span className="kpi-value">{formatMinsText(rosterData.summary?.totalScheduledMinutes || 0)}</span>
                    </div>
                    <div className="kpi-icon-box">
                      <ScheduleIcon />
                    </div>
                  </div>
                  <div className="kpi-card positive">
                    <div className="kpi-info">
                      <span className="kpi-title">{translations.estimatedlaborcost}</span>
                      <span className="kpi-value">
                        {formatCurrencyFromDetails(rosterData.summary?.estimatedLaborCost || 0, rosterData.currencyDetails)}
                      </span>
                    </div>
                    <div className="kpi-icon-box">
                      <AttachMoneyIcon />
                    </div>
                  </div>
                  <div className="kpi-card info">
                    <div className="kpi-info">
                      <span className="kpi-title">{translations.projectedsales}</span>
                      <span className="kpi-value">
                        {formatCurrencyFromDetails(rosterData.summary?.projectedSales || 0, rosterData.currencyDetails)}
                      </span>
                    </div>
                    <div className="kpi-icon-box">
                      <TrendingUpIcon />
                    </div>
                  </div>
                  <div className="kpi-card warning">
                    <div className="kpi-info">
                      <span className="kpi-title">{translations.laborpercent}</span>
                      <span
                        className="kpi-value"
                        title={
                          Number(rosterData.summary?.projectedSales || 0) > 0 &&
                            Number(rosterData.summary?.laborPercent || 0) > 100
                            ? `${rosterData.summary.laborPercent}%`
                            : undefined
                        }
                      >
                        {Number(rosterData.summary?.projectedSales || 0) <= 0
                          ? "—"
                          : Number(rosterData.summary?.laborPercent || 0) > 100
                            ? ">100%"
                            : `${rosterData.summary?.laborPercent || 0}%`}
                      </span>
                    </div>
                    <div className="kpi-icon-box">
                      <PercentIcon />
                    </div>
                  </div>
                </div>

                {activeTab === "roster" ? (
                  <>
                    {/* Toolbar */}
                    <div className="shift-toolbar">
                      <div className="shift-filters">
                        <div className="week-nav-group">
                          <button
                            type="button"
                            className="week-nav-btn"
                            onClick={() => setWeekStart((prev) => shiftWeekByDays(prev, -7))}
                            title={translations.previous}
                          >
                            <ChevronLeftIcon fontSize="small" />
                          </button>
                          <button
                            type="button"
                            className="week-nav-btn today-btn"
                            onClick={() => setWeekStart(toMondayDateStr(new Date()))}
                          >
                            {translations.currentweek}
                          </button>
                          <span className="week-label">
                            {formatStaffDate(rosterData.weekStart || weekStart, activeDateFormat)} – {formatStaffDate(rosterData.weekEnd || shiftWeekByDays(weekStart, 6), activeDateFormat)}
                          </span>
                          <button
                            type="button"
                            className="week-nav-btn"
                            onClick={() => setWeekStart((prev) => shiftWeekByDays(prev, 7))}
                            title={translations.next}
                          >
                            <ChevronRightIcon fontSize="small" />
                          </button>
                        </div>

                        <SearchInput
                          placeholder={translations.searchPlaceholder}
                          value={searchValue}
                          onChange={(e) => setSearchValue(e.target.value)}
                        />

                        <div className="report-filter-bar">
                          <div className="filter-dropdown-wrapper">
                            <Dropdown
                              options={roleOptions}
                              selectedValue={roleFilter}
                              onValueChange={(val) => setRoleFilter(val || "all")}
                              labelKey="name"
                              valueKey="id"
                              showSearch={false}
                              placeholder={translations.allroles}
                            />
                          </div>
                        </div>
                      </div>

                      {canManageRoster && (
                        <div className="shift-actions">
                          <button
                            type="button"
                            className="secondary-action-btn"
                            disabled={submitting || loading}
                            onClick={() => setCopyConfirmOpen(true)}
                          >
                            <ContentCopyIcon fontSize="small" />
                            <span>{translations.copylastweek}</span>
                          </button>
                          <button
                            type="button"
                            className="primary-action-btn"
                            disabled={submitting || loading || (rosterData.summary?.draftCount || 0) === 0}
                            onClick={handlePublishWeek}
                          >
                            <PublishIcon fontSize="small" />
                            <span>
                              {translations.publishroster} ({rosterData.summary?.draftCount || 0})
                            </span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Weekly Roster Grid */}
                    {loading ? (
                      <LoadingSpinner type="table" columns={8} rows={6} hasAvatar />
                    ) : (
                      <div className="roster-grid-wrapper">
                        <table className="roster-table">
                          <thead>
                            <tr>
                              <th>{translations.Employee}</th>
                              {(rosterData.dates || []).map((dStr) => (
                                <th key={dStr}>
                                  {formatWeekdayShort(dStr)}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {filteredEmployees.length > 0 ? (
                              filteredEmployees.map((emp) => (
                                <tr key={emp.employeeid}>
                                  <td>
                                    <div className="emp-roster-cell">
                                      <img
                                        src={emp.profileurl || PlaceholderEmployeeImage}
                                        alt={emp.employeeName}
                                        className="emp-avatar"
                                      />
                                      <div className="emp-info">
                                        <strong>{emp.employeeName}</strong>
                                        <span className="emp-role-text">
                                          {getTranslatedEmployeeRole(emp.role, translations) || emp.role}
                                        </span>
                                        <span className={`emp-hours-pill ${emp.exceedsWeeklyThreshold ? "over" : ""}`}>
                                          {formatMinsText(emp.scheduledMinutes)}
                                          {emp.exceedsWeeklyThreshold && (
                                            <Tooltip title={translations.overthresholdwarning}>
                                              <WarningAmberIcon className="emp-hours-warn-icon" />
                                            </Tooltip>
                                          )}
                                        </span>
                                      </div>
                                    </div>
                                  </td>

                                  {(rosterData.dates || []).map((dStr) => {
                                    const cellShifts = (rosterData.shifts || []).filter(
                                      (s) => Number(s.employeeid) === Number(emp.employeeid) && s.shiftDate === dStr
                                    );
                                    const cellLeaves = (rosterData.leaves || []).filter(
                                      (l) =>
                                        Number(l.employeeid) === Number(emp.employeeid) &&
                                        l.startDate <= dStr &&
                                        l.endDate >= dStr
                                    );
                                    const hasApprovedLeave = cellLeaves.some((l) => l.status === "approved");

                                    return (
                                      <td key={dStr}>
                                        <div className="shift-cell-content">
                                          {cellLeaves.map((lv) => (
                                            <div key={lv.leaveRequestId} className={`leave-chip ${lv.status}`}>
                                              {lv.leaveType?.replace("_", " ")} ({lv.status})
                                            </div>
                                          ))}

                                          {cellShifts.map((sh) => (
                                            <button
                                              key={sh.shiftScheduleId}
                                              type="button"
                                              className={`shift-chip ${!canManageRoster ? "readonly" : ""}`}
                                              style={{ borderLeftColor: sh.color || "#0284c7" }}
                                              onClick={() => canManageRoster && openAssignModal(emp, dStr, sh)}
                                            >
                                              <span className="shift-time">
                                                {formatStaffTime(sh.startTimeLocal, activeTimeFormat)} - {formatStaffTime(sh.endTimeLocal, activeTimeFormat)}
                                              </span>
                                              <span className="shift-meta-row">
                                                <span className="shift-tpl">{sh.templateName || ""}</span>
                                                <span className={`shift-status-dot ${sh.status}`}>
                                                  {statusBadgeLabelMap[sh.status] || sh.status}
                                                </span>
                                              </span>
                                            </button>
                                          ))}

                                          {canManageRoster && (
                                            <button
                                              type="button"
                                              className="add-shift-cell-btn"
                                              disabled={hasApprovedLeave}
                                              onClick={() => openAssignModal(emp, dStr, null)}
                                              title={translations.assignshift}
                                            >
                                              <AddIcon className="add-shift-icon" />
                                            </button>
                                          )}
                                        </div>
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={(rosterData.dates?.length || 7) + 1} className="text-center p-4">
                                  {translations.noshiftsthisweek}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {/* Leave & Swap Approvals Toolbar */}
                    <div className="shift-toolbar">
                      <div className="shift-filters">
                        <div className="report-filter-bar">
                          <div className="filter-dropdown-wrapper">
                            <Dropdown
                              options={requestStatusOptions}
                              selectedValue={requestStatusFilter}
                              onValueChange={(val) => setRequestStatusFilter(val || "all")}
                              labelKey="name"
                              valueKey="id"
                              showSearch={false}
                              placeholder={translations.allstatuses}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="tablediv">
                      <table className="requests-table">
                        <thead>
                          <tr>
                            <th>{translations.requesttype}</th>
                            <th>{translations.requester}</th>
                            <th>{translations.datesorshift}</th>
                            <th>{translations.reason}</th>
                            <th>{translations.status}</th>
                            <th>{translations.actions}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleRequests.length > 0 ? (
                            visibleRequests.map((reqRow) => (
                              <tr key={reqRow.requestId}>
                                <td>{reqRow.requestType === "swap" ? translations.swaprequests : translations.leaverequests}</td>
                                <td>
                                  <strong>{reqRow.employeeName}</strong>
                                  {reqRow.role && (
                                    <div className="req-muted-meta">
                                      {getTranslatedEmployeeRole(reqRow.role, translations) || reqRow.role}
                                    </div>
                                  )}
                                </td>
                                <td>{reqRow.detail}</td>
                                <td>
                                  <div className="req-reason-cell">
                                    <ViewButton
                                      onClick={() => setReasonModalRequest(reqRow)}
                                      tooltipTitle={translations.viewdetails}
                                    />
                                  </div>
                                </td>
                                <td>
                                  <span className={`req-status-pill ${reqRow.status}`}>{reqRow.status}</span>
                                </td>
                                <td>
                                  {reqRow.status === "pending" && canManageRoster ? (
                                    <div className="req-actions">
                                      <button
                                        type="button"
                                        className="btn-approve-sm"
                                        onClick={() => {
                                          setReviewNote("");
                                          setReassignEmpId(
                                            reqRow.raw?.targetEmployeeId ? String(reqRow.raw.targetEmployeeId) : ""
                                          );
                                          setReviewModal({
                                            requestType: reqRow.requestType,
                                            requestId: reqRow.requestId,
                                            title: `${reqRow.employeeName} · ${reqRow.detail}`,
                                            mode: "approved",
                                          });
                                        }}
                                      >
                                        {translations.approve}
                                      </button>
                                      <button
                                        type="button"
                                        className="btn-reject-sm"
                                        onClick={() => {
                                          setReviewNote("");
                                          setReassignEmpId("");
                                          setReviewModal({
                                            requestType: reqRow.requestType,
                                            requestId: reqRow.requestId,
                                            title: `${reqRow.employeeName} · ${reqRow.detail}`,
                                            mode: "rejected",
                                          });
                                        }}
                                      >
                                        {translations.reject}
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="req-muted-meta">—</span>
                                  )}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="6">{translations.norequestsfound}</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    <Pagination
                      currentPage={requestsPage}
                      totalPages={totalRequestPages}
                      onPageChange={(page) => setRequestsPage(page)}
                      pageSizeOptions={[10, 15, 20, 50]}
                      selectedPageSize={requestsPageSize}
                      onPageSizeChange={(size) => {
                        setRequestsPageSize(size);
                        setRequestsPage(1);
                      }}
                      totalRecords={totalRequestRecords}
                    />
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Assign / Edit Shift Modal */}
      {shiftModalOpen && (
        <div className="modal fade show shift-modal-backdrop" tabIndex="-1" onClick={() => setShiftModalOpen(false)}>
          <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="shift-modal-head">
                <h5>
                  {editingShift ? translations.editshift : translations.assignshift} · {shiftEmp?.employeeName} ({formatStaffDate(shiftDate, activeDateFormat)})
                </h5>
                <IconButton size="small" onClick={() => setShiftModalOpen(false)}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </div>
              <form onSubmit={handleSaveShift} autoComplete="off">
                <div className="modal-body">
                  <div className="form-row">
                    <div className="form-group">
                      <Dropdown
                        label={translations.selecttemplate}
                        options={templateDropdownOptions}
                        selectedValue={selectedTemplateId}
                        onValueChange={handleSelectTemplateInModal}
                        labelKey="name"
                        valueKey="id"
                        showSearch={false}
                      />
                    </div>
                    <div className="form-group">
                      <Dropdown
                        label={translations.status}
                        options={[
                          { id: "draft", name: translations.draftstatus },
                          { id: "published", name: translations.publishedstatus },
                        ]}
                        selectedValue={shiftStatus}
                        onValueChange={(val) => setShiftStatus(val || "draft")}
                        labelKey="name"
                        valueKey="id"
                        showSearch={false}
                      />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="shiftStartTime">
                        {translations.starttime} <span className="required">*</span>
                      </label>
                      <input
                        id="shiftStartTime"
                        type="time"
                        value={startTimeLocal}
                        onChange={(e) => setStartTimeLocal(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="shiftEndTime">
                        {translations.endtime} <span className="required">*</span>
                      </label>
                      <input
                        id="shiftEndTime"
                        type="time"
                        value={endTimeLocal}
                        onChange={(e) => setEndTimeLocal(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="shiftBreakMinutes">{translations.breakminutes}</label>
                      <input
                        id="shiftBreakMinutes"
                        type="number"
                        min="0"
                        max="240"
                        value={breakMinutes}
                        onChange={(e) => setBreakMinutes(e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label>{translations.shiftcolor}</label>
                      <div className="color-swatches">
                        {SHIFT_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            className={`color-swatch ${shiftColor === hex ? "active" : ""}`}
                            style={{ backgroundColor: hex }}
                            onClick={() => setShiftColor(hex)}
                            aria-label={hex}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group full-width">
                      <label htmlFor="shiftNotes">{translations.notes}</label>
                      <input
                        id="shiftNotes"
                        type="text"
                        placeholder={translations.enternotes}
                        value={shiftNotes}
                        onChange={(e) => setShiftNotes(e.target.value)}
                        autoComplete="off"
                      />
                    </div>
                  </div>
                </div>
                <div className="shift-modal-foot">
                  {editingShift && (
                    <button type="button" className="btn-delete" disabled={submitting} onClick={handleDeleteShift}>
                      {translations.deleteshift}
                    </button>
                  )}
                  <div className="foot-right">
                    <button type="button" className="btn btn-secondary cancelbtn" onClick={() => setShiftModalOpen(false)}>
                      {translations.cancel}
                    </button>
                    <button type="submit" className="btn btn-success submit-btn" disabled={submitting}>
                      {translations.savechanges}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Review Leave / Swap Modal */}
      {reviewModal && (
        <div className="modal fade show shift-modal-backdrop" tabIndex="-1" onClick={() => setReviewModal(null)}>
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="shift-modal-head">
                <h5>{reviewModal.mode === "approved" ? translations.approve : translations.reject}</h5>
                <IconButton size="small" onClick={() => setReviewModal(null)}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </div>
              <div className="modal-body">
                <p className="shift-review-title">{reviewModal.title}</p>
                {reviewModal.requestType === "swap" && reviewModal.mode === "approved" && (
                  <div className="form-row">
                    <div className="form-group full-width">
                      <Dropdown
                        label={translations.reassignto}
                        options={reassignOptions}
                        selectedValue={reassignEmpId}
                        onValueChange={(val) => setReassignEmpId(val || "")}
                        labelKey="name"
                        valueKey="id"
                      />
                    </div>
                  </div>
                )}
                <div className="form-row">
                  <div className="form-group full-width">
                    <label htmlFor="reviewModalNote">{translations.reviewnote}</label>
                    <input
                      id="reviewModalNote"
                      type="text"
                      placeholder={translations.enternotes}
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      autoComplete="off"
                    />
                  </div>
                </div>
              </div>
              <div className="shift-modal-foot">
                <div className="foot-right">
                  <button type="button" className="btn btn-secondary cancelbtn" onClick={() => setReviewModal(null)}>
                    {translations.cancel}
                  </button>
                  <button
                    type="button"
                    className="btn btn-success submit-btn"
                    disabled={submitting}
                    onClick={() => handleSubmitReview(reviewModal.mode)}
                  >
                    {reviewModal.mode === "approved" ? translations.approve : translations.reject}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reason Details Modal */}
      {reasonModalRequest && (
        <>
          <div className="modal fade show shift-reason-detail-modal" tabIndex="-1" onClick={() => setReasonModalRequest(null)}>
            <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">
                    {reasonModalRequest.requestType === "swap"
                      ? translations.swaprequests
                      : translations.leaverequests}{" "}
                    - {translations.viewdetails}
                  </h5>
                  <button
                    type="button"
                    className="btn-close closebtn"
                    onClick={() => setReasonModalRequest(null)}
                    aria-label={translations.close}
                  />
                </div>

                <div className="modal-body shift-reason-detail-body">
                  {/* Top Hero Card */}
                  <div className="detail-hero-card">
                    <div className="detail-hero-info">
                      <h4 className="detail-hero-title">{reasonModalRequest.employeeName || "—"}</h4>
                      {reasonModalRequest.role && (
                        <span className="detail-hero-sub">
                          {getTranslatedEmployeeRole(reasonModalRequest.role, translations) || reasonModalRequest.role}
                        </span>
                      )}
                    </div>
                    <div className="detail-hero-status">
                      <span className={`req-status-pill ${reasonModalRequest.status}`}>
                        {reasonModalRequest.status}
                      </span>
                    </div>
                  </div>

                  {/* Details Grid */}
                  <div className="detail-grid">
                    <div className="detail-item">
                      <span className="detail-label">{translations.requesttype}</span>
                      <span className="detail-value">
                        {reasonModalRequest.requestType === "swap"
                          ? translations.swaprequests
                          : translations.leaverequests}
                      </span>
                    </div>

                    <div className="detail-item">
                      <span className="detail-label">{translations.datesorshift}</span>
                      <span className="detail-value">{reasonModalRequest.detail || "—"}</span>
                    </div>
                  </div>

                  {/* Reason Section */}
                  <div className="detail-description-box">
                    <span className="detail-label">{translations.reason}</span>
                    <p className="detail-description-text">
                      {reasonModalRequest.reason && reasonModalRequest.reason !== "-"
                        ? reasonModalRequest.reason
                        : translations.noreasonspecified}
                    </p>
                  </div>

                  {/* Review Note Section */}
                  {reasonModalRequest.reviewNote ? (
                    <div className="detail-description-box">
                      <span className="detail-label">{translations.reviewnote}</span>
                      <p className="detail-description-text">{reasonModalRequest.reviewNote}</p>
                    </div>
                  ) : null}
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setReasonModalRequest(null)}
                  >
                    {translations.close}
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="modal-backdrop fade show modal-backdrop-top" onClick={() => setReasonModalRequest(null)}></div>
        </>
      )}

      {/* Copy Last Week Confirmation Modal */}
      {copyConfirmOpen && (
        <div className="modal fade show shift-modal-backdrop" tabIndex="-1" onClick={() => setCopyConfirmOpen(false)}>
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="shift-modal-head">
                <h5>{translations.copylastweek}</h5>
                <IconButton size="small" onClick={() => setCopyConfirmOpen(false)}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </div>
              <div className="modal-body">
                <p className="shift-review-title mb-2">{translations.copylastweekconfirm}</p>
                <p className="req-muted-meta mb-0">
                  {formatStaffDate(rosterData.weekStart || weekStart, activeDateFormat)} –{" "}
                  {formatStaffDate(rosterData.weekEnd || shiftWeekByDays(weekStart, 6), activeDateFormat)}
                </p>
              </div>
              <div className="shift-modal-foot">
                <div className="foot-right">
                  <button type="button" className="btn btn-secondary cancelbtn" onClick={() => setCopyConfirmOpen(false)}>
                    {translations.cancel}
                  </button>
                  <button
                    type="button"
                    className="btn btn-success submit-btn"
                    disabled={submitting}
                    onClick={handleCopyPreviousWeek}
                  >
                    {translations.confirm}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShiftSchedule;
