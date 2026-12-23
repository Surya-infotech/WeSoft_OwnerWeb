import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import UploadIcon from '@mui/icons-material/Upload';
import DeleteIcon from '@mui/icons-material/Delete';
import usePermissions from '../../../Hooks/usePermissions';
import "../../../Scss/Main/Branch/branchgallerytab.scss";

const BranchGalleryTab = () => {
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const { canEdit, canDelete } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const { id } = useParams();
    const navigate = useNavigate();
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [galleryImages, setGalleryImages] = useState([]);
    const [selectedImages, setSelectedImages] = useState([]);
    const fileInputRef = useRef(null);

    const fetchGalleryImages = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBranchGalleryImages/${ownerId}/${id}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                const images = Array.isArray(data) ? data : (data.galleryimages || []);
                setGalleryImages(Array.isArray(images) ? images : []);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Branch not found": translations.branchnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
                setGalleryImages([]);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
            setGalleryImages([]);
        } finally {
            setLoading(false);
        }
    }, [adminPanelBackendPath, ownerId, id, token, logoutUser, navigate, translations]);

    useEffect(() => {
        fetchGalleryImages();
    }, [fetchGalleryImages]);

    const handleUploadClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;

        if (files.length > 10) {
            setWarningMessage(translations.maximages);
            setShowWarning(true);
            e.target.value = '';
            return;
        }

        const totalAfterSelection = selectedImages.length + files.length;
        if (totalAfterSelection > 10) {
            setWarningMessage(translations.maximagestotal);
            setShowWarning(true);
            e.target.value = '';
            return;
        }

        const allowedExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
        const maxSize = 10 * 1024 * 1024; // 10MB

        const invalidTypeFiles = files.filter(file => {
            const fileExtension = file.name.split('.').pop().toLowerCase();
            return !allowedExtensions.includes(fileExtension);
        });

        const oversizedFiles = files.filter(file => file.size > maxSize);

        if (invalidTypeFiles.length > 0) {
            setWarningMessage(translations.invalidfileextension);
            setShowWarning(true);
            e.target.value = '';
            return;
        }

        if (oversizedFiles.length > 0) {
            setWarningMessage(translations.filesizetoolarge);
            setShowWarning(true);
            e.target.value = '';
            return;
        }

        const newSelectedImages = files.map(file => ({
            file: file,
            preview: URL.createObjectURL(file),
            id: `preview-${Date.now()}-${Math.random()}`,
            isPreview: true
        }));

        setSelectedImages(prev => [...prev, ...newSelectedImages]);
        e.target.value = '';
    };

    const handleRemoveSelectedImage = (imageId) => {
        setSelectedImages(prev => {
            const imageToRemove = prev.find(img => img.id === imageId);
            if (imageToRemove && imageToRemove.preview) {
                URL.revokeObjectURL(imageToRemove.preview);
            }
            return prev.filter(img => img.id !== imageId);
        });
    };

    const handleDeleteGalleryImage = async (imageId) => {
        setUploading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/DeleteBranchGalleryImage/${ownerId}/${id}/${imageId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                setAlertMessage(translations.imagedeletedsuccessfully);
                // Refresh gallery images by calling the fetchGalleryImages function
                fetchGalleryImages();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Branch not found": translations.branchnotfound,
                    "Image not found": translations.imagenotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setUploading(false);
        }
    };

    const handleSaveImages = async () => {
        if (selectedImages.length === 0) {
            setWarningMessage(translations.pleaseselectimages);
            setShowWarning(true);
            return;
        }

        setUploading(true);
        try {
            const formData = new FormData();
            selectedImages.forEach((imageObj) => {
                formData.append('images', imageObj.file);
            });

            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/UploadBranchGalleryImages/${ownerId}/${id}`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: formData,
            });

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                setAlertMessage(translations.imagesuploadedsuccessfully);
                // Clear selected images and revoke object URLs
                selectedImages.forEach(img => {
                    if (img.preview) {
                        URL.revokeObjectURL(img.preview);
                    }
                });
                setSelectedImages([]);

                // Refresh gallery images by calling the fetchGalleryImages function
                fetchGalleryImages();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Branch not found": translations.branchnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setUploading(false);
        }
    };

    if (loading) {
        return <LoadingSpinner type="detail" />;
    }

    return (
        <>
            {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="gallery-tab-content">
                <div className="gallery-header">
                    <div className="gallery-header-actions">
                        {canEdit('branch') && (
                            <button
                                type="button"
                                className="btn btn-primary upload-gallery-btn"
                                onClick={handleUploadClick}
                                disabled={uploading || selectedImages.length >= 10}
                                title={selectedImages.length >= 10 ? (translations.maximagesreached) : ''}
                            >
                                <UploadIcon className="upload-icon" />
                                {selectedImages.length >= 10
                                    ? (translations.maxreached)
                                    : (translations.selectimages)
                                }
                            </button>
                        )}
                        {canEdit('branch') && selectedImages.length > 0 && (
                            <button
                                type="button"
                                className="btn btn-success save-gallery-btn"
                                onClick={handleSaveImages}
                                disabled={uploading}
                            >
                                {uploading ? (translations.uploading) : (translations.save)}
                            </button>
                        )}
                        <input
                            type="file"
                            ref={fileInputRef}
                            className="gallery-file-input"
                            accept="image/*"
                            multiple
                            onChange={handleFileChange}
                        />
                    </div>
                </div>
                {(selectedImages.length > 0 || galleryImages.length > 0) ? (
                    <div className="gallery-grid">
                        {/* Show selected/preview images first */}
                        {selectedImages.map((imageObj) => (
                            <div key={imageObj.id} className="gallery-item preview-item">
                                <img
                                    src={imageObj.preview}
                                    alt={translations.previewimage}
                                    className="gallery-image"
                                />
                                <button
                                    className="remove-image-btn"
                                    onClick={() => handleRemoveSelectedImage(imageObj.id)}
                                    type="button"
                                >
                                    ×
                                </button>
                            </div>
                        ))}
                        {/* Then show existing gallery images */}
                        {galleryImages.map((image) => (
                            <div key={image._id} className="gallery-item">
                                <img
                                    src={image.imageUrl}
                                    alt={translations.galleryimage}
                                    className="gallery-image"
                                    loading="lazy"
                                    decoding="async"
                                    onError={(e) => {
                                        console.log('Image failed to load:', image.imageUrl);
                                        e.target.style.display = 'none';
                                    }}
                                />
                                {canDelete('branch') && (
                                    <button
                                        className="delete-image-btn"
                                        onClick={() => handleDeleteGalleryImage(image._id)}
                                        type="button"
                                        disabled={uploading}
                                        title={translations.deleteimage}
                                    >
                                        <DeleteIcon className="delete-icon" />
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="no-gallery-message">
                        <p>{translations.nogalleryimagesfound}</p>
                    </div>
                )}
            </div>
        </>
    );
};

export default BranchGalleryTab;

