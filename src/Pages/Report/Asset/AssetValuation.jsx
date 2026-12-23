import { useEffect, useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ExportButton from "../../Custom/ExportButton";
import SearchInput from "../../Custom/SearchInput";
import AlertMessage from "../../Custom/AlertMessage";
import WarningModal from "../../Custom/WarningModal";
import GetAssetValuationreport from "../../../Components/Report/Asset/GetAssetValuationreport";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import usePermissions from "../../../Hooks/usePermissions";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import { exportTableData } from "../../../utils/exportTableData";
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from "../../../utils/FormatCurrency";
import Dropdown from "../../../Components/Dropdown/Dropdown";
import "../../../Scss/Report/AssetReport/assetreport.scss";

const AssetValuation = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedBranch, setSelectedBranch, branches } = useBranchFiscal();
    const { logoutUser, ownerId, token } = useAuth();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);
    const [categoryFilter, setCategoryFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [allCategoriesList, setAllCategoriesList] = useState([]);

    useEffect(() => {
        const fetchCategories = async () => {
            if (!ownerId || !token) return;
            try {
                const res = await fetch(`${backendUrl}/Owner/Asset/GetAssetCategories_statustrue/${ownerId}`, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin"
                    }
                });
                const data = await res.json();
                if (res.ok) {
                    const list = Array.isArray(data) ? data : (data.categories || data.data || []);
                    const names = list.map(c => c.categoryname || c.name).filter(Boolean);
                    setAllCategoriesList(prev => Array.from(new Set([...prev, ...names])).sort());
                }
            } catch {
                // ignore
            }
        };
        fetchCategories();
    }, [ownerId, token, backendUrl]);

    const categoryOptions = useMemo(() => [
        { label: translations.allcategories, value: "all" },
        ...allCategoriesList.map(c => ({ label: c, value: c }))
    ], [allCategoriesList, translations]);

    const statusOptions = useMemo(() => [
        { label: translations.allstatuses, value: "all" },
        { label: translations.inuse, value: "in_use" },
        { label: translations.instorage, value: "in_storage" },
        { label: translations.undermaintenance, value: "under_maintenance" },
        { label: translations.intransit, value: "in_transit" },
        { label: translations.damaged, value: "damaged" },
        { label: translations.disposed, value: "disposed" }
    ], [translations]);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.assetvaluationreport) document.title = translations.assetvaluationreport + " | " + softwareName;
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

            if (location.state.selectedBranchId) {
                branchToSet = location.state.selectedBranchId;
                newState.selectedBranchId = undefined;
            }

            if (branchToSet !== undefined && setSelectedBranch) setSelectedBranch(branchToSet);
            if (branchToSet !== undefined) navigate(location.pathname, { replace: true, state: newState });
        }
    }, [location, navigate, setSelectedBranch]);

    const activeBranch = useMemo(() => {
        if (!Array.isArray(branches) || !selectedBranch) return null;
        return branches.find(b => String(b.branchid || b._id) === String(selectedBranch)) || null;
    }, [branches, selectedBranch]);

    const formatAmount = (val, row) => {
        const currencyContext = row ? {
            ...row,
            currencysymbol: row.originalcurrencysymbol || row.currencysymbol || row.currencySymbol || activeBranch?.currencysymbol || "",
            currencyposition: row.originalcurrencyposition || row.currencyposition || activeBranch?.currencyposition || "before",
            decimal: row.originaldecimal !== undefined ? row.originaldecimal : (row.decimal !== undefined ? row.decimal : (activeBranch?.decimal !== undefined ? activeBranch.decimal : 2)),
            thousandseparator: row.originalthousandseparator || row.thousandseparator || activeBranch?.thousandseparator || ",",
            decimalseparator: row.originaldecimalseparator || row.decimalseparator || activeBranch?.decimalseparator || "."
        } : (activeBranch || (Array.isArray(branches) && branches[0]) || {});
        if (!row) {
            return formatCurrencyFromDetails(val ?? 0, currencyContext, { requireDetails: false });
        }
        return formatCurrencyFromDetails(val, currencyContext, reportTableCurrencyOptions);
    };

    const handleExport = async (format) => {
        if (!selectedBranch) {
            setWarningMessage(translations.branchselect);
            setShowWarning(true);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const params = new URLSearchParams();
            params.append("all", "true");
            if (categoryFilter && categoryFilter !== "all") params.append("category", categoryFilter);
            if (statusFilter && statusFilter !== "all") params.append("status", statusFilter);

            const url = `${backendUrl}/Owner/Report/GetAssetValuationReport/${ownerId}/${selectedBranch}${params.toString() ? `?${params.toString()}` : ""}`;
            const res = await fetch(url, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }

            const rows = Array.isArray(data.rows) ? data.rows : (Array.isArray(data.assets) ? data.assets : (Array.isArray(data) ? data : []));
            const filtered = rows.filter(row => {
                const name = String(row.assetname || "").toLowerCase();
                const id = String(row.assetid || "").toLowerCase();
                const cat = String(row.categoryname || (typeof row.category === 'object' ? row.category?.categoryname : row.category) || "").toLowerCase();
                const branch = String(row.branchname || (typeof row.branch === 'object' ? row.branch?.branchname : row.branch) || "").toLowerCase();
                const serial = String(row.serialnumber || "").toLowerCase();
                const s = String(searchValue || "").toLowerCase();

                const matchesSearch = !s || name.includes(s) || id.includes(s) || cat.includes(s) || branch.includes(s) || serial.includes(s);
                if (!matchesSearch) return false;

                if (statusFilter && statusFilter !== "all" && row.status !== statusFilter) return false;

                return true;
            });

            exportTableData({
                format,
                title: translations.assetvaluationreport,
                headers: [
                    translations.asset,
                    translations.assetcode,
                    translations.serialnumber,
                    translations.category,
                    translations.location,
                    translations.purchasecost,
                    translations.purchasedate,
                    translations.status
                ],
                rows: filtered.map(r => [
                    r.assetname || "-",
                    r.assetcode || r.assetid || "-",
                    r.serialnumber || "-",
                    r.category || r.categoryname || (typeof r.category === 'object' ? r.category?.categoryname : "") || "-",
                    r.location || "-",
                    formatAmount(r.purchasecost, r),
                    r.purchasedate ? new Date(r.purchasedate).toLocaleDateString() : (r.purchasedate || "-"),
                    r.status || "-"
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
        <div className="AssetValuationReport-container">
            <div className="assetreport-container">
                <h6 className="assetreport-headingname">
                    {translations.assetvaluationreport}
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
                                        options={categoryOptions}
                                        selectedValue={categoryFilter}
                                        onValueChange={(val) => setCategoryFilter(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allcategories}
                                        showSearch={allCategoriesList.length > 5}
                                    />
                                </div>

                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={statusOptions}
                                        selectedValue={statusFilter}
                                        onValueChange={(val) => setStatusFilter(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allstatuses}
                                        showSearch={false}
                                    />
                                </div>
                            </div>
                        </div>

                        {(canExport('assetValuationReport')) && (
                            <ExportButton
                                onExport={handleExport}
                                disabled={exportLoading}
                            />
                        )}
                    </div>

                    <GetAssetValuationreport
                        searchValue={searchValue}
                        selectedBranch={selectedBranch}
                        categoryFilter={categoryFilter}
                        statusFilter={statusFilter}
                    />
                </div>
            </div>
        </div>
    );
};

export default AssetValuation;