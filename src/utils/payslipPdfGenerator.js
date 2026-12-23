import { jsPDF } from "jspdf";
import { formatCurrencyFromDetails } from "./FormatCurrency";
import getTranslatedEmployeeRole from "./getTranslatedEmployeeRole";
import { formatDecimalHoursToHm, formatStaffDate } from "./staffDateTimeFormat";

const PAY_TYPE_KEY = {
    hourly: "hourly",
    monthly_salary: "monthlysalary",
    daily_wage: "dailywage",
};

const resolveThemePrimaryRgb = () => {
    try {
        const raw = getComputedStyle(document.documentElement).getPropertyValue("--primary-color").trim();
        if (raw && raw.startsWith("#")) {
            let hex = raw.slice(1);
            if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
            if (hex.length === 6) {
                const n = parseInt(hex, 16);
                if (!Number.isNaN(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
            }
        }
        const m = raw.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
        if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
    } catch {
        // Fallback to SavoryOps brand green
    }
    return [2, 136, 2];
};

const safeText = (val, fallback = "-") => {
    if (val === undefined || val === null || val === "") return fallback;
    return (
        String(val)
            .replace(/[\u2605\u2606]/g, "*")
            .replace(/[^\x20-\xFF\u20AC\n]/g, " ")
            .trim() || fallback
    );
};

/**
 * Generates and downloads a branded A4 Payslip PDF aligned with the project's
 * multi-section PDF report layout.
 */
export const downloadPayslipPdf = ({
    activeRun,
    entry,
    branchName = "",
    businessName = "",
    currencyDetails = {},
    dateFormat = "DD/MM/YYYY",
    translations = {},
    softwareName = "",
}) => {
    if (!activeRun || !entry) return;
    const tr = (key) => translations?.[key] || "";
    const fmt = (val) => safeText(formatCurrencyFromDetails(val || 0, currencyDetails), "0.00");

    const primaryRgb = resolveThemePrimaryRgb();
    const softTintRgb = [
        Math.min(255, Math.round(primaryRgb[0] + (255 - primaryRgb[0]) * 0.9)),
        Math.min(255, Math.round(primaryRgb[1] + (255 - primaryRgb[1]) * 0.9)),
        Math.min(255, Math.round(primaryRgb[2] + (255 - primaryRgb[2]) * 0.9)),
    ];

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 12;
    const contentW = pageW - margin * 2;

    const drawSectionHeading = (title, topY) => {
        doc.setFillColor(...softTintRgb);
        doc.roundedRect(margin, topY, contentW, 7.5, 1.5, 1.5, "F");
        doc.setFillColor(...primaryRgb);
        doc.rect(margin, topY, 2.5, 7.5, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.setTextColor(...primaryRgb);
        doc.text(safeText(title), margin + 5.5, topY + 5.1);
        return topY + 10.5;
    };

    // --- 1. Branded Top Header Banner ---
    doc.setFillColor(...primaryRgb);
    doc.rect(0, 0, pageW, 29, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.text(safeText(tr("payslip")), margin, 11.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    const branchSubtitle = [branchName, businessName].filter(Boolean).join(" - ") || activeRun.periodName;
    doc.text(safeText(branchSubtitle), margin, 18.2);

    const periodText = `${tr("period")}: ${activeRun.periodName || "-"} (${formatStaffDate(
        activeRun.periodStartDate,
        dateFormat
    )} - ${formatStaffDate(activeRun.periodEndDate, dateFormat)})`;
    doc.setFontSize(8.5);
    doc.text(safeText(periodText), margin, 24);

    // Status Pill + Run ID inside Banner (Right)
    const statusLabel = safeText(
        String(tr(`${activeRun.status}status`) || tr(activeRun.status) || activeRun.status || "draft").toUpperCase()
    );
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(pageW - margin - 28, 7, 28, 7.5, 3.5, 3.5, "F");
    doc.setTextColor(...primaryRgb);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(statusLabel, pageW - margin - 14, 12, { align: "center" });

    doc.setTextColor(240, 253, 244);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(safeText(activeRun.payrollRunId), pageW - margin, 21, { align: "right" });

    let y = 35;

    // --- 2. Two-Column Summary Cards: Employee Details & Hours Breakdown ---
    const colGap = 5;
    const halfW = (contentW - colGap) / 2;
    const cardH = 39;

    const employeeRows = [
        [tr("employeename"), safeText(entry.employeeName)],
        [tr("employeeid"), entry.empid ? safeText(entry.empid) : `#${entry.employeeid}`],
        [tr("role"), safeText(getTranslatedEmployeeRole(entry.role, translations) || entry.role)],
        [tr("paytype"), safeText(tr(PAY_TYPE_KEY[entry.payType]) || entry.payType)],
        [tr("baserate"), fmt(entry.baseRate)],
    ];

    const freqText = activeRun.frequency
        ? (tr(activeRun.frequency) || `${String(activeRun.frequency).charAt(0).toUpperCase()}${String(activeRun.frequency).slice(1)}`)
        : "-";
    const hoursRows = [
        [tr("payfrequency"), safeText(freqText)],
        [tr("scheduledhours"), formatDecimalHoursToHm(entry.scheduledHours)],
        [tr("regularhours"), formatDecimalHoursToHm(entry.regularHours)],
        [tr("overtimehours"), formatDecimalHoursToHm(entry.overtimeHours)],
        [
            tr("workeddays"),
            `${entry.workedDaysCount || 0}  (${tr("unpaidleavedays")}: ${entry.unpaidLeaveDays || 0})`,
        ],
    ];

    // Left Card
    doc.setDrawColor(215, 222, 230);
    doc.setFillColor(252, 253, 254);
    doc.roundedRect(margin, y, halfW, cardH, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...primaryRgb);
    doc.text(safeText(tr("employeedetails")), margin + 4, y + 6.5);

    let ly = y + 12.5;
    employeeRows.forEach(([lbl, val], idx) => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(safeText(`${lbl}:`), margin + 4, ly);

        doc.setFont("helvetica", idx === 0 ? "bold" : "normal");
        doc.setTextColor(17, 24, 39);
        doc.text(safeText(val), margin + 32, ly, { maxWidth: halfW - 36 });
        ly += 5.4;
    });

    // Right Card
    const rx = margin + halfW + colGap;
    doc.setDrawColor(215, 222, 230);
    doc.setFillColor(252, 253, 254);
    doc.roundedRect(rx, y, halfW, cardH, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...primaryRgb);
    doc.text(safeText(tr("hoursbreakdown")), rx + 4, y + 6.5);

    let ry = y + 12.5;
    hoursRows.forEach(([lbl, val]) => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(safeText(`${lbl}:`), rx + 4, ry);

        doc.setFont("helvetica", "normal");
        doc.setTextColor(17, 24, 39);
        doc.text(safeText(val), rx + 36, ry, { maxWidth: halfW - 40 });
        ry += 5.4;
    });

    y += cardH + 6;

    // --- 3. 4-Box KPI Summary Strip ---
    const kpiGap = 4;
    const kpiW = (contentW - kpiGap * 3) / 4;
    const kpiH = 16;
    const kpis = [
        { label: tr("grosspay"), value: fmt(entry.grossPay), accent: [37, 99, 235] },
        { label: `${tr("taxamount")} (${entry.taxPercent || 0}%)`, value: fmt(entry.taxAmount), accent: [217, 119, 6] },
        { label: tr("otherdeductions"), value: fmt(entry.advanceOrOtherDeduction), accent: [220, 38, 38] },
        { label: tr("netpay"), value: fmt(entry.netPay), accent: primaryRgb, highlight: true },
    ];

    kpis.forEach((k, idx) => {
        const kx = margin + idx * (kpiW + kpiGap);
        doc.setDrawColor(...(k.highlight ? primaryRgb : [215, 222, 230]));
        doc.setFillColor(...(k.highlight ? softTintRgb : [252, 253, 254]));
        doc.roundedRect(kx, y, kpiW, kpiH, 2, 2, "FD");
        doc.setFillColor(...k.accent);
        doc.rect(kx, y, kpiW, 1.5, "F");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(safeText(k.label), kx + 3.5, y + 6.5, { maxWidth: kpiW - 7 });

        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.5);
        doc.setTextColor(...(k.highlight ? primaryRgb : [17, 24, 39]));
        doc.text(safeText(k.value), kx + 3.5, y + 12.8, { maxWidth: kpiW - 7 });
    });

    y += kpiH + 7;

    // --- 4. Earnings & Deductions Table ---
    y = drawSectionHeading(tr("earningsdeductions"), y);

    const rowH = 8.2;
    // Table Header
    doc.setFillColor(...primaryRgb);
    doc.rect(margin, y, contentW, rowH, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text(safeText(tr("description")), margin + 4, y + 5.6);
    doc.text(safeText(tr("Amount")), pageW - margin - 4, y + 5.6, { align: "right" });
    y += rowH;

    const tableRows = [
        { label: tr("regularpay"), amount: fmt(entry.regularPay), kind: "earning" },
        { label: tr("overtimepay"), amount: fmt(entry.overtimePay), kind: "earning" },
        {
            label: `${tr("bonuses")}${entry.bonusNotes ? ` (${entry.bonusNotes})` : ""}`,
            amount: fmt(entry.bonuses),
            kind: "earning",
        },
        { label: tr("grosspay"), amount: fmt(entry.grossPay), kind: "subtotal" },
        {
            label: `${tr("taxamount")} (${entry.taxPercent || 0}%)`,
            amount: `-${fmt(entry.taxAmount)}`,
            kind: "deduction",
        },
        {
            label: `${tr("otherdeductions")}${entry.deductionNotes ? ` (${entry.deductionNotes})` : ""}`,
            amount: `-${fmt(entry.advanceOrOtherDeduction)}`,
            kind: "deduction",
        },
    ];

    if (Number(entry.unpaidLeaveDeduction || 0) > 0) {
        tableRows.splice(4, 0, {
            label: `${tr("unpaidleavededuction")} (${entry.unpaidLeaveDays || 0})`,
            amount: `-${fmt(entry.unpaidLeaveDeduction)}`,
            kind: "deduction",
        });
    }

    tableRows.forEach((row, idx) => {
        if (row.kind === "subtotal") {
            doc.setFillColor(...softTintRgb);
        } else if (idx % 2 === 1) {
            doc.setFillColor(248, 250, 252);
        } else {
            doc.setFillColor(255, 255, 255);
        }
        doc.setDrawColor(226, 232, 240);
        doc.rect(margin, y, contentW, rowH, "FD");

        doc.setFont("helvetica", row.kind === "subtotal" ? "bold" : "normal");
        doc.setFontSize(9);
        doc.setTextColor(...(row.kind === "subtotal" ? primaryRgb : [30, 41, 59]));
        doc.text(safeText(row.label), margin + 4, y + 5.6, { maxWidth: contentW - 46 });

        doc.setFont("helvetica", row.kind === "subtotal" ? "bold" : "normal");
        if (row.kind === "deduction") {
            doc.setTextColor(185, 28, 28);
        } else if (row.kind === "subtotal") {
            doc.setTextColor(...primaryRgb);
        } else {
            doc.setTextColor(17, 24, 39);
        }
        doc.text(safeText(row.amount), pageW - margin - 4, y + 5.6, { align: "right" });
        y += rowH;
    });

    // Net Pay Highlight Row
    const netH = 11.5;
    doc.setDrawColor(...primaryRgb);
    doc.setFillColor(...softTintRgb);
    doc.rect(margin, y, contentW, netH, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(...primaryRgb);
    doc.text(safeText(tr("netpay")), margin + 4, y + 7.5);
    doc.text(safeText(fmt(entry.netPay)), pageW - margin - 4, y + 7.5, { align: "right" });
    y += netH + 8;

    // --- 5. Bank Payout Details Card ---
    y = drawSectionHeading(tr("bankdetails"), y);
    const bankH = 22;
    doc.setDrawColor(215, 222, 230);
    doc.setFillColor(252, 253, 254);
    doc.roundedRect(margin, y, contentW, bankH, 2, 2, "FD");

    const colW = contentW / 3;
    const bankCols = [
        [tr("accountholder"), safeText(entry.bankAccountMeta?.accountHolder || entry.employeeName)],
        [tr("bankname"), safeText(entry.bankAccountMeta?.bankName)],
        [tr("ibanoraccountno"), safeText(entry.bankAccountMeta?.ibanOrAccountNo)],
    ];

    bankCols.forEach(([lbl, val], idx) => {
        const bx = margin + 4 + idx * colW;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.8);
        doc.setTextColor(100, 116, 139);
        doc.text(safeText(lbl), bx, y + 7.5, { maxWidth: colW - 6 });

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(17, 24, 39);
        doc.text(safeText(val), bx, y + 14.5, { maxWidth: colW - 6 });
    });

    // --- 6. Footer ---
    const footerY = pageH - 11;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, footerY - 4, pageW - margin, footerY - 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const todayFormatted = formatStaffDate(new Date().toISOString().slice(0, 10), dateFormat);
    doc.text(safeText(`${tr("generated")}: ${todayFormatted}`), margin, footerY);
    doc.text(
        safeText([softwareName, activeRun.payrollRunId].filter(Boolean).join("  ·  ")),
        pageW - margin,
        footerY,
        { align: "right" }
    );

    doc.save(`Payslip_${activeRun.payrollRunId}_${entry.employeeid}.pdf`);
};
