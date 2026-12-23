import { useCallback, useEffect, useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import BackspaceOutlinedIcon from "@mui/icons-material/BackspaceOutlined";
import CloseIcon from "@mui/icons-material/Close";
import CoffeeIcon from "@mui/icons-material/Coffee";
import LoginIcon from "@mui/icons-material/Login";
import LogoutIcon from "@mui/icons-material/Logout";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";
import { IconButton } from "@mui/material";
import CustomSwitch from "../../../Pages/Custom/CustomSwitch";
import { useLanguage } from "../../../Context/useLanguage";
import PlaceholderEmployeeImage from "../../../asset/profileplaceholder.png";
import getTranslatedEmployeeRole from "../../../utils/getTranslatedEmployeeRole";
import { formatStaffDate, formatStaffTime } from "../../../utils/staffDateTimeFormat";

const formatMinutesDuration = (mins = 0) => {
  const safe = Math.max(0, Math.round(Number(mins) || 0));
  const hrs = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${hrs}h ${String(rem).padStart(2, "0")}m`;
};

const formatUtcToTime = (utcStr, timeZone = "UTC") => {
  if (!utcStr) return "-";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date(utcStr));
  } catch {
    return new Date(utcStr).toISOString().slice(11, 19);
  }
};

const PosTimeClockModal = ({ open, onClose, ownerId, branchId }) => {
  const { translations } = useLanguage();
  const backendUrl = import.meta.env.VITE_BACKEND_URL;

  const [pin, setPin] = useState("");
  const [verifiedPin, setVerifiedPin] = useState("");
  const [lookupResult, setLookupResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isPaidBreak, setIsPaidBreak] = useState(false);
  const [showManagerOverride, setShowManagerOverride] = useState(false);
  const [managerPin, setManagerPin] = useState("");
  const [nowTick, setNowTick] = useState(Date.now());

  const resetModalState = useCallback(() => {
    setPin("");
    setVerifiedPin("");
    setLookupResult(null);
    setErrorMsg("");
    setSuccessMsg("");
    setIsPaidBreak(false);
    setShowManagerOverride(false);
    setManagerPin("");
  }, []);

  useEffect(() => {
    if (!open) {
      resetModalState();
      return;
    }
    const timer = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [open, resetModalState]);

  // Clear post-punch confirmation banner & employee card automatically on a shared POS terminal
  useEffect(() => {
    if (!open || !successMsg || verifiedPin) return;
    const clearTimer = setTimeout(() => {
      resetModalState();
    }, 6000);
    return () => clearTimeout(clearTimer);
  }, [open, resetModalState, successMsg, verifiedPin]);

  const handleLookupPin = useCallback(
    async (candidatePin) => {
      const targetPin = String(candidatePin || pin).trim();
      if (!/^\d{4}$/.test(targetPin)) {
        setErrorMsg(translations.invalidclockpin);
        return;
      }
      if (!ownerId || !branchId) {
        setErrorMsg(translations.pleaseSelectBranch);
        return;
      }

      setLoading(true);
      setErrorMsg("");
      setSuccessMsg("");
      setShowManagerOverride(false);
      setManagerPin("");

      try {
        const res = await fetch(`${backendUrl}/Employee/Attendance/PinLookup`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ownerId, branchId, pin: targetPin }),
        });
        const data = await res.json();
        if (!res.ok) {
          setLookupResult(null);
          setVerifiedPin("");
          setPin("");
          setErrorMsg(res.status === 401 ? translations.invalidtimeclockpin : (data?.message || translations.servererror));
        } else {
          setLookupResult(data);
          setVerifiedPin(targetPin);
        }
      } catch {
        setPin("");
        setErrorMsg(translations.servererror);
      } finally {
        setLoading(false);
      }
    },
    [backendUrl, branchId, ownerId, pin, translations]
  );

  const handleDigitPress = (digit) => {
    if (loading || actionLoading) return;
    setErrorMsg("");
    // If previous punch already cleared verifiedPin, start a fresh session for the next employee
    if (!verifiedPin && lookupResult) {
      setLookupResult(null);
      setSuccessMsg("");
      setIsPaidBreak(false);
    } else {
      setSuccessMsg("");
    }
    if (pin.length >= 4) return;
    const next = `${pin}${digit}`;
    setPin(next);
    if (next.length === 4) {
      handleLookupPin(next);
    }
  };

  const handleBackspace = () => {
    if (loading || actionLoading) return;
    setErrorMsg("");
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClearPin = () => {
    resetModalState();
  };

  const runPunchAction = async (endpoint, extraBody = {}) => {
    if (!verifiedPin || !ownerId || !branchId) return;
    setActionLoading(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const res = await fetch(`${backendUrl}/Employee/Attendance/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerId,
          branchId,
          pin: verifiedPin,
          clockInMethod: "pos_pin",
          ...extraBody,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data?.requiresManagerOverride) {
          setShowManagerOverride(true);
        }
        setErrorMsg(data?.message || translations.servererror);
        return;
      }

      // Immediately wipe PIN state after successful punch on shared POS terminal without touching cashier session
      setPin("");
      setVerifiedPin("");
      setShowManagerOverride(false);
      setManagerPin("");
      setLookupResult((prev) => ({
        ...(prev || {}),
        employee: data.employee || prev?.employee,
        activeAttendance: data.attendance?.status === "clocked_out" ? null : data.attendance,
        allowedActions: [],
      }));

      const messageMap = {
        ClockIn: translations.clockedinsuccess,
        StartBreak: translations.breakstartedsuccess,
        EndBreak: translations.breakendedsuccess,
        ClockOut: translations.clockedoutsuccess,
      };
      setSuccessMsg(messageMap[endpoint] || translations.saved);
    } catch {
      setErrorMsg(translations.servererror);
    } finally {
      setActionLoading(false);
    }
  };

  if (!open) return null;

  const emp = lookupResult?.employee || null;
  const active = lookupResult?.activeAttendance || null;
  const allowedActions = lookupResult?.allowedActions || [];
  const timeZone = lookupResult?.timeZone || "UTC";
  const dateFormat = lookupResult?.dateFormat || "DD/MM/YYYY";
  const timeFormat = lookupResult?.timeFormat || "HH:mm";

  let liveElapsedMins = 0;
  if (active?.clockInUtc) {
    const startMs = new Date(active.clockInUtc).getTime();
    let unpaidBreak = Number(active.unpaidBreakMinutes || 0);
    if (active.status === "on_break" && Array.isArray(active.breaks)) {
      const openBreak = [...active.breaks].reverse().find((b) => !b.endUtc);
      if (openBreak && !openBreak.isPaid && openBreak.startUtc) {
        unpaidBreak += Math.max(0, Math.round((nowTick - new Date(openBreak.startUtc).getTime()) / 60000));
      }
    }
    liveElapsedMins = Math.max(0, Math.round((nowTick - startMs) / 60000) - unpaidBreak);
  }

  return (
    <div className="pos-timeclock-backdrop" onClick={onClose}>
      <div className="pos-timeclock-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pos-timeclock-head">
          <div className="pos-timeclock-title">
            <AccessTimeIcon />
            <div>
              <h5>{translations.timeclock}</h5>
              <span>{translations.poskioskpintitle}</span>
            </div>
          </div>
          <IconButton size="small" onClick={onClose} aria-label={translations.close}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </div>

        <div className="pos-timeclock-body">
          {/* Left: 4-Digit PIN Keypad */}
          <div className="pos-keypad-panel">
            <label className="keypad-label">{translations.enter4digitpin}</label>
            <div className="pin-dots-display" aria-label={translations.timeclockpin}>
              {[0, 1, 2, 3].map((idx) => (
                <span key={idx} className={`pin-dot ${idx < pin.length ? "filled" : ""}`}>
                  {idx < pin.length ? "•" : ""}
                </span>
              ))}
            </div>

            <div className="keypad-grid">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                <button
                  key={d}
                  type="button"
                  className="keypad-btn"
                  disabled={loading || actionLoading}
                  onClick={() => handleDigitPress(d)}
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                className="keypad-btn keypad-btn-secondary"
                disabled={loading || actionLoading}
                onClick={handleClearPin}
              >
                {translations.clearpinaction}
              </button>
              <button
                type="button"
                className="keypad-btn"
                disabled={loading || actionLoading}
                onClick={() => handleDigitPress("0")}
              >
                0
              </button>
              <button
                type="button"
                className="keypad-btn keypad-btn-secondary"
                disabled={loading || actionLoading}
                onClick={handleBackspace}
                aria-label={translations.backspace}
              >
                <BackspaceOutlinedIcon fontSize="small" />
              </button>
            </div>
          </div>

          {/* Right: Employee Status & Actions */}
          <div className="pos-employee-panel">
            {errorMsg && <div className="timeclock-alert error">{errorMsg}</div>}
            {successMsg && <div className="timeclock-alert success">{successMsg}</div>}

            {!emp ? (
              <div className="timeclock-empty-state">
                <AccessTimeIcon className="empty-clock-icon" />
                <p>{translations.enterpinprompt}</p>
              </div>
            ) : (
              <div className="timeclock-employee-card">
                <div className="timeclock-emp-head">
                  <img
                    src={emp.profileurl || PlaceholderEmployeeImage}
                    alt={emp.employeeName}
                    className="timeclock-emp-avatar"
                  />
                  <div className="timeclock-emp-meta">
                    <h6>{emp.employeeName}</h6>
                    <span>
                      {emp.empid ? `${emp.empid} · ` : ""}
                      {getTranslatedEmployeeRole(emp.role, translations) || emp.role}
                    </span>
                  </div>
                  <span
                    className={`attendance-status-pill ${active?.status === "on_break"
                      ? "on_break"
                      : active?.status === "clocked_in"
                        ? "clocked_in"
                        : "clocked_out"
                      }`}
                  >
                    {active?.status === "on_break"
                      ? translations.statusonbreak
                      : active?.status === "clocked_in"
                        ? translations.statusclockedin
                        : translations.notclockedin}
                  </span>
                </div>

                {lookupResult?.upcomingShift && (
                  <div className="pos-timeclock-upcoming-shift">
                    <span>{translations.scheduledshift}</span>
                    <span>
                      {formatStaffDate(lookupResult.upcomingShift.shiftDate, dateFormat)} ·{" "}
                      {formatStaffTime(lookupResult.upcomingShift.startTimeLocal, timeFormat)} -{" "}
                      {formatStaffTime(lookupResult.upcomingShift.endTimeLocal, timeFormat)}
                    </span>
                  </div>
                )}

                {active && (
                  <div className="timeclock-shift-metrics">
                    <div className="metric-box">
                      <span>{translations.clockedinAt}</span>
                      <strong>{active.clockInUtc ? formatStaffTime(active.clockInUtc, timeFormat, timeZone) : formatUtcToTime(active.clockInUtc, timeZone)}</strong>
                    </div>
                    <div className="metric-box">
                      <span>{translations.workedhours}</span>
                      <strong>{formatMinutesDuration(liveElapsedMins)}</strong>
                    </div>
                    <div className="metric-box">
                      <span>{translations.breaks}</span>
                      <strong>{active.breaks?.length || 0}</strong>
                    </div>
                  </div>
                )}

                {showManagerOverride && (
                  <div className="manager-override-box">
                    <div className="override-title">
                      <VerifiedUserIcon fontSize="small" />
                      <span>{translations.manageroverridepin}</span>
                    </div>
                    <div className="override-row">
                      <input
                        type="password"
                        className="override-pin-input"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder={translations.newpinplaceholder}
                        value={managerPin}
                        onChange={(e) => setManagerPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      />
                      <button
                        type="button"
                        className="override-authorize-btn"
                        disabled={actionLoading || managerPin.length !== 4}
                        onClick={() => runPunchAction("ClockIn", { managerPin })}
                      >
                        <VerifiedUserIcon fontSize="small" />
                        <span>{translations.authorizeclockin}</span>
                      </button>
                    </div>
                  </div>
                )}

                {allowedActions.includes("start_break") && (
                  <div className="break-type-row">
                    <span>{translations.paidbreak}</span>
                    <CustomSwitch
                      checked={isPaidBreak}
                      disabled={actionLoading}
                      onChange={(e) => setIsPaidBreak(e.target.checked)}
                    />
                  </div>
                )}

                <div className="timeclock-action-buttons">
                  {allowedActions.includes("clock_in") && !showManagerOverride && (
                    <button
                      type="button"
                      className="punch-btn punch-in"
                      disabled={actionLoading}
                      onClick={() => runPunchAction("ClockIn")}
                    >
                      <LoginIcon fontSize="small" />
                      <span>{translations.clockin}</span>
                    </button>
                  )}

                  {allowedActions.includes("start_break") && (
                    <button
                      type="button"
                      className="punch-btn punch-break"
                      disabled={actionLoading}
                      onClick={() => runPunchAction("StartBreak", { isPaid: isPaidBreak })}
                    >
                      <CoffeeIcon fontSize="small" />
                      <span>{translations.startbreak}</span>
                    </button>
                  )}

                  {allowedActions.includes("end_break") && (
                    <button
                      type="button"
                      className="punch-btn punch-resume"
                      disabled={actionLoading}
                      onClick={() => runPunchAction("EndBreak")}
                    >
                      <PlayArrowIcon fontSize="small" />
                      <span>{translations.endbreak}</span>
                    </button>
                  )}

                  {allowedActions.includes("clock_out") && (
                    <button
                      type="button"
                      className="punch-btn punch-out"
                      disabled={actionLoading}
                      onClick={() => runPunchAction("ClockOut")}
                    >
                      <LogoutIcon fontSize="small" />
                      <span>{translations.clockout}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PosTimeClockModal;
