import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useEffect, useState } from 'react';
import { useNavigate, useLocation, useParams } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import usePermissions from '../../../Hooks/usePermissions';
import AssetOverviewTab from './AssetOverviewTab';
import AssetMaintenanceTab from './AssetMaintenanceTab';
import AssetTransfersTab from './AssetTransfersTab';
import "../../../Scss/Asset/AssetList/assetoverview.scss";

const AssetOverview = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { ownerId, token, logoutUser } = useAuth();
    const { branches } = useBranchFiscal();
    const { hasAssetAccess } = useSubscriptionModules();
    const { canEdit } = usePermissions();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [activeTab, setActiveTab] = useState(0);
    const [assetData, setAssetData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);

    useEffect(() => {
        if (location.state?.activeTab !== undefined) {
            setActiveTab(location.state.activeTab);
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state, navigate, location.pathname]);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (assetData?.assetname && translations.assetoverview) {
            document.title = `${assetData.assetname} - ${translations.assetoverview} | ${softwareName}`;
        }
    }, [translations, assetData, softwareName]);

    useEffect(() => {
        if (!id || !CheckToken(token, logoutUser, navigate)) return;

        const fetchAsset = async () => {
            try {
                setLoading(true);
                const res = await fetch(`${backendUrl}/Owner/Asset/GetAsset/${ownerId}/${id}`, {
                    headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
                });
                const data = await res.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (res.ok) {
                    setAssetData(data);
                } else {
                    setWarningMessage(data.message || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchAsset();
    }, [id, ownerId, token, backendUrl, logoutUser, navigate, translations]);

    const handleBackClick = () => {
        if (window.history.state && window.history.state.idx > 0) {
            navigate(-1);
        } else {
            navigate('/Asset/Assets');
        }
    };

    const tabs = [
        {
            title: translations.overview,
            content: (
                <AssetOverviewTab
                    assetData={assetData}
                    branches={branches}
                    onEditClick={() => navigate(`/Asset/EditAsset/${assetData?._id || id}`)}
                    canEditAsset={hasAssetAccess && canEdit('asset')}
                />
            )
        },
        {
            title: translations.maintenance,
            content: <AssetMaintenanceTab assetId={assetData?._id || id} assetData={assetData} />
        },
        {
            title: translations.transfers,
            content: <AssetTransfersTab assetId={assetData?._id || id} assetData={assetData} />
        }
    ];

    if (loading) {
        return <LoadingSpinner type="detail" />;
    }

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="AssetOverview-container">
                <div className="assetoverview-container">
                    <div className="assetoverview-header">
                        <div className="assetoverview-header__titles">
                            <h6 className="assetoverview-headingname">
                                {assetData?.assetname ? `${assetData.assetname} - ` : ""}{translations.assetoverview}
                            </h6>
                        </div>
                        <button
                            type="button"
                            className="assetoverview-back"
                            onClick={handleBackClick}
                        >
                            <ArrowBackIcon className="assetoverview-back-icon" aria-hidden />
                            {translations.back}
                        </button>
                    </div>
                    <div className="tabs-container">
                        <div className="horizontal-tabs" role="tablist" aria-label={translations.assetoverview}>
                            {tabs.map((tab, index) => (
                                <button
                                    key={index}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === index}
                                    className={`tab-button ${activeTab === index ? 'active' : ''}`}
                                    onClick={() => setActiveTab(index)}
                                >
                                    {tab.title}
                                </button>
                            ))}
                        </div>
                        <div className="tab-content">
                            <div className="tab-content-body">{tabs[activeTab].content}</div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default AssetOverview;
