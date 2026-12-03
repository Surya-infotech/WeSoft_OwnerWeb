import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/ManageTables/Area/addarea.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';

const AddArea = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const token = localStorage.getItem(tokenname);
    const [formData, setFormData] = useState({ areaname: "" });
    const [isLoading, setIsLoading] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.addarea) document.title = translations.addarea + " | " + softwareName;
    }, [translations, softwareName]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/ManageTable/AddArea/${ownerId}`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: JSON.stringify(formData),
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) navigate(`/ManageTables/Areas`, { state: { message: translations.addareasuccessfull } });
            else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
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

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="AddArea-container">
            <div className="Addarea-container">
                <h6 className="Addarea-headingname">{translations.addarea}</h6>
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
                                        autoFocus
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
    </>);
}

export default AddArea;