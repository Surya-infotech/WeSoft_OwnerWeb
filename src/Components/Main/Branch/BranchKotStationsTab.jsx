import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AddIcon from "@mui/icons-material/Add";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import LaunchIcon from "@mui/icons-material/Launch";
import CloseIcon from "@mui/icons-material/Close";
import RestaurantIcon from "@mui/icons-material/Restaurant";
import Tooltip from "@mui/material/Tooltip";
import { useAuth } from "../../../Middleware/Auth";
import { useLanguage } from "../../../Context/useLanguage";
import usePermissions from "../../../Hooks/usePermissions";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import { copyTextToClipboard } from "../../../utils/copyToClipboard";
import AlertMessage from "../../../Pages/Custom/AlertMessage";
import WarningModal from "../../../Pages/Custom/WarningModal";
import LoadingSpinner from "../../../Pages/Custom/LoadingSpinner";
import EditButton from "../../../Pages/Custom/EditButton";
import DeleteButton from "../../../Pages/Custom/DeleteButton";
import DeleteModal from "../../../Pages/Custom/DeleteModal";
import CustomSwitch from "../../../Pages/Custom/CustomSwitch";
import MultiDropdown from "../../Dropdown/MultiDropdown";
import "../../../Scss/Main/Branch/branch-stations.scss";

const COLOR_PRESETS = [
    "#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"
];

