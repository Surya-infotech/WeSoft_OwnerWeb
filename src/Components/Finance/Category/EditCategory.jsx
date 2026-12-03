import { useEffect, useState } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import "../../../Scss/Finance/Category/addcategory.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';

const EditCategory = () => {
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const token = localStorage.getItem(tokenname);
    const { id } = useParams();
    const [formData, setFormData] = useState({
        categoryname: "",
        type: "expense"
    });
    const [status, setStatus] = useState(true);
    const [isLoading, setIsLoading] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editcategory) document.title = translations.editcategory + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const fetchCategoryData = async () => {
            setIsLoading(true);
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Finance/GetFinanceCategory/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
                });
                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;
                if (response.ok) {
                    setFormData({
                        categoryname: result.categoryname || "",
                        type: result.type || "expense"
                    });
                    setStatus(result.status !== undefined ? Boolean(result.status) : true);
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Category not found": translations.categorynotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[result.message] || translations.servererror);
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
    }, [id, ownerId, token, navigate, logoutUser, adminPanelBackendPath, translations]);

    const handleSwitchChange = (event) => setStatus(event.target.checked);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!formData.categoryname || !formData.categoryname.trim()) {
            setWarningMessage(translations.allfieldrequired);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Finance/UpdateFinanceCategory/${ownerId}/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: JSON.stringify({ ...formData, status }),
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                navigate(`/Finance/Categories`, { state: { message: translations.categoryupdatedsuccessfully } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Category not found": translations.categorynotfound,
                    "Category name already exists": translations.categorynamealreadyexists,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = () => navigate(`/Finance/Categories`);

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddCategory-container">
                <div className="Addcategory-container">
                    <h6 className="Addcategory-headingname">{translations.editcategory}</h6>
                    <div className="Addcategory-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit} autoComplete="off">
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="categoryname">{translations.categoryname}</label>
                                        <input
                                            type="text"
                                            id="categoryname"
                                            name="categoryname"
                                            autoComplete="off"
                                            placeholder={translations.categorynameplaceholder}
                                            required
                                            value={formData.categoryname}
                                            onChange={handleInputChange}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>{translations.categorytype}</label>
                                        <div className="radio-group">
                                            <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="type"
                                                    value="expense"
                                                    checked={formData.type === "expense"}
                                                    onChange={handleInputChange}
                                                />
                                                {translations.expense}
                                            </label>
                                            <label className="radio-label">
                                                <input
                                                    type="radio"
                                                    name="type"
                                                    value="income"
                                                    checked={formData.type === "income"}
                                                    onChange={handleInputChange}
                                                />
                                                {translations.income}
                                            </label>
                                        </div>
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="status">{translations.status}</label>
                                        <div className="switch-wrapper">
                                            <CustomSwitch
                                                checked={status}
                                                onChange={handleSwitchChange}
                                            />
                                        </div>
                                    </div>
                                    <div className="form-group"></div>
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

export default EditCategory;