import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import "../../../Scss/Asset/Category/addcategory.scss";

const AddCategory = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canAdd } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const token = localStorage.getItem(tokenname);
    const [formData, setFormData] = useState({ categoryname: "" });
    const [isLoading, setIsLoading] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.addcategory) document.title = translations.addcategory + " | " + softwareName;
    }, [translations, softwareName]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value.trimStart() });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!hasAssetAccess || !canAdd('assetCategories')) {
            setWarningMessage(translations.permissiondenied);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (!formData.categoryname || !formData.categoryname.trim()) {
            setWarningMessage(translations.allfieldrequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Asset/AddAssetCategory/${ownerId}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify({ categoryname: formData.categoryname.trim() })
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                navigate('/Asset/Categories', { state: { message: translations.categorycreatedsuccessfully } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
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
            setIsLoading(false);
        }
    };

    const handleCancel = () => navigate('/Asset/Categories');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddCategory-container AddItemCategory-container">
                <div className="Addcategory-container Additemcategory-container">
                    <h6 className="Addcategory-headingname AddItemCategory-headingname">{translations.addcategory}</h6>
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
                                            placeholder={translations.categorynameplaceholder}
                                            autoFocus
                                            required
                                            autoComplete="off"
                                            value={formData.categoryname}
                                            onChange={handleInputChange}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                </div>
                                <div className="button-group">
                                    <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel}>
                                        {translations.cancel}
                                    </button>
                                    <button type="submit" className="btn btn-success submit-btn" disabled={isLoading}>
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

export default AddCategory;