const BranchKotStationsTab = ({ branchData }) => {
    const { id: branchMongoId } = useParams();
    const navigate = useNavigate();
    const { ownerId, token, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { canAdd, canEdit, canDelete } = usePermissions();

    const [stations, setStations] = useState([]);
    const [menus, setMenus] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);

    // Modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingStation, setEditingStation] = useState(null);
    const [stationToDelete, setStationToDelete] = useState(null);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [formData, setFormData] = useState({
        stationname: "",
        stationcode: "",
        color: "#10b981",
                status: true,
        description: "",
                selectedMenuIds: [],
    });

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const branchId = branchData?.branchid || branchMongoId;

    const getErrorMessage = useCallback((backendMsg) => {
        const errorMessages = {
            "Owner not found": translations.ownernotfound,
            "Branch not found": translations.branchnotfound,
            "Station not found": translations.stationnotfound,
            "KOT Station not found": translations.stationnotfound,
            "Station name is required": translations.stationnamerequired,
            "Station Name is required": translations.stationnamerequired,
            "Station name cannot be empty": translations.stationnamerequired,
            "A KOT station with this name already exists in this branch": translations.stationnamealreadyexists,
            "Server error": translations.servererror,
        };
        return errorMessages[backendMsg] || backendMsg || translations.servererror;
    }, [translations]);

    const fetchStations = useCallback(async () => {
        if (!branchId || !ownerId) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setLoading(true);
            const res = await fetch(`${adminPanelBackendPath}/Owner/Main/GetKotStations/${ownerId}/${branchId}`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok) {
                setStations(data.stations || []);
            } else {
                setWarningMessage(getErrorMessage(data.message));
                setShowWarning(true);
            }
        } catch (err) {
            console.error("Error loading KOT stations:", err);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [adminPanelBackendPath, branchId, ownerId, token, logoutUser, navigate, getErrorMessage, translations.servererror]);

    const fetchMenus = useCallback(async () => {
        if (!ownerId) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const res = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetMenu_statustrue/${ownerId}`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (res.ok && Array.isArray(data)) {
                setMenus(data);
            }
        } catch (err) {
            console.warn("Could not load menus:", err);
        }
    }, [adminPanelBackendPath, ownerId, token, logoutUser, navigate]);

    useEffect(() => {
        fetchStations();
        fetchMenus();
    }, [fetchStations, fetchMenus]);

    const handleOpenAdd = () => {
        setEditingStation(null);
        setFormData({
            stationname: "",
            stationcode: "",
            color: COLOR_PRESETS[stations.length % COLOR_PRESETS.length] || "#10b981",
                        status: true,
            description: "",
                        selectedMenuIds: [],
        });
        setIsModalOpen(true);
    };

    const handleOpenEdit = (st) => {
        setEditingStation(st);
        setFormData({
            stationname: st.stationname || "",
            stationcode: st.stationcode || "",
            color: st.color || "#10b981",
                        status: st.status !== undefined ? Boolean(st.status) : true,
            description: st.description || "",
                        selectedMenuIds: (st.assignedMenus || []).map((m) => m.menuid),
        });
        setIsModalOpen(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!formData.stationname.trim()) {
            setWarningMessage(translations.stationnamerequired);
            setShowWarning(true);
            return;
        }

        const assignedMenusPayload = menus
            .filter((m) => formData.selectedMenuIds.some((id) => String(id) === String(m.menuid)))
            .map((m) => ({ menuid: m.menuid, menuname: m.menuname }));

        const payload = {
            stationname: formData.stationname.trim(),
            stationcode: formData.stationcode.trim(),
            color: formData.color,
                        status: formData.status,
            description: formData.description.trim(),
                        assignedMenus: assignedMenusPayload,
        };

        try {
            setSaving(true);
            const url = editingStation
                ? `${adminPanelBackendPath}/Owner/Main/UpdateKotStation/${ownerId}/${branchId}/${editingStation._id}`
                : `${adminPanelBackendPath}/Owner/Main/AddKotStation/${ownerId}/${branchId}`;

            const method = editingStation ? "PUT" : "POST";
            const res = await fetch(url, {
                method,
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (res.ok) {
                setAlertMessage(
                    editingStation
                        ? (translations.updatekotstationsuccessfull)
                        : (translations.addkotstationsuccessfull)
                );
                setIsModalOpen(false);
                fetchStations();
            } else {
                setWarningMessage(getErrorMessage(data.message));
                setShowWarning(true);
            }
        } catch (err) {
            console.error("Save error:", err);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteClick = (st) => {
        setStationToDelete(st);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!stationToDelete) return;
        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setIsDeleting(true);
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Main/DeleteKotStation/${ownerId}/${branchId}/${stationToDelete._id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (res.ok) {
                setAlertMessage(translations.deletekotstationsuccessfull);
                setIsDeleteModalOpen(false);
                setStationToDelete(null);
                fetchStations();
            } else {
                setWarningMessage(getErrorMessage(data.message));
                setShowWarning(true);
            }
        } catch (err) {
            console.error("Delete error:", err);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsDeleting(false);
        }
    };

    const handleStatusToggle = async (st) => {
        if (!canEdit('branch') && !canEdit('branches')) return;
        if (!CheckToken(token, logoutUser, navigate)) return;

        const nextStatus = st.status !== undefined ? !st.status : false;
        setStations((prev) =>
            prev.map((item) => (item._id === st._id ? { ...item, status: nextStatus } : item))
        );

        try {
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/Main/UpdateKotStation_status/${ownerId}/${branchId}/${st._id}`,
                {
                    method: "PUT",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                    body: JSON.stringify({ status: nextStatus }),
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (res.ok) {
                setAlertMessage(
                    nextStatus
                        ? (translations.kotstationstatusactive)
                        : (translations.kotstationstatusinactive)
                );
            } else {
                setStations((prev) =>
                    prev.map((item) => (item._id === st._id ? { ...item, status: st.status } : item))
                );
                setWarningMessage(getErrorMessage(data.message));
                setShowWarning(true);
            }
        } catch (err) {
            console.error("Status update error:", err);
            setStations((prev) =>
                prev.map((item) => (item._id === st._id ? { ...item, status: st.status } : item))
            );
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const copyStationLink = async (st) => {
        const url = `${window.location.origin}/Public/KOT/${ownerId}/${branchMongoId || branchId}/${st._id}`;
        try {
            await copyTextToClipboard(url);
            setAlertMessage(translations.kotlinkcopied);
        } catch {
            setAlertMessage(url);
        }
    };

    const openStationKds = (st) => {
        const url = `${window.location.origin}/Public/KOT/${ownerId}/${branchMongoId || branchId}/${st._id}`;
        window.open(url, "_blank");
    };

    const canAddStation = canAdd('branch') || canAdd('branches');
    const canEditStation = canEdit('branch') || canEdit('branches');
    const canDeleteStation = canDelete('branch') || canDelete('branches');

    return (
        <div className="branch-stations-tab">
            {showWarning && (
                <WarningModal
                    message={warningMessage}
                    onClose={() => setShowWarning(false)}
                />
            )}

            <div className="stations-top-header">
                <div className="header-title-box">
                    <div className="header-main-title">
                        <RestaurantIcon className="header-icon" />
                        <h4>{translations.kotstations}</h4>
                    </div>
                </div>
                {canAddStation && (
                    <button type="button" className="btn-add-station" onClick={handleOpenAdd}>
                        <AddIcon fontSize="small" />
                        <span>{translations.addkotstation}</span>
                    </button>
                )}
            </div>

            {loading ? (
                <div className="tab-loading-box">
                    <LoadingSpinner />
                </div>
            ) : stations.length === 0 ? (
                <div className="empty-stations-box">
                    <div className="empty-icon-wrap">
                        <RestaurantIcon className="empty-icon" />
                    </div>
                    <h5>{translations.nokotstations}</h5>
                    <p>
                        {translations.nokotstationsdesc}
                    </p>
                    {canAddStation && (
                        <button type="button" className="btn-add-station" onClick={handleOpenAdd}>
                            <AddIcon fontSize="small" />
                            <span>{translations.addfirststation}</span>
                        </button>
                    )}
                </div>
            ) : (
                <div className="stations-grid">
                    {stations.map((st) => (
                        <div key={st._id} className="station-card">
                            <div>
                                <div className="station-card-header">
                                    <div className="station-title-group">
                                        <div className="station-color-dot" style={{ backgroundColor: st.color || "#10b981" }} />
                                        <h5 className="station-name">{st.stationname}</h5>
                                        {st.stationcode && <span className="station-code-badge">{st.stationcode}</span>}
                                    </div>
                                    <div className="station-actions">
                                        {canEditStation && <EditButton onClick={() => handleOpenEdit(st)} />}
                                        {canDeleteStation && <DeleteButton onClick={() => handleDeleteClick(st)} />}
                                    </div>
                                </div>

                                <div className="station-card-body">
                                    <div>
                                        <div className="menus-assigned-badge-list">
                                            {Array.isArray(st.assignedMenus) && st.assignedMenus.length > 0 ? (
                                                st.assignedMenus.map((m) => (
                                                    <span key={m.menuid} className="menu-chip">{m.menuname}</span>
                                                ))
                                            ) : (
                                                <span className="no-menus-label">{translations.none}</span>
                                            )}
                                        </div>
                                    </div>
                                    {st.description && <p className="station-description">{st.description}</p>}
                                </div>
                            </div>

                            <div className="station-card-footer">
                                <div className="station-footer-left">
                                    <Tooltip title={st.status !== false ? (translations.active) : (translations.inactive)} arrow>
                                        <span className="status-switch-wrap">
                                            <CustomSwitch
                                                checked={st.status !== undefined ? Boolean(st.status) : true}
                                                onChange={() => handleStatusToggle(st)}
                                                disabled={!canEditStation}
                                            />
                                        </span>
                                    </Tooltip>
                                </div>
                                <div className="station-footer-actions">
                                    <Tooltip title={translations.copykotlink} arrow>
                                        <button
                                            type="button"
                                            className="btn-station-link"
                                            onClick={() => copyStationLink(st)}
                                            aria-label={translations.copykds}
                                        >
                                            <ContentCopyIcon fontSize="small" />
                                        </button>
                                    </Tooltip>
                                    <Tooltip title={translations.open} arrow>
                                        <button
                                            type="button"
                                            className="btn-station-link"
                                            onClick={() => openStationKds(st)}
                                            aria-label={translations.open}
                                        >
                                            <LaunchIcon fontSize="small" />
                                        </button>
                                    </Tooltip>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Modal Dialog */}
            {isModalOpen && (
                <div className="station-modal-backdrop" onClick={() => !saving && setIsModalOpen(false)}>
                    <div className="station-modal-dialog" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h5>{editingStation ? (translations.editkotstation) : (translations.addkotstation)}</h5>
                            <button type="button" className="btn-close-modal" onClick={() => setIsModalOpen(false)}>
                                <CloseIcon fontSize="small" />
                            </button>
                        </div>
                        <form onSubmit={handleSave}>
                            <div className="modal-body">
                                <div className="form-group">
                                    <label htmlFor="stationname">
                                        {translations.stationname} <span className="text-danger">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        id="stationname"
                                        className="form-control"
                                        required
                                        autoComplete="off"
                                        placeholder={translations.kotstationnameplaceholder}
                                        value={formData.stationname}
                                        onChange={(e) => setFormData({ ...formData, stationname: e.target.value })}
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="stationcode">
                                            {translations.stationcode}
                                        </label>
                                        <input
                                            type="text"
                                            id="stationcode"
                                            className="form-control"
                                            placeholder={translations.kotstationcodeplaceholder}
                                            maxLength={6}
                                            autoComplete="off"
                                            value={formData.stationcode}
                                            onChange={(e) => setFormData({ ...formData, stationcode: e.target.value.toUpperCase() })}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>{translations.colortheme}</label>
                                        <div className="color-preset-picker">
                                            {COLOR_PRESETS.map((c) => (
                                                <button
                                                    key={c}
                                                    type="button"
                                                    onClick={() => setFormData({ ...formData, color: c })}
                                                    className={`color-preset-dot ${formData.color === c ? "active" : ""}`}
                                                    style={{ backgroundColor: c }}
                                                    aria-label={`Color ${c}`}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Menu Assignment with MultiDropdown */}
                                <div className="form-group">
                                    <label>
                                        {translations.menuassignment}
                                    </label>
                                    <MultiDropdown
                                        options={menus.map((m) => ({ label: m.menuname, value: m.menuid }))}
                                        selectedValue={menus
                                            .filter((m) => formData.selectedMenuIds.some((id) => String(id) === String(m.menuid)))
                                            .map((m) => ({ label: m.menuname, value: m.menuid }))}
                                        onValueChange={(selected) => {
                                            const ids = (selected || []).map((it) => it.value);
                                            setFormData((prev) => ({
                                                ...prev,
                                                selectedMenuIds: ids,
                                            }));
                                        }}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.menuselect}
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="description">
                                        {translations.description} ({translations.optional})
                                    </label>
                                    <input
                                        type="text"
                                        id="description"
                                        className="form-control"
                                        autoComplete="off"
                                        placeholder={translations.kotstationdescplaceholder}
                                        value={formData.description}
                                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    />
                                </div>

                                {editingStation && (
                                    <div className="form-group">
                                        <label htmlFor="status">{translations.status}</label>
                                        <div className="switch-wrapper">
                                            <CustomSwitch
                                                checked={Boolean(formData.status)}
                                                onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.checked }))}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="modal-footer">
                                <button
                                    type="button"
                                    className="btn btn-secondary cancelbtn"
                                    disabled={saving}
                                    onClick={() => setIsModalOpen(false)}
                                >
                                    {translations.cancel}
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-success submit-btn"
                                    disabled={saving}
                                >
                                    {saving ? (translations.saving) : (translations.save)}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {isDeleteModalOpen && (
                <DeleteModal
                    open={isDeleteModalOpen}
                    onClose={() => {
                        if (!isDeleting) {
                            setIsDeleteModalOpen(false);
                            setStationToDelete(null);
                        }
                    }}
                    onDelete={handleConfirmDelete}
                    name={stationToDelete?.stationname}
                    message={translations.station}
                    headingname={translations.deletekotstation}
                    isLoading={isDeleting}
                />
            )}

            {alertMessage && (
                <AlertMessage
                    message={alertMessage}
                    onClose={() => setAlertMessage("")}
                />
            )}
        </div>
    );
};

export default BranchKotStationsTab;