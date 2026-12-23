import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LanguageIcon from '@mui/icons-material/Language';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import TuneIcon from '@mui/icons-material/Tune';
import ViewCarouselIcon from '@mui/icons-material/ViewCarousel';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import Tooltip from '@mui/material/Tooltip';
import DeliveryDiningIcon from '@mui/icons-material/DeliveryDining';
import SpaIcon from '@mui/icons-material/Spa';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import TableRestaurantIcon from '@mui/icons-material/TableRestaurant';
import StarIcon from '@mui/icons-material/Star';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import VerifiedIcon from '@mui/icons-material/Verified';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import LocalCafeIcon from '@mui/icons-material/LocalCafe';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CampaignIcon from '@mui/icons-material/Campaign';
import ShowcaseListsSubTab from './ShowcaseListsSubTab';
import '../../../Scss/Main/Business/websitesettingstab.scss';

const createEmptyAnnouncement = () => ({
    showAnnouncement: true,
    announcementText: '',
});

const normalizeAnnouncement = (raw) => {
    if (!raw || typeof raw !== 'object') {
        return createEmptyAnnouncement();
    }
    return {
        showAnnouncement: raw.showAnnouncement !== undefined ? Boolean(raw.showAnnouncement) : true,
        announcementText: raw.announcementText || '',
    };
};

const ICON_OPTIONS = [
    { value: 'delivery', labelKey: 'delivery', Icon: DeliveryDiningIcon },
    { value: 'organic', labelKey: 'iconorganic', Icon: SpaIcon },
    { value: 'chef', labelKey: 'iconchef', Icon: RestaurantMenuIcon },
    { value: 'table', labelKey: 'icontablebooking', Icon: TableRestaurantIcon },
    { value: 'star', labelKey: 'iconqualitystar', Icon: StarIcon },
    { value: 'clock', labelKey: 'iconfastclock', Icon: AccessTimeIcon },
    { value: 'shield', labelKey: 'iconverifiedsafe', Icon: VerifiedIcon },
    { value: 'discount', labelKey: 'icondealsoffer', Icon: LocalOfferIcon },
    { value: 'coffee', labelKey: 'iconcafedrinks', Icon: LocalCafeIcon },
    { value: 'sparkles', labelKey: 'iconspecialmagic', Icon: AutoAwesomeIcon },
];

const COLOR_OPTIONS = [
    { value: 'feature-icon-green', labelKey: 'colorgreen', color: '#028802', bg: 'rgba(2, 136, 2, 0.12)' },
    { value: 'feature-icon-amber', labelKey: 'coloramber', color: '#d97706', bg: 'rgba(245, 158, 11, 0.14)' },
    { value: 'feature-icon-purple', labelKey: 'purple', color: '#7c3aed', bg: 'rgba(139, 92, 246, 0.14)' },
    { value: 'feature-icon-rose', labelKey: 'colorrose', color: '#e11d48', bg: 'rgba(244, 63, 94, 0.14)' },
    { value: 'feature-icon-blue', labelKey: 'colorblue', color: '#0284c7', bg: 'rgba(2, 132, 199, 0.14)' },
];

const PILLAR_COLOR_OPTIONS = [
    { value: 'green', labelKey: 'colorgreen', color: '#028802', bg: 'rgba(2, 136, 2, 0.12)' },
    { value: 'purple', labelKey: 'purple', color: '#7c3aed', bg: 'rgba(139, 92, 246, 0.14)' },
    { value: 'amber', labelKey: 'coloramber', color: '#d97706', bg: 'rgba(245, 158, 11, 0.14)' },
    { value: 'rose', labelKey: 'colorrose', color: '#e11d48', bg: 'rgba(244, 63, 94, 0.14)' },
    { value: 'blue', labelKey: 'colorblue', color: '#0284c7', bg: 'rgba(2, 132, 199, 0.14)' },
];

const getPillarColor = (colorClass) => {
    const match = PILLAR_COLOR_OPTIONS.find((c) => c.value === colorClass);
    return match ? match.color : '#028802';
};

const getPillarColorBg = (colorClass) => {
    const match = PILLAR_COLOR_OPTIONS.find((c) => c.value === colorClass);
    return match ? match.bg : 'rgba(2, 136, 2, 0.12)';
};

const normalizeShowcases = (raw) => {
    if (!Array.isArray(raw)) return [];
    return raw.map((s, idx) => {
        const type = s.type || 'item';
        const norm = {
            title: String(s.title || ''),
            subtitle: String(s.subtitle || ''),
            tag: String(s.tag || ''),
            tagColor: String(s.tagColor || 'pill-emerald'),
            type,
            status: s.status !== undefined ? Boolean(s.status) : true,
            order: !isNaN(Number(s.order)) ? Number(s.order) : idx,
        };

        if (s._id) {
            norm._id = s._id;
        }

        if (type === 'menu') {
            norm.menuIds = Array.isArray(s.menuIds) && s.menuIds.length > 0
                ? s.menuIds.map(Number).filter((n) => !isNaN(n))
                : (s.menuId !== null && s.menuId !== undefined && s.menuId !== '' ? [Number(s.menuId)] : []);
        } else if (type === 'category') {
            norm.categoryIds = Array.isArray(s.categoryIds) && s.categoryIds.length > 0
                ? s.categoryIds.map(Number).filter((n) => !isNaN(n))
                : (s.categoryId !== null && s.categoryId !== undefined && s.categoryId !== '' ? [Number(s.categoryId)] : []);
        } else if (type === 'item') {
            norm.itemIds = Array.isArray(s.itemIds) ? s.itemIds.map(Number).filter((n) => !isNaN(n)) : [];
        } else if (type === 'combo') {
            norm.comboIds = Array.isArray(s.comboIds) ? s.comboIds.map(Number).filter((n) => !isNaN(n)) : [];
        } else if (type === 'unlimited') {
            norm.unlimitedIds = Array.isArray(s.unlimitedIds) ? s.unlimitedIds.map(Number).filter((n) => !isNaN(n)) : [];
        }

        return norm;
    });
};

