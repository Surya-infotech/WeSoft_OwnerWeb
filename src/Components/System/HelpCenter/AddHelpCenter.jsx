import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import '../../../Scss/System/HelpCenter/addhelpcenter.scss';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';

const MAX_ISSUE_NAME_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 500;

const AddHelpCenter = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [formData, setFormData] = useState({
        issuename: '',
        description: '',
    });
    const [isLoading, setIsLoading] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.addhelpcenter) document.title = translations.addhelpcenter + " | " + softwareName;
    }, [translations, softwareName]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        const maxLength = name === 'issuename' ? MAX_ISSUE_NAME_LENGTH : MAX_DESCRIPTION_LENGTH;
        const trimmedStart = value.replace(/^\s+/, '');
        const nextValue = trimmedStart.slice(0, maxLength);
        setFormData((prev) => ({ ...prev, [name]: nextValue }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/System/AddHelpCenterByOwner/${ownerId}`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                        'x-user': 'admin',
                    },
                    body: JSON.stringify(formData),
                },
            );
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                navigate('/System/HelpCenter', {
                    state: { message: translations.addhelpcentersuccessfull },
                });
            } else {
                const errorMessages = {
                    'All fields are required': translations.allfieldrequired,
                    'Owner not found': translations.ownernotfound,
                    'Server error': translations.servererror,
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

    const handleCancel = () => navigate('/System/HelpCenter');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddHelpCenter-container">
                <div className="addhelpcenter-container">
                    <h6 className="addhelpcenter-headingname">{translations.addhelpcenter}</h6>
                    <div className="addhelpcenter-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit}>
                                <div className="form-row">
                                    <div className="form-group full-width">
                                        <label htmlFor="issuename">{translations.issuename}</label>
                                        <input
                                            type="text"
                                            id="issuename"
                                            name="issuename"
                                            value={formData.issuename}
                                            onChange={handleInputChange}
                                            maxLength={MAX_ISSUE_NAME_LENGTH}
                                            placeholder={translations.issuenameplaceholder}
                                            required
                                        />
                                        <span className="helpcenter-char-count">
                                            {formData.issuename.length}/{MAX_ISSUE_NAME_LENGTH}
                                        </span>
                                    </div>
                                </div>
                                <div className="form-row">
                                    <div className="form-group full-width">
                                        <label htmlFor="description">{translations.description}</label>
                                        <textarea
                                            id="description"
                                            name="description"
                                            value={formData.description}
                                            onChange={handleInputChange}
                                            maxLength={MAX_DESCRIPTION_LENGTH}
                                            rows={4}
                                            placeholder={translations.descriptionplaceholder}
                                            required
                                        />
                                        <span className="helpcenter-char-count">
                                            {formData.description.length}/{MAX_DESCRIPTION_LENGTH}
                                        </span>
                                    </div>
                                </div>
                                <div className="form-actions">
                                    <button type="button" className="cancel-btn" onClick={handleCancel}>
                                        {translations.cancel}
                                    </button>
                                    <button type="submit" className="save-btn">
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

export default AddHelpCenter;