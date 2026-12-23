import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useLocation } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import OverviewTab from './OverviewTab';
import BranchHoursTab from './BranchHoursTab';
import BranchEmployeesTab from './BranchEmployeesTab';
import BranchGalleryTab from './BranchGalleryTab';
import BranchSettingsTab from './BranchSettingsTab';
import BranchCustomPrintTab from './BranchCustomPrintTab';
import BranchKotStationsTab from './BranchKotStationsTab';
import BranchPosStationsTab from './BranchPosStationsTab';
import "../../../Scss/Main/Branch/branchoverview.scss";

const BranchOverview = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const [branchData, setBranchData] = useState(null);
    const [activeTab, setActiveTab] = useState(0);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (location.state?.activeTab !== undefined) {
            setActiveTab(location.state.activeTab);
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state, navigate, location.pathname]);

    useEffect(() => {
        if (branchData?.branchname && translations.branchoverview) {
            document.title = `${branchData.branchname} - ${translations.branchoverview} | ${softwareName}`;
        }
    }, [translations, branchData, softwareName]);

    const handleDataLoad = useCallback((data) => {
        setBranchData(data);
    }, []);

    const handleBackClick = () => {
        navigate('/Management/Branches');
    };

    const tabs = [
        {
            title: translations.overview,
            content: <OverviewTab onDataLoad={handleDataLoad} />
        },
        {
            title: translations.timeslots,
            content: <BranchHoursTab />
        },
        {
            title: translations.Employee,
            content: <BranchEmployeesTab />
        },
        {
            title: translations.gallery,
            content: <BranchGalleryTab />
        },
        {
            title: translations.kotstations,
            content: <BranchKotStationsTab branchData={branchData} />
        },
        {
            title: translations.posstations,
            content: <BranchPosStationsTab branchData={branchData} />
        },
        {
            title: translations.customprint,
            content: <BranchCustomPrintTab branchData={branchData} />
        },
        {
            title: translations.Setting,
            content: <BranchSettingsTab />
        },
    ];

    return (<>
        <div className="BranchOverview-container">
            <div className="branchoverview-container">
                <div className="branchoverview-header">
                    <div className="branchoverview-header__titles">
                        <h6 className="branchoverview-headingname">
                            {branchData?.branchname ? `${branchData.branchname} - ` : ""}{translations.branchoverview}
                        </h6>
                    </div>
                    <button
                        type="button"
                        className="branchoverview-back"
                        onClick={handleBackClick}
                    >
                        <ArrowBackIcon className="branchoverview-back-icon" aria-hidden />
                        {translations.back}
                    </button>
                </div>
                <div className="tabs-container">
                    <div className="horizontal-tabs" role="tablist" aria-label={translations.branchoverview}>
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
};

export default BranchOverview;