const createEmptyAboutUs = () => ({
    heroBadge: '',
    heroTitle: '',
    heroHighlight: '',
    heroLead: '',
    heroBadges: ['', '', ''],

    valuesSubtitle: '',
    valuesTitle: '',
    valuesDesc: '',
    pillars: [
        { title: '', text: '', icon: 'organic', colorClass: 'green' },
        { title: '', text: '', icon: 'chef', colorClass: 'purple' },
        { title: '', text: '', icon: 'shield', colorClass: 'amber' },
        { title: '', text: '', icon: 'table', colorClass: 'rose' },
    ],

    storyQuote: '',
    storyAuthor: '',

    ctaTitle: '',
    ctaDesc: '',
    ctaMenuBtnText: '',
    ctaBookingBtnText: '',
});

const normalizeAboutUs = (raw) => {
    if (!raw || typeof raw !== 'object') {
        return createEmptyAboutUs();
    }
    const def = createEmptyAboutUs();
    return {
        heroBadge: raw.heroBadge || '',
        heroTitle: raw.heroTitle || '',
        heroHighlight: raw.heroHighlight || '',
        heroLead: raw.heroLead || '',
        heroBadges: Array.isArray(raw.heroBadges)
            ? [raw.heroBadges[0] || '', raw.heroBadges[1] || '', raw.heroBadges[2] || '']
            : def.heroBadges,
        valuesSubtitle: raw.valuesSubtitle || '',
        valuesTitle: raw.valuesTitle || '',
        valuesDesc: raw.valuesDesc || '',
        pillars: Array.isArray(raw.pillars) && raw.pillars.length > 0
            ? [0, 1, 2, 3].map((idx) => {
                const existing = raw.pillars[idx] || {};
                const pillar = {
                    title: existing.title || '',
                    text: existing.text || '',
                    icon: existing.icon || (idx === 0 ? 'organic' : idx === 1 ? 'chef' : idx === 2 ? 'shield' : 'table'),
                    colorClass: existing.colorClass || (idx === 0 ? 'green' : idx === 1 ? 'purple' : idx === 2 ? 'amber' : 'rose'),
                };
                if (existing._id) pillar._id = existing._id;
                return pillar;
            })
            : def.pillars,
        storyQuote: raw.storyQuote || '',
        storyAuthor: raw.storyAuthor || '',
        ctaTitle: raw.ctaTitle || '',
        ctaDesc: raw.ctaDesc || '',
        ctaMenuBtnText: raw.ctaMenuBtnText || '',
        ctaBookingBtnText: raw.ctaBookingBtnText || '',
    };
};

const createEmptyFeatures = () => [
    { title: '', desc: '', icon: 'delivery', iconClass: 'feature-icon-green' },
    { title: '', desc: '', icon: 'organic', iconClass: 'feature-icon-amber' },
    { title: '', desc: '', icon: 'chef', iconClass: 'feature-icon-purple' },
    { title: '', desc: '', icon: 'table', iconClass: 'feature-icon-rose' },
];

const normalizeFeatures = (rawList) => {
    const list = Array.isArray(rawList) ? rawList : [];
    return [0, 1, 2, 3].map((index) => {
        const existing = list[index] || {};
        const feat = {
            title: existing.title || '',
            desc: existing.desc || '',
            icon: existing.icon || (index === 0 ? 'delivery' : index === 1 ? 'organic' : index === 2 ? 'chef' : 'table'),
            iconClass: existing.iconClass || (index === 0 ? 'feature-icon-green' : index === 1 ? 'feature-icon-amber' : index === 2 ? 'feature-icon-purple' : 'feature-icon-rose'),
        };
        if (existing._id) feat._id = existing._id;
        return feat;
    });
};

const renderFeatureIcon = (iconKey) => {
    const match = ICON_OPTIONS.find((item) => item.value === iconKey);
    const IconComp = match ? match.Icon : DeliveryDiningIcon;
    return <IconComp fontSize="inherit" />;
};

