import { useEffect, useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ExportButton from "../../Custom/ExportButton";
import SearchInput from "../../Custom/SearchInput";
import Dropdown from "../../../Components/Dropdown/Dropdown";
import AlertMessage from "../../Custom/AlertMessage";
import WarningModal from "../../Custom/WarningModal";
import GetAssetTransferreport from "../../../Components/Report/Asset/GetAssetTransferreport";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import usePermissions from "../../../Hooks/usePermissions";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import { exportTableData } from "../../../utils/exportTableData";
import "../../../Scss/Report/AssetReport/assetreport.scss";

const AssetTransferReport = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const { logoutUser, ownerId, token } = useAuth();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);
    const [statusFilter, setStatusFilter] = useState("all");

    const statusOptions = useMemo(() => [
        { label: translations.allstatuses, value: "all" },
        { label: translations.dispatched, value: "dispatched" },
        { label: translations.received, value: "received" },
        { label: translations.cancelled, value: "cancelled" }
    ], [translations]);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.assettransferreport) document.title = translations.assettransferreport + " | " + softwareName;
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
            if (statusFilter && statusFilter !== "all") params.append("status", statusFilter);

            const url = `${backendUrl}/Owner/Report/GetAssetTransferReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}${params.toString() ? `?${params.toString()}` : ""}`;
            const res = await fetch(url, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }

            const rows = Array.isArray(data.rows) ? data.rows : (Array.isArray(data.transfers) ? data.transfers : []);
            const filtered = rows.filter(row => {
                const name = String(row.assetname || "").toLowerCase();
                const id = String(row.assetid || "").toLowerCase();
                const fromB = String(row.frombranchname || "").toLowerCase();
                const toB = String(row.tobranchname || "").toLowerCase();
                const reason = String(row.reason || "").toLowerCase();
                const s = String(searchValue || "").toLowerCase();

                const matchesSearch = !s || name.includes(s) || id.includes(s) || fromB.includes(s) || toB.includes(s) || reason.includes(s);
                if (!matchesSearch) return false;

                if (statusFilter && statusFilter !== "all" && row.status !== statusFilter) return false;

                return true;
            });

            exportTableData({
                format,
                title: translations.assettransferreport,
                headers: [
                    translations.asset,
                    translations.frombranch,
                    translations.tobranch,
                    translations.transferdate,
                    translations.receiveddate,
                    translations.reason,
                    translations.status
                ],
                rows: filtered.map(r => [
                    r.assetname || "-",
                    r.frombranchname || "-",
                    r.tobranchname || "-",
                    r.transferdate || "-",
                    r.receiveddate || "-",
                    r.reason || "-",
                    r.status || "dispatched"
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
        <div className="AssetTransferReport-container">
            <div className="assetreport-container">
                <h6 className="assetreport-headingname">
                    {translations.assettransferreport}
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

                        {(canExport('assetTransferReport')) && (
                            <ExportButton
                                onExport={handleExport}
                                disabled={exportLoading}
                            />
                        )}
                    </div>

                    <GetAssetTransferreport
                        searchValue={searchValue}
                        selectedBranch={selectedBranch}
                        selectedFiscalYear={selectedFiscalYear}
                        statusFilter={statusFilter}
                    />
                </div>
            </div>
        </div>
    );
};

export default AssetTransferReport;
