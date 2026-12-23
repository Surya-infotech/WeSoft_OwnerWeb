import { useEffect, useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ExportButton from "../../Custom/ExportButton";
import SearchInput from "../../Custom/SearchInput";
import Dropdown from "../../../Components/Dropdown/Dropdown";
import AlertMessage from "../../Custom/AlertMessage";
import WarningModal from "../../Custom/WarningModal";
import GetAssetMaintenancereport from "../../../Components/Report/Asset/GetAssetMaintenancereport";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import usePermissions from "../../../Hooks/usePermissions";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import { exportTableData } from "../../../utils/exportTableData";
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from "../../../utils/FormatCurrency";
import "../../../Scss/Report/AssetReport/assetreport.scss";

const AssetMaintenanceReport = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear, branches } = useBranchFiscal();
    const { logoutUser, ownerId, token } = useAuth();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);
    const [serviceTypeFilter, setServiceTypeFilter] = useState("all");

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.assetmaintenancereport) document.title = translations.assetmaintenancereport + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true, state: { ...location.state, message: undefined } });
        }
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true, state: { ...location.state, warning: undefined } });
        }

        if (location.state) {
            let newState = { ...location.state };
            let branchToSet = undefined;
            let fiscalYearToSet = undefined;

            if (location.state.selectedBranchId) {
                branchToSet = location.state.selectedBranchId;
                newState.selectedBranchId = undefined;
            }
            if (location.state.selectedFiscalYearId) {
                fiscalYearToSet = location.state.selectedFiscalYearId;
                newState.selectedFiscalYearId = undefined;
            }

            if (branchToSet !== undefined && setSelectedBranch) setSelectedBranch(branchToSet);
            if (fiscalYearToSet !== undefined && setSelectedFiscalYear) setSelectedFiscalYear(fiscalYearToSet);
            if (branchToSet !== undefined || fiscalYearToSet !== undefined) navigate(location.pathname, { replace: true, state: newState });
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);

    const activeBranch = useMemo(() => {
        if (!Array.isArray(branches) || !selectedBranch) return null;
        return branches.find(b => String(b.branchid || b._id) === String(selectedBranch)) || null;
    }, [branches, selectedBranch]);

    const serviceTypeOptions = useMemo(() => [
        { label: translations.allservicetypes, value: "all" },
        { label: translations.preventive, value: "preventive" },
        { label: translations.repair, value: "repair" },
        { label: translations.inspection, value: "inspection" },
        { label: translations.upgrade, value: "upgrade" }
    ], [translations]);

    const formatAmount = (val, row) => {
        const currencyContext = (row && (row.currencysymbol || row.currencySymbol))
            ? row
            : (activeBranch || (Array.isArray(branches) && branches[0]) || row || {});
        if (!row) {
            return formatCurrencyFromDetails(val ?? 0, currencyContext, { requireDetails: false });
        }
        return formatCurrencyFromDetails(val, currencyContext, reportTableCurrencyOptions);
    };

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            setShowWarning(true);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const params = new URLSearchParams();
            params.append("all", "true");
            if (serviceTypeFilter && serviceTypeFilter !== "all") params.append("serviceType", serviceTypeFilter);

            const url = `${backendUrl}/Owner/Report/GetAssetMaintenanceReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}${params.toString() ? `?${params.toString()}` : ""}`;
            const res = await fetch(url, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }

            const rows = Array.isArray(data.rows) ? data.rows : (Array.isArray(data.logs) ? data.logs : (Array.isArray(data) ? data : []));
            const filtered = rows.filter(row => {
                const name = String(row.assetname || "").toLowerCase();
                const id = String(row.assetid || "").toLowerCase();
                const branch = String(row.branchname || "").toLowerCase();
                const provider = String(row.vendorname || row.technicianname || "").toLowerCase();
                const stype = String(row.servicetype || "").toLowerCase();
                const notes = String(row.description || row.notes || "").toLowerCase();
                const s = String(searchValue || "").toLowerCase();

                const matchesSearch = !s || name.includes(s) || id.includes(s) || branch.includes(s) || provider.includes(s) || stype.includes(s) || notes.includes(s);
                if (!matchesSearch) return false;

                if (serviceTypeFilter && serviceTypeFilter !== "all" && row.servicetype !== serviceTypeFilter) return false;

                return true;
            });

            const getServiceTypeLabel = (type) => {
                const map = {
                    preventive: translations.preventive,
                    repair: translations.repair,
                    inspection: translations.inspection,
                    upgrade: translations.upgrade
                };
                return map[type] || type || "-";
            };

            const statusTranslations = {
                in_use: translations.inuse,
                in_storage: translations.instorage,
                under_maintenance: translations.undermaintenance,
                in_transit: translations.intransit,
                damaged: translations.damaged,
                disposed: translations.disposed
            };

            exportTableData({
                format,
                title: translations.assetmaintenancereport,
                headers: [
                    translations.asset,
                    translations.servicetype,
                    translations.servicedate,
                    translations.vendor,
                    translations.servicecost,
                    translations.nextduedate,
                    translations.statusafterservice
                ],
                rows: filtered.map(r => [
                    r.assetname || "-",
                    getServiceTypeLabel(r.servicetype),
                    r.servicedate || "-",
                    r.vendorname || r.technicianname || "-",
                    formatAmount(r.servicecost, r),
                    r.nextduedate || "-",
                    statusTranslations[r.statusafterservice] || r.statusafterservice || "-"
                ])
            });
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="AssetMaintenanceReport-container">
            <div className="assetreport-container">
                <h6 className="assetreport-headingname">
                    {translations.assetmaintenancereport}
                </h6>
                <div className="assetreport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

                    <div className="assetreport-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />

                            <div className="report-filter-bar">
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={serviceTypeOptions}
                                        selectedValue={serviceTypeFilter}
                                        onValueChange={(val) => setServiceTypeFilter(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allservicetypes}
                                        showSearch={false}
                                    />
                                </div>
                            </div>
                        </div>

                        {(canExport('assetMaintenanceReport')) && (
                            <ExportButton
                                onExport={handleExport}
                                disabled={exportLoading}
                            />
                        )}
                    </div>

                    <GetAssetMaintenancereport
                        searchValue={searchValue}
                        selectedBranch={selectedBranch}
                        selectedFiscalYear={selectedFiscalYear}
                        serviceTypeFilter={serviceTypeFilter}
                    />
                </div>
            </div>
        </div>
    );
};

export default AssetMaintenanceReport;
