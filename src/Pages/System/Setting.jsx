import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import PaymentIcon from '@mui/icons-material/Payment';
import PercentIcon from '@mui/icons-material/Percent';
import PolicyIcon from '@mui/icons-material/Policy';
import SettingsSuggestIcon from '@mui/icons-material/SettingsSuggest';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from "react-router-dom";
import FiscalYear from '../../Components/System/Setting/FiscalYear';
import PaymentGatewaySetting from '../../Components/System/Setting/PaymentGatewaySetting';
import Policy from './Policy';
import Tax from './Tax';
import { useLanguage } from '../../Context/useLanguage';
import "../../Scss/Pages/System/Setting/setting.scss";
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import MiscSetting from '../../Components/System/Setting/MiscSetting';
import { useAuth } from '../../Middleware/Auth';

const Setting = () => {
    const { ownerid } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { isManager } = useAuth();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [activeTabId, setActiveTabId] = useState(isManager ? 'misc' : 'paymentgateway');
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Setting) document.title = translations.Setting + " | " + softwareName;
    }, [translations, softwareName]);

    /** Lower priority number = shown first in the tab list (matching AdminPanel Setting.jsx). */
    const tabs = useMemo(() => {
        const list = isManager
            ? [
                {
                    id: 'misc',
                    priority: 5,
                    title: translations.miscsetting,
                    icon: <SettingsSuggestIcon />,
                    content: <MiscSetting id={ownerid} />
                }
            ]
            : [
                {
                    id: 'paymentgateway',
                    priority: 1,
                    title: translations.paymentgateways,
                    icon: <PaymentIcon />,
                    content: <PaymentGatewaySetting />
                },
                {
                    id: 'tax',
                    priority: 2,
                    title: translations.Taxes,
                    icon: <PercentIcon />,
                    content: <Tax embedded />
                },
                {
                    id: 'fiscalyear',
                    priority: 3,
                    title: translations.fiscalyear,
                    icon: <CalendarMonthIcon />,
                    content: <FiscalYear id={ownerid} />
                },
                {
                    id: 'policies',
                    priority: 4,
                    title: translations.Policies,
                    icon: <PolicyIcon />,
                    content: <Policy embedded />
                },
                {
                    id: 'misc',
                    priority: 5,
                    title: translations.miscsetting,
                    icon: <SettingsSuggestIcon />,
                    content: <MiscSetting id={ownerid} />
                }
            ];
        return list.sort((a, b) => a.priority - b.priority);
    }, [isManager, ownerid, translations]);

    const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];

    useEffect(() => {
        const state = location.state;
        if (!state) return;

        let changed = false;
        const nextState = { ...state };

        if (state.message) {
            setAlertMessage(state.message);
            nextState.message = undefined;
            changed = true;
        }
        if (state.warning) {
            setWarningMessage(state.warning);
            nextState.warning = undefined;
            changed = true;
        }
        if (state.activeTab !== undefined && state.activeTab !== null) {
            const tabState = state.activeTab;
            if (typeof tabState === 'string' && tabs.some((tab) => tab.id === tabState)) {
                setActiveTabId(tabState);
            } else if (typeof tabState === 'number' && tabs[tabState]) {
                setActiveTabId(tabs[tabState].id);
            }
            nextState.activeTab = undefined;
            changed = true;
        }

        if (changed) {
            navigate(location.pathname, { replace: true, state: nextState });
        }
    }, [location, navigate, tabs]);

    return (<>
        <div className="Setting-container">
            <div className="setting-container">
                <h6 className="setting-headingname">{translations.Setting}</h6>
                <div className="setting-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <div className="tabs-container">
                        <div className="vertical-tabs">
                            {tabs.map((tab) => (
                                <div
                                    key={tab.id}
                                    className={`tab-item ${activeTab.id === tab.id ? 'active' : ''}`}
                                    onClick={() => setActiveTabId(tab.id)}
                                >
                                    <span className="tab-icon">{tab.icon}</span>
                                    <span className="tab-title">{tab.title}</span>
                                </div>
                            ))}
                        </div>
                        <div className="tab-content">
                            <div className="tab-content-body">{activeTab.content}</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </>);
};

export default Setting;