import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Main/Business/addbusiness.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import DeleteIcon from '@mui/icons-material/Delete';
import Dropdown from '../../Dropdown/Dropdown';
import LanguageIcon from '@mui/icons-material/Language';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';

const EditBusiness = () => {
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const websiteDomain = (import.meta.env.VITE_WEBSITE_DOMAIN).replace(/^\.+/, "");
    const protocol = typeof window !== "undefined" && window.location.protocol ? `${window.location.protocol}//` : "https://";
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const token = localStorage.getItem(tokenname);
    const { id } = useParams();
    const [status, setStatus] = useState(false);
    const [formData, setFormData] = useState({ businessname: "", email: "", subdomain: "", aboutus: "", image: null });
    const [imagePreview, setImagePreview] = useState('/placeholder.png');
    const fileInputRef = useRef(null);
    const [isLoading, setIsLoading] = useState(false);
    const [socialMedia, setSocialMedia] = useState([]);

    const socialMediaOptions = [
        { name: translations.facebook, value: "Facebook" },
        { name: translations.instagram, value: "Instagram" },
        { name: translations.twitter, value: "Twitter" },
        { name: translations.linkedin, value: "LinkedIn" },
        { name: translations.youtube, value: "YouTube" },
        { name: translations.pinterest, value: "Pinterest" },
        { name: translations.snapchat, value: "Snapchat" },
        { name: translations.whatsapp, value: "WhatsApp" }
    ];

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editbusiness) document.title = translations.editbusiness + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const fetchBusinessData = async () => {
            setIsLoading(true);
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBusines/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;
                if (response.ok) {
                    setFormData({
                        businessname: result.businessname || "",
                        email: result.email || "",
                        subdomain: result.subdomain || "",
                        aboutus: result.aboutus || "",
                        image: result.imageUrl || null
                    });
                    setStatus(result.status || false);
                    if (result.imageUrl) setImagePreview(result.imageUrl);
                    if (result.socialmedia && Array.isArray(result.socialmedia) && result.socialmedia.length > 0) {
                        setSocialMedia(result.socialmedia);
                    } else {
                        setSocialMedia([]);
                    }
                } else {
                    const errorMessages = {
                        "Business not found": translations.businessnotfound,
                        "Owner not found": translations.ownernotfound,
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

        fetchBusinessData();
    }, [id, token, logoutUser, navigate, adminPanelBackendPath, ownerId, translations]);

    const handleSwitchChange = (event) => setStatus(event.target.checked);

    const handleInputChange = (e) => { const { name, value } = e.target; setFormData({ ...formData, [name]: value }); };

    const handleSubdomainChange = (e) => {
        const cleanValue = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
        setFormData(prev => ({ ...prev, subdomain: cleanValue }));
    };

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

    const handleSocialMediaChange = (index, field, value) => {
        if (field === 'platform' && value) {
            const isDuplicate = socialMedia.some((sm, i) => i !== index && sm.platform === value);
            if (isDuplicate) {
                const platformName = socialMediaOptions.find(opt => opt.value === value)?.name || value;
                setWarningMessage(`${platformName} ${translations.alreadyselected}`);
                setShowWarning(true);
                return;
            }
        }
        const updatedSocialMedia = [...socialMedia];
        updatedSocialMedia[index][field] = value;
        setSocialMedia(updatedSocialMedia);
    };

    const addSocialMedia = () => {
        setSocialMedia([...socialMedia, { platform: "", url: "" }]);
    };

    const removeSocialMedia = (index) => {
        setSocialMedia(socialMedia.filter((_, i) => i !== index));
    };

    const handleSubmit = async (e) => {
        if (!formData.businessname?.trim() || !formData.email?.trim() || !formData.subdomain?.trim()) {
            e.preventDefault();
            setWarningMessage(translations.allfieldrequired);
            setShowWarning(true);
            return;
        }
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;

        if (socialMedia.length > 0) {
            const incompleteSocialMedia = socialMedia.find(sm => !sm.platform || !sm.url);
            if (incompleteSocialMedia) {
                setWarningMessage(translations.pleaseselectsocialmediaandurl);
                setShowWarning(true);
                setIsLoading(false);
                return;
            }
        }

        try {
            const data = new FormData();
            data.append("businessname", formData.businessname);
            data.append("email", formData.email);
            data.append("subdomain", (formData.subdomain || "").trim().toLowerCase());
            data.append("aboutus", formData.aboutus);
            data.append("socialmedia", JSON.stringify(socialMedia.filter(sm => sm.platform && sm.url)));
            data.append("status", status);
            if (formData.image) data.append("image", formData.image);
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/EditBusiness/${ownerId}/${id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: data,
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) navigate(`/Management/Business`, { state: { message: translations.updatebusinesssuccessfull } });
            else {
                const errorMessages = {
                    "Business limit exceeded. You have reached the maximum limit of businesses for your current plan.": translations.businessstatuslimitexceeded,
                    "Error updating usage limits. Business was updated but usage limits could not be updated.": translations.errorupdatingbusinesupdatesusagelimits,
                    "You do not have an active subscription. Please subscribe to a plan first.": translations.noactivesubscription,
                    "Business not found": translations.businessnotfound,
                    "All fields are required": translations.allfieldrequired,
                    "Website Subdomain is required": translations.allfieldrequired,
                    "Business name, email, and website subdomain are required": translations.allfieldrequired,
                    "Owner not found": translations.ownernotfound,
                    "Business Name Already Exists": translations.businessnamealredyexists,
                    "Email ID Already Exists": translations.emailalreadyexists,
                    "Website Subdomain Already Exists": translations.websitesubdomainalreadyexists,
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

    const handleCancel = () => navigate(`/Management/Business`);

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="AddBusiness-container">
            <div className="Addbusiness-container">
                <h6 className="Addbusiness-headingname">{translations.editbusiness}</h6>
                <div className="Addbusiness-form-container">
                    {isLoading ? (
                        <LoadingSpinner type="form" fields={6} />
                    ) : (
                        <form onSubmit={handleSubmit} autoComplete="off">
                            <div className='imageflex'>
                                <div className='formdiv'>
                                    <div className="form-group">
                                        <label htmlFor="businessname">{translations.businessname}</label>
                                        <input
                                            type="text"
                                            id="businessname"
                                            name="businessname"
                                            autoComplete='off'
                                            className="form-control"
                                            placeholder={translations.businessplaceholder}
                                            required
                                            value={formData.businessname}
                                            onChange={handleInputChange}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="email">{translations.email}</label>
                                        <input
                                            id="email"
                                            name="email"
                                            autoComplete='off'
                                            className="form-control"
                                            placeholder={translations.businessemailplaceholder}
                                            required
                                            value={formData.email}
                                            onChange={handleInputChange}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="subdomain">{translations.websitesubdomain}</label>
                                        <div className={`subdomain-field-wrapper ${formData.subdomain ? 'has-preview' : ''}`}>
                                            <input
                                                type="text"
                                                id="subdomain"
                                                name="subdomain"
                                                autoComplete="off"
                                                className="form-control"
                                                placeholder={translations.websitesubdomainplaceholder}
                                                required
                                                value={formData.subdomain}
                                                onChange={handleSubdomainChange}
                                                onInput={(e) => (e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                                            />
                                            <span className="subdomain-suffix-inline">.{websiteDomain}</span>
                                        </div>
                                        {formData.subdomain && (
                                            <div className="subdomain-preview-container">
                                                <a
                                                    href={`${protocol}${formData.subdomain}.${websiteDomain}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="subdomain-preview-badge"
                                                    title={`${protocol}${formData.subdomain}.${websiteDomain}`}
                                                >
                                                    <LanguageIcon className="preview-globe-icon" />
                                                    <span className="preview-url-text">
                                                        <span className="preview-protocol">{protocol}</span>
                                                        <span className="preview-hostname">{formData.subdomain}.{websiteDomain}</span>
                                                    </span>
                                                    <OpenInNewIcon className="preview-open-icon" />
                                                </a>
                                            </div>
                                        )}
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
                                                id="businessimage"
                                                name="businessimage"
                                                accept="image/*"
                                                ref={fileInputRef}
                                                onChange={handleImageChange}
                                                className="file-input-hidden"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="form-group">
                                <label htmlFor="aboutus">{translations.aboutus}</label>
                                <textarea
                                    id="aboutus"
                                    name="aboutus"
                                    className="form-control"
                                    placeholder={translations.aboutusplaceholder}
                                    rows="3"
                                    value={formData.aboutus}
                                    onChange={handleInputChange}
                                />
                            </div>
                            <div className="form-group social-media-group">
                                {socialMedia.length > 0 && socialMedia.map((sm, index) => (
                                    <div key={index} className="social-media-row">
                                        <div className="social-media-platform">
                                            <Dropdown
                                                selectedValue={sm.platform}
                                                onValueChange={(value) => handleSocialMediaChange(index, 'platform', value)}
                                                label={index === 0 ? translations.socialmedia : ""}
                                                options={socialMediaOptions}
                                                labelKey="name"
                                                valueKey="value"
                                                placeholder={translations.selectsocialmedia}
                                                required
                                            />
                                        </div>
                                        <div className="social-media-url">
                                            {index === 0 && <label htmlFor={`social-url-${index}`}>{translations.socialmediaurl}</label>}
                                            <input
                                                type="url"
                                                id={`social-url-${index}`}
                                                name={`social-url-${index}`}
                                                autoComplete="off"
                                                className="form-control"
                                                placeholder={translations.socialmediaurlplaceholder}
                                                value={sm.url}
                                                onChange={(e) => handleSocialMediaChange(index, 'url', e.target.value)}
                                                required
                                            />
                                        </div>
                                        {socialMedia.length > 0 && (
                                            <button
                                                type="button"
                                                className="btn btn-danger social-media-delete-btn"
                                                onClick={() => removeSocialMedia(index)}
                                                aria-label={translations.remove}
                                            >
                                                <DeleteIcon />
                                            </button>
                                        )}
                                    </div>
                                ))}
                                <button
                                    type="button"
                                    className="btn btn-primary social-media-add-btn"
                                    onClick={addSocialMedia}
                                >
                                    {translations.addsocialmedia}
                                </button>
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

export default EditBusiness;