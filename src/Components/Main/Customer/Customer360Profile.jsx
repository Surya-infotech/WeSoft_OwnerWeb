import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PhoneIcon from "@mui/icons-material/Phone";
import EmailIcon from "@mui/icons-material/Email";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import MonetizationOnOutlinedIcon from "@mui/icons-material/MonetizationOnOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import EventAvailableOutlinedIcon from "@mui/icons-material/EventAvailableOutlined";
import StarOutlineOutlinedIcon from "@mui/icons-material/StarOutlineOutlined";
import StarsIcon from "@mui/icons-material/Stars";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import CardMembershipOutlinedIcon from "@mui/icons-material/CardMembershipOutlined";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import CloseIcon from "@mui/icons-material/Close";
import CircularProgress from "@mui/material/CircularProgress";
import { Tooltip } from "@mui/material";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import moment from "moment-timezone";

import { useAuth } from "../../../Middleware/Auth";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import { useLanguage } from "../../../Context/useLanguage";
import usePermissions from "../../../Hooks/usePermissions";
import Customer360Skeleton from "../../../Pages/Custom/Customer360Skeleton";
import Pagination from "../../../Pages/Custom/Pagination";
import WarningModal from "../../../Pages/Custom/WarningModal";
import AlertMessage from "../../../Pages/Custom/AlertMessage";
import ViewButton from "../../../Pages/Custom/ViewButton";
import PlaceholderProfileImage from "../../../asset/profileplaceholder.png";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import { formatCurrencyFromDetails } from "../../../utils/FormatCurrency";
import { downloadCustomer360Pdf, formatCustomer360TimelineAmount, formatCustomer360TimelineStatus } from "../../../utils/customer360PdfGenerator";
import "../../../Scss/Main/Customer/customer360profile.scss";

const CHANNEL_COLORS = ["#059669", "#2563eb", "#d97706", "#7c3aed", "#db2777", "#475569"];
const PRESET_TAGS = ["VIP", "Regular", "Corporate", "Family", "High Spender"];
const PRESET_DIETARY = ["Nut Allergy", "Gluten Free", "Dairy Free", "Vegetarian", "Vegan", "Shellfish Allergy"];

const TIMELINE_TABS = [
    { key: "all", labelKey: "all" },
    { key: "orders", labelKey: "orders" },
    { key: "reservations", labelKey: "reservations" },
    { key: "membership", labelKey: "membership" },
    { key: "reviews", labelKey: "reviews" },
    { key: "rewards", labelKey: "rewards" },
    { key: "giftcards", labelKey: "giftcards" },
    { key: "wallet", labelKey: "wallet" },
];

const getStatusTone = (status = "") => {
    const s = String(status).toLowerCase();
    if (/(completed|delivered|paid|seated|active|confirmed|redeem|redeemed|earn|signup_bonus|first_order_bonus|birthday_bonus|visit_bonus|cashback_earn|refund_credit|5★|4★)/.test(s)) return "positive";
    if (/(cancelled|canceled|rejected|no[\s_-]?show|expire|expired|clawback|refunded|void|1★|2★)/.test(s)) return "negative";
    if (/(pending|preparing|ready|scheduled|release|3★)/.test(s)) return "warning";
    return "";
};

