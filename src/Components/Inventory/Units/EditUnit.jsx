import { useEffect, useState } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import "../../../Scss/Inventory/Units/addunit.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';

const EditUnit = () => {
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const token = localStorage.getItem(tokenname);
    const { id } = useParams();
    const [formData, setFormData] = useState({ unitname: "", unitsymbol: "" });
    const [status, setStatus] = useState(true);
    const [isLoading, setIsLoading] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editunit) document.title = translations.editunit + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const fetchUnitData = async () => {
            setIsLoading(true);
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/GetUnit/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
                });
                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;
                if (response.ok) {
                    setFormData({
                        unitname: result.unitname || "",
                        unitsymbol: result.unitsymbol || ""
                    });
                    setStatus(result.status !== undefined ? Boolean(result.status) : true);
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Unit not found": translations.unitnotfound,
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

        fetchUnitData();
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
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/UpdateUnit/${ownerId}/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: JSON.stringify({ ...formData, status }),
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                navigate(`/Inventory/Units`, { state: { message: translations.unitupdatedsuccessfully } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Unit not found": translations.unitnotfound,
                    "Unit name and symbol are required": translations.allfieldsarerequired,
                    "Unit name or symbol already exists": translations.unitnameorsymbolalreadyexists,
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

    const handleCancel = () => navigate(`/Inventory/Units`);

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddUnit-container">
                <div className="Addunit-container">
                    <h6 className="Addunit-headingname">{translations.editunit}</h6>
                    <div className="Addunit-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit}>
                                <div className='form-row'>
                                    <div className="form-group">
                                        <label htmlFor="unitname">{translations.unitname}</label>
                                        <input
                                            type="text"
                                            id="unitname"
                                            name="unitname"
                                            autoComplete='off'
                                            placeholder={translations.unitnameplaceholder}
                                            required
                                            autoFocus
                                            value={formData.unitname}
                                            onChange={handleInputChange}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="unitsymbol">{translations.symbol}</label>
                                        <input
                                            type="text"
                                            id="unitsymbol"
                                            name="unitsymbol"
                                            autoComplete='off'
                                            placeholder={translations.symbolplaceholder}
                                            required
                                            value={formData.unitsymbol}
                                            onChange={handleInputChange}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                </div>
                                <div className='form-row'>
                                    <div className="form-group">
                                        <label htmlFor="status">{translations.status}</label>
                                        <div className="switch-wrapper">
                                            <CustomSwitch checked={status} onChange={handleSwitchChange} />
                                        </div>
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

export default EditUnit;