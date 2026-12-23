import { jsPDF } from "jspdf";
import moment from "moment-timezone";
import { formatCurrencyFromDetails } from "./FormatCurrency";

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
    // Strip characters unsupported by jsPDF default WinAnsi Helvetica font
    return String(val)
        .replace(/[\u2605\u2606]/g, "*")
        .replace(/[^\x20-\xFF\n]/g, " ")
        .trim() || fallback;
};

export const formatCustomer360TimelineAmount = (ev, formatMoney, translations = {}) => {
    if (ev?.amount == null) return "-";
    if (ev?.type === "REWARD") {
        const pts = Math.round(Number(ev.meta?.pointsDelta ?? ev.amount ?? 0));
        const unit = translations?.loyaltypointsabbr ?? "";
        return `${pts > 0 ? `+${pts}` : pts}${unit ? ` ${unit}` : ""}`;
    }
    if (ev?.type === "WALLET") {
        const amt = Number(ev.amount || 0);
        const absFmt = formatMoney(Math.abs(amt));
        return amt > 0 ? `+${absFmt}` : amt < 0 ? `-${absFmt}` : absFmt;
    }
    return formatMoney(ev.amount);
};

const GIFT_CARD_STATUS_KEYS = {
    active: "active",
    frozen: "gcfrozen",
    depleted: "gcdepleted",
    expired: "expired",
    cancelled: "cancelled",
};

