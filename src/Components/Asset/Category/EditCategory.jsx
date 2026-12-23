import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import "../../../Scss/Asset/Category/addcategory.scss";

const EditCategory = () => {
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canEdit } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const token = localStorage.getItem(tokenname);
    const { id } = useParams();
    const [status, setStatus] = useState(false);
    const [formData, setFormData] = useState({ categoryname: "" });
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editcategory) document.title = translations.editcategory + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const fetchCategoryData = async () => {
            setIsLoading(true);
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Asset/GetAssetCategory/${ownerId}/${id}`, {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin"
                    },
                });
                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;
                if (response.ok) {
                    setFormData({ categoryname: result.categoryname || "" });
                    setStatus(result.status !== undefined ? Boolean(result.status) : true);
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Category not found": translations.categorynotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[result.message] || result.message || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setIsLoading(false);
            }
        };
        fetchCategoryData();
    }, [id, token, logoutUser, navigate, adminPanelBackendPath, ownerId, translations]);

    const handleSwitchChange = (event) => setStatus(event.target.checked);
    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSaving(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!hasAssetAccess || !canEdit('assetCategories')) {
            setWarningMessage(translations.permissiondenied);
            setShowWarning(true);
            setIsSaving(false);
            return;
        }

        if (!formData.categoryname || !formData.categoryname.trim()) {
            setWarningMessage(translations.allfieldrequired);
            setShowWarning(true);
            setIsSaving(false);
            return;
        }

        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Asset/UpdateAssetCategory/${ownerId}/${id}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify({
                    categoryname: formData.categoryname.trim(),
                    status
                }),
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                navigate(`/Asset/Categories`, { state: { message: translations.categoryupdatedsuccessfully } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Category not found": translations.categorynotfound,
                    "Category name already exists": translations.categorynamealreadyexists,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsSaving(false);
        }
    };

    const handleCancel = () => navigate(`/Asset/Categories`);

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddCategory-container AddItemCategory-container">
                <div className="Addcategory-container Additemcategory-container">
                    <h6 className="Addcategory-headingname AddItemCategory-headingname">{translations.editcategory}</h6>
                    <div className="Addcategory-form-container AddItemCategory-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit} autoComplete="off">
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="categoryname">{translations.categoryname} *</label>
                                        <input
                                            type="text"
                                            id="categoryname"
                                            name="categoryname"
                                            className="form-control"
                                            autoComplete="off"
                                            required
                                            placeholder={translations.categorynameplaceholder}
                                            value={formData.categoryname}
                                            onChange={handleInputChange}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="status">{translations.status}</label>
                                        <div className="switch-wrapper">
                                            <CustomSwitch checked={status} onChange={handleSwitchChange} />
                                        </div>
                                    </div>
                                </div>
                                <div className="button-group">
                                    <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel}>
                                        {translations.cancel}
                                    </button>
                                    <button type="submit" className="btn btn-success submit-btn" disabled={isSaving}>
                                        {translations.save}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
};

export default EditCategory;
