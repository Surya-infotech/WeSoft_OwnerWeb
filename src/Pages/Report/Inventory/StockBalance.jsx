import { useEffect, useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ExportButton from "../../Custom/ExportButton";
import SearchInput from "../../Custom/SearchInput";
import AlertMessage from "../../Custom/AlertMessage";
import WarningModal from "../../Custom/WarningModal";
import GetStockBalancereport from "../../../Components/Report/Inventory/GetStockBalancereport";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import usePermissions from "../../../Hooks/usePermissions";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import { exportTableData } from "../../../utils/exportTableData";
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from "../../../utils/FormatCurrency";
import Dropdown from "../../../Components/Dropdown/Dropdown";
import "../../../Scss/Report/StockBalanceReport/stockbalancereport.scss";
import "../../../Scss/Report/StockBalanceReport/getstockbalancereport.scss";

const StockBalance = () => {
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
    const [healthFilter, setHealthFilter] = useState(location.state?.healthFilter || "all");
    const [allCategoriesList, setAllCategoriesList] = useState([]);

    useEffect(() => {
        const fetchCategories = async () => {
            if (!ownerId || !token) return;
            try {
                const res = await fetch(`${backendUrl}/Owner/Inventory/GetInventoryCategories/${ownerId}`, {
                    headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
                });
                const data = await res.json();
                if (res.ok) {
                    const list = Array.isArray(data) ? data : (data.categories || data.data || []);
                    const names = list.map(c => c.categoryname || c.name).filter(Boolean);
                    setAllCategoriesList(prev => {
                        const set = new Set([...prev, ...names]);
                        return Array.from(set).sort();
                    });
                }
            } catch {
                // ignore
            }
        };
        fetchCategories();
    }, [ownerId, token, backendUrl]);

    const handleDataLoaded = (list) => {
        if (Array.isArray(list) && list.length > 0) {
            const found = list.map(r => r.category).filter(Boolean);
            if (found.length > 0) {
                setAllCategoriesList(prev => {
                    const set = new Set([...prev, ...found]);
                    return Array.from(set).sort();
                });
            }
        }
    };

    const categoryOptions = useMemo(() => [
        { label: translations.allcategories, value: "all" },
        ...allCategoriesList.map(cat => ({ label: cat, value: cat }))
    ], [allCategoriesList, translations]);

    const healthOptions = useMemo(() => [
        { label: translations.allstockhealth, value: "all" },
        { label: translations.healthy, value: "healthy" },
        { label: translations.lowstock, value: "lowstock" },
        { label: translations.outofstock, value: "outofstock" }
    ], [translations]);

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
            if (location.state.healthFilter) {
                setHealthFilter(location.state.healthFilter);
            }
            if (branchToSet !== undefined) {
                navigate(location.pathname, { replace: true, state: newState });
            }
        }
    }, [location, navigate, setSelectedBranch]);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.stockbalancereport) document.title = translations.stockbalancereport + " | " + softwareName;
    }, [translations, softwareName]);

    const activeBranch = useMemo(() => {
        if (!Array.isArray(branches) || !selectedBranch) return null;
        return branches.find(b => String(b.branchid) === String(selectedBranch)) || null;
    }, [branches, selectedBranch]);


    const formatAmount = (val, row) =>
        formatCurrencyFromDetails(val, row || activeBranch, reportTableCurrencyOptions);

    const handleExport = async (format) => {
        if (!selectedBranch) {
            setWarningMessage(translations.pleaseSelectBranch);
            setShowWarning(true);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const params = new URLSearchParams();
            if (categoryFilter && categoryFilter !== "all") params.append("category", categoryFilter);

            params.append("all", "true");

            const url = `${backendUrl}/Owner/Report/GetStockBalanceReport/${ownerId}/${selectedBranch}${params.toString() ? `?${params.toString()}` : ""}`;
            const res = await fetch(url, {
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }

            const rows = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            const filtered = rows.filter(row => {
                const name = (row.ingredientname || row.itemname || "").toLowerCase();
                const cat = (row.category || "").toLowerCase();
                const branch = (row.branchname || "").toLowerCase();
                const code = (row.ingredientcode || "").toLowerCase();
                const s = searchValue.toLowerCase();

                const matchesSearch = !s || name.includes(s) || cat.includes(s) || branch.includes(s) || code.includes(s);
                if (!matchesSearch) return false;

                if (healthFilter === "healthy" && (row.islowstock || row.isoutofstock)) return false;
                if (healthFilter === "lowstock" && (!row.islowstock || row.isoutofstock)) return false;
                if (healthFilter === "outofstock" && !row.isoutofstock && Number(row.currentstock || row.currentbalance) > 0) return false;

                return true;
            });

            exportTableData({
                format,
                title: translations.stockbalancereport,
                headers: [
                    translations.ingredient,
                    translations.ingredientcode,
                    translations.category,
                    translations.currentbalance,
                    translations.costperunit,
                    translations.totalvaluation,
                    translations.stockhealth
                ],
                rows: filtered.map(r => [
                    r.ingredientname || r.itemname || "-",
                    r.ingredientcode || "-",
                    r.category || "-",
                    `${Number(r.currentstock ?? r.currentbalance ?? 0)} ${r.baseunit || ""}`,
                    formatAmount(r.costperbaseunit ?? r.costperunit ?? 0, r),
                    formatAmount(r.totalvaluation ?? 0, r),
                    r.isoutofstock ? translations.outofstock : r.islowstock ? translations.lowstock : translations.healthy
                ])
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="StockBalanceReport-container">
            <div className="stockbalancereport-container">
                <h6 className="stockbalancereport-headingname">
                    {translations.stockbalancereport}
                </h6>
                <div className="stockbalancereport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

                    <div className="stockbalancereport-header">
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
                                        options={healthOptions}
                                        selectedValue={healthFilter}
                                        onValueChange={(val) => setHealthFilter(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allstockhealth}
                                        showSearch={false}
                                    />
                                </div>
                            </div>
                        </div>

                        {(canExport('stockBalanceReport')) && (
                            <ExportButton
                                onExport={handleExport}
                                disabled={exportLoading}
                            />
                        )}
                    </div>

                    <GetStockBalancereport
                        searchValue={searchValue}
                        selectedBranch={selectedBranch}
                        categoryFilter={categoryFilter}
                        healthFilter={healthFilter}
                        onDataLoaded={handleDataLoaded}
                    />
                </div>
            </div>
        </div>
    );
};

export default StockBalance;