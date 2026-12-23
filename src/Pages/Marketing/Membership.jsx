import { ArrowDownward, ArrowUpward, UnfoldMore } from "@mui/icons-material";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CardMembershipIcon from "@mui/icons-material/CardMembership";
import GroupsIcon from "@mui/icons-material/Groups";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import WorkspacePremiumIcon from "@mui/icons-material/WorkspacePremium";
import { IconButton, Tooltip } from "@mui/material";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Dropdown from "../../Components/Dropdown/Dropdown";
import PayByQrLinkModal from "../../Components/Home/Order/PayByQrLinkModal";
import MemberDetailModal from "../../Components/Marketing/Membership/MemberDetailModal";
import MembershipPlanDetailModal from "../../Components/Marketing/Membership/MembershipPlanDetailModal";
import MembershipPlanIcon from "../../Components/Marketing/Membership/MembershipPlanIcon";
import AlertMessage from "../Custom/AlertMessage";
import CustomSwitch from "../Custom/CustomSwitch";
import DeleteButton from "../Custom/DeleteButton";
import DeleteModal from "../Custom/DeleteModal";
import EditButton from "../Custom/EditButton";
import ExportButton from "../Custom/ExportButton";
import Pagination from "../Custom/Pagination";
import SearchInput from "../Custom/SearchInput";
import TableSkeleton from "../Custom/TableSkeleton";
import ViewButton from "../Custom/ViewButton";
import WarningModal from "../Custom/WarningModal";
import { useLanguage } from "../../Context/useLanguage";
import useDebounce from "../../Hooks/useDebounce";
import usePermissions from "../../Hooks/usePermissions";
import useSubscriptionModules from "../../Hooks/useSubscriptionModules";
import { useAuth } from "../../Middleware/Auth";
import CheckToken from "../../utils/CheckToken";
import HandleUnauthorized from "../../utils/HandleUnauthorized";
import { exportTableData } from "../../utils/exportTableData";
import { formatPlanMoney } from "../../utils/membershipFormUtils";
import "../../Scss/Marketing/Membership/membership.scss";
import "../../Scss/Marketing/Membership/getmembership.scss";

const formatQuotaLimit = (limitVal) => {
    if (limitVal && typeof limitVal === "object") {
        return limitVal.limited && limitVal.limit != null ? limitVal.limit : "∞";
    }
    return limitVal != null && limitVal !== "" ? limitVal : "∞";
};

