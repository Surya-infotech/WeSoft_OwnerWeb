import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useLocation } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import "../../../Scss/Main/Business/businessoverview.scss";
import OverviewTab from './OverviewTab';
import BranchesTab from './BranchesTab';
import EmployeesTab from './EmployeesTab';
import GalleryTab from './GalleryTab';
import WebsiteSettingTab from './WebsiteSettingTab';

const BusinessOverview = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const [activeTab, setActiveTab] = useState(0);
    const [businessData, setBusinessData] = useState(null);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (location.state?.activeTab !== undefined) {
            setActiveTab(location.state.activeTab);
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state, navigate, location.pathname]);

    useEffect(() => {
        if (businessData?.businessname && translations.businessoverview) {
            document.title = `${businessData.businessname} - ${translations.businessoverview} | ${softwareName}`;
        }
    }, [translations, businessData, softwareName]);

    const handleDataLoad = useCallback((data) => {
        setBusinessData(data);
    }, []);

    const tabs = [
        {
            title: translations.overview,
            content: <OverviewTab onDataLoad={handleDataLoad} />
        },
        {
            title: translations.Branches,
            content: <BranchesTab />
        },
        {
            title: translations.Employee,
            content: <EmployeesTab />
        },
        {
            title: translations.gallery,
            content: <GalleryTab />
        },
        {
            title: translations.websitesetting,
            content: <WebsiteSettingTab businessData={businessData} />
        },
    ];

    return (<>
        <div className="BusinessOverview-container">
            <div className="businessoverview-container">
                <div className="businessoverview-header">
                    <div className="businessoverview-header__titles">
                        <h6 className="businessoverview-headingname">
                            {businessData?.businessname ? `${businessData.businessname} - ` : ""}{translations.businessoverview}
                        </h6>
                    </div>
                    <button
                        type="button"
                        className="businessoverview-back"
                        onClick={() => navigate('/Management/Business')}
                    >
                        <ArrowBackIcon className="businessoverview-back-icon" aria-hidden />
                        {translations.back}
                    </button>
                </div>
                <div className="tabs-container">
                    <div className="horizontal-tabs" role="tablist" aria-label={translations.businessoverview}>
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
    </>);
}

export default BusinessOverview;