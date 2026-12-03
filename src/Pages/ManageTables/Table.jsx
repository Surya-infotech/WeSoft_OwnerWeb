import ExportButton from '../Custom/ExportButton';
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetTable from '../../Components/ManageTables/Table/GetTable';
import FloorPlanCanvas from '../../Components/ManageTables/FloorPlan/FloorPlanCanvas';
import LoadingSpinner from '../Custom/LoadingSpinner';
import { useAuth } from '../../Middleware/Auth';
import { useLanguage } from '../../Context/useLanguage';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import "../../Scss/ManageTables/Table/table.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import usePermissions from '../../Hooks/usePermissions';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';

const Table = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const { canAdd, canEdit, canExport } = usePermissions();
    const { selectedBranch, setSelectedBranch } = useBranchFiscal();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);
    const [viewMode, setViewMode] = useState("list"); // "list" | "floor"
    const [floorData, setFloorData] = useState({ areas: [], tables: [] });
    const [floorLoading, setFloorLoading] = useState(false);
    const [savingFloorLayout, setSavingFloorLayout] = useState(false);

    const fetchFloorLayout = useCallback(async () => {
        if (!selectedBranch || !ownerId) {
            setFloorData({ areas: [], tables: [] });
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setFloorLoading(true);
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/ManageTable/GetReservationFloorAvailability/${ownerId}/${selectedBranch}`,
                {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setFloorData({
                    areas: Array.isArray(data.areas) ? data.areas : [],
                    tables: Array.isArray(data.tables) ? data.tables : [],
                });
            } else {
                setWarningMessage(data?.message || translations.servererror);
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setFloorLoading(false);
        }
    }, [selectedBranch, ownerId, token, logoutUser, navigate, adminPanelBackendPath, translations.servererror]);

    useEffect(() => {
        if (viewMode === "floor") {
            fetchFloorLayout();
        }
    }, [viewMode, fetchFloorLayout]);

    const handleSaveFloorLayout = async (tablesPayload) => {
        if (!selectedBranch || !ownerId || savingFloorLayout) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        setSavingFloorLayout(true);
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/ManageTable/SaveFloorLayout/${ownerId}/${selectedBranch}`,
                {
                    method: "PUT",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                    body: JSON.stringify({ tables: tablesPayload }),
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setAlertMessage(translations.floorlayoutsavesuccess );
                if (Array.isArray(data.tables)) {
                    setFloorData((prev) => ({ ...prev, tables: data.tables }));
                }
            } else {
                setWarningMessage(data?.message || translations.servererror);
            }
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setSavingFloorLayout(false);
        }
    };

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.tables) document.title = translations.tables + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (location.state && location.state.selectedBranchId) {
            setSelectedBranch(location.state.selectedBranchId);
            navigate(location.pathname, { replace: true, state: { ...location.state, selectedBranchId: undefined } });
        }
    }, [location.state, navigate, setSelectedBranch]);

    const handleAddNewClick = () => navigate(`/ManageTables/AddTable`);

    const handleExport = async (format) => {
        if (!selectedBranch) {
            setWarningMessage(translations.pleaseSelectBranch);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/ManageTable/GetTable/${ownerId}/${selectedBranch}?all=true`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }
            if (!response.ok) {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setExportLoading(false);
                return;
            }
            const tables = Array.isArray(data) ? data : (Array.isArray(data?.tables) ? data.tables : (Array.isArray(data?.data) ? data.data : []));
            const activeLabel = translations.active;
            const inactiveLabel = translations.inactive;

            exportTableData({
                format,
                title: translations.tables,
                headers: [
                    translations.tableno,
                    translations.area,
                    translations.capacity,
                    translations.availabilitystatus,
                    translations.status,
                ],
                rows: tables.map((t) => [
                    t.tableno || "",
                    t.areaname || "",
                    String(t.capacity ?? ""),
                    t.availiblity === "Occupied" ? translations.occupied : translations.available,
                    t.status ? activeLabel : inactiveLabel,
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (<>
        <div className="Table-container">
            <div className="table-container">
                <h6 className="table-headingname">{translations.tables}</h6>
                <div className="table-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="table-header">
                        {viewMode === "list" && (
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />
                        )}
                        <div className="table-view-toggle">
                            <button
                                type="button"
                                className={viewMode === "list" ? "active" : ""}
                                onClick={() => setViewMode("list")}
                            >
                                {translations.listview }
                            </button>
                            <button
                                type="button"
                                className={viewMode === "floor" ? "active" : ""}
                                onClick={() => setViewMode("floor")}
                            >
                                {translations.floorplan }
                            </button>
                        </div>
                        {canAdd('table') && <button className="add-new-btn" onClick={handleAddNewClick}>{translations.addNew}</button>}
                        {viewMode === "list" && canExport('table') && <ExportButton onExport={handleExport} disabled={exportLoading} />}
                    </div>
                    {viewMode === "list" ? (
                        <GetTable searchValue={searchValue} selectedBranch={selectedBranch} />
                    ) : floorLoading ? (
                        <LoadingSpinner type="form" fields={6} />
                    ) : (
                        <FloorPlanCanvas
                            mode="designer"
                            tables={floorData.tables}
                            areas={floorData.areas}
                            onSaveLayout={canEdit('table') ? handleSaveFloorLayout : null}
                            savingLayout={savingFloorLayout}
                        />
                    )}
                </div>
            </div>
        </div>
    </>);
};

export default Table;