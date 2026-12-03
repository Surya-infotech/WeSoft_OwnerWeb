import { Card, CardContent, Typography } from '@mui/material';
import BusinessIcon from '@mui/icons-material/Business';
import GroupsIcon from '@mui/icons-material/Groups';
import RoomServiceIcon from '@mui/icons-material/RoomService';
import EmailIcon from '@mui/icons-material/Email';
import FacebookIcon from '@mui/icons-material/Facebook';
import InstagramIcon from '@mui/icons-material/Instagram';
import TwitterIcon from '@mui/icons-material/Twitter';
import LinkedInIcon from '@mui/icons-material/LinkedIn';
import YouTubeIcon from '@mui/icons-material/YouTube';
import PinterestIcon from '@mui/icons-material/Pinterest';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import ShareIcon from '@mui/icons-material/Share';
import LanguageIcon from '@mui/icons-material/Language';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import "../../../Scss/Main/Business/overviewtab.scss";

const OverviewTab = ({ onDataLoad }) => {
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const websiteDomain = (import.meta.env.VITE_WEBSITE_DOMAIN || "").replace(/^\.+/, "");
    const protocol = typeof window !== "undefined" && window.location.protocol ? `${window.location.protocol}//` : "https://";
    const token = localStorage.getItem(tokenname);
    const { id } = useParams();
    const navigate = useNavigate();
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [loading, setLoading] = useState(true);
    const [businessData, setBusinessData] = useState(null);
    const [overviewData, setOverviewData] = useState({ branchCount: 0, employeeCount: 0, orderCount: 0 });

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchBusinessData = async () => {
            setLoading(true);
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBusinessOverview/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;
                if (response.ok) {
                    const businessInfo = {
                        businessname: result.businessname || "",
                        email: result.email || "",
                        subdomain: result.subdomain || "",
                        imageUrl: result.imageUrl || null,
                        aboutus: result.aboutus || "",
                        socialmedia: result.socialmedia || [],
                        status: result.status !== undefined ? result.status : false
                    };
                    setBusinessData(businessInfo);

                    setOverviewData({
                        branchCount: result.branchCount || 0,
                        employeeCount: result.employeeCount || 0,
                        orderCount: result.totalCompletedOrders || 0
                    });

                    if (onDataLoad) {
                        onDataLoad(businessInfo);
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
                setLoading(false);
            }
        };

        fetchBusinessData();
    }, [adminPanelBackendPath, ownerId, id, token, logoutUser, navigate, translations, onDataLoad]);

    if (loading) {
        return <LoadingSpinner type="detail" />;
    }

    if (!businessData) {
        return (
            <>
                {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
                <div className="no-data-message">
                    <p>{translations.nodatafound}</p>
                </div>
            </>
        );
    }

    const handleBranchCardClick = () => {
        navigate('/Management/Branches', { state: { selectedBusinessId: id } });
    };

    const handleEmployeeCardClick = () => {
        navigate('/Management/Employee', { state: { selectedBusinessId: id } });
    };

    const handleOrderCardClick = () => {
        navigate('/Home/Order', { state: { selectedBusinessId: id } });
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="overview-tab-content">
                <div className="overview-cards">
                    <Card className="overview-card branch-card" onClick={handleBranchCardClick}>
                        <CardContent className="card-content">
                            <Typography variant="h6">{translations.Branches}</Typography>
                            <Typography variant="h4">{overviewData?.branchCount || 0}</Typography>
                        </CardContent>
                        <div className="card-icon-wrap">
                            <BusinessIcon className="card-icon" />
                        </div>
                    </Card>
                    <Card className="overview-card employee-card" onClick={handleEmployeeCardClick}>
                        <CardContent className="card-content">
                            <Typography variant="h6">{translations.Employee}</Typography>
                            <Typography variant="h4">{overviewData?.employeeCount || 0}</Typography>
                        </CardContent>
                        <div className="card-icon-wrap">
                            <GroupsIcon className="card-icon" />
                        </div>
                    </Card>
                    <Card className="overview-card order-card" onClick={handleOrderCardClick}>
                        <CardContent className="card-content">
                            <Typography variant="h6">{translations.Order}</Typography>
                            <Typography variant="h4">{overviewData?.orderCount || 0}</Typography>
                        </CardContent>
                        <div className="card-icon-wrap">
                            <RoomServiceIcon className="card-icon" />
                        </div>
                    </Card>
                </div>
                <div className="business-info-section">
                    {businessData?.imageUrl && (
                        <div className="business-image-container">
                            <img src={businessData.imageUrl} alt={businessData.businessname} className="business-image" />
                        </div>
                    )}
                    <div className="business-details">
                        <h3 className="business-name">{businessData?.businessname || '-'}</h3>
                        <div className="business-contact-info">
                            <p className="business-email">
                                <EmailIcon className="email-icon" />
                                {businessData?.email || '-'}
                            </p>
                            {businessData?.subdomain && (
                                <p className="business-website">
                                    <LanguageIcon className="website-icon" />
                                    <a
                                        href={`${protocol}${businessData.subdomain}.${websiteDomain}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title={`${protocol}${businessData.subdomain}.${websiteDomain}`}
                                    >
                                        <span>{businessData.subdomain}.{websiteDomain}</span>
                                        <OpenInNewIcon className="website-open-icon" />
                                    </a>
                                </p>
                            )}
                        </div>
                    </div>
                    <span className={`status-badge ${businessData?.status ? 'active' : 'inactive'}`}>
                        {businessData?.status ? translations.active : translations.inactive}
                    </span>
                </div>
                {businessData?.aboutus && (
                    <div className="about-us-section">
                        <h4 className="about-us-title">{translations.aboutus}</h4>
                        <p className="about-us-content">{businessData.aboutus}</p>
                    </div>
                )}
                {businessData?.socialmedia && businessData.socialmedia.length > 0 && (
                    <div className="social-media-section">
                        <h4 className="social-media-title">{translations.socialmedia}</h4>
                        <div className="social-media-links">
                            {businessData.socialmedia.map((social, index) => {
                                const getSocialIcon = (platform) => {
                                    switch (platform?.toLowerCase()) {
                                        case 'facebook': return <FacebookIcon className="social-icon" />;
                                        case 'instagram': return <InstagramIcon className="social-icon" />;
                                        case 'twitter': return <TwitterIcon className="social-icon" />;
                                        case 'linkedin': return <LinkedInIcon className="social-icon" />;
                                        case 'youtube': return <YouTubeIcon className="social-icon" />;
                                        case 'pinterest': return <PinterestIcon className="social-icon" />;
                                        case 'snapchat': return <ShareIcon className="social-icon" />;
                                        case 'whatsapp': return <WhatsAppIcon className="social-icon" />;
                                        default: return <LanguageIcon className="social-icon" />;
                                    }
                                };
                                const getTranslatedPlatformName = (platform) => {
                                    switch (platform?.toLowerCase()) {
                                        case 'facebook': return translations.facebook;
                                        case 'instagram': return translations.instagram;
                                        case 'twitter': return translations.twitter;
                                        case 'linkedin': return translations.linkedin;
                                        case 'youtube': return translations.youtube;
                                        case 'pinterest': return translations.pinterest;
                                        case 'snapchat': return translations.snapchat;
                                        case 'whatsapp': return translations.whatsapp;
                                        default: return platform;
                                    }
                                };
                                return (
                                    <a
                                        key={index}
                                        href={social.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="social-media-link"
                                    >
                                        {getSocialIcon(social.platform)}
                                        <span className="social-platform-name">{getTranslatedPlatformName(social.platform)}</span>
                                    </a>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </>
    );
};

export default OverviewTab;