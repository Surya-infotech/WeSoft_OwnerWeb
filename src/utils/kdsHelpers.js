/**
 * Shared helpers for Interactive 2-Way KDS (Kitchen Display System)
 */

/**
 * Compute next workflow status
 */
export const getNextKotStatus = (currentStatus) => {
    switch (currentStatus) {
        case "Open":
            return "Confirmed";
        case "Confirmed":
            return "Running";
        case "Running":
            return "Ready to Serve";
        case "Ready to Serve":
            return "Completed";
        default:
            return "Confirmed";
    }
};

/**
 * Compute previous workflow status for undo/rollback
 */
export const getPrevKotStatus = (currentStatus) => {
    switch (currentStatus) {
        case "Completed":
            return "Ready to Serve";
        case "Ready to Serve":
            return "Running";
        case "Running":
            return "Confirmed";
        case "Confirmed":
            return "Open";
        default:
            return null;
    }
};

/**
 * Calculates elapsed seconds since KOT was generated or created.
 * Freezes/stops the timer when KOT is Cancelled or Completed.
 */
export const getKotElapsedSeconds = (kot, nowMs = Date.now()) => {
    const rawDate = kot.kotGeneratedAt || kot.created_at || kot.createdAt;
    if (!rawDate) return 0;
    const timeMs = new Date(rawDate).getTime();
    if (isNaN(timeMs)) return 0;

    // If KOT or order is cancelled or completed, stop the timer at the finish/cancellation timestamp
    const isCancelled = kot.kotStatus === "Cancelled" || kot.orderstatus === "Cancelled" || kot.orderStatus === "Cancelled";
    const isCompleted = kot.kotStatus === "Completed" || kot.orderstatus === "Completed" || kot.orderStatus === "Completed";

    if (isCancelled || isCompleted) {
        let stopTimeStr = kot.cancelledat || kot.cancelledAt;
        if (!stopTimeStr && Array.isArray(kot.kotstatusLogs)) {
            const targetStatus = isCancelled ? "Cancelled" : "Completed";
            const matchLog = [...kot.kotstatusLogs].reverse().find(l => l.newkotStatus === targetStatus);
            if (matchLog) stopTimeStr = matchLog.updatedAt;
        }
        if (!stopTimeStr) {
            stopTimeStr = kot.updatedAt || kot.updated_at;
        }

        if (stopTimeStr) {
            const stopMs = new Date(stopTimeStr).getTime();
            if (!isNaN(stopMs) && stopMs >= timeMs) {
                return Math.max(0, Math.floor((stopMs - timeMs) / 1000));
            }
        }
    }

    return Math.max(0, Math.floor((nowMs - timeMs) / 1000));
};

/**
 * Formats seconds into MM:SS or Xh Ym
 */
export const formatElapsedTimer = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins >= 60) {
        const hrs = Math.floor(mins / 60);
        const remMins = mins % 60;
        return `${hrs}h ${remMins}m`;
    }
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
};

/**
 * Urgency color class based on kitchen prep elapsed time
 * < 10 mins: normal (green)
 * 10 - 20 mins: warning (amber)
 * > 20 mins: delayed (red with pulse)
 * Cancelled: urgency-cancelled (gray/muted)
 */
export const getTimerUrgencyClass = (seconds, kotStatus = "") => {
    if (kotStatus === "Cancelled") return "urgency-cancelled";
    if (seconds >= 1200) return "urgency-delayed";
    if (seconds >= 600) return "urgency-warning";
    return "urgency-normal";
};