const Membership = () => {
    const { translations } = useLanguage();
    const { token, ownerId, logoutUser } = useAuth();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME || "SavoryOps";
    const { hasMembershipAccess, loading: moduleLoading } = useSubscriptionModules();

    useEffect(() => {
        const title = translations.membership ;
        if (title) document.title = `${title} | ${softwareName}`;
    }, [translations.membership, softwareName]);
    const { canAdd, canEdit, canDelete, canExport } = usePermissions();
    const navigate = useNavigate();
    const location = useLocation();

    const [activeTab, setActiveTab] = useState("plans");
    const [loading, setLoading] = useState(true);
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");

    const [plans, setPlans] = useState([]);
    const [members, setMembers] = useState([]);
    const [kpis, setKpis] = useState({});
    const [planLimits, setPlanLimits] = useState(null);
    const [dependencies, setDependencies] = useState({
        businesses: [],
        branches: [],
        taxes: [],
        items: [],
        gatewaySummaries: [],
    });

    const [businessFilter, setBusinessFilter] = useState("all");
    const [searchTerm, setSearchTerm] = useState("");
    const debouncedSearch = useDebounce(searchTerm, 300);

    const [sortColumn, setSortColumn] = useState("createdAt");
    const [sortDirection, setSortDirection] = useState("desc");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const [viewPlan, setViewPlan] = useState(null);
    const [detailMemberId, setDetailMemberId] = useState(null);
    const [qrPayContext, setQrPayContext] = useState(null);

    useEffect(() => {
        if (location.state?.message) {
            setAlertMessage(location.state.message);
            window.history.replaceState({}, document.title);
        }
    }, [location.state]);

    useEffect(() => {
        setCurrentPage(1);
    }, [activeTab, debouncedSearch, businessFilter]);

    const loadAllData = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate) || !ownerId || !backendUrl) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const headers = {
                Authorization: `Bearer ${token}`,
                "x-user": "admin",
            };
            const [depRes, plansRes, membersRes] = await Promise.all([
                fetch(`${backendUrl}/Owner/Marketing/GetMembershipFormDependencies/${ownerId}`, { headers }),
                fetch(`${backendUrl}/Owner/Marketing/GetMembershipPlans/${ownerId}`, { headers }),
                fetch(`${backendUrl}/Owner/Marketing/GetMembers/${ownerId}`, { headers }),
            ]);

            const [depData, plansData, membersData] = await Promise.all([
                depRes.json().catch(() => ({})),
                plansRes.json().catch(() => ({})),
                membersRes.json().catch(() => ({})),
            ]);

            if (HandleUnauthorized(plansData, logoutUser, navigate)) return;
            if (!plansRes.ok) {
                setWarningMessage(plansData.message || translations.servererror);
                return;
            }

            if (depRes.ok) setDependencies(depData);
            setPlans(plansData.plans || []);
            setPlanLimits(plansData.planLimits || depData.planLimits || null);
            if (membersRes.ok) {
                setMembers(membersData.members || []);
                setKpis(membersData.kpis || {});
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setLoading(false);
        }
    }, [token, ownerId, backendUrl, logoutUser, navigate, translations.servererror]);

    useEffect(() => {
        if (!moduleLoading && hasMembershipAccess) {
            loadAllData();
        } else if (!moduleLoading && !hasMembershipAccess) {
            setLoading(false);
        }
    }, [moduleLoading, hasMembershipAccess, loadAllData]);

    const handleSort = (column) => {
        if (sortColumn === column) {
            setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
        } else {
            setSortColumn(column);
            setSortDirection("asc");
        }
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const filteredPlans = useMemo(() => {
        const q = debouncedSearch.trim().toLowerCase();
        const rows = plans.filter((p) => {
            if (businessFilter !== "all" && String(p.businessid) !== String(businessFilter)) return false;
            if (q && !`${p.planname} ${p.tagline} ${p.businessname} ${p.badgeText}`.toLowerCase().includes(q)) return false;
            return true;
        });
        rows.sort((a, b) => {
            let valA = a[sortColumn];
            let valB = b[sortColumn];
            if (sortColumn === "status") {
                valA = a.status ? 1 : 0;
                valB = b.status ? 1 : 0;
            } else if (sortColumn === "price" || sortColumn === "activeMemberCount") {
                valA = Number(valA || 0);
                valB = Number(valB || 0);
            } else {
                valA = String(valA || "").toLowerCase();
                valB = String(valB || "").toLowerCase();
            }
            if (valA < valB) return sortDirection === "asc" ? -1 : 1;
            if (valA > valB) return sortDirection === "asc" ? 1 : -1;
            return 0;
        });
        return rows;
    }, [plans, businessFilter, debouncedSearch, sortColumn, sortDirection]);

    const filteredMembers = useMemo(() => {
        const q = debouncedSearch.trim().toLowerCase();
        const rows = members.filter((m) => {
            if (businessFilter !== "all" && String(m.businessid) !== String(businessFilter)) return false;
            const planLabel = m.planname || m.planSnapshot?.planname || "";
            if (q && !`${m.customername} ${m.customerphone} ${m.memberCode} ${planLabel}`.toLowerCase().includes(q)) return false;
            return true;
        });
        rows.sort((a, b) => {
            const valA = String(sortColumn === "planname" ? (a.planname || a.planSnapshot?.planname) : a[sortColumn] || "").toLowerCase();
            const valB = String(sortColumn === "planname" ? (b.planname || b.planSnapshot?.planname) : b[sortColumn] || "").toLowerCase();
            if (valA < valB) return sortDirection === "asc" ? -1 : 1;
            if (valA > valB) return sortDirection === "asc" ? 1 : -1;
            return 0;
        });
        return rows;
    }, [members, businessFilter, debouncedSearch, sortColumn, sortDirection]);

    const activeDataset = activeTab === "plans" ? filteredPlans : filteredMembers;
    const totalRecords = activeDataset.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
    const visibleRows = activeDataset.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    const handleTogglePlan = async (plan) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const res = await fetch(
                `${backendUrl}/Owner/Marketing/ToggleMembershipPlanStatus/${ownerId}/${plan._id}`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                    body: JSON.stringify({ status: !plan.status }),
                }
            );
            const data = await res.json().catch(() => ({}));
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (!res.ok) {
                setWarningMessage(data.message || translations.servererror);
                return;
            }
            setAlertMessage(data.message);
            loadAllData();
        } catch {
            setWarningMessage(translations.servererror);
        }
    };

    const handleDeletePlan = async () => {
        if (!deleteTarget || !CheckToken(token, logoutUser, navigate)) return;
        setDeleting(true);
        try {
            const res = await fetch(
                `${backendUrl}/Owner/Marketing/DeleteMembershipPlan/${ownerId}/${deleteTarget._id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "x-user": "admin",
                    },
                }
            );
            const data = await res.json().catch(() => ({}));
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (!res.ok) {
                setWarningMessage(data.message || translations.servererror);
            } else {
                setAlertMessage(data.message);
                setDeleteTarget(null);
                loadAllData();
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setDeleting(false);
        }
    };

    const handleExport = (format) => {
        if (activeTab === "plans") {
            exportTableData({
                format,
                title: translations.membershipplans,
                filename: "membership_plans",
                headers: [
                    translations.planname ,
                    translations.Business,
                    translations.plantype ,
                    translations.Price ,
                    translations.activemembers ,
                    translations.status ,
                ],
                rows: filteredPlans.map((r) => [
                    r.planname || "",
                    r.businessname || "",
                    r.planType || "",
                    r.planType === "paid"
                        ? formatPlanMoney(r.price || 0, r, dependencies.branches, displayCurrency)
                        : translations.free ,
                    r.activeMemberCount || 0,
                    r.status ? translations.active : translations.inactive,
                ]),
            });
            return;
        }
        exportTableData({
            format,
            title: translations.memberdirectory,
            filename: "membership_directory",
            headers: [
                translations.membercode ,
                translations.customername ,
                translations.phonenumber ,
                translations.membershipplan ,
                translations.status ,
                translations.expirydate ,
            ],
            rows: filteredMembers.map((r) => [
                r.memberCode || "",
                r.customername || "",
                r.customerphone || "",
                r.planname || r.planSnapshot?.planname || "",
                r.status || "",
                r.endDate ? (r.endDateFormatted || r.endDate) : (translations.lifetime ),
            ]),
        });
    };

    const displayCurrency = dependencies.gatewaySummaries?.[0]?.currencysymbol || "$";

    const businessDropdownOptions = useMemo(
        () => [
            { businessid: "all", businessname: translations.allbusinesses  },
            ...(dependencies.businesses || []),
        ],
        [dependencies.businesses, translations.allbusinesses]
    );

    const openPayQrForMember = (member, preGeneratedSession = null, formattedAmtOverride = "") => {
        if (!member) return;
        const plan = plans.find((p) => Number(p.planid) === Number(member.planid));
        const amt =
            formattedAmtOverride ||
            formatPlanMoney(
                plan?.price || member.price || member.planSnapshot?.price || 0,
                plan || member.planSnapshot || member,
                dependencies.branches,
                displayCurrency
            );
        setQrPayContext({
            membershipId: member.membershipid,
            memberCode: member.memberCode,
            planId: member.planid,
            branchId: member.branchid || null,
            formattedAmount: amt,
            initialProvider: preGeneratedSession?.provider || member.gatewayProvider || "auto",
            preGeneratedLinkData: preGeneratedSession || null,
        });
    };

    return (
        <div className="Membership-container">
            <div className="membership-container">
                <h6 className="membership-headingname">{translations.membership }</h6>
                <div className="membership-form-container">
                    {alertMessage ? <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} /> : null}
                    {warningMessage ? <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} /> : null}

                    {!moduleLoading && !hasMembershipAccess ? (
                        <div className="membership-locked-card">
                            <div className="locked-icon-circle">
                                <WorkspacePremiumIcon />
                            </div>
                            <h4>{translations.premiumfeature}</h4>
                            <p>
                                {translations.membershipmodulelockeddesc }
                            </p>
                            <button
                                type="button"
                                className="upgrade-plan-btn"
                                onClick={() => navigate("/System/PlanList")}
                            >
                                {translations.upgradeplan}
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="membership-header">
                                <div className="search-filter-wrapper">
                                    <SearchInput
                                        placeholder={translations.searchPlaceholder }
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                    <div className="report-filter-bar">
                                        <div className="filter-dropdown-wrapper">
                                            <Dropdown
                                                options={businessDropdownOptions}
                                                selectedValue={businessFilter}
                                                onValueChange={(val) => setBusinessFilter(val || "all")}
                                                labelKey="businessname"
                                                valueKey="businessid"
                                                placeholder={translations.allbusinesses || translations.selectbusiness}
                                                showSearch={(dependencies.businesses || []).length > 5}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="membership-header-actions">
                                    {canAdd("membership") ? (
                                        <button
                                            type="button"
                                            className="add-new-btn"
                                            onClick={() => navigate("/Marketing/AddMembershipPlan")}
                                        >
                                            {translations.addNew}
                                        </button>
                                    ) : null}
                                    {canExport("membership") ? <ExportButton onExport={handleExport} /> : null}
                                </div>
                            </div>

                            <div className="kpi-summary-cards">
                                <div className="kpi-card success">
                                    <div className="kpi-info">
                                        <span className="kpi-title">{translations.activemembers }</span>
                                        <span className="kpi-value">{kpis.totalActive || 0}</span>
                                    </div>
                                    <div className="kpi-icon-box">
                                        <CardMembershipIcon />
                                    </div>
                                </div>
                                <div className="kpi-card warning">
                                    <div className="kpi-info">
                                        <span className="kpi-title">{translations.expiringsoon }</span>
                                        <span className="kpi-value">{kpis.expiringSoon || 0}</span>
                                    </div>
                                    <div className="kpi-icon-box">
                                        <AccessTimeIcon />
                                    </div>
                                </div>
                                <div className="kpi-card info">
                                    <div className="kpi-info">
                                        <span className="kpi-title">{translations.totalmemberorders }</span>
                                        <span className="kpi-value">{kpis.totalOrders || 0}</span>
                                    </div>
                                    <div className="kpi-icon-box">
                                        <ReceiptLongIcon />
                                    </div>
                                </div>
                                <div className="kpi-card positive">
                                    <div className="kpi-info">
                                        <span className="kpi-title">{translations.totalenrolledmembers }</span>
                                        <span className="kpi-value">{kpis.totalMembers || 0}</span>
                                    </div>
                                    <div className="kpi-icon-box">
                                        <GroupsIcon />
                                    </div>
                                </div>
                            </div>

                            <div className="membership-tabs-strip">
                                <div className="tab-pills">
                                    <button
                                        type="button"
                                        className={`tab-pill-btn ${activeTab === "plans" ? "active" : ""}`}
                                        onClick={() => {
                                            setActiveTab("plans");
                                            setSortColumn("createdAt");
                                        }}
                                    >
                                        {translations.membershipplans } ({plans.length})
                                    </button>
                                    <button
                                        type="button"
                                        className={`tab-pill-btn ${activeTab === "members" ? "active" : ""}`}
                                        onClick={() => {
                                            setActiveTab("members");
                                            setSortColumn("membershipid");
                                        }}
                                    >
                                        {translations.memberdirectory } ({members.length})
                                    </button>
                                </div>

                                {planLimits ? (
                                    <div className="quota-chips">
                                        <span className="quota-chip">
                                            {translations.membershiptiers }:{" "}
                                            {planLimits.membershipTiers?.used ?? 0} /{" "}
                                            {formatQuotaLimit(planLimits.membershipTiers?.limit)}
                                        </span>
                                        <span className="quota-chip">
                                            {translations.activemembers }:{" "}
                                            {planLimits.memberships?.used ?? 0} /{" "}
                                            {formatQuotaLimit(planLimits.memberships?.limit)}
                                        </span>
                                    </div>
                                ) : null}
                            </div>

                            <div className="tablediv">
                                {loading || moduleLoading ? (
                                    <TableSkeleton columns={7} rows={8} />
                                ) : activeTab === "plans" ? (
                                    <table className="membershiptable">
                                        <thead>
                                            <tr>
                                                <th onClick={() => handleSort("planname")}>
                                                    {translations.planname } {renderSortIcon("planname")}
                                                </th>
                                                <th onClick={() => handleSort("businessname")}>
                                                    {translations.businessname || translations.Business} {renderSortIcon("businessname")}
                                                </th>
                                                <th onClick={() => handleSort("planType")}>
                                                    {translations.plantype } {renderSortIcon("planType")}
                                                </th>
                                                <th onClick={() => handleSort("price")}>
                                                    {translations.Price } {renderSortIcon("price")}
                                                </th>
                                                <th onClick={() => handleSort("activeMemberCount")}>
                                                    {translations.activemembers } {renderSortIcon("activeMemberCount")}
                                                </th>
                                                <th onClick={() => handleSort("status")}>
                                                    {translations.status } {renderSortIcon("status")}
                                                </th>
                                                <th>{translations.action || translations.Action}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {visibleRows.length > 0 ? (
                                                visibleRows.map((plan) => {
                                                    return (
                                                    <tr key={plan._id}>
                                                        <td>
                                                            <div className="d-inline-flex align-items-center gap-2">
                                                                <span
                                                                    className="plan-badge-pill"
                                                                    style={{ backgroundColor: plan.badgeColor || "#0d9488" }}
                                                                >
                                                                    <MembershipPlanIcon icon={plan.icon} fontSize="inherit" />
                                                                    {plan.badgeText || "VIP"}
                                                                </span>
                                                                <span>{plan.planname}</span>
                                                            </div>
                                                        </td>
                                                        <td>{plan.businessname || "-"}</td>
                                                        <td>
                                                            {plan.planType === "paid"
                                                                ? translations.paidplan 
                                                                : plan.planType === "tier_spend"
                                                                    ? `${formatPlanMoney(plan.minSpend || 0, plan, dependencies.branches, displayCurrency)}+ Spend`
                                                                    : `${plan.minOrders || 0}+ Visits`}
                                                        </td>
                                                        <td>
                                                            {plan.planType === "paid"
                                                                ? formatPlanMoney(plan.price || 0, plan, dependencies.branches, displayCurrency)
                                                                : translations.free }
                                                        </td>
                                                        <td>{plan.activeMemberCount || 0}</td>
                                                        <td>
                                                            <CustomSwitch
                                                                checked={Boolean(plan.status)}
                                                                onChange={() => handleTogglePlan(plan)}
                                                                disabled={!canEdit("membership")}
                                                            />
                                                        </td>
                                                        <td>
                                                            <ViewButton onClick={() => setViewPlan(plan)} />
                                                            {canEdit("membership") ? (
                                                                <EditButton onClick={() => navigate(`/Marketing/EditMembershipPlan/${plan._id}`)} />
                                                            ) : null}
                                                            {canDelete("membership") ? (
                                                                <DeleteButton onClick={() => setDeleteTarget(plan)} />
                                                            ) : null}
                                                        </td>
                                                    </tr>
                                                    );
                                                })
                                            ) : (
                                                <tr>
                                                    <td colSpan="7">{translations.nomembershipplans || translations.nodatafound}</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                ) : (
                                    <table className="membershiptable">
                                        <thead>
                                            <tr>
                                                <th onClick={() => handleSort("memberCode")}>
                                                    {translations.membercode } {renderSortIcon("memberCode")}
                                                </th>
                                                <th onClick={() => handleSort("customername")}>
                                                    {translations.customername } {renderSortIcon("customername")}
                                                </th>
                                                <th onClick={() => handleSort("businessname")}>
                                                    {translations.businessname || translations.Business} {renderSortIcon("businessname")}
                                                </th>
                                                <th onClick={() => handleSort("planname")}>
                                                    {translations.membershipplan } {renderSortIcon("planname")}
                                                </th>
                                                <th onClick={() => handleSort("endDate")}>
                                                    {translations.expirydate } {renderSortIcon("endDate")}
                                                </th>
                                                <th onClick={() => handleSort("status")}>
                                                    {translations.status } {renderSortIcon("status")}
                                                </th>
                                                <th>{translations.action || translations.Action}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {visibleRows.length > 0 ? (
                                                visibleRows.map((m) => (
                                                    <tr key={m._id}>
                                                        <td>
                                                            <span className="member-code-pill">{m.memberCode}</span>
                                                        </td>
                                                        <td>{m.customername || "-"}</td>
                                                        <td>{m.businessname || "-"}</td>
                                                        <td>{m.planname || m.planSnapshot?.planname || "-"}</td>
                                                        <td>{m.endDate ? (m.endDateFormatted || m.endDate) : translations.lifetime }</td>
                                                        <td>
                                                            <span className={`member-status-pill status-${m.status}`}>
                                                                {String(m.status || "").replace(/_/g, " ")}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <ViewButton onClick={() => setDetailMemberId(m._id)} />
                                                            {canEdit("membership") ? (
                                                                <Tooltip title={translations.paybyqrlink } arrow>
                                                                    <IconButton
                                                                        size="small"
                                                                        className="edit-icon"
                                                                        onClick={() => openPayQrForMember(m)}
                                                                    >
                                                                        <QrCode2Icon fontSize="small" />
                                                                    </IconButton>
                                                                </Tooltip>
                                                            ) : null}
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan="7">{translations.norecordsfound || translations.nodatafound}</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                )}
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
                </div>
            </div>

            {deleteTarget ? (
                <DeleteModal
                    open={Boolean(deleteTarget)}
                    onClose={() => !deleting && setDeleteTarget(null)}
                    onDelete={handleDeletePlan}
                    name={deleteTarget?.planname || ""}
                    message={translations.membershipplan || translations.membership}
                    headingname={translations.deletemembershipplan }
                    isLoading={deleting}
                />
            ) : null}

            <MembershipPlanDetailModal
                open={Boolean(viewPlan)}
                onClose={() => setViewPlan(null)}
                plan={viewPlan}
                branches={dependencies.branches}
                taxes={dependencies.taxes}
                defaultCurrency={displayCurrency}
            />

            <MemberDetailModal
                open={Boolean(detailMemberId)}
                onClose={() => setDetailMemberId(null)}
                memberId={detailMemberId}
                ownerId={ownerId}
                token={token}
                backendUrl={backendUrl}
                branches={dependencies.branches}
                currencySymbol={displayCurrency}
                canEditMember={canEdit("membership")}
                onOpenPayQr={(memberObj) => {
                    setDetailMemberId(null);
                    openPayQrForMember(memberObj);
                }}
            />

            <PayByQrLinkModal
                open={Boolean(qrPayContext)}
                onClose={() => setQrPayContext(null)}
                ownerId={ownerId}
                mode="membership"
                membershipId={qrPayContext?.membershipId}
                memberCode={qrPayContext?.memberCode}
                planId={qrPayContext?.planId}
                branchId={qrPayContext?.branchId}
                formattedAmount={qrPayContext?.formattedAmount || ""}
                initialProvider={qrPayContext?.initialProvider || "auto"}
                preGeneratedLinkData={qrPayContext?.preGeneratedLinkData || null}
                token={token}
                backendUrl={backendUrl}
                onPaymentSuccess={() => {
                    setAlertMessage(translations.membershipactivated );
                    loadAllData();
                }}
            />
        </div>
    );
};

export default Membership;