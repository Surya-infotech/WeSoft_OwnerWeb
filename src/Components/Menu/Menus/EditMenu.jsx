import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Menu/Menu/addmenu.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';

const EditMenu = () => {
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const token = localStorage.getItem(tokenname);
    const { id } = useParams();
    const [status, setStatus] = useState(false);
    const [formData, setFormData] = useState({ menuname: "", image: null });
    const [imagePreview, setImagePreview] = useState('/placeholder.png');
    const fileInputRef = useRef(null);
    const [isLoading, setIsLoading] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editmenu) document.title = translations.editmenu + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const fetchMenuData = async () => {
            setIsLoading(true);
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/GetMenu/${ownerId}/${id}`, {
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
                    setFormData({ menuname: result.menuname || "", image: result.imageUrl || null });
                    setStatus(result.status || false);
                    if (result.imageUrl) setImagePreview(result.imageUrl);
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Menu not found": translations.menunotfound,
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
        fetchMenuData();
    }, [id, token, logoutUser, navigate, adminPanelBackendPath, ownerId, translations]);

    const handleSwitchChange = (event) => setStatus(event.target.checked);
    const handleInputChange = (e) => { const { name, value } = e.target; setFormData({ ...formData, [name]: value }); };

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const allowedExtensions = ['jpg', 'jpeg', 'png'];
            const fileExtension = file.name.split('.').pop().toLowerCase();

            if (!allowedExtensions.includes(fileExtension)) {
                setWarningMessage(translations.invalidfileextension);
                setShowWarning(true);
                e.target.value = '';
                return;
            }

            const maxSize = 10 * 1024 * 1024;
            if (file.size > maxSize) {
                setWarningMessage(translations.filesizetoolarge);
                setShowWarning(true);
                e.target.value = '';
                return;
            }

            setFormData({ ...formData, image: file });
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const handleUploadClick = () => fileInputRef.current.click();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const data = new FormData();
            data.append("menuname", formData.menuname);
            data.append("status", status);
            if (formData.image instanceof File) data.append("image", formData.image);
            const response = await fetch(`${adminPanelBackendPath}/Owner/Menu/EditMenu/${ownerId}/${id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: data,
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                navigate(`/Menu/Menus`, { state: { message: translations.updatemenusuccessfull } });
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Menu not found": translations.menunotfound,
                    "Menu Name Already Exists": translations.menunamealreadyexists,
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

    const handleCancel = () => navigate(`/Menu/Menus`);

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="AddMenu-container">
            <div className="Addmenu-container">
                <h6 className="Addmenu-headingname">{translations.editmenu}</h6>
                <div className="Addmenu-form-container">
                    {isLoading ? (
                        <LoadingSpinner type="form" fields={6} />
                    ) : (
                        <form onSubmit={handleSubmit}>
                            <div className='imageflex'>
                                <div className='formdiv'>
                                    <div className="form-group">
                                        <label htmlFor="menuname">{translations.menuname}</label>
                                        <input
                                            type="text"
                                            id="menuname"
                                            name="menuname"
                                            autoComplete='off'
                                            required
                                            className="form-control"
                                            placeholder={translations.menunameplaceholder}
                                            value={formData.menuname}
                                            onChange={handleInputChange}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="status">{translations.status}</label>
                                        <CustomSwitch checked={status} onChange={handleSwitchChange} />
                                    </div>
                                </div>
                                <div className='imagediv'>
                                    <div className="form-group">
                                        <div className='imgpreview'>
                                            {imagePreview && (
                                                <div className="image-preview-container">
                                                    <img src={imagePreview} alt="Preview" className="image-preview" />
                                                </div>
                                            )}
                                            <button type="button" className="btn btn-primary upload-btn" onClick={handleUploadClick}>
                                                {translations.upload}
                                            </button>
                                            <input
                                                type="file"
                                                id="menuimage"
                                                name="menuimage"
                                                accept="image/*"
                                                ref={fileInputRef}
                                                onChange={handleImageChange}
                                                className="file-input-hidden"
                                            />
                                        </div>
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
    </>);
}

export default EditMenu;