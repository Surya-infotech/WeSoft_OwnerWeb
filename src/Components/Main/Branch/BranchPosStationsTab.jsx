import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AddIcon from "@mui/icons-material/Add";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import LaunchIcon from "@mui/icons-material/Launch";
import CloseIcon from "@mui/icons-material/Close";
import PointOfSaleIcon from "@mui/icons-material/PointOfSale";
import TvIcon from "@mui/icons-material/Tv";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";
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
import "../../../Scss/Main/Branch/branch-stations.scss";

const BranchPosStationsTab = ({ branchData }) => {
    const { id: branchMongoId } = useParams();
    const navigate = useNavigate();
    const { ownerId, token, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const { canAdd, canEdit, canDelete } = usePermissions();

    const [stations, setStations] = useState([]);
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
        posstationname: "",
        stationcode: "",
        description: "",
        status: true,
    });

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const branchId = branchData?.branchid || branchMongoId;

    const getErrorMessage = useCallback((backendMsg) => {
        const errorMessages = {
            "Owner not found": translations.ownernotfound,
            "Branch not found": translations.branchnotfound,
            "Station not found": translations.stationnotfound,
            "POS Station not found": translations.stationnotfound,
            "POS station not found or inactive": translations.stationnotfound,
            "POS Station Name is required": translations.posstationnamerequired,
            "POS station name cannot be empty": translations.posstationnamerequired,
            "A POS station with this name already exists in this branch": translations.posstationnamealreadyexists,
            "POS Station Name Already Exists": translations.posstationnamealreadyexists,
            "Server error": translations.servererror,
        };
        return errorMessages[backendMsg] || backendMsg || translations.servererror;
    }, [translations]);

    const fetchStations = useCallback(async () => {
        if (!branchId || !ownerId) return;
        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setLoading(true);
            const res = await fetch(`${adminPanelBackendPath}/Owner/Main/GetPosStations/${ownerId}/${branchId}`, {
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
            console.error("Error loading POS stations:", err);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [adminPanelBackendPath, branchId, ownerId, token, logoutUser, navigate, getErrorMessage, translations.servererror]);

    useEffect(() => {
        fetchStations();
    }, [fetchStations]);

    const handleOpenAdd = () => {
        setEditingStation(null);
        setFormData({
            posstationname: "",
            stationcode: "",
            description: "",
            status: true,
        });
        setIsModalOpen(true);
    };

    const handleOpenEdit = (st) => {
        setEditingStation(st);
        setFormData({
            posstationname: st.posstationname || "",
            stationcode: st.stationcode || "",
            description: st.description || "",
            status: st.status !== undefined ? Boolean(st.status) : true,
        });
        setIsModalOpen(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!formData.posstationname.trim()) {
            setWarningMessage(translations.posstationnamerequired);
            setShowWarning(true);
            return;
        }

        const payload = {
            posstationname: formData.posstationname.trim(),
            stationcode: formData.stationcode.trim(),
            description: formData.description.trim(),
            status: formData.status,
        };

        try {
            setSaving(true);
            const url = editingStation
                ? `${adminPanelBackendPath}/Owner/Main/UpdatePosStation/${ownerId}/${branchId}/${editingStation._id}`
                : `${adminPanelBackendPath}/Owner/Main/AddPosStation/${ownerId}/${branchId}`;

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
                        ? (translations.updateposstationsuccessfull)
                        : (translations.addposstationsuccessfull)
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
                `${adminPanelBackendPath}/Owner/Main/DeletePosStation/${ownerId}/${branchId}/${stationToDelete._id}`,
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
                setAlertMessage(translations.deleteposstationsuccessfull);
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
                `${adminPanelBackendPath}/Owner/Main/UpdatePosStation_status/${ownerId}/${branchId}/${st._id}`,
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
                        ? (translations.posstationstatusactive)
                        : (translations.posstationstatusinactive)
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
        const url = `${window.location.origin}/Public/POS/${ownerId}/${branchMongoId || branchId}/${st._id}`;
        try {
            await copyTextToClipboard(url);
            setAlertMessage(translations.poslinkcopied);
        } catch {
            setAlertMessage(url);
        }
    };

    const openStationPos = (st) => {
        const url = `${window.location.origin}/Public/POS/${ownerId}/${branchMongoId || branchId}/${st._id}`;
        window.open(url, "_blank");
    };

    const copyCustomerDisplayLink = async (st) => {
        const url = `${window.location.origin}/Public/CustomerDisplay/${ownerId}/${branchMongoId || branchId}/${st._id}`;
        try {
            await copyTextToClipboard(url);
            setAlertMessage(translations.customerdisplaylinkcopied);
        } catch {
            setAlertMessage(url);
        }
    };

    const openCustomerDisplay = (st) => {
        const url = `${window.location.origin}/Public/CustomerDisplay/${ownerId}/${branchMongoId || branchId}/${st._id}`;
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
                        <PointOfSaleIcon className="header-icon" />
                        <h4>{translations.posstations}</h4>
                    </div>
                </div>
                {canAddStation && (
                    <button type="button" className="btn-add-station" onClick={handleOpenAdd}>
                        <AddIcon fontSize="small" />
                        <span>{translations.addposstation}</span>
                    </button>
                )}
            </div>

            {loading ? (
                <div className="tab-loading-box">
                    <LoadingSpinner type="detail" />
                </div>
            ) : stations.length === 0 ? (
                <div className="empty-stations-box">
                    <div className="empty-icon-wrap">
                        <PointOfSaleIcon className="empty-icon" />
                    </div>
                    <h5>{translations.noposstations}</h5>
                    <p>
                        {translations.noposstationsdesc}
                    </p>
                    {canAddStation && (
                        <button type="button" className="btn-add-station" onClick={handleOpenAdd}>
                            <AddIcon fontSize="small" />
                            <span>{translations.addfirstposstation}</span>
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
                                        <PointOfSaleIcon className="pos-icon-blue" />
                                        <h5 className="station-name">{st.posstationname}</h5>
                                        {st.stationcode && <span className="station-code-badge">{st.stationcode}</span>}
                                    </div>
                                    <div className="station-actions">
                                        {canEditStation && <EditButton onClick={() => handleOpenEdit(st)} />}
                                        {canDeleteStation && <DeleteButton onClick={() => handleDeleteClick(st)} />}
                                    </div>
                                </div>

                                <div className="station-card-body">
                                    <div className="shift-status-row">
                                        <span>{translations.registershift}:</span>
                                        {st.activeShift ? (
                                            <span className="shift-indicator open">
                                                ● {translations.shift} #{st.activeShift.shiftNo} {translations.open} ({st.activeShift.openedByEmployeeName || translations.posoperator})
                                            </span>
                                        ) : (
                                            <span className="shift-indicator closed">
                                                ○ {translations.shiftclosed}
                                            </span>
                                        )}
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
                                    <Tooltip title={translations.copyposlink} arrow>
                                        <button
                                            type="button"
                                            className="btn-station-link"
                                            onClick={() => copyStationLink(st)}
                                            aria-label={translations.copyposlink}
                                        >
                                            <ContentCopyIcon fontSize="small" />
                                        </button>
                                    </Tooltip>
                                    <Tooltip title={translations.launchpos} arrow>
                                        <button
                                            type="button"
                                            className="btn-station-link"
                                            onClick={() => openStationPos(st)}
                                            aria-label={translations.launchpos}
                                        >
                                            <LaunchIcon fontSize="small" />
                                        </button>
                                    </Tooltip>
                                    <Tooltip title={translations.copycustomerdisplaylink} arrow>
                                        <button
                                            type="button"
                                            className="btn-station-link"
                                            onClick={() => copyCustomerDisplayLink(st)}
                                            aria-label={translations.copycustomerdisplaylink}
                                        >
                                            <TvIcon fontSize="small" />
                                        </button>
                                    </Tooltip>
                                    <Tooltip title={translations.launchcustomerdisplay} arrow>
                                        <button
                                            type="button"
                                            className="btn-station-link"
                                            onClick={() => openCustomerDisplay(st)}
                                            aria-label={translations.launchcustomerdisplay}
                                        >
                                            <ScreenShareIcon fontSize="small" />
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
                            <h5>{editingStation ? (translations.editposstation) : (translations.addposstation)}</h5>
                            <button type="button" className="btn-close-modal" onClick={() => setIsModalOpen(false)}>
                                <CloseIcon fontSize="small" />
                            </button>
                        </div>
                        <form onSubmit={handleSave}>
                            <div className="modal-body">
                                <div className="form-group">
                                    <label htmlFor="posstationname">
                                        {translations.stationname} <span className="text-danger">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        id="posstationname"
                                        className="form-control"
                                        required
                                        autoComplete="off"
                                        placeholder={translations.posstationnameplaceholder}
                                        value={formData.posstationname}
                                        onChange={(e) => setFormData({ ...formData, posstationname: e.target.value })}
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="posstationcode">{translations.stationcode}</label>
                                    <input
                                        type="text"
                                        id="posstationcode"
                                        className="form-control"
                                        placeholder={translations.posstationcodeplaceholder}
                                        maxLength={8}
                                        autoComplete="off"
                                        value={formData.stationcode}
                                        onChange={(e) => setFormData({ ...formData, stationcode: e.target.value.toUpperCase() })}
                                        onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="posdescription">
                                        {translations.description} ({translations.optional})
                                    </label>
                                    <input
                                        type="text"
                                        id="posdescription"
                                        className="form-control"
                                        autoComplete="off"
                                        placeholder={translations.posstationdescplaceholder}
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
                    name={stationToDelete?.posstationname}
                    message={translations.station}
                    headingname={translations.deleteposstation}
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

export default BranchPosStationsTab;