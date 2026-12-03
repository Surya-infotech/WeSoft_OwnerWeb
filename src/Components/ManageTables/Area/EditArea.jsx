import { useEffect, useState } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/ManageTables/Area/addarea.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';

const EditArea = () => {
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const token = localStorage.getItem(tokenname);
    const { id } = useParams();
    const [formData, setFormData] = useState({ areaname: "" });
    const [isLoading, setIsLoading] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editarea) document.title = translations.editarea + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const fetchAreaData = async () => {
            setIsLoading(true);
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/ManageTable/EditArea/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
                });
                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;
                if (response.ok) setFormData({ areaname: result.areaname });
                else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Area not found": translations.areanotfound,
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

        fetchAreaData();
    }, [id, ownerId, token, navigate, logoutUser, adminPanelBackendPath, translations]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/ManageTable/UpdateArea/${ownerId}/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: JSON.stringify({ ...formData }),
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                navigate(`/ManageTables/Areas`, { state: { message: translations.updateareasuccessfull } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Area not found": translations.areanotfound,
                    "Area Name Already Exists": translations.areanamealreadyexists,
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

    const handleCancel = () => navigate(`/ManageTables/Areas`);

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddArea-container">
                <div className="Addarea-container">
                    <h6 className="Addarea-headingname">{translations.editarea}</h6>
                    <div className="Addarea-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit}>
                                <div className='form-row'>
                                    <div className="form-group">
                                        <label htmlFor="areaname">{translations.areaname}</label>
                                        <input
                                            type="text"
                                            id="areaname"
                                            name="areaname"
                                            autoComplete='off'
                                            placeholder={translations.enterareaname}
                                            required
                                            value={formData.areaname}
                                            onChange={handleInputChange}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                </div>
                                <div className="button-group">
                                    <button type="button" className="btn btn-secondary cancelbtn" onClick={handleCancel}>{translations.cancel}</button>
                                    <button type="submit" className="btn btn-success submit-btn" disabled={isLoading}>{translations.save}</button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
};

export default EditArea;