import moment from "moment-timezone";

/**
 * Maps an owner MiscSetting dateFormat string (moment tokens) to react-datepicker's format string.
 */
export const toDatePickerFormat = (dateFormat = "DD/MM/YYYY") => {
  switch (String(dateFormat || "DD/MM/YYYY").trim()) {
    case "MM/DD/YYYY":
      return "MM/dd/yyyy";
    case "YYYY/MM/DD":
      return "yyyy/MM/dd";
    case "MMMM DD, YYYY":
      return "MMMM dd, yyyy";
    case "DD/MM/YYYY":
    default:
      return "dd/MM/yyyy";
  }
};

/**
 * Formats a YYYY-MM-DD local date string or UTC date using owner MiscSetting.dateFormat.
 */
export const formatStaffDate = (dateInput, dateFormat = "DD/MM/YYYY", timeZone = null) => {
  if (!dateInput) return "-";
  const raw = String(dateInput).trim();
  if (!raw) return "-";

  const targetFormat = dateFormat || "DD/MM/YYYY";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const parsed = moment(raw, "YYYY-MM-DD", true);
    return parsed.isValid() ? parsed.format(targetFormat) : raw;
  }

  const m = timeZone ? moment.tz(raw, timeZone) : moment(raw);
  return m.isValid() ? m.format(targetFormat) : raw;
};

/**
 * Formats an HH:mm local time string or UTC timestamp using owner MiscSetting.timeFormat.
 */
export const formatStaffTime = (timeOrUtc, timeFormat = "HH:mm", timeZone = null) => {
  if (!timeOrUtc) return "-";
  const raw = String(timeOrUtc).trim();
  if (!raw) return "-";

  const targetFormat = timeFormat || "HH:mm";
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(raw)) {
    const parsed = moment(raw, raw.length === 8 ? "HH:mm:ss" : "HH:mm", true);
    return parsed.isValid() ? parsed.format(targetFormat) : raw;
  }

  const m = timeZone ? moment.tz(raw, timeZone) : moment(raw);
  return m.isValid() ? m.format(targetFormat) : raw;
};

/**
 * Formats a UTC timestamp using owner MiscSetting.dateFormat and timeFormat in branch timezone.
 */
export const formatStaffDateTime = (
  dateInput,
  dateFormat = "DD/MM/YYYY",
  timeFormat = "HH:mm",
  timeZone = "UTC"
) => {
  if (!dateInput) return "-";
  const m = moment.tz(dateInput, timeZone || "UTC");
  if (!m.isValid()) return String(dateInput);
  return m.format(`${dateFormat || "DD/MM/YYYY"} ${timeFormat || "HH:mm"}`);
};

/**
 * Converts a naive datetime-local string (YYYY-MM-DDTHH:mm) interpreted in the
 * branch's timeZone into a UTC ISO timestamp.
 */
export const localDateTimeToUtcIso = (localDateTimeStr, timeZone = "UTC") => {
  if (!localDateTimeStr) return null;
  const m = moment.tz(String(localDateTimeStr).trim(), "YYYY-MM-DDTHH:mm", timeZone || "UTC");
  if (!m.isValid()) {
    const fallback = new Date(localDateTimeStr);
    return isNaN(fallback.getTime()) ? null : fallback.toISOString();
  }
  return m.toISOString();
};

/**
 * Formats decimal hours (e.g. 1.15) into human-readable "Xh YYm" (e.g. "1h 09m").
 */
export const formatDecimalHoursToHm = (hours = 0) => {
  const totalMinutes = Math.max(0, Math.round((Number(hours) || 0) * 60));
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hrs}h ${String(mins).padStart(2, "0")}m`;
};

