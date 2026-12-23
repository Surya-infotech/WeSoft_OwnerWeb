import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import "../../../Scss/Marketing/Banner/addbanner.scss";
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import Dropdown from '../../Dropdown/Dropdown';

const EditBanner = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    // Dependency lists
    const [businesses, setBusinesses] = useState([]);
    const [branches, setBranches] = useState([]);

    // Form state
    const [bannerLevel, setBannerLevel] = useState('business');
    const [selectedBusinessId, setSelectedBusinessId] = useState('');
    const [selectedBranchId, setSelectedBranchId] = useState('');

    const [tag, setTag] = useState('');
    const [highlightBadge, setHighlightBadge] = useState('');
    const [titlePrefix, setTitlePrefix] = useState('');
    const [titleHighlight, setTitleHighlight] = useState('');
    const [description, setDescription] = useState('');

    const [primaryBtnText, setPrimaryBtnText] = useState('');
    const [primaryBtnLink, setPrimaryBtnLink] = useState('');
    const [secondaryBtnText, setSecondaryBtnText] = useState('');
    const [secondaryBtnLink, setSecondaryBtnLink] = useState('');

    const [featureBadge1, setFeatureBadge1] = useState('');
    const [featureBadge2, setFeatureBadge2] = useState('');
    const [featureBadge3, setFeatureBadge3] = useState('');

    const [order, setOrder] = useState(0);
    const [status, setStatus] = useState(true);

    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState('/placeholder.png');
    const fileInputRef = useRef(null);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.editbanner) document.title = translations.editbanner + " | " + softwareName;
    }, [translations, softwareName]);

    // Fetch dependencies and banner details
    useEffect(() => {
        const fetchBannerData = async () => {
            setIsLoading(true);
            if (!CheckToken(token, logoutUser, navigate)) return;

            try {
                // Fetch businesses
                const bRes = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBusinesses_statustrue/${ownerId}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                });
                const bData = await bRes.json();
                if (HandleUnauthorized(bData, logoutUser, navigate)) return;
                let bList = [];
                if (bRes.ok) {
                    bList = Array.isArray(bData) ? bData : (bData.businesses || []);
                    setBusinesses(bList);
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[bData.message] || translations.servererror);
                    setShowWarning(true);
                }

                // Fetch branches
                const brRes = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBranches_statustrue/${ownerId}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                });
                const brData = await brRes.json();
                if (HandleUnauthorized(brData, logoutUser, navigate)) return;
                let formattedBranches = [];
                if (brRes.ok) {
                    const brList = Array.isArray(brData) ? brData : (brData.branches || []);
                    formattedBranches = brList.map(b => {
                        const bizName = b.businessname || (bList.find(biz => String(biz.businessid || biz._id) === String(b.businessid))?.businessname) || "";
                        const displayBranchName = bizName ? `${b.branchname} (${bizName})` : b.branchname;
                        return {
                            ...b,
                            businessname: b.businessname || bizName,
                            displayBranchName,
                            displayLabel: displayBranchName,
                        };
                    });
                    setBranches(formattedBranches);
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[brData.message] || translations.servererror);
                    setShowWarning(true);
                }

                // Fetch banner by id
                const bannerRes = await fetch(`${adminPanelBackendPath}/Owner/Marketing/GetBanner/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" }
                });
                const bannerData = await bannerRes.json();
                if (HandleUnauthorized(bannerData, logoutUser, navigate)) return;

                if (bannerRes.ok && bannerData) {
                    const b = bannerData.banner || bannerData;
                    setBannerLevel(b.bannerLevel || 'business');
                    setSelectedBusinessId(b.businessid || (bList[0] ? (bList[0].businessid || bList[0]._id) : ''));
                    setSelectedBranchId(b.branchid || (formattedBranches[0] ? (formattedBranches[0].branchid || formattedBranches[0]._id) : ''));
                    setTag(b.tag || '');
                    setHighlightBadge(b.highlightBadge || '');
                    setTitlePrefix(b.titlePrefix || '');
                    setTitleHighlight(b.titleHighlight || '');
                    setDescription(b.description || '');
                    setPrimaryBtnText(b.primaryBtnText || '');
                    setPrimaryBtnLink(b.primaryBtnLink || '');
                    setSecondaryBtnText(b.secondaryBtnText || '');
                    setSecondaryBtnLink(b.secondaryBtnLink || '');
                    setFeatureBadge1(b.featureBadge1 || '');
                    setFeatureBadge2(b.featureBadge2 || '');
                    setFeatureBadge3(b.featureBadge3 || '');
                    setOrder(b.order ?? 0);
                    setStatus(b.status ?? true);
                    if (b.image) {
                        setImagePreview(b.image);
                    }
                } else {
                    const errorMessages = {
                        "Banner not found": translations.bannernotfound,
                        "Owner not found": translations.ownernotfound,
                        "Database not found for this owner": translations.ownernotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[bannerData.message] || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setIsLoading(false);
            }
        };

        fetchBannerData();
    }, [adminPanelBackendPath, ownerId, id, token, logoutUser, navigate, translations]);

    useEffect(() => {
        return () => {
            if (imagePreview && imagePreview.startsWith('blob:')) {
                URL.revokeObjectURL(imagePreview);
            }
        };
    }, [imagePreview]);

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp'];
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

            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const handleUploadClick = () => fileInputRef.current?.click();

    const handleCancel = () => navigate('/Marketing/Banners');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);

        if (!CheckToken(token, logoutUser, navigate)) return;

        if (!titleHighlight && !titlePrefix) {
            setWarningMessage(translations.bannertitleerror || translations.bannertitlehighlight);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (bannerLevel === 'business' && !selectedBusinessId) {
            setWarningMessage(translations.selectbusiness);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        if (bannerLevel === 'branch' && !selectedBranchId) {
            setWarningMessage(translations.selectbranch);
            setShowWarning(true);
            setIsLoading(false);
            return;
        }

        try {
            const formData = new FormData();
            formData.append("bannerLevel", bannerLevel);

            if (bannerLevel === 'business') {
                formData.append("businessid", String(selectedBusinessId));
                const foundBiz = businesses.find(b => String(b.businessid || b._id) === String(selectedBusinessId));
                if (foundBiz && foundBiz.businessname) {
                    formData.append("businessname", foundBiz.businessname);
                }
                formData.append("branchid", "");
                formData.append("branchname", "");
            } else {
                formData.append("branchid", String(selectedBranchId));
                const foundBranch = branches.find(b => String(b.branchid || b._id) === String(selectedBranchId));
                if (foundBranch) {
                    formData.append("branchname", foundBranch.branchname || "");
                    formData.append("businessid", String(foundBranch.businessid || selectedBusinessId || ""));
                    if (foundBranch.businessname) {
                        formData.append("businessname", foundBranch.businessname);
                    }
                } else if (selectedBusinessId) {
                    formData.append("businessid", String(selectedBusinessId));
                }
            }

            formData.append("titlePrefix", titlePrefix.trim());
            formData.append("titleHighlight", titleHighlight.trim());
            formData.append("tag", tag.trim());
            formData.append("highlightBadge", highlightBadge.trim());
            formData.append("description", description.trim());

            formData.append("primaryBtnText", primaryBtnText.trim());
            formData.append("primaryBtnLink", primaryBtnLink.trim());
            formData.append("secondaryBtnText", secondaryBtnText.trim());
            formData.append("secondaryBtnLink", secondaryBtnLink.trim());

            formData.append("featureBadge1", featureBadge1.trim());
            formData.append("featureBadge2", featureBadge2.trim());
            formData.append("featureBadge3", featureBadge3.trim());

            formData.append("order", String(order || 0));
            formData.append("status", status);

            if (imageFile) {
                formData.append("image", imageFile);
            }

            const response = await fetch(`${adminPanelBackendPath}/Owner/Marketing/EditBanner/${ownerId}/${id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" },
                body: formData
            });

            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                navigate('/Marketing/Banners', {
                    state: { message: translations.updatebannersuccessfull }
                });
            } else {
                const errorMessages = {
                    "Banner not found": translations.bannernotfound,
                    "Owner not found": translations.ownernotfound,
                    "Database not found for this owner": translations.ownernotfound,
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

    const handleSwitchChange = (newChecked) => {
        setStatus(newChecked);
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AddBanner-container">
                <div className="Addbanner-container">
                    <h6 className="Addbanner-headingname">{translations.editbanner}</h6>
                    <div className="Addbanner-form-container">
                        {isLoading ? (
                            <LoadingSpinner type="form" fields={6} />
                        ) : (
                            <form onSubmit={handleSubmit}>
                                <div className="imageflex">
                                    <div className="formdiv">
                                        {/* Scope Radio Group */}
                                        <div className="form-group">
                                            <label>{translations.bannerlevel} <span className="text-danger">*</span></label>
                                            <div className="radio-group">
                                                <label className="radio-label">
                                                    <input
                                                        type="radio"
                                                        name="bannerLevel"
                                                        value="business"
                                                        checked={bannerLevel === "business"}
                                                        onChange={() => setBannerLevel("business")}
                                                    />
                                                    {translations.businesslevel}
                                                </label>
                                                <label className="radio-label">
                                                    <input
                                                        type="radio"
                                                        name="bannerLevel"
                                                        value="branch"
                                                        checked={bannerLevel === "branch"}
                                                        onChange={() => setBannerLevel("branch")}
                                                    />
                                                    {translations.branchlevel}
                                                </label>
                                            </div>
                                        </div>

                                        {/* Business Selection (if business level) */}
                                        {bannerLevel === 'business' && (
                                            <div className="form-group">
                                                <label htmlFor="business">
                                                    {translations.businessname} <span className="text-danger">*</span>
                                                </label>
                                                <Dropdown
                                                    options={businesses}
                                                    selectedValue={selectedBusinessId}
                                                    onValueChange={(val) => setSelectedBusinessId(val)}
                                                    labelKey="businessname"
                                                    valueKey="businessid"
                                                    placeholder={translations.selectbusiness}
                                                    required
                                                />
                                            </div>
                                        )}

                                        {/* Branch Selection (if branch level) */}
                                        {bannerLevel === 'branch' && (
                                            <div className="form-group">
                                                <label htmlFor="branch">
                                                    {translations.branch} <span className="text-danger">*</span>
                                                </label>
                                                <Dropdown
                                                    options={branches}
                                                    selectedValue={selectedBranchId}
                                                    onValueChange={(val) => {
                                                        setSelectedBranchId(val);
                                                        const br = branches.find(b => String(b.branchid || b._id) === String(val));
                                                        if (br && br.businessid) {
                                                            setSelectedBusinessId(br.businessid);
                                                        }
                                                    }}
                                                    labelKey="displayBranchName"
                                                    valueKey="branchid"
                                                    placeholder={translations.selectbranch}
                                                    required
                                                />
                                            </div>
                                        )}

                                        {/* Title Prefix */}
                                        <div className="form-group">
                                            <label htmlFor="titlePrefix">{translations.bannertitleprefix}</label>
                                            <input
                                                type="text"
                                                id="titlePrefix"
                                                name="titlePrefix"
                                                autoComplete="off"
                                                className="form-control"
                                                placeholder={translations.bannertitleprefixplaceholder}
                                                value={titlePrefix}
                                                onChange={(e) => setTitlePrefix(e.target.value)}
                                                onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                            />
                                        </div>
                                    </div>
                                    <div className="imagediv">
                                        <div className="form-group">
                                            <div className="imgpreview">
                                                {imagePreview && (
                                                    <div className="image-preview-container">
                                                        <img src={imagePreview} alt="Preview" className="image-preview" />
                                                    </div>
                                                )}
                                                <button
                                                    type="button"
                                                    className="btn btn-primary upload-btn"
                                                    onClick={handleUploadClick}
                                                >
                                                    {translations.upload}
                                                </button>
                                                <input
                                                    type="file"
                                                    id="bannerImage"
                                                    name="bannerImage"
                                                    accept="image/*"
                                                    ref={fileInputRef}
                                                    onChange={handleImageChange}
                                                    className="file-input-hidden"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Tag & Highlight Badge */}
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="titleHighlight">
                                            {translations.bannertitlehighlight} <span className="text-danger">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            id="titleHighlight"
                                            name="titleHighlight"
                                            autoComplete="off"
                                            className="form-control"
                                            placeholder={translations.bannertitlehighlightplaceholder}
                                            required
                                            value={titleHighlight}
                                            onChange={(e) => setTitleHighlight(e.target.value)}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="tag">{translations.bannertag}</label>
                                        <input
                                            type="text"
                                            id="tag"
                                            name="tag"
                                            autoComplete="off"
                                            className="form-control"
                                            placeholder={translations.bannertagplaceholder}
                                            value={tag}
                                            onChange={(e) => setTag(e.target.value)}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                </div>

                                {/* Description */}
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="highlightBadge">{translations.bannerhighlightbadge}</label>
                                        <input
                                            type="text"
                                            id="highlightBadge"
                                            name="highlightBadge"
                                            autoComplete="off"
                                            className="form-control"
                                            placeholder={translations.bannerhighlightbadgeplaceholder}
                                            value={highlightBadge}
                                            onChange={(e) => setHighlightBadge(e.target.value)}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="description">{translations.bannerdescription}</label>
                                        <input
                                            type="text"
                                            id="description"
                                            name="description"
                                            autoComplete="off"
                                            className="form-control"
                                            placeholder={translations.bannerdescriptionplaceholder}
                                            value={description}
                                            onChange={(e) => setDescription(e.target.value)}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                </div>

                                {/* Primary Button */}
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="primaryBtnText">{translations.primarybtntext}</label>
                                        <input
                                            type="text"
                                            id="primaryBtnText"
                                            name="primaryBtnText"
                                            autoComplete="off"
                                            className="form-control"
                                            placeholder={translations.primarybtntextplaceholder}
                                            value={primaryBtnText}
                                            onChange={(e) => setPrimaryBtnText(e.target.value)}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="primaryBtnLink">{translations.primarybtnlink}</label>
                                        <input
                                            type="text"
                                            id="primaryBtnLink"
                                            name="primaryBtnLink"
                                            autoComplete="off"
                                            className="form-control"
                                            placeholder={translations.primarybtnlinkplaceholder}
                                            value={primaryBtnLink}
                                            onChange={(e) => setPrimaryBtnLink(e.target.value)}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                </div>

                                {/* Secondary Button */}
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="secondaryBtnText">{translations.secondarybtntext}</label>
                                        <input
                                            type="text"
                                            id="secondaryBtnText"
                                            name="secondaryBtnText"
                                            autoComplete="off"
                                            className="form-control"
                                            placeholder={translations.secondarybtntextplaceholder}
                                            value={secondaryBtnText}
                                            onChange={(e) => setSecondaryBtnText(e.target.value)}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="secondaryBtnLink">{translations.secondarybtnlink}</label>
                                        <input
                                            type="text"
                                            id="secondaryBtnLink"
                                            name="secondaryBtnLink"
                                            autoComplete="off"
                                            className="form-control"
                                            placeholder={translations.secondarybtnlinkplaceholder}
                                            value={secondaryBtnLink}
                                            onChange={(e) => setSecondaryBtnLink(e.target.value)}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                </div>

                                {/* Feature Badges */}
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="featureBadge1">{translations.featurebadge1}</label>
                                        <input
                                            type="text"
                                            id="featureBadge1"
                                            name="featureBadge1"
                                            autoComplete="off"
                                            className="form-control"
                                            placeholder={translations.featurebadge1placeholder}
                                            value={featureBadge1}
                                            onChange={(e) => setFeatureBadge1(e.target.value)}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="featureBadge2">{translations.featurebadge2}</label>
                                        <input
                                            type="text"
                                            id="featureBadge2"
                                            name="featureBadge2"
                                            autoComplete="off"
                                            className="form-control"
                                            placeholder={translations.featurebadge2placeholder}
                                            value={featureBadge2}
                                            onChange={(e) => setFeatureBadge2(e.target.value)}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                </div>

                                {/* Feature Badge 3 & Order */}
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="featureBadge3">{translations.featurebadge3}</label>
                                        <input
                                            type="text"
                                            id="featureBadge3"
                                            name="featureBadge3"
                                            autoComplete="off"
                                            className="form-control"
                                            placeholder={translations.featurebadge3placeholder}
                                            value={featureBadge3}
                                            onChange={(e) => setFeatureBadge3(e.target.value)}
                                            onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="order">{translations.bannerorder}</label>
                                        <input
                                            type="number"
                                            id="order"
                                            name="order"
                                            min="0"
                                            className="form-control"
                                            value={order}
                                            onChange={(e) => setOrder(parseInt(e.target.value) || 0)}
                                        />
                                    </div>
                                </div>

                                {/* Status */}
                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="status">{translations.status}</label>
                                        <CustomSwitch
                                            checked={status}
                                            onChange={handleSwitchChange}
                                        />
                                    </div>
                                </div>

                                {/* Buttons */}
                                <div className="button-group">
                                    <button
                                        type="button"
                                        className="btn btn-secondary cancelbtn"
                                        onClick={handleCancel}
                                    >
                                        {translations.cancel}
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn btn-success submit-btn"
                                        disabled={isLoading}
                                    >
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

export default EditBanner;
