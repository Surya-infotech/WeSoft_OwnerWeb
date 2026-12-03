import { useEffect, useState } from 'react';
import { useAuth } from '../../Middleware/Auth';
import { useLanguage } from '../../Context/useLanguage';
import "../../Scss/Pages/Partials/ownerfooter.scss";
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { getLandingPageSettings } from '../../utils/landingPageSettings';

const OwnerFooter = () => {
    const { logoutUser } = useAuth();
    const { translations, isRtl } = useLanguage();
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const [footerData, setFooterData] = useState({ copyright: "", maintainedBy: "", version: "" });

    useEffect(() => {
        const fetchFooterData = async () => {
            if (!CheckToken(token, logoutUser, () => { })) return;

            try {
                const data = await getLandingPageSettings();

                if (HandleUnauthorized(data, logoutUser, () => { })) return;

                if (data) {
                    const generalSetting = data.generalSetting || {};

                    setFooterData({
                        copyright: generalSetting.copyright || "",
                        maintainedBy: generalSetting.maintainedby || "",
                        version: generalSetting.version || ""
                    });
                }
            } catch (error) {
                // Keep default values if API fails
                console.log("Failed to fetch footer data, using defaults:", error);
            }
        };

        fetchFooterData();
    }, [token, logoutUser]);

    return (<>
        <footer className={`footer ${isRtl ? 'rtl-footer' : ''}`} dir={isRtl ? 'rtl' : 'ltr'}>
            <div className="footer-layout">
                <div className="footer-left">
                    <span>{isRtl && footerData.copyright ? footerData.copyright.replace(/All Rights reserved/i, 'جميع الحقوق محفوظة') : footerData.copyright}</span>
                </div>
                {footerData.maintainedBy?.trim() && (
                    <div className="footer-center">
                        <span>
                            {translations.maintainedby} <strong>{footerData.maintainedBy}</strong>
                        </span>
                    </div>
                )}
                {footerData.version?.trim() && (
                    <div className="footer-right">
                        <span className="version-value">V ({footerData.version})</span>
                    </div>
                )}
            </div>
        </footer>
    </>);
};

export default OwnerFooter;