export const formatCustomer360TimelineStatus = (ev, translations = {}) => {
    const raw = String(ev?.status || "").trim();
    if (!raw) return "-";
    const lower = raw.toLowerCase();
    if ((ev?.type === "REWARD" || ev?.type === "WALLET") && (translations?.[`loyaltytype_${lower}`] || translations?.[raw])) {
        return translations[`loyaltytype_${lower}`] || translations[raw];
    }
    if (ev?.type === "GIFTCARD") {
        const gcKey = GIFT_CARD_STATUS_KEYS[lower];
        if (gcKey && translations?.[gcKey]) return translations[gcKey];
    }
    if (translations?.[raw] || translations?.[lower]) {
        return translations[raw] || translations[lower];
    }
    if (raw.includes("_")) {
        return raw.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return raw;
};

/**
 * Generate a branded, multi-section Customer 360 Summary PDF covering profile,
 * loyalty/membership, KPIs, CRM notes/allergies, channel split, favourite dishes,
 * and complete activity timeline.
 */
export const downloadCustomer360Pdf = ({
    profileData,
    timelineItems = [],
    branchName = "",
    businessName = "",
    crmState = {},
    translations = {},
}) => {
    if (!profileData) return;
    const tr = (key) => translations?.[key] || "";

    const {
        profile = {},
        kpis = {},
        loyaltyAndMembership = {},
        preferences = {},
        currencyDetails = {},
        timeZone = "UTC",
        dateFormat = "DD/MM/YYYY",
    } = profileData;

    const formatMoney = (amount) => safeText(formatCurrencyFromDetails(amount, currencyDetails), "0.00");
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
    let y = 0;

    const ensureSpace = (neededHeight) => {
        if (y + neededHeight > pageH - 16) {
            doc.addPage();
            y = 14;
            return true;
        }
        return false;
    };

    const drawSectionHeading = (title, rightMeta = "") => {
        ensureSpace(14);
        doc.setFillColor(...softTintRgb);
        doc.roundedRect(margin, y, contentW, 7.5, 1.5, 1.5, "F");
        doc.setFillColor(...primaryRgb);
        doc.rect(margin, y, 2.5, 7.5, "F");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.setTextColor(...primaryRgb);
        doc.text(safeText(title), margin + 5.5, y + 5.1);

        if (rightMeta) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.5);
            doc.setTextColor(100, 116, 139);
            doc.text(safeText(rightMeta), pageW - margin - 3, y + 5.1, { align: "right" });
        }
        y += 10.5;
    };

    // --- 1. Branded Top Header Banner ---
    doc.setFillColor(...primaryRgb);
    doc.rect(0, 0, pageW, 28, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(safeText(tr("customer360summaryreport")), margin, 11.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const branchSubtitle = [branchName, businessName].filter(Boolean).join(" - ") || tr("branchsummary");
    doc.text(safeText(branchSubtitle), margin, 18);
    doc.text(
        safeText(`${tr("generated")}: ${moment.tz(timeZone).format(`${dateFormat} HH:mm`)} (${timeZone})`),
        margin,
        23.5
    );

    // Segment Badge Pill inside Banner (Right)
    const segLabel = safeText(profile.segment || tr("new")).toUpperCase();
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(pageW - margin - 26, 8, 26, 8, 4, 4, "F");
    doc.setTextColor(...primaryRgb);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(segLabel, pageW - margin - 13, 13.3, { align: "center" });

    y = 34;

    // --- 2. Guest Profile & Membership Cards (2-Column) ---
    const colGap = 5;
    const halfW = (contentW - colGap) / 2;

    const fullAddr = [profile.address, profile.cityname, profile.statename, profile.countryname]
        .filter(Boolean)
        .join(", ");
    const guestRows = [
        [tr("customername"), safeText(profile.fullname || tr("guest"))],
        [tr("customeridlabel"), profile.customerid ? `#${profile.customerid}` : "-"],
        [tr("phonenumber"), safeText(profile.phone)],
        [tr("email"), safeText(profile.email)],
        [tr("address"), safeText(fullAddr)],
    ];

    const m = loyaltyAndMembership?.activeMembership;
    const birthdayText = crmState.birthday
        ? moment(crmState.birthday, "YYYY-MM-DD").format(dateFormat)
        : profile.birthday
            ? moment(profile.birthday, "YYYY-MM-DD").format(dateFormat)
            : "-";
    const anniversaryText = crmState.anniversary
        ? moment(crmState.anniversary, "YYYY-MM-DD").format(dateFormat)
        : profile.anniversary
            ? moment(profile.anniversary, "YYYY-MM-DD").format(dateFormat)
            : "-";

    const loyaltyRows = [
        [
            tr("activeplan"),
            m ? safeText(`${m.planname} (${m.memberCode || m.status})`) : tr("noactiveplan"),
        ],
        [
            tr("membersavingslabel"),
            m ? `${formatMoney(m.totalSaved || 0)} (${m.memberOrdersCount || 0} ${tr("orders")})` : "-",
        ],
        [tr("loyaltypoints"), String(loyaltyAndMembership?.loyaltyPointsBalance ?? 0)],
        [tr("walletbalance"), formatMoney(loyaltyAndMembership?.walletBalance ?? 0)],
        [tr("birthdayanniv"), `${birthdayText}  /  ${anniversaryText}`],
    ];

    // Pre-calculate address line wrap to keep both cards equal height
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    const addrLines = doc.splitTextToSize(guestRows[4][1], halfW - 34);
    const extraAddrH = Math.max(0, (addrLines.length - 1) * 4);
    const cardH = 38 + extraAddrH;

    // Left Card: Guest Info
    doc.setDrawColor(215, 222, 230);
    doc.setFillColor(252, 253, 254);
    doc.roundedRect(margin, y, halfW, cardH, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...primaryRgb);
    doc.text(safeText(tr("guestprofile")), margin + 4, y + 6);

    let ly = y + 11.5;
    guestRows.forEach(([lbl, val], idx) => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(`${lbl}:`, margin + 4, ly);

        doc.setFont("helvetica", idx === 0 ? "bold" : "normal");
        doc.setTextColor(17, 24, 39);
        if (idx === 4) {
            doc.text(addrLines, margin + 28, ly);
        } else {
            doc.text(safeText(val), margin + 28, ly, { maxWidth: halfW - 32 });
        }
        ly += 5.3;
    });

    // Right Card: Loyalty, Membership & Dates
    const rx = margin + halfW + colGap;
    doc.setDrawColor(215, 222, 230);
    doc.setFillColor(252, 253, 254);
    doc.roundedRect(rx, y, halfW, cardH, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...primaryRgb);
    doc.text(safeText(tr("membershipandloyalty")), rx + 4, y + 6);

    let ry = y + 11.5;
    loyaltyRows.forEach(([lbl, val]) => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(`${lbl}:`, rx + 4, ry);

        doc.setFont("helvetica", "normal");
        doc.setTextColor(17, 24, 39);
        doc.text(safeText(val), rx + 31, ry, { maxWidth: halfW - 35 });
        ry += 5.3;
    });

    y += cardH + 6;

    // --- 3. 5-Box KPI Strip ---
    drawSectionHeading(tr("performancespendkpis"));
    const firstVisitDate = kpis.firstVisitAt ? moment.tz(kpis.firstVisitAt, timeZone).format(dateFormat) : "-";
    const lastVisitDate = kpis.lastVisitAt ? moment.tz(kpis.lastVisitAt, timeZone).format(dateFormat) : "-";
    const lastVisitSub =
        kpis.daysSinceLastVisit == null
            ? tr("never")
            : kpis.daysSinceLastVisit === 0
                ? tr("today")
                : `${kpis.daysSinceLastVisit === 1 ? `1 ${tr("dayago")}` : `${kpis.daysSinceLastVisit} ${tr("daysago")}`} (${lastVisitDate})`;

    const kpiBoxes = [
        {
            label: tr("visitsorders"),
            value: `${kpis.totalVisits || 0} ${tr("visits")}`,
            sub: `${kpis.totalOrders || 0} ${tr("paidorders")}`,
            accent: [2, 132, 199],
        },
        {
            label: tr("lifetimespend"),
            value: formatMoney(kpis.lifetimeSpend || 0),
            sub: `${tr("firstcolon")}: ${firstVisitDate}`,
            accent: primaryRgb,
        },
        {
            label: tr("avgordervalue"),
            value: formatMoney(kpis.avgSpend || 0),
            sub: `${tr("prefers")}: ${safeText(preferences.preferredOrderType)}`,
            accent: [2, 132, 199],
        },
        {
            label: tr("lastvisit"),
            value: kpis.lastVisitAt ? lastVisitDate : "-",
            sub: lastVisitSub,
            accent: [124, 58, 237],
        },
        {
            label: tr("ratingbookings"),
            value: kpis.avgRating != null ? `${kpis.avgRating} / 5` : "-",
            sub: `${kpis.totalReservations || 0} ${tr("bookingslabel")}, ${kpis.noShowCount || 0} ${tr("noshows")}`,
            accent: [217, 119, 6],
        },
    ];

    const boxGap = 2.5;
    const boxW = (contentW - boxGap * 4) / 5;
    const boxH = 19;
    ensureSpace(boxH + 6);

    kpiBoxes.forEach((box, i) => {
        const bx = margin + i * (boxW + boxGap);
        doc.setDrawColor(220, 226, 232);
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(bx, y, boxW, boxH, 1.5, 1.5, "FD");
        doc.setFillColor(...box.accent);
        doc.rect(bx, y, 1.4, boxH, "F");

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.2);
        doc.setTextColor(100, 116, 139);
        doc.text(box.label, bx + 3.2, y + 4.8);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(17, 24, 39);
        doc.text(safeText(box.value), bx + 3.2, y + 10.8, { maxWidth: boxW - 5 });

        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.8);
        doc.setTextColor(100, 116, 139);
        doc.text(safeText(box.sub), bx + 3.2, y + 15.8, { maxWidth: boxW - 5 });
    });

    y += boxH + 7;

    // --- 4. CRM Notes, Guest Tags & Dietary Preferences ---
    const activeTags = crmState.tags ?? profile.tags ?? [];
    const activeDietary = crmState.dietaryPreferences ?? profile.dietaryPreferences ?? [];
    const activeNotes = crmState.internalNotes ?? profile.internalNotes ?? "";

    drawSectionHeading(tr("crmnotestagsdietary"));
    doc.setFontSize(8.5);
    const notesWrapped = activeNotes ? doc.splitTextToSize(safeText(activeNotes), contentW - 8) : ["-"];
    const crmH = 18 + notesWrapped.length * 4.2;
    ensureSpace(crmH + 5);

    doc.setDrawColor(220, 226, 232);
    doc.setFillColor(252, 253, 254);
    doc.roundedRect(margin, y, contentW, crmH, 2, 2, "FD");

    doc.setFont("helvetica", "bold");
    doc.setTextColor(100, 116, 139);
    doc.text(`${tr("guesttags")}:`, margin + 4, y + 5.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(17, 24, 39);
    doc.text(activeTags.length ? safeText(activeTags.join(", ")) : "-", margin + 27, y + 5.5, { maxWidth: contentW - 31 });

    doc.setFont("helvetica", "bold");
    doc.setTextColor(180, 83, 9);
    doc.text(`${tr("dietaryallergy")}:`, margin + 4, y + 10.8);
    doc.setFont("helvetica", activeDietary.length ? "bold" : "normal");
    doc.setTextColor(activeDietary.length ? 180 : 17, activeDietary.length ? 83 : 24, activeDietary.length ? 9 : 39);
    doc.text(activeDietary.length ? safeText(activeDietary.join(", ")) : "-", margin + 33, y + 10.8, { maxWidth: contentW - 37 });

    doc.setFont("helvetica", "bold");
    doc.setTextColor(100, 116, 139);
    doc.text(`${tr("internalstaffnotes")}:`, margin + 4, y + 16);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(17, 24, 39);
    doc.text(notesWrapped, margin + 4, y + 20.5);

    y += crmH + 7;

    // --- 5. Top Favourite Dishes & Order Channel Breakdown Tables ---
    const favItems = (preferences.favouriteItems || []).slice(0, 5);
    const channelEntries = Object.entries(preferences.channelSplit || {}).filter(([, c]) => c > 0);
    const totalChannelOrders = channelEntries.reduce((s, [, c]) => s + c, 0);

    if (favItems.length > 0 || channelEntries.length > 0) {
        drawSectionHeading(tr("diningpreferencestopdishes"));

        if (favItems.length > 0) {
            const dishCols = [
                { label: safeText(tr("dishname")), width: 92, align: "left" },
                { label: safeText(tr("orders")), width: 26, align: "center" },
                { label: safeText(tr("Qty")), width: 26, align: "center" },
                { label: safeText(tr("totalspend")), width: contentW - 144, align: "right" },
            ];
            ensureSpace(16 + favItems.length * 6.5);

            // Table Header
            doc.setFillColor(...primaryRgb);
            doc.rect(margin, y, contentW, 6.8, "F");
            doc.setFont("helvetica", "bold");
            doc.setFontSize(8.2);
            doc.setTextColor(255, 255, 255);
            let cx = margin;
            dishCols.forEach((col) => {
                const tx = col.align === "right" ? cx + col.width - 3 : col.align === "center" ? cx + col.width / 2 : cx + 3;
                doc.text(col.label, tx, y + 4.7, { align: col.align });
                cx += col.width;
            });
            y += 6.8;

            favItems.forEach((item, idx) => {
                doc.setFillColor(idx % 2 === 1 ? 248 : 255, idx % 2 === 1 ? 250 : 255, idx % 2 === 1 ? 252 : 255);
                doc.setDrawColor(229, 231, 235);
                doc.rect(margin, y, contentW, 6.5, "FD");
                doc.setFont("helvetica", "normal");
                doc.setFontSize(8.2);
                doc.setTextColor(17, 24, 39);

                const vals = [
                    safeText(item.itemname),
                    String(item.orderCount || 0),
                    String(item.totalQty || 0),
                    formatMoney(item.totalSpent || 0),
                ];
                let rx2 = margin;
                dishCols.forEach((col, ci) => {
                    const tx = col.align === "right" ? rx2 + col.width - 3 : col.align === "center" ? rx2 + col.width / 2 : rx2 + 3;
                    if (ci === 3) doc.setFont("helvetica", "bold");
                    doc.text(vals[ci], tx, y + 4.5, { align: col.align, maxWidth: col.width - 5 });
                    if (ci === 3) doc.setFont("helvetica", "normal");
                    rx2 += col.width;
                });
                y += 6.5;
            });
            y += 4;
        }

        if (channelEntries.length > 0) {
            ensureSpace(12);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(8.5);
            doc.setTextColor(55, 65, 81);
            const splitStr = channelEntries
                .map(([name, cnt]) => `${name}: ${cnt} (${totalChannelOrders > 0 ? Math.round((cnt / totalChannelOrders) * 100) : 0}%)`)
                .join("   |   ");
            doc.text(`${tr("orderchannelmix")}: ${safeText(splitStr)}`, margin + 1, y + 3);
            y += 8;
        }
    }

    // --- 6. Complete Activity Timeline Table ---
    drawSectionHeading(tr("completeactivitytimeline"), `${timelineItems.length} ${tr("events")}`);

    const tlCols = [
        { label: safeText(tr("dateandtime")), width: 35, align: "left" },
        { label: safeText(tr("type")), width: 24, align: "center" },
        { label: safeText(tr("details")), width: 81, align: "left" },
        { label: safeText(tr("Amount")), width: 23, align: "right" },
        { label: safeText(tr("status")), width: contentW - 163, align: "center" },
    ];

    const drawTimelineHeader = () => {
        doc.setFillColor(...primaryRgb);
        doc.rect(margin, y, contentW, 7, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.2);
        doc.setTextColor(255, 255, 255);
        let cx = margin;
        tlCols.forEach((col) => {
            const tx = col.align === "right" ? cx + col.width - 2.5 : col.align === "center" ? cx + col.width / 2 : cx + 2.5;
            doc.text(col.label, tx, y + 4.8, { align: col.align });
            cx += col.width;
        });
        y += 7;
    };

    if (timelineItems.length === 0) {
        ensureSpace(12);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text(safeText(tr("noactivityeventsbranch")), margin + 2, y + 5);
        y += 10;
    } else {
        ensureSpace(18);
        drawTimelineHeader();

        timelineItems.forEach((ev, idx) => {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7.5);
            const titleStr = safeText(ev.title, "");
            const subStr = safeText(ev.subtitle, "");
            const subWrapped = subStr && subStr !== "-" ? doc.splitTextToSize(subStr, tlCols[2].width - 5) : [];
            const rowH = Math.max(8, 6.2 + subWrapped.length * 3.5);

            if (ensureSpace(rowH + 2)) {
                drawTimelineHeader();
            }

            doc.setFillColor(idx % 2 === 1 ? 248 : 255, idx % 2 === 1 ? 250 : 255, idx % 2 === 1 ? 252 : 255);
            doc.setDrawColor(229, 231, 235);
            doc.rect(margin, y, contentW, rowH, "FD");

            // Col 1: Date & Time
            let cx = margin;
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7.6);
            doc.setTextColor(55, 65, 81);
            doc.text(safeText(ev.localDateTime), cx + 2.5, y + 4.8, { maxWidth: tlCols[0].width - 4 });
            cx += tlCols[0].width;

            // Col 2: Type
            doc.setFont("helvetica", "bold");
            doc.setFontSize(7.3);
            doc.setTextColor(...primaryRgb);
            doc.text(safeText(ev.type), cx + tlCols[1].width / 2, y + 4.8, { align: "center" });
            cx += tlCols[1].width;

            // Col 3: Title + Subtitle
            doc.setFont("helvetica", "bold");
            doc.setFontSize(8);
            doc.setTextColor(17, 24, 39);
            doc.text(titleStr, cx + 2.5, y + 4.5, { maxWidth: tlCols[2].width - 5 });
            if (subWrapped.length > 0) {
                doc.setFont("helvetica", "normal");
                doc.setFontSize(7.2);
                doc.setTextColor(100, 116, 139);
                doc.text(subWrapped, cx + 2.5, y + 8.1);
            }
            cx += tlCols[2].width;

            // Col 4: Amount
            doc.setFont("helvetica", "bold");
            doc.setFontSize(8);
            doc.setTextColor(17, 24, 39);
            doc.text(safeText(formatCustomer360TimelineAmount(ev, formatMoney, translations)), cx + tlCols[3].width - 2.5, y + 4.8, { align: "right" });
            cx += tlCols[3].width;

            // Col 5: Status
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7.6);
            doc.setTextColor(55, 65, 81);
            doc.text(safeText(formatCustomer360TimelineStatus(ev, translations)), cx + tlCols[4].width / 2, y + 4.8, { align: "center", maxWidth: tlCols[4].width - 4 });

            y += rowH;
        });
    }

    // --- 7. Add Page Footers Across All Pages ---
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, pageH - 11, pageW - margin, pageH - 11);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.8);
        doc.setTextColor(100, 116, 139);
        doc.text(
            safeText(`Customer 360 Summary  |  ${profile.fullname || "Guest"}${branchName ? `  |  ${branchName}` : ""}`),
            margin,
            pageH - 6.5
        );
        doc.text(`Page ${p} of ${totalPages}`, pageW - margin, pageH - 6.5, { align: "right" });
    }

    const safeFileName = String(profile.fullname || "Customer")
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, "_");
    doc.save(`Customer360_${safeFileName}_${moment().format("YYYY-MM-DD")}.pdf`);
};
