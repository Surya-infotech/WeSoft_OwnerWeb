import ExportButton from '../Custom/ExportButton';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetBanner from '../../Components/Marketing/Banner/GetBanner';
import { useAuth } from '../../Middleware/Auth';
import { useLanguage } from '../../Context/useLanguage';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import "../../Scss/Marketing/Banner/banner.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import usePermissions from '../../Hooks/usePermissions';

const Banner = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);
    const { canAdd, canExport } = usePermissions();

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Banners) document.title = translations.Banners + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    const handleAddNewClick = () => navigate('/Marketing/AddBanner');

    const handleExport = async (format) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Marketing/GetBanners/${ownerId}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }
            if (!response.ok) {
                setWarningMessage(data.message || translations.servererror);
                setExportLoading(false);
                return;
            }
            const banners = Array.isArray(data) ? data : (data.banners || []);
            const activeLabel = translations.active;
            const inactiveLabel = translations.inactive;

            exportTableData({
                format,
                title: translations.Banners,
                headers: [
                    translations.title,
                    translations.bannerlevel,
                    translations.bannertag,
                    translations.business,
                    translations.branch,
                    translations.bannerorder,
                    translations.status,
                ],
                rows: banners.map((b) => [
                    `${b.titlePrefix || ''} ${b.titleHighlight || ''}`.trim() || '-',
                    b.bannerLevel === 'branch' ? (translations.branchlevel) : (translations.businesslevel),
                    b.tag || '-',
                    b.businessname || '-',
                    b.branchname || '-',
                    String(b.order ?? 0),
                    b.status ? activeLabel : inactiveLabel,
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (<>
        <div className="Banner-container">
            <div className="banner-container">
                <h6 className="banner-headingname">{translations.Banners}</h6>
                <div className="banner-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="banner-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {canAdd('banner') && (
                            <button className="add-new-btn" onClick={handleAddNewClick}>
                                {translations.addNew}
                            </button>
                        )}
                        {canExport('banner') && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>
                    <GetBanner searchValue={searchValue} />
                </div>
            </div>
        </div>
    </>);
};

export default Banner;