const Customer360Profile = () => {
    const { customerId } = useParams();
    const [searchParams] = useSearchParams();
    const queryPhone = searchParams.get("phone") || "";
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const { selectedBranch, selectedBranchData, loading: branchLoading } = useBranchFiscal();
    const { canView, canEdit, canExport, loading: permLoading } = usePermissions();

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;
    const token = localStorage.getItem(tokenName);

    const t = useCallback((key) => translations?.[key] || "", [translations]);

    const [activeTab, setActiveTab] = useState(0);
    const [profileData, setProfileData] = useState(null);
    const [timelineItems, setTimelineItems] = useState([]);
    const [timelinePage, setTimelinePage] = useState(1);
    const [timelinePageSize, setTimelinePageSize] = useState(10);
    const [timelineMeta, setTimelineMeta] = useState({ totalRecords: 0, currentPage: 1, totalPages: 1, pageSize: 10 });
    const [timelineType, setTimelineType] = useState("all");
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [alertMessage, setAlertMessage] = useState("");

    // Editable CRM state
    const [internalNotes, setInternalNotes] = useState("");
    const [tags, setTags] = useState([]);
    const [tagInput, setTagInput] = useState("");
    const [dietaryPreferences, setDietaryPreferences] = useState([]);
    const [dietaryInput, setDietaryInput] = useState("");
    const [birthday, setBirthday] = useState("");
    const [anniversary, setAnniversary] = useState("");
    const [savingNotes, setSavingNotes] = useState(false);
    const [exportingPdf, setExportingPdf] = useState(false);
    const [notesSyncedOnce, setNotesSyncedOnce] = useState(false);
    const [selectedTimelineEvent, setSelectedTimelineEvent] = useState(null);

    const fetchCustomer360 = useCallback(
        async ({ syncCrmFields = false } = {}) => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            if (!ownerId || !customerId) return;

            setLoading(true);

            try {
                const params = new URLSearchParams();
                if (timelineType) params.set("timelineType", timelineType);
                if (queryPhone) params.set("phone", queryPhone);
                params.set("page", String(timelinePage));
                params.set("limit", String(timelinePageSize));

                const branchSegment = selectedBranch ? `/${encodeURIComponent(selectedBranch)}` : "";
                const url = `${adminPanelBackendPath}/Owner/Main/GetCustomer360Profile/${ownerId}/${encodeURIComponent(customerId)}${branchSegment}?${params.toString()}`;
                const response = await fetch(url, {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                });
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;

                if (!response.ok) {
                    setWarningMessage(data?.message || t("servererror"));
                    setProfileData(null);
                    return;
                }

                setProfileData(data);
                if (data?.profile?._id && (String(data.profile._id) !== String(customerId) || queryPhone)) {
                    navigate(`/Management/Customer/${data.profile._id}`, { replace: true });
                }
                const newItems = Array.isArray(data?.timeline?.items) ? data.timeline.items : [];
                setTimelineItems(newItems);
                setTimelineMeta({
                    totalRecords: data?.timeline?.totalRecords ?? newItems.length,
                    currentPage: data?.timeline?.currentPage ?? timelinePage,
                    totalPages: data?.timeline?.totalPages ?? 1,
                    pageSize: data?.timeline?.pageSize ?? timelinePageSize,
                });

                if (syncCrmFields && data?.profile) {
                    setInternalNotes(data.profile.internalNotes || "");
                    setTags(Array.isArray(data.profile.tags) ? data.profile.tags : []);
                    setDietaryPreferences(
                        Array.isArray(data.profile.dietaryPreferences) ? data.profile.dietaryPreferences : []
                    );
                    setBirthday(data.profile.birthday || "");
                    setAnniversary(data.profile.anniversary || "");
                    setNotesSyncedOnce(true);
                }
            } catch {
                setWarningMessage(t("servererror"));
            } finally {
                setLoading(false);
            }
        },
        [adminPanelBackendPath, customerId, logoutUser, navigate, ownerId, queryPhone, selectedBranch, t, timelinePage, timelinePageSize, timelineType, token]
    );

    useEffect(() => {
        setTimelinePage(1);
    }, [selectedBranch, customerId]);

    useEffect(() => {
        if (permLoading || branchLoading) return;
        if (!canView("customer")) {
            setLoading(false);
            return;
        }
        fetchCustomer360({ syncCrmFields: !notesSyncedOnce });
    }, [permLoading, branchLoading, canView, fetchCustomer360, notesSyncedOnce]);

    useEffect(() => {
        if (profileData?.profile?.fullname) {
            document.title = `${profileData.profile.fullname} - ${t("customer360")} | ${softwareName}`;
        } else {
            document.title = `${t("customer360")} | ${softwareName}`;
        }
    }, [profileData?.profile?.fullname, softwareName, t]);

    const formatMoney = useCallback(
        (amount) => formatCurrencyFromDetails(amount, profileData?.currencyDetails),
        [profileData?.currencyDetails]
    );

    const parseDateValue = (dateStr) => {
        if (!dateStr) return null;
        const m = moment(String(dateStr), ["YYYY-MM-DD", "DD/MM/YYYY"], true);
        return m.isValid() ? m.toDate() : null;
    };

    const handleDatePick = (dateObj, setter) => {
        if (!dateObj) {
            setter("");
            return;
        }
        setter(moment(dateObj).format("YYYY-MM-DD"));
    };

    const addUniqueChip = (rawValue, list, setList, clearInput) => {
        const clean = String(rawValue || "").trim().slice(0, 40);
        if (!clean) return;
        if (!list.some((x) => x.toLowerCase() === clean.toLowerCase())) {
            setList([...list, clean].slice(0, 25));
        }
        if (clearInput) clearInput("");
    };

    const removeChip = (idx, list, setList) => {
        setList(list.filter((_, i) => i !== idx));
    };

    const handleSaveNotes = async () => {
        if (!canEdit("customer")) return;
        if (!CheckToken(token, logoutUser, navigate)) return;

        setSavingNotes(true);
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Main/UpdateCustomerNotes/${ownerId}/${encodeURIComponent(customerId)}`,
                {
                    method: "PUT",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                    body: JSON.stringify({
                        internalNotes,
                        tags,
                        dietaryPreferences,
                        birthday,
                        anniversary,
                        phone: profileData?.profile?.phone || queryPhone || "",
                        customername: profileData?.profile?.fullname || "",
                    }),
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (!response.ok) {
                setWarningMessage(data?.message || t("servererror"));
                return;
            }

            if (data?.profile) {
                setProfileData((prev) =>
                    prev
                        ? {
                            ...prev,
                            profile: {
                                ...prev.profile,
                                internalNotes: data.profile.internalNotes,
                                tags: data.profile.tags,
                                dietaryPreferences: data.profile.dietaryPreferences,
                                birthday: data.profile.birthday,
                                anniversary: data.profile.anniversary,
                                lastUpdatedByName: data.profile.lastUpdatedByName,
                                updatedAt: data.profile.updatedAt,
                            },
                        }
                        : prev
                );
            }
            setAlertMessage(t("notesSavedSuccess"));
        } catch {
            setWarningMessage(t("servererror"));
        } finally {
            setSavingNotes(false);
        }
    };

    const handleExportPdf = async () => {
        if (!profileData || exportingPdf) return;
        setExportingPdf(true);
        try {
            let exportProfile = profileData;
            let exportTimeline = timelineItems;

            // Fetch full timeline ("all" types, up to 100 events) if current view is filtered or partial
            const needsFullTimeline =
                timelineType !== "all" || timelineItems.length < (timelineMeta.totalRecords || 0);
            if (needsFullTimeline && CheckToken(token, logoutUser, navigate)) {
                const params = new URLSearchParams({
                    timelineType: "all",
                    page: "1",
                    limit: "100",
                });
                if (queryPhone) params.set("phone", queryPhone);
                const branchSegment = selectedBranch ? `/${encodeURIComponent(selectedBranch)}` : "";
                const res = await fetch(
                    `${adminPanelBackendPath}/Owner/Main/GetCustomer360Profile/${ownerId}/${encodeURIComponent(customerId)}${branchSegment}?${params.toString()}`,
                    {
                        method: "GET",
                        headers: {
                            Authorization: `Bearer ${token}`,
                            "Content-Type": "application/json",
                            "x-user": "admin",
                        },
                    }
                );
                if (res.ok) {
                    const fullData = await res.json();
                    if (fullData?.profile) {
                        exportProfile = fullData;
                        exportTimeline = Array.isArray(fullData?.timeline?.items) ? fullData.timeline.items : timelineItems;
                    }
                }
            }

            downloadCustomer360Pdf({
                profileData: exportProfile,
                timelineItems: exportTimeline,
                branchName: selectedBranchData?.branchname || "",
                businessName: selectedBranchData?.businessname || "",
                crmState: {
                    internalNotes,
                    tags,
                    dietaryPreferences,
                    birthday,
                    anniversary,
                },
                translations,
            });
        } catch {
            setWarningMessage(t("servererror"));
        } finally {
            setExportingPdf(false);
        }
    };

    const profile = profileData?.profile || {};
    const kpis = profileData?.kpis || {};
    const loyalty = profileData?.loyaltyAndMembership || {};
    const preferences = profileData?.preferences || {};
    const timeZone = profileData?.timeZone || "UTC";
    const dateFormat = profileData?.dateFormat || "DD/MM/YYYY";

    const fullAddress = useMemo(
        () => [profile.address, profile.cityname, profile.statename, profile.countryname].filter(Boolean).join(", "),
        [profile.address, profile.cityname, profile.statename, profile.countryname]
    );

    const lastVisitText = useMemo(() => {
        if (kpis.daysSinceLastVisit == null) return t("never");
        if (kpis.daysSinceLastVisit === 0) return t("today");
        if (kpis.daysSinceLastVisit === 1) return `1 ${t("dayago")}`;
        return `${kpis.daysSinceLastVisit} ${t("daysago")}`;
    }, [kpis.daysSinceLastVisit, t]);

    const lastVisitFormattedDate = useMemo(() => {
        if (!kpis.lastVisitAt) return "-";
        const m = moment.tz(kpis.lastVisitAt, timeZone);
        return m.isValid() ? m.format(dateFormat) : "-";
    }, [dateFormat, kpis.lastVisitAt, timeZone]);

    const channelEntries = useMemo(() => {
        const split = preferences.channelSplit || {};
        const entries = Object.entries(split).filter(([, count]) => count > 0);
        const total = entries.reduce((sum, [, count]) => sum + count, 0);
        return entries.map(([name, count], idx) => ({
            name,
            count,
            pct: total > 0 ? Math.round((count / total) * 100) : 0,
            color: CHANNEL_COLORS[idx % CHANNEL_COLORS.length],
        }));
    }, [preferences.channelSplit]);

    if (!permLoading && !canView("customer")) {
        return (
            <div className="Customer360-container">
                <div className="customer360-page">
                    <div className="tabs-container">
                        <div className="tab-content">
                            <div className="tab-content-body">
                                <div className="c360-empty">
                                    <p>{t("nopermission")}</p>
                                    <button
                                        type="button"
                                        className="customer360-back"
                                        onClick={() => navigate("/Management/Customer")}
                                    >
                                        {t("back")}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    const overviewTabContent = (
        <div className="c360-tab-section">
            {/* Profile Hero Strip (BranchOverview style) */}
            <div className="c360-hero-banner">
                <div className="hero-left">
                    <img
                        src={profile.profileurl || PlaceholderProfileImage}
                        alt={profile.fullname || t("customer")}
                        className="hero-avatar"
                    />
                    <div className="hero-identity">
                        <div className="hero-name-row">
                            <h4>{profile.fullname || t("guest")}</h4>
                            <span className={`c360-segment-badge ${profile.segment || "New"}`}>
                                {profile.segment || t("new")}
                            </span>
                        </div>
                        {(String(profile.phone || "").trim() || String(profile.email || "").trim()) && (
                            <div className="hero-contact-row">
                                {String(profile.phone || "").trim() && (
                                    <span>
                                        <PhoneIcon />
                                        {String(profile.phone).trim()}
                                    </span>
                                )}
                                {String(profile.email || "").trim() && (
                                    <span>
                                        <EmailIcon />
                                        {String(profile.email).trim()}
                                    </span>
                                )}
                            </div>
                        )}
                        {fullAddress && (
                            <div className="hero-address">
                                <LocationOnIcon />
                                <span>{fullAddress}</span>
                            </div>
                        )}
                    </div>
                </div>

                <div className="hero-right-badges">
                    {loyalty.activeMembership && (
                        <div
                            className="membership-chip"
                            style={{
                                backgroundColor: loyalty.activeMembership.badgeColor || "#0d9488",
                            }}
                        >
                            <CardMembershipOutlinedIcon fontSize="small" />
                            <div>
                                <div>
                                    {loyalty.activeMembership.badgeText || "VIP"} ·{" "}
                                    {loyalty.activeMembership.planname}
                                </div>
                                <div className="chip-code">
                                    {loyalty.activeMembership.memberCode || ""} ·{" "}
                                    {String(loyalty.activeMembership.status || "").toUpperCase()}
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="wallet-pill wallet-pill--loyalty">
                        <div className="wallet-pill-icon">
                            <StarsIcon fontSize="small" />
                        </div>
                        <div className="wallet-pill-content">
                            <span className="pill-label">{t("loyaltypoints")}</span>
                            <span className="pill-val">{loyalty.loyaltyPointsBalance || 0}</span>
                        </div>
                    </div>

                    <div className="wallet-pill wallet-pill--wallet">
                        <div className="wallet-pill-icon">
                            <AccountBalanceWalletOutlinedIcon fontSize="small" />
                        </div>
                        <div className="wallet-pill-content">
                            <span className="pill-label">{t("walletbalance")}</span>
                            <span className="pill-val">{formatMoney(loyalty.walletBalance || 0)}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* 5-Card KPI Strip (standard OwnerWeb kpi_grid) */}
            <div className="kpi-summary-cards">
                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{t("totalvisitsorders")}</span>
                        <span className="kpi-value">{kpis.totalVisits || 0} {t("visits")}</span>
                        <span className="kpi-sub">{kpis.totalOrders || 0} {t("paidorders")}</span>
                    </div>
                    <div className="kpi-icon-box info">
                        <ShoppingBagOutlinedIcon />
                    </div>
                </div>

                <div className="kpi-card primary">
                    <div className="kpi-info">
                        <span className="kpi-title">{t("lifetimespend")}</span>
                        <span className="kpi-value">{formatMoney(kpis.lifetimeSpend || 0)}</span>
                        <span className="kpi-sub">{loyalty.totalMemberships || 0} {t("memberships")}</span>
                    </div>
                    <div className="kpi-icon-box primary">
                        <MonetizationOnOutlinedIcon />
                    </div>
                </div>

                <div className="kpi-card info">
                    <div className="kpi-info">
                        <span className="kpi-title">{t("avgspend")}</span>
                        <span className="kpi-value">{formatMoney(kpis.avgSpend || 0)}</span>
                        <span className="kpi-sub">
                            {preferences.preferredOrderType
                                ? `${t("prefers")} ${preferences.preferredOrderType}`
                                : t("noordersyet")}
                        </span>
                    </div>
                    <div className="kpi-icon-box info">
                        <ReceiptLongOutlinedIcon />
                    </div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{t("lastvisit")}</span>
                        <span className="kpi-value">{lastVisitText}</span>
                        <span className="kpi-sub">{lastVisitFormattedDate}</span>
                    </div>
                    <div className="kpi-icon-box warning">
                        <EventAvailableOutlinedIcon />
                    </div>
                </div>

                <div className="kpi-card warning">
                    <div className="kpi-info">
                        <span className="kpi-title">{t("avgratingnoshows")}</span>
                        <span className="kpi-value">
                            {kpis.avgRating != null ? `${kpis.avgRating} ★` : "—"}
                        </span>
                        <span className="kpi-sub">
                            {kpis.noShowCount || 0} {t("noshows")} · {kpis.totalReservations || 0} {t("bookingslabel")}
                        </span>
                    </div>
                    <div className="kpi-icon-box warning">
                        <StarOutlineOutlinedIcon />
                    </div>
                </div>
            </div>

            {/* Guest Snapshot Details Grid (OverviewTab parity) */}
            <div className="c360-overview-snapshot">
                <div className="snapshot-head">
                    <h6 className="section-title">{t("guestsnapshot")}</h6>
                    {canEdit("customer") && (
                        <button
                            type="button"
                            className="inline-edit-link"
                            onClick={() => setActiveTab(3)}
                        >
                            <EditOutlinedIcon fontSize="inherit" />
                            {t("editcrmnotes")}
                        </button>
                    )}
                </div>

                <div className="details-grid">
                    <div className="detail-item">
                        <span className="detail-label">{t("preferredorder")}</span>
                        <span className="detail-value">{preferences.preferredOrderType || "-"}</span>
                    </div>
                    <div className="detail-item">
                        <span className="detail-label">{t("birthday")}</span>
                        <span className="detail-value">
                            {birthday ? moment(birthday, "YYYY-MM-DD").format(dateFormat) : "-"}
                        </span>
                    </div>
                    <div className="detail-item">
                        <span className="detail-label">{t("anniversary")}</span>
                        <span className="detail-value">
                            {anniversary ? moment(anniversary, "YYYY-MM-DD").format(dateFormat) : "-"}
                        </span>
                    </div>
                </div>

                {internalNotes && (
                    <div className="snapshot-note-card">
                        <span className="detail-label">{t("internalstaffnotes")}</span>
                        <span className="detail-value">{internalNotes}</span>
                    </div>
                )}

                {(tags.length > 0 || dietaryPreferences.length > 0) && (
                    <div className="snapshot-badges-row">
                        {tags.map((tag, i) => (
                            <span className="snapshot-badge" key={`tag-${tag}-${i}`}>
                                {tag}
                            </span>
                        ))}
                        {dietaryPreferences.map((pref, i) => (
                            <span className="snapshot-badge dietary" key={`diet-${pref}-${i}`}>
                                {pref}
                            </span>
                        ))}
                    </div>
                )}
            </div>

            {selectedTimelineEvent && (
                <>
                    <div
                        className="modal fade show c360-timeline-detail-modal"
                        tabIndex="-1"
                        onClick={() => setSelectedTimelineEvent(null)}
                    >
                        <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
                            <div className="modal-content">
                                <div className="modal-header">
                                    <h5 className="modal-title">
                                        {t("details")} - {t("viewdetails")}
                                    </h5>
                                    <button
                                        type="button"
                                        className="btn-close closebtn"
                                        onClick={() => setSelectedTimelineEvent(null)}
                                        aria-label={t("close")}
                                    />
                                </div>
                                <div className="modal-body c360-timeline-detail-body">
                                    <div className="detail-hero-card">
                                        <div className="detail-hero-info">
                                            <h4 className="detail-hero-title">{selectedTimelineEvent.title}</h4>
                                            {selectedTimelineEvent.branchname && (
                                                <span className="detail-hero-sub">{selectedTimelineEvent.branchname}</span>
                                            )}
                                        </div>
                                        <div className="detail-hero-status">
                                            <span className={`tl-type-pill ${selectedTimelineEvent.type}`}>
                                                {selectedTimelineEvent.type}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="detail-grid">
                                        <div className="detail-item">
                                            <span className="detail-label">{t("dateandtime")}</span>
                                            <span className="detail-value">
                                                {selectedTimelineEvent.localDateTime || "—"}
                                            </span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">{t("status")}</span>
                                            <span className="detail-value">
                                                {selectedTimelineEvent.status ? (
                                                    <span className={`tl-status ${getStatusTone(selectedTimelineEvent.status)}`}>
                                                        {formatCustomer360TimelineStatus(selectedTimelineEvent, translations)}
                                                    </span>
                                                ) : (
                                                    "—"
                                                )}
                                            </span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">{t("Amount")}</span>
                                            <span className="detail-value">
                                                {formatCustomer360TimelineAmount(selectedTimelineEvent, formatMoney, translations)}
                                            </span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">{t("orderno")}</span>
                                            <span className="detail-value">
                                                {selectedTimelineEvent.meta?.orderno != null
                                                    ? `#${selectedTimelineEvent.meta.orderno}`
                                                    : "—"}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="detail-description-box">
                                        <span className="detail-label">{t("details")}</span>
                                        <p className="detail-description-text">
                                            {selectedTimelineEvent.meta?.reason ||
                                                selectedTimelineEvent.meta?.comment ||
                                                selectedTimelineEvent.meta?.specialnotes ||
                                                selectedTimelineEvent.subtitle ||
                                                t("noreasonspecified")}
                                        </p>
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        onClick={() => setSelectedTimelineEvent(null)}
                                    >
                                        {t("close")}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div
                        className="modal-backdrop fade show modal-backdrop-top"
                        onClick={() => setSelectedTimelineEvent(null)}
                    />
                </>
            )}
        </div>
    );

    const preferencesTabContent = (
        <div className="c360-preferences-grid">
            <div className="c360-subpanel">
                <div className="section-header-row">
                    <h6 className="section-title">{t("favouritedishes")}</h6>
                    <span className="section-meta">{t("top5")}</span>
                </div>
                {(preferences.favouriteItems || []).length > 0 ? (
                    <div className="tablediv">
                        <table>
                            <thead>
                                <tr>
                                    <th>{t("itemname")}</th>
                                    <th>{t("orders")}</th>
                                    <th>{t("Qty")}</th>
                                    <th>{t("totalspend")}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {preferences.favouriteItems.slice(0, 5).map((item, idx) => (
                                    <tr key={`${item.itemid || item.itemname}-${idx}`}>
                                        <td className="font-semibold">{item.itemname}</td>
                                        <td>{item.orderCount}</td>
                                        <td>{item.totalQty}</td>
                                        <td className="font-semibold text-primary-color">{formatMoney(item.totalSpent)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="c360-empty">{t("noitemordered")}</div>
                )}
            </div>

            <div className="c360-subpanel">
                <div className="section-header-row">
                    <h6 className="section-title">{t("channelbreakdown")}</h6>
                </div>
                {channelEntries.length > 0 ? (
                    <>
                        <div className="channel-bar">
                            {channelEntries.map((ch) => (
                                <div
                                    key={ch.name}
                                    className="channel-seg"
                                    style={{ width: `${ch.pct}%`, backgroundColor: ch.color }}
                                    title={`${ch.name}: ${ch.count} (${ch.pct}%)`}
                                />
                            ))}
                        </div>
                        <div className="channel-legend">
                            {channelEntries.map((ch) => (
                                <div className="channel-row" key={ch.name}>
                                    <span className="channel-label">
                                        <span className="dot" style={{ backgroundColor: ch.color }} />
                                        {ch.name}
                                    </span>
                                    <span className="channel-count">
                                        {ch.count} ({ch.pct}%)
                                    </span>
                                </div>
                            ))}
                        </div>
                    </>
                ) : (
                    <div className="c360-empty">{t("nodataavailable")}</div>
                )}
            </div>

            {selectedTimelineEvent && (
                <>
                    <div
                        className="modal fade show c360-timeline-detail-modal"
                        tabIndex="-1"
                        onClick={() => setSelectedTimelineEvent(null)}
                    >
                        <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
                            <div className="modal-content">
                                <div className="modal-header">
                                    <h5 className="modal-title">
                                        {t("details")} - {t("viewdetails")}
                                    </h5>
                                    <button
                                        type="button"
                                        className="btn-close closebtn"
                                        onClick={() => setSelectedTimelineEvent(null)}
                                        aria-label={t("close")}
                                    />
                                </div>
                                <div className="modal-body c360-timeline-detail-body">
                                    <div className="detail-hero-card">
                                        <div className="detail-hero-info">
                                            <h4 className="detail-hero-title">{selectedTimelineEvent.title}</h4>
                                            {selectedTimelineEvent.branchname && (
                                                <span className="detail-hero-sub">{selectedTimelineEvent.branchname}</span>
                                            )}
                                        </div>
                                        <div className="detail-hero-status">
                                            <span className={`tl-type-pill ${selectedTimelineEvent.type}`}>
                                                {selectedTimelineEvent.type}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="detail-grid">
                                        <div className="detail-item">
                                            <span className="detail-label">{t("dateandtime")}</span>
                                            <span className="detail-value">
                                                {selectedTimelineEvent.localDateTime || "—"}
                                            </span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">{t("status")}</span>
                                            <span className="detail-value">
                                                {selectedTimelineEvent.status ? (
                                                    <span className={`tl-status ${getStatusTone(selectedTimelineEvent.status)}`}>
                                                        {formatCustomer360TimelineStatus(selectedTimelineEvent, translations)}
                                                    </span>
                                                ) : (
                                                    "—"
                                                )}
                                            </span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">{t("Amount")}</span>
                                            <span className="detail-value">
                                                {formatCustomer360TimelineAmount(selectedTimelineEvent, formatMoney, translations)}
                                            </span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">{t("orderno")}</span>
                                            <span className="detail-value">
                                                {selectedTimelineEvent.meta?.orderno != null
                                                    ? `#${selectedTimelineEvent.meta.orderno}`
                                                    : "—"}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="detail-description-box">
                                        <span className="detail-label">{t("details")}</span>
                                        <p className="detail-description-text">
                                            {selectedTimelineEvent.meta?.reason ||
                                                selectedTimelineEvent.meta?.comment ||
                                                selectedTimelineEvent.meta?.specialnotes ||
                                                selectedTimelineEvent.subtitle ||
                                                t("noreasonspecified")}
                                        </p>
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        onClick={() => setSelectedTimelineEvent(null)}
                                    >
                                        {t("close")}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div
                        className="modal-backdrop fade show modal-backdrop-top"
                        onClick={() => setSelectedTimelineEvent(null)}
                    />
                </>
            )}
        </div>
    );

    const timelineTabContent = (
        <div className="c360-tab-section">
            <div className="timeline-tabs" role="tablist" aria-label={t("timelinefilters")}>
                {TIMELINE_TABS.map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={timelineType === tab.key}
                        className={`tl-tab ${timelineType === tab.key ? "active" : ""}`}
                        onClick={() => {
                            setTimelineType(tab.key);
                            setTimelinePage(1);
                        }}
                    >
                        {t(tab.labelKey)}
                    </button>
                ))}
            </div>

            {timelineItems.length === 0 ? (
                <div className="c360-empty">
                    {t("notimelineevents")}
                </div>
            ) : (
                <div className="tablediv">
                    <table className="c360-timeline-table">
                        <thead>
                            <tr>
                                <th>{t("dateandtime")}</th>
                                <th>{t("type")}</th>
                                <th className="tl-details-col">{t("details")}</th>
                                <th>{t("Amount")}</th>
                                <th>{t("status")}</th>
                                <th>{t("actions")}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {timelineItems.map((ev) => {
                                const orderMongoId = ev.type === "ORDER" ? ev.meta?.mongoId : null;
                                const resMongoId = ev.type === "RESERVATION" ? ev.meta?.mongoId : null;
                                const detailText =
                                    ev.meta?.reason ||
                                    ev.meta?.comment ||
                                    ev.meta?.specialnotes ||
                                    ev.subtitle ||
                                    "";

                                return (
                                    <tr key={ev.id}>
                                        <td>{ev.localDateTime || "-"}</td>
                                        <td>
                                            <span className={`tl-type-pill ${ev.type}`}>{ev.type}</span>
                                        </td>
                                        <td className="tl-details-cell">
                                            <div className="tl-title font-semibold">{ev.title}</div>
                                            {ev.subtitle && (
                                                <Tooltip title={ev.subtitle} arrow placement="top">
                                                    <div className="tl-sub tl-sub--clamped">{ev.subtitle}</div>
                                                </Tooltip>
                                            )}
                                        </td>
                                        <td className="font-semibold">
                                            {formatCustomer360TimelineAmount(ev, formatMoney, translations)}
                                        </td>
                                        <td>
                                            {ev.status ? (
                                                <span className={`tl-status ${getStatusTone(ev.status)}`}>
                                                    {formatCustomer360TimelineStatus(ev, translations)}
                                                </span>
                                            ) : (
                                                "-"
                                            )}
                                            {ev.type === "ORDER" && Number(ev.meta?.refundAmount) > 0 && ev.status !== "Refunded" && (
                                                <div className="tl-sub">
                                                    {t("refund")}: {formatMoney(ev.meta.refundAmount)}
                                                </div>
                                            )}
                                        </td>
                                        <td>
                                            {orderMongoId ? (
                                                <button
                                                    type="button"
                                                    className="tl-link-btn"
                                                    onClick={() => navigate(`/Home/OrderDetail/${orderMongoId}`)}
                                                >
                                                    {t("vieworder")}
                                                    <OpenInNewOutlinedIcon fontSize="inherit" />
                                                </button>
                                            ) : resMongoId ? (
                                                <button
                                                    type="button"
                                                    className="tl-link-btn"
                                                    onClick={() => navigate(`/Home/TableReservationDetails/${resMongoId}`)}
                                                >
                                                    {t("viewreservation")}
                                                    <OpenInNewOutlinedIcon fontSize="inherit" />
                                                </button>
                                            ) : detailText ? (
                                                <div className="action-buttons-cell">
                                                    <ViewButton
                                                        tooltipTitle={t("viewdetails")}
                                                        onClick={() => setSelectedTimelineEvent(ev)}
                                                    />
                                                </div>
                                            ) : (
                                                "-"
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            <Pagination
                currentPage={timelineMeta.currentPage}
                totalPages={timelineMeta.totalPages}
                onPageChange={(page) => setTimelinePage(page)}
                pageSizeOptions={[10, 15, 20, 50]}
                selectedPageSize={timelinePageSize}
                onPageSizeChange={(size) => {
                    setTimelinePageSize(size);
                    setTimelinePage(1);
                }}
                totalRecords={timelineMeta.totalRecords}
            />
        </div>
    );

    const crmNotesTabContent = (
        <div className="c360-crm-form-wrap">

            <div className="form-row">
                <div className="form-group">
                    <label htmlFor="c360-birthday">{t("birthday")}</label>
                    <DatePicker
                        id="c360-birthday"
                        selected={parseDateValue(birthday)}
                        onChange={(date) => handleDatePick(date, setBirthday)}
                        dateFormat="dd/MM/yyyy"
                        placeholderText="dd/mm/yyyy"
                        showMonthDropdown
                        showYearDropdown
                        dropdownMode="select"
                        popperPlacement="bottom-start"
                        isClearable={canEdit("customer") && Boolean(birthday)}
                        autoComplete="off"
                        disabled={!canEdit("customer")}
                    />
                </div>
                <div className="form-group">
                    <label htmlFor="c360-anniversary">{t("anniversary")}</label>
                    <DatePicker
                        id="c360-anniversary"
                        selected={parseDateValue(anniversary)}
                        onChange={(date) => handleDatePick(date, setAnniversary)}
                        dateFormat="dd/MM/yyyy"
                        placeholderText="dd/mm/yyyy"
                        showMonthDropdown
                        showYearDropdown
                        dropdownMode="select"
                        popperPlacement="bottom-start"
                        isClearable={canEdit("customer") && Boolean(anniversary)}
                        autoComplete="off"
                        disabled={!canEdit("customer")}
                    />
                </div>
            </div>

            <div className="form-row">
                <div className="form-group crm-form-group">
                    <label htmlFor="c360-tag-input">{t("tags")}</label>
                    {canEdit("customer") && (
                        <div className="chip-input-row">
                            <input
                                id="c360-tag-input"
                                type="text"
                                placeholder={t("addtagplaceholder")}
                                value={tagInput}
                                onChange={(e) => setTagInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        addUniqueChip(tagInput, tags, setTags, setTagInput);
                                    }
                                }}
                            />
                            <button
                                type="button"
                                onClick={() => addUniqueChip(tagInput, tags, setTags, setTagInput)}
                            >
                                + {t("add")}
                            </button>
                        </div>
                    )}
                    <div className="chips-list">
                        {tags.map((tag, idx) => (
                            <span className="crm-chip" key={`${tag}-${idx}`}>
                                {tag}
                                {canEdit("customer") && (
                                    <button
                                        type="button"
                                        aria-label={`Remove ${tag}`}
                                        onClick={() => removeChip(idx, tags, setTags)}
                                    >
                                        <CloseIcon fontSize="inherit" />
                                    </button>
                                )}
                            </span>
                        ))}
                    </div>
                    {canEdit("customer") && (
                        <div className="preset-pills">
                            {PRESET_TAGS.map((preset) => (
                                <button
                                    key={preset}
                                    type="button"
                                    className="preset-pill"
                                    onClick={() => addUniqueChip(preset, tags, setTags)}
                                >
                                    + {preset}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="form-group crm-form-group">
                    <label htmlFor="c360-dietary-input">
                        {t("dietarypreferences")}
                    </label>
                    {canEdit("customer") && (
                        <div className="chip-input-row">
                            <input
                                id="c360-dietary-input"
                                type="text"
                                placeholder={t("addallergyplaceholder")}
                                value={dietaryInput}
                                onChange={(e) => setDietaryInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        addUniqueChip(
                                            dietaryInput,
                                            dietaryPreferences,
                                            setDietaryPreferences,
                                            setDietaryInput
                                        );
                                    }
                                }}
                            />
                            <button
                                type="button"
                                onClick={() =>
                                    addUniqueChip(
                                        dietaryInput,
                                        dietaryPreferences,
                                        setDietaryPreferences,
                                        setDietaryInput
                                    )
                                }
                            >
                                + {t("add")}
                            </button>
                        </div>
                    )}
                    <div className="chips-list">
                        {dietaryPreferences.map((pref, idx) => (
                            <span className="crm-chip dietary" key={`${pref}-${idx}`}>
                                {pref}
                                {canEdit("customer") && (
                                    <button
                                        type="button"
                                        aria-label={`Remove ${pref}`}
                                        onClick={() =>
                                            removeChip(idx, dietaryPreferences, setDietaryPreferences)
                                        }
                                    >
                                        <CloseIcon fontSize="inherit" />
                                    </button>
                                )}
                            </span>
                        ))}
                    </div>
                    {canEdit("customer") && (
                        <div className="preset-pills">
                            {PRESET_DIETARY.map((preset) => (
                                <button
                                    key={preset}
                                    type="button"
                                    className="preset-pill"
                                    onClick={() =>
                                        addUniqueChip(preset, dietaryPreferences, setDietaryPreferences)
                                    }
                                >
                                    + {preset}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <div className="form-group crm-form-group full-width">
                <label htmlFor="c360-internal-notes">
                    {t("internalstaffnotes")}
                </label>
                <textarea
                    id="c360-internal-notes"
                    rows={4}
                    maxLength={2000}
                    disabled={!canEdit("customer")}
                    placeholder={t("crmnotesplaceholder")}
                    value={internalNotes}
                    onChange={(e) => setInternalNotes(e.target.value)}
                />
            </div>

            {canEdit("customer") && (
                <div className="crm-save-footer">
                    <button
                        type="button"
                        className="save-notes-btn"
                        disabled={savingNotes}
                        onClick={handleSaveNotes}
                    >
                        {savingNotes ? (
                            <CircularProgress size={16} color="inherit" />
                        ) : (
                            <SaveOutlinedIcon fontSize="small" />
                        )}
                        {savingNotes ? t("saving") : t("savenotes")}
                    </button>
                </div>
            )}
        </div>
    );

    const tabs = [
        { title: t("overview"), content: overviewTabContent },
        { title: t("preferencesanddishes"), content: preferencesTabContent },
        { title: `${t("timeline")} (${timelineMeta.totalRecords})`, content: timelineTabContent },
        { title: t("crmnotes"), content: crmNotesTabContent },
    ];

    return (
        <div className="Customer360-container">
            {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
            {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}

            <div className="customer360-page">
                <div className="customer360-topbar">
                    <div className="customer360-header__titles">
                        <h6 className="customer360-heading">
                            {profile?.fullname ? `${profile.fullname} - ` : ""}{t("customer360profile")}
                        </h6>
                    </div>

                    <div className="customer360-controls">
                        {canExport("customer") && profileData && (
                            <button
                                type="button"
                                className="export-pdf-btn"
                                disabled={exportingPdf}
                                onClick={handleExportPdf}
                            >
                                {exportingPdf ? (
                                    <CircularProgress size={16} color="inherit" />
                                ) : (
                                    <PictureAsPdfOutlinedIcon fontSize="small" />
                                )}
                                {exportingPdf ? t("exporting") : t("exportpdf")}
                            </button>
                        )}
                        <button
                            type="button"
                            className="customer360-back"
                            onClick={() => navigate(-1)}
                        >
                            <ArrowBackIcon className="customer360-back-icon" aria-hidden />
                            {t("back")}
                        </button>
                    </div>
                </div>

                {loading || branchLoading ? (
                    <Customer360Skeleton />
                ) : !profileData ? (
                    <div className="tabs-container">
                        <div className="tab-content">
                            <div className="tab-content-body">
                                <div className="c360-empty">{t("nocustomersfound")}</div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="tabs-container">
                        <div className="horizontal-tabs" role="tablist" aria-label={t("customer360profile")}>
                            {tabs.map((tab, index) => (
                                <button
                                    key={index}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === index}
                                    className={`tab-button ${activeTab === index ? "active" : ""}`}
                                    onClick={() => setActiveTab(index)}
                                >
                                    {tab.title}
                                </button>
                            ))}
                        </div>
                        <div className="tab-content">
                            <div className="tab-content-body">{tabs[activeTab].content}</div>
                        </div>
                    </div>
                )}
            </div>

            {selectedTimelineEvent && (
                <>
                    <div
                        className="modal fade show c360-timeline-detail-modal"
                        tabIndex="-1"
                        onClick={() => setSelectedTimelineEvent(null)}
                    >
                        <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
                            <div className="modal-content">
                                <div className="modal-header">
                                    <h5 className="modal-title">
                                        {t("details")} - {t("viewdetails")}
                                    </h5>
                                    <button
                                        type="button"
                                        className="btn-close closebtn"
                                        onClick={() => setSelectedTimelineEvent(null)}
                                        aria-label={t("close")}
                                    />
                                </div>
                                <div className="modal-body c360-timeline-detail-body">
                                    <div className="detail-hero-card">
                                        <div className="detail-hero-info">
                                            <h4 className="detail-hero-title">{selectedTimelineEvent.title}</h4>
                                            {selectedTimelineEvent.branchname && (
                                                <span className="detail-hero-sub">{selectedTimelineEvent.branchname}</span>
                                            )}
                                        </div>
                                        <div className="detail-hero-status">
                                            <span className={`tl-type-pill ${selectedTimelineEvent.type}`}>
                                                {selectedTimelineEvent.type}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="detail-grid">
                                        <div className="detail-item">
                                            <span className="detail-label">{t("dateandtime")}</span>
                                            <span className="detail-value">
                                                {selectedTimelineEvent.localDateTime || "—"}
                                            </span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">{t("status")}</span>
                                            <span className="detail-value">
                                                {selectedTimelineEvent.status ? (
                                                    <span className={`tl-status ${getStatusTone(selectedTimelineEvent.status)}`}>
                                                        {formatCustomer360TimelineStatus(selectedTimelineEvent, translations)}
                                                    </span>
                                                ) : (
                                                    "—"
                                                )}
                                            </span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">{t("Amount")}</span>
                                            <span className="detail-value">
                                                {formatCustomer360TimelineAmount(selectedTimelineEvent, formatMoney, translations)}
                                            </span>
                                        </div>
                                        <div className="detail-item">
                                            <span className="detail-label">{t("orderno")}</span>
                                            <span className="detail-value">
                                                {selectedTimelineEvent.meta?.orderno != null
                                                    ? `#${selectedTimelineEvent.meta.orderno}`
                                                    : "—"}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="detail-description-box">
                                        <span className="detail-label">{t("details")}</span>
                                        <p className="detail-description-text">
                                            {selectedTimelineEvent.meta?.reason ||
                                                selectedTimelineEvent.meta?.comment ||
                                                selectedTimelineEvent.meta?.specialnotes ||
                                                selectedTimelineEvent.subtitle ||
                                                t("noreasonspecified")}
                                        </p>
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        onClick={() => setSelectedTimelineEvent(null)}
                                    >
                                        {t("close")}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div
                        className="modal-backdrop fade show modal-backdrop-top"
                        onClick={() => setSelectedTimelineEvent(null)}
                    />
                </>
            )}
        </div>
    );
};

export default Customer360Profile;