const WebsiteSettingTab = ({ businessData }) => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { ownerId, logoutUser } = useAuth();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const rawDomain = import.meta.env.VITE_WEBSITE_DOMAIN || '';
    const websiteDomain = rawDomain.replace(/^\.+/, '');
    const protocol = typeof window !== 'undefined' && window.location.protocol ? `${window.location.protocol}//` : 'https://';

    const [activeSubTab, setActiveSubTab] = useState(0); // 0 = General, 1 = Feature Cards, 2 = Showcase Lists, 3 = About Us
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);
    const [showWebsite, setShowWebsite] = useState(true);
    const [savedShowWebsite, setSavedShowWebsite] = useState(true);
    const [announcement, setAnnouncement] = useState(createEmptyAnnouncement);
    const [savedAnnouncement, setSavedAnnouncement] = useState(createEmptyAnnouncement);
    const [features, setFeatures] = useState(createEmptyFeatures);
    const [savedFeatures, setSavedFeatures] = useState(createEmptyFeatures);
    const [aboutUs, setAboutUs] = useState(createEmptyAboutUs);
    const [savedAboutUs, setSavedAboutUs] = useState(createEmptyAboutUs);
    const [showcases, setShowcases] = useState([]);
    const [savedShowcases, setSavedShowcases] = useState([]);
    const [subdomain, setSubdomain] = useState(businessData?.subdomain || '');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [alert, setAlert] = useState({ open: false, message: '', severity: 'success' });

    const fetchWebsiteSetting = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetWebsiteSetting/${ownerId}/${id}`, {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin'
                }
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                if (result.websiteSetting) {
                    const currentVal = result.websiteSetting.showwebsite !== undefined ? result.websiteSetting.showwebsite : true;
                    setShowWebsite(currentVal);
                    setSavedShowWebsite(currentVal);

                    if (result.websiteSetting.announcement) {
                        const normalizedAnn = normalizeAnnouncement(result.websiteSetting.announcement);
                        setAnnouncement(normalizedAnn);
                        setSavedAnnouncement(normalizedAnn);
                    } else {
                        const emptyAnn = createEmptyAnnouncement();
                        setAnnouncement(emptyAnn);
                        setSavedAnnouncement(emptyAnn);
                    }

                    if (Array.isArray(result.websiteSetting.features) && result.websiteSetting.features.length > 0) {
                        const normalized = normalizeFeatures(result.websiteSetting.features);
                        setFeatures(normalized);
                        setSavedFeatures(normalized);
                    } else {
                        const empty = createEmptyFeatures();
                        setFeatures(empty);
                        setSavedFeatures(empty);
                    }

                    if (result.websiteSetting.aboutus) {
                        const normalizedAboutUs = normalizeAboutUs(result.websiteSetting.aboutus);
                        setAboutUs(normalizedAboutUs);
                        setSavedAboutUs(normalizedAboutUs);
                    } else {
                        const emptyAboutUs = createEmptyAboutUs();
                        setAboutUs(emptyAboutUs);
                        setSavedAboutUs(emptyAboutUs);
                    }

                    if (Array.isArray(result.websiteSetting.showcases)) {
                        const normalizedShowcases = normalizeShowcases(result.websiteSetting.showcases);
                        setShowcases(normalizedShowcases);
                        setSavedShowcases(normalizedShowcases);
                    } else {
                        setShowcases([]);
                        setSavedShowcases([]);
                    }
                }
                if (result.subdomain) {
                    setSubdomain(result.subdomain);
                }
            } else {
                setWarningMessage(result.message || translations.servererror);
                setShowWarning(true);
            }
        } catch (error) {
            console.error('Error fetching website setting:', error);
            setWarningMessage(translations.servererrorloadingwebsitesetting);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [adminPanelBackendPath, ownerId, id, token, logoutUser, navigate]);

    useEffect(() => {
        fetchWebsiteSetting();
    }, [fetchWebsiteSetting]);

    useEffect(() => {
        if (businessData?.subdomain) {
            setSubdomain(businessData.subdomain);
        }
    }, [businessData]);

    const isAnnouncementDirty = announcement.showAnnouncement !== savedAnnouncement.showAnnouncement ||
        announcement.announcementText !== savedAnnouncement.announcementText;
    const isGeneralDirty = (showWebsite !== savedShowWebsite) || isAnnouncementDirty;
    const isFeaturesDirty = JSON.stringify(features) !== JSON.stringify(savedFeatures);
    const isAboutUsDirty = JSON.stringify(aboutUs) !== JSON.stringify(savedAboutUs);
    const isShowcasesDirty = JSON.stringify(showcases) !== JSON.stringify(savedShowcases);
    const isDirty = activeSubTab === 0 ? isGeneralDirty : activeSubTab === 1 ? isFeaturesDirty : activeSubTab === 2 ? isShowcasesDirty : isAboutUsDirty;

    const handleCancelEdit = () => {
        if (activeSubTab === 0) {
            setShowWebsite(savedShowWebsite);
            setAnnouncement(savedAnnouncement);
        } else if (activeSubTab === 1) {
            setFeatures(savedFeatures);
        } else if (activeSubTab === 2) {
            setShowcases(savedShowcases);
        } else {
            setAboutUs(savedAboutUs);
        }
    };

    const handleToggleWebsite = (e, checked) => {
        if (updating) return;
        const nextVal = typeof checked === 'boolean' ? checked : (e?.target?.checked !== undefined ? e.target.checked : !showWebsite);
        setShowWebsite(nextVal);
    };

    const handleFeatureChange = (index, field, value) => {
        setFeatures((prev) => {
            const next = [...prev];
            next[index] = { ...next[index], [field]: value };
            return next;
        });
    };

    const handleAboutUsChange = (field, value) => {
        setAboutUs((prev) => ({
            ...prev,
            [field]: value
        }));
    };

    const handleAboutUsBadgeChange = (badgeIndex, value) => {
        setAboutUs((prev) => {
            const badges = [...prev.heroBadges];
            badges[badgeIndex] = value;
            return {
                ...prev,
                heroBadges: badges
            };
        });
    };

    const handlePillarChange = (pillarIndex, field, value) => {
        setAboutUs((prev) => {
            const nextPillars = [...prev.pillars];
            nextPillars[pillarIndex] = {
                ...nextPillars[pillarIndex],
                [field]: value
            };
            return {
                ...prev,
                pillars: nextPillars
            };
        });
    };

    const handleUpdate = async () => {
        if (!isDirty || updating) return;
        if (!CheckToken(token, logoutUser, navigate)) return;

        setUpdating(true);
        try {
            const sanitizedFeatures = features.map((f) => {
                const item = {
                    title: String(f.title || '').trim(),
                    desc: String(f.desc || '').trim(),
                    icon: String(f.icon || 'delivery').trim(),
                    iconClass: String(f.iconClass || 'feature-icon-green').trim(),
                };
                if (f._id) item._id = f._id;
                return item;
            });

            const sanitizedAboutUs = {
                ...aboutUs,
                pillars: (aboutUs.pillars || []).map((p) => {
                    const item = {
                        title: String(p.title || '').trim(),
                        text: String(p.text || '').trim(),
                        icon: String(p.icon || 'organic').trim(),
                        colorClass: String(p.colorClass || 'green').trim(),
                    };
                    if (p._id) item._id = p._id;
                    return item;
                })
            };

            const sanitizedShowcases = showcases.map((s, idx) => {
                const type = s.type || 'item';
                const clean = {
                    title: String(s.title || '').trim(),
                    subtitle: String(s.subtitle || '').trim(),
                    tag: String(s.tag || '').trim(),
                    tagColor: String(s.tagColor || 'pill-emerald').trim(),
                    type,
                    status: s.status !== undefined ? Boolean(s.status) : true,
                    order: !isNaN(Number(s.order)) ? Number(s.order) : idx,
                };

                if (s._id) {
                    clean._id = s._id;
                }

                if (type === 'menu') {
                    const ids = Array.isArray(s.menuIds) && s.menuIds.length > 0
                        ? s.menuIds.map(Number).filter((n) => !isNaN(n))
                        : (s.menuId !== null && s.menuId !== undefined && s.menuId !== '' ? [Number(s.menuId)] : []);
                    if (ids.length > 0) clean.menuIds = ids;
                } else if (type === 'category') {
                    const ids = Array.isArray(s.categoryIds) && s.categoryIds.length > 0
                        ? s.categoryIds.map(Number).filter((n) => !isNaN(n))
                        : (s.categoryId !== null && s.categoryId !== undefined && s.categoryId !== '' ? [Number(s.categoryId)] : []);
                    if (ids.length > 0) clean.categoryIds = ids;
                } else if (type === 'item') {
                    clean.itemIds = Array.isArray(s.itemIds) ? s.itemIds.map(Number).filter((n) => !isNaN(n)) : [];
                } else if (type === 'combo') {
                    clean.comboIds = Array.isArray(s.comboIds) ? s.comboIds.map(Number).filter((n) => !isNaN(n)) : [];
                } else if (type === 'unlimited') {
                    clean.unlimitedIds = Array.isArray(s.unlimitedIds) ? s.unlimitedIds.map(Number).filter((n) => !isNaN(n)) : [];
                }

                return clean;
            });

            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/UpdateWebsiteSetting/${ownerId}/${id}`, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin'
                },
                body: JSON.stringify({
                    showwebsite: showWebsite,
                    features: sanitizedFeatures,
                    aboutus: sanitizedAboutUs,
                    announcement: announcement,
                    showcases: sanitizedShowcases
                })
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                setSavedShowWebsite(showWebsite);
                if (result.websiteSetting?.announcement) {
                    const normalizedAnn = normalizeAnnouncement(result.websiteSetting.announcement);
                    setSavedAnnouncement(normalizedAnn);
                    setAnnouncement(normalizedAnn);
                } else {
                    setSavedAnnouncement(announcement);
                }

                if (result.websiteSetting?.features) {
                    setSavedFeatures(result.websiteSetting.features);
                    setFeatures(result.websiteSetting.features);
                } else {
                    setSavedFeatures(features);
                }

                if (result.websiteSetting?.aboutus) {
                    const normalizedAbout = normalizeAboutUs(result.websiteSetting.aboutus);
                    setSavedAboutUs(normalizedAbout);
                    setAboutUs(normalizedAbout);
                } else {
                    setSavedAboutUs(aboutUs);
                }

                if (Array.isArray(result.websiteSetting?.showcases)) {
                    const normalizedShowcases = normalizeShowcases(result.websiteSetting.showcases);
                    setSavedShowcases(normalizedShowcases);
                    setShowcases(normalizedShowcases);
                } else {
                    setSavedShowcases(showcases);
                }

                setAlert({
                    open: true,
                    message: translations.websitesettingupdated,
                    severity: 'success'
                });
            } else {
                setWarningMessage(result.message || translations.servererror);
                setShowWarning(true);
            }
        } catch (error) {
            console.error('Error updating website setting:', error);
            setWarningMessage(translations.servererrorupdatingwebsitesetting);
            setShowWarning(true);
        } finally {
            setUpdating(false);
        }
    };

    if (loading) {
        return <LoadingSpinner type="form" fields={6} />;
    }

    return (
        <div className="websitesettings-tab-container">
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {alert.open && (
                <AlertMessage
                    message={alert.message}
                    severity={alert.severity}
                    onClose={() => setAlert({ ...alert, open: false })}
                />
            )}

            {/* Horizontal Sub-Tabs */}
            <div className="horizontal-tabs websitesettings-subtabs" role="tablist" aria-label={translations.websitesettingsubtabs}>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeSubTab === 0}
                    className={`tab-button ${activeSubTab === 0 ? 'active' : ''}`}
                    onClick={() => setActiveSubTab(0)}
                >
                    <TuneIcon className="tab-icon" />
                    <span>{translations.generalsetting}</span>
                    {isGeneralDirty && <span className="tab-dirty-indicator" title={translations.unsavedchanges} />}
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeSubTab === 1}
                    className={`tab-button ${activeSubTab === 1 ? 'active' : ''}`}
                    onClick={() => setActiveSubTab(1)}
                >
                    <ViewCarouselIcon className="tab-icon" />
                    <span>{translations.featurecards}</span>
                    {isFeaturesDirty && <span className="tab-dirty-indicator" title={translations.unsavedchanges} />}
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeSubTab === 2}
                    className={`tab-button ${activeSubTab === 2 ? 'active' : ''}`}
                    onClick={() => setActiveSubTab(2)}
                >
                    <RestaurantMenuIcon className="tab-icon" />
                    <span>{translations.showcaselists}</span>
                    {isShowcasesDirty && <span className="tab-dirty-indicator" title={translations.unsavedchanges} />}
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeSubTab === 3}
                    className={`tab-button ${activeSubTab === 3 ? 'active' : ''}`}
                    onClick={() => setActiveSubTab(3)}
                >
                    <InfoOutlinedIcon className="tab-icon" />
                    <span>{translations.aboutus}</span>
                    {isAboutUsDirty && <span className="tab-dirty-indicator" title={translations.unsavedchanges} />}
                </button>
            </div>

            <div className="websitesettings-card">

                {/* Header section with contextual description and action buttons */}
                <div className="websitesettings-header">
                    <div className="websitesettings-header-info">
                        <div className="websitesettings-title-wrap">
                            {activeSubTab === 0 ? (
                                <LanguageIcon className="websitesettings-header-icon" />
                            ) : activeSubTab === 1 ? (
                                <ViewCarouselIcon className="websitesettings-header-icon" />
                            ) : activeSubTab === 2 ? (
                                <RestaurantMenuIcon className="websitesettings-header-icon" />
                            ) : (
                                <InfoOutlinedIcon className="websitesettings-header-icon" />
                            )}
                            <h4 className="websitesettings-title">
                                {activeSubTab === 0
                                    ? translations.websitesetting
                                    : activeSubTab === 1
                                        ? translations.featurecards
                                        : activeSubTab === 2
                                            ? translations.showcaselists
                                            : translations.aboutus}
                            </h4>
                        </div>
                        <p className="websitesettings-desc">
                            {activeSubTab === 0
                                ? translations.showwebsitedesc
                                : activeSubTab === 1
                                    ? translations.featurecardsdesc
                                    : activeSubTab === 2
                                        ? translations.showcaselistsdesc
                                        : translations.aboutusdesc}
                        </p>
                    </div>

                    <div className="websitesettings-toolbar-actions">
                        {isDirty && (
                            <button
                                type="button"
                                className="btn btn-secondary cancelbtn"
                                onClick={handleCancelEdit}
                                disabled={updating}
                            >
                                {translations.cancel}
                            </button>
                        )}
                        <button
                            type="button"
                            className="btn btn-primary update-settings-btn"
                            onClick={handleUpdate}
                            disabled={!isDirty || updating}
                        >
                            {updating
                                ? translations.updating
                                : translations.update}
                        </button>
                    </div>
                </div>

                {/* Sub-tab 0: General / Status */}
                {activeSubTab === 0 && (
                    <div className="websitesettings-list">
                        <div className="websitesetting-item">
                            <div className="websitesetting-info">
                                <h5 className="websitesetting-label">{translations.showwebsite}</h5>
                                <p className="websitesetting-description">
                                    {showWebsite
                                        ? translations.websitevisiblemsg
                                        : translations.websitehiddenmsg}
                                </p>
                                {subdomain && websiteDomain && (
                                    <a
                                        href={`${protocol}${subdomain}.${websiteDomain}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="websitesetting-url-badge"
                                        title={`${protocol}${subdomain}.${websiteDomain}`}
                                    >
                                        <LanguageIcon className="badge-icon" />
                                        <span>{subdomain}.{websiteDomain}</span>
                                        <OpenInNewIcon className="open-icon" />
                                    </a>
                                )}
                            </div>

                            <div className="websitesetting-control">
                                <CustomSwitch
                                    checked={showWebsite}
                                    onChange={handleToggleWebsite}
                                    disabled={updating}
                                />
                            </div>
                        </div>

                        {/* Top Announcement Bar Item */}
                        <div className="websitesetting-item websitesetting-announcement-card">
                            <div className="websitesetting-announcement-top">
                                <div className="websitesetting-info">
                                    <div className="websitesetting-item-title-row">
                                        <CampaignIcon className="item-title-icon" />
                                        <h5 className="websitesetting-label">
                                            {translations.topannouncementbar}
                                        </h5>
                                    </div>
                                    <p className="websitesetting-description">
                                        {translations.topannouncementdesc}
                                    </p>
                                </div>
                                <div className="websitesetting-control">
                                    <CustomSwitch
                                        checked={announcement.showAnnouncement}
                                        onChange={(e, checked) => {
                                            const nextVal = typeof checked === 'boolean' ? checked : (e?.target?.checked !== undefined ? e.target.checked : !announcement.showAnnouncement);
                                            setAnnouncement(prev => ({ ...prev, showAnnouncement: nextVal }));
                                        }}
                                        disabled={updating}
                                    />
                                </div>
                            </div>

                            <div className="websitesetting-announcement-body">
                                <div className="form-group">
                                    <label htmlFor="announcement-text-input">
                                        {translations.announcementtext}
                                    </label>
                                    <input
                                        type="text"
                                        id="announcement-text-input"
                                        className="form-control"
                                        placeholder={translations.announcementtextplaceholder}
                                        value={announcement.announcementText}
                                        onChange={(e) => setAnnouncement(prev => ({ ...prev, announcementText: e.target.value.slice(0, 100) }))}
                                        maxLength={100}
                                        disabled={!announcement.showAnnouncement || updating}
                                        autoComplete="off"
                                    />
                                    <span className="input-character-counter">
                                        {(announcement.announcementText || '').length} / 100
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Sub-tab 1: Feature Cards Editor */}
                {activeSubTab === 1 && (
                    <div className="feature-cards-manager">
                        {/* 1. Live Interactive Preview */}
                        <div className="feature-preview-section">
                            <div className="preview-header">
                                <span className="preview-label">{translations.livepreview}</span>
                                <span className="preview-hint">({subdomain ? `${subdomain}.${websiteDomain}` : 'Website'})</span>
                            </div>
                            <div className="preview-cards-grid">
                                {features.map((item, index) => (
                                    <div key={item._id || index} className="preview-card">
                                        <div className={`preview-icon-wrapper ${item.iconClass || 'feature-icon-green'}`}>
                                            {renderFeatureIcon(item.icon)}
                                        </div>
                                        <div className="preview-card-body">
                                            <span className="preview-card-title">{item.title || `Feature #${index + 1}`}</span>
                                            <span className="preview-card-desc">{item.desc || translations.carddescplaceholder}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* 2. Four Cards Customization Grid */}
                        <div className="cards-editor-grid">
                            {features.map((card, idx) => (
                                <div key={card._id || idx} className="card-editor-box">
                                    <div className="card-editor-header">
                                        <div className="card-editor-tag">
                                            <span className="tag-text">{translations.card} #{idx + 1}</span>
                                        </div>
                                        <span className="card-preview-mini">
                                            <span className={`preview-mini-icon ${card.iconClass || 'feature-icon-green'}`}>
                                                {renderFeatureIcon(card.icon)}
                                            </span>
                                        </span>
                                    </div>

                                    <div className="card-editor-fields">
                                        {/* Title Input */}
                                        <div className="form-group">
                                            <label htmlFor={`card-title-${idx}`}>
                                                {translations.cardtitle} <span className="required-star">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                id={`card-title-${idx}`}
                                                className="form-control"
                                                value={card.title}
                                                maxLength={50}
                                                placeholder={translations.cardtitleplaceholder}
                                                onChange={(e) => handleFeatureChange(idx, 'title', e.target.value)}
                                                autoComplete="off"
                                            />
                                        </div>

                                        {/* Description Input */}
                                        <div className="form-group">
                                            <label htmlFor={`card-desc-${idx}`}>
                                                {translations.carddesc} <span className="required-star">*</span>
                                            </label>
                                            <textarea
                                                id={`card-desc-${idx}`}
                                                className="form-control"
                                                rows={2}
                                                value={card.desc}
                                                maxLength={120}
                                                placeholder={translations.carddescplaceholder}
                                                onChange={(e) => handleFeatureChange(idx, 'desc', e.target.value)}
                                                autoComplete="off"
                                            />
                                        </div>

                                        {/* Icon Selector */}
                                        <div className="form-group">
                                            <label>{translations.selecticon}</label>
                                            <div className="icon-selector-row">
                                                {ICON_OPTIONS.map((opt) => {
                                                    const IconCmp = opt.Icon;
                                                    const isSelected = card.icon === opt.value;
                                                    return (
                                                        <Tooltip key={opt.value} title={translations[opt.labelKey]} arrow>
                                                            <button
                                                                type="button"
                                                                className={`icon-chip-btn ${isSelected ? 'selected' : ''}`}
                                                                onClick={() => handleFeatureChange(idx, 'icon', opt.value)}
                                                                aria-label={translations[opt.labelKey]}
                                                            >
                                                                <IconCmp className="icon-svg" />
                                                            </button>
                                                        </Tooltip>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* Color Theme Selector */}
                                        <div className="form-group">
                                            <label>{translations.colortheme}</label>
                                            <div className="color-selector-row">
                                                {COLOR_OPTIONS.map((clr) => {
                                                    const isSelected = card.iconClass === clr.value;
                                                    return (
                                                        <Tooltip key={clr.value} title={translations[clr.labelKey]} arrow>
                                                            <button
                                                                type="button"
                                                                className={`color-chip-btn ${isSelected ? 'selected' : ''}`}
                                                                style={{
                                                                    '--chip-color': clr.color,
                                                                    '--chip-bg': clr.bg
                                                                }}
                                                                onClick={() => handleFeatureChange(idx, 'iconClass', clr.value)}
                                                                aria-label={clr.label}
                                                            >
                                                                <span className="color-dot" style={{ backgroundColor: clr.color }} />
                                                                <span className="color-name">{clr.label}</span>
                                                            </button>
                                                        </Tooltip>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Sub-tab 2: Dynamic Showcase Lists */}
                {activeSubTab === 2 && (
                    <ShowcaseListsSubTab
                        showcases={showcases}
                        setShowcases={setShowcases}
                        ownerId={ownerId}
                        token={token}
                        translations={translations}
                        adminPanelBackendPath={adminPanelBackendPath}
                    />
                )}

                {/* Sub-tab 3: About Us Editor */}
                {activeSubTab === 3 && (
                    <div className="aboutus-manager">
                        {/* 1. Hero Banner Story */}
                        <div className="aboutus-editor-card">
                            <div className="aboutus-card-head aboutus-card-header">
                                <div className="card-badge">{translations.section} 1</div>
                                <h5 className="aboutus-card-title">{translations.aboutusherosection}</h5>
                                <p className="aboutus-card-desc">
                                    {translations.aboutusherodesc}
                                </p>
                            </div>
                            <div className="aboutus-form-grid">
                                <div className="form-group">
                                    <label>{translations.badgetagline}</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder={translations.badgetaglineplaceholder}
                                        value={aboutUs.heroBadge}
                                        onChange={(e) => handleAboutUsChange('heroBadge', e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                                <div className="form-group">
                                    <label>{translations.mainheadline}</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder={translations.mainheadlineplaceholder}
                                        value={aboutUs.heroTitle}
                                        onChange={(e) => handleAboutUsChange('heroTitle', e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                                <div className="form-group full-width">
                                    <label>{translations.highlightbrand}</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder={businessData?.businessname || translations.businessname}
                                        value={aboutUs.heroHighlight}
                                        onChange={(e) => handleAboutUsChange('heroHighlight', e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                                <div className="form-group full-width">
                                    <label>{translations.leadstory}</label>
                                    <textarea
                                        className="form-control form-textarea"
                                        rows={3}
                                        placeholder={translations.leadstoryplaceholder}
                                        value={aboutUs.heroLead}
                                        onChange={(e) => handleAboutUsChange('heroLead', e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                                <div className="form-group full-width">
                                    <label>{translations.herobadges}</label>
                                    <div className="badges-input-row">
                                        {[0, 1, 2].map((bIdx) => (
                                            <input
                                                key={bIdx}
                                                type="text"
                                                className="form-control"
                                                placeholder={
                                                    bIdx === 0
                                                        ? translations.featurebadge1placeholder
                                                        : bIdx === 1
                                                            ? translations.featurebadge2placeholder
                                                            : translations.featurebadge3placeholder
                                                }
                                                value={aboutUs.heroBadges[bIdx] || ''}
                                                onChange={(e) => handleAboutUsBadgeChange(bIdx, e.target.value)}
                                                autoComplete="off"
                                            />
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 2. Core Pillars ("Why Dine With Us") */}
                        <div className="aboutus-editor-card">
                            <div className="aboutus-card-head aboutus-card-header">
                                <div className="card-badge">{translations.section} 2</div>
                                <h5 className="aboutus-card-title">{translations.aboutusvaluessection}</h5>
                                <p className="aboutus-card-desc">
                                    {translations.aboutusvaluesdesc}
                                </p>
                            </div>
                            <div className="aboutus-form-grid">
                                <div className="form-group">
                                    <label>{translations.sectionkicker}</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder={translations.sectionkickerplaceholder}
                                        value={aboutUs.valuesSubtitle}
                                        onChange={(e) => handleAboutUsChange('valuesSubtitle', e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                                <div className="form-group">
                                    <label>{translations.sectiontitle}</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder={translations.sectiontitleplaceholder}
                                        value={aboutUs.valuesTitle}
                                        onChange={(e) => handleAboutUsChange('valuesTitle', e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                                <div className="form-group full-width">
                                    <label>{translations.sectiondescription}</label>
                                    <textarea
                                        className="form-control form-textarea"
                                        rows={2}
                                        placeholder={translations.sectiondescriptionplaceholder}
                                        value={aboutUs.valuesDesc}
                                        onChange={(e) => handleAboutUsChange('valuesDesc', e.target.value)}
                                    />
                                </div>
                            </div>

                            {/* 4 Pillar Cards */}
                            <div className="pillars-editor-grid">
                                {aboutUs.pillars.map((pillar, idx) => {
                                    return (
                                        <div key={pillar._id || idx} className="pillar-editor-box">
                                            <div className="pillar-editor-head pillar-editor-header">
                                                <div className="pillar-editor-tag">
                                                    <span className="slot-badge">#{idx + 1}</span>
                                                    <span className="tag-text">{translations.pillar} #{idx + 1}</span>
                                                </div>
                                                <div
                                                    className="pillar-preview-icon"
                                                    style={{
                                                        backgroundColor: getPillarColorBg(pillar.colorClass),
                                                        color: getPillarColor(pillar.colorClass)
                                                    }}
                                                >
                                                    {renderFeatureIcon(pillar.icon)}
                                                </div>
                                            </div>

                                            <div className="pillar-editor-fields">
                                                <div className="form-group">
                                                    <label>{translations.headline}</label>
                                                    <input
                                                        type="text"
                                                        className="form-control"
                                                        placeholder={translations.pillartitleplaceholder}
                                                        value={pillar.title}
                                                        onChange={(e) => handlePillarChange(idx, 'title', e.target.value)}
                                                        autoComplete="off"
                                                    />
                                                </div>
                                                <div className="form-group">
                                                    <label>{translations.description}</label>
                                                    <textarea
                                                        className="form-control form-textarea"
                                                        rows={2}
                                                        placeholder={translations.pillardescplaceholder}
                                                        value={pillar.text}
                                                        onChange={(e) => handlePillarChange(idx, 'text', e.target.value)}
                                                        autoComplete="off"
                                                    />
                                                </div>

                                                {/* Icon Selector */}
                                                <div className="form-group">
                                                    <label>{translations.icon}</label>
                                                    <div className="mini-icons-row">
                                                        {ICON_OPTIONS.map((opt) => {
                                                            const IconCmp = opt.Icon;
                                                            const isSelected = pillar.icon === opt.value;
                                                            return (
                                                                <Tooltip key={opt.value} title={translations[opt.labelKey]} arrow>
                                                                    <button
                                                                        type="button"
                                                                        className={`mini-icon-btn ${isSelected ? 'selected' : ''}`}
                                                                        onClick={() => handlePillarChange(idx, 'icon', opt.value)}
                                                                        aria-label={translations[opt.labelKey]}
                                                                    >
                                                                        <IconCmp className="icon-svg" />
                                                                    </button>
                                                                </Tooltip>
                                                            );
                                                        })}
                                                    </div>
                                                </div>

                                                {/* Color Selector */}
                                                <div className="form-group">
                                                    <label>{translations.colortheme}</label>
                                                    <div className="color-selector-row">
                                                        {PILLAR_COLOR_OPTIONS.map((clr) => {
                                                            const isSelected = pillar.colorClass === clr.value;
                                                            return (
                                                                <Tooltip key={clr.value} title={translations[clr.labelKey]} arrow>
                                                                    <button
                                                                        type="button"
                                                                        className={`color-chip-btn ${isSelected ? 'selected' : ''}`}
                                                                        style={{
                                                                            '--chip-color': clr.color,
                                                                            '--chip-bg': clr.bg
                                                                        }}
                                                                        onClick={() => handlePillarChange(idx, 'colorClass', clr.value)}
                                                                        aria-label={clr.label}
                                                                    >
                                                                        <span className="color-dot" style={{ backgroundColor: clr.color }} />
                                                                        <span className="color-name">{clr.label}</span>
                                                                    </button>
                                                                </Tooltip>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* 3. Culinary Story & Chef's Quote */}
                        <div className="aboutus-editor-card">
                            <div className="aboutus-card-head aboutus-card-header">
                                <div className="card-badge">{translations.section} 3</div>
                                <h5 className="aboutus-card-title">{translations.aboutusquotesection}</h5>
                                <p className="aboutus-card-desc">
                                    {translations.aboutusquotedesc}
                                </p>
                            </div>
                            <div className="aboutus-form-grid">
                                <div className="form-group full-width">
                                    <label>{translations.storyquote}</label>
                                    <textarea
                                        className="form-control form-textarea"
                                        rows={3}
                                        placeholder={translations.storyquoteplaceholder}
                                        value={aboutUs.storyQuote}
                                        onChange={(e) => handleAboutUsChange('storyQuote', e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                                <div className="form-group full-width">
                                    <label>{translations.storyauthor}</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder={translations.storyauthorplaceholder}
                                        value={aboutUs.storyAuthor}
                                        onChange={(e) => handleAboutUsChange('storyAuthor', e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* 4. Call To Action (CTA) Strip */}
                        <div className="aboutus-editor-card">
                            <div className="aboutus-card-head aboutus-card-header">
                                <div className="card-badge">{translations.section} 4</div>
                                <h5 className="aboutus-card-title">{translations.aboutusctasection}</h5>
                                <p className="aboutus-card-desc">
                                    {translations.aboutusctadesc}
                                </p>
                            </div>
                            <div className="aboutus-form-grid">
                                <div className="form-group full-width">
                                    <label>{translations.ctaheading}</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder={translations.ctaheadingplaceholder}
                                        value={aboutUs.ctaTitle}
                                        onChange={(e) => handleAboutUsChange('ctaTitle', e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                                <div className="form-group full-width">
                                    <label>{translations.ctadescription}</label>
                                    <textarea
                                        className="form-control form-textarea"
                                        rows={2}
                                        placeholder={translations.ctadescriptionplaceholder}
                                        value={aboutUs.ctaDesc}
                                        onChange={(e) => handleAboutUsChange('ctaDesc', e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                                <div className="form-group">
                                    <label>{translations.menubuttontext}</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder={translations.menubuttontextplaceholder}
                                        value={aboutUs.ctaMenuBtnText}
                                        onChange={(e) => handleAboutUsChange('ctaMenuBtnText', e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                                <div className="form-group">
                                    <label>{translations.bookingbuttontext}</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder={translations.bookingbuttontextplaceholder}
                                        value={aboutUs.ctaBookingBtnText}
                                        onChange={(e) => handleAboutUsChange('ctaBookingBtnText', e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default WebsiteSettingTab;
