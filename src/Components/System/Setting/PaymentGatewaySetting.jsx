import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import FormSkeleton from '../../../Pages/Custom/FormSkeleton';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import { copyTextToClipboard } from '../../../utils/copyToClipboard';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import Dropdown from '../../Dropdown/Dropdown';
import '../../../Scss/System/Setting/paymentgatewaysetting.scss';

const PROVIDER_DEFS = [
    {
        id: 'razorpay',
        labelKey: 'razorpay',
        iconClass: 'razorpay-icon',
        modeField: 'razorpay_mode',
        modeLabelKey: 'razorpaymode',
        publicField: 'razorpay_key_id',
        publicLabelKey: 'razorpaykeyid',
        publicPlaceholderKey: 'enterrazorpaykeyid',
        secretField: 'razorpay_key_secret',
        secretLabelKey: 'razorpaykeysecret',
        secretPlaceholderKey: 'enterrazorpaykeysecret',
        webhookField: 'razorpay_webhook_secret',
        webhookLabelKey: 'webhooksecret',
        webhookPlaceholderKey: 'enterwebhooksecret',
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M22.436 0l-11.91 7.773-1.174 4.276 6.625-4.297L11.65 24h4.391l6.395-24zM14.26 10.098L3.389 17.166 1.564 24h9.008l3.688-13.902Z" />
            </svg>
        ),
    },
    {
        id: 'stripe',
        labelKey: 'stripe',
        iconClass: 'stripe-icon',
        modeField: 'stripe_mode',
        modeLabelKey: 'stripemode',
        publicField: 'stripe_publishable_key',
        publicLabelKey: 'stripepublishablekey',
        publicPlaceholderKey: 'enterstripepublishablekey',
        secretField: 'stripe_secret_key',
        secretLabelKey: 'stripesecretkey',
        secretPlaceholderKey: 'enterstripesecretkey',
        webhookField: 'stripe_webhook_secret',
        webhookLabelKey: 'webhooksecret',
        webhookPlaceholderKey: 'enterwebhooksecret',
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z" />
            </svg>
        ),
    },
    {
        id: 'paypal',
        labelKey: 'paypal',
        iconClass: 'paypal-icon',
        modeField: 'paypal_mode',
        modeLabelKey: 'paypalmode',
        publicField: 'paypal_client_id',
        publicLabelKey: 'paypalclientid',
        publicPlaceholderKey: 'enterpaypalclientid',
        secretField: 'paypal_secret_key',
        secretLabelKey: 'paypalsecretkey',
        secretPlaceholderKey: 'enterpaypalsecretkey',
        webhookField: 'paypal_webhook_id',
        webhookLabelKey: 'paypalwebhookid',
        webhookPlaceholderKey: 'enterpaypalwebhookid',
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M15.607 4.653H8.941L6.645 19.251H1.82L4.862 0h7.995c3.754 0 6.375 2.294 6.473 5.513-.648-.478-2.105-.86-3.722-.86m6.57 5.546c0 3.41-3.01 6.853-6.958 6.853h-2.493L11.595 24H6.74l1.845-11.538h3.592c4.208 0 7.346-3.634 7.153-6.949a5.24 5.24 0 0 1 2.848 4.686M9.653 5.546h6.408c.907 0 1.942.222 2.363.541-.195 2.741-2.655 5.483-6.441 5.483H8.714Z" />
            </svg>
        ),
    },
];

const INITIAL_GATEWAYS_STATE = {
    razorpay: {
        razorpay_key_id: '',
        razorpay_key_secret: '',
        razorpay_webhook_secret: '',
        razorpay_mode: 'sandbox',
        status: false,
    },
    stripe: {
        stripe_publishable_key: '',
        stripe_secret_key: '',
        stripe_webhook_secret: '',
        stripe_mode: 'sandbox',
        status: false,
    },
    paypal: {
        paypal_client_id: '',
        paypal_secret_key: '',
        paypal_webhook_id: '',
        paypal_mode: 'sandbox',
        status: false,
    },
};

/**
 * Business-level Consumer Payment Gateway Settings component for the Owner Panel.
 */
const PaymentGatewaySetting = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { logoutUser, ownerId, token: authToken } = useAuth();

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const ownerTokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = authToken || localStorage.getItem(ownerTokenName);

    const [businesses, setBusinesses] = useState([]);
    const [selectedBusinessId, setSelectedBusinessId] = useState('');
    const [activeGateway, setActiveGateway] = useState('razorpay');
    const [gatewayForms, setGatewayForms] = useState(INITIAL_GATEWAYS_STATE);
    const [webhookUrls, setWebhookUrls] = useState({});

    const [loadingBusinesses, setLoadingBusinesses] = useState(true);
    const [loadingSettings, setLoadingSettings] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isTesting, setIsTesting] = useState(false);
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');

    const modeOptions = useMemo(
        () => [
            { label: translations.sandbox, value: 'sandbox' },
            { label: translations.live, value: 'live' },
        ],
        [translations.sandbox, translations.live]
    );

    const hydrateGatewayPayload = useCallback((data) => {
        if (!data) return;
        setWebhookUrls(data.webhookUrls || {});
        setGatewayForms({
            razorpay: {
                razorpay_key_id: data.razorpay?.razorpay_key_id || '',
                razorpay_key_secret: data.razorpay?.razorpay_key_secret || '',
                razorpay_webhook_secret: data.razorpay?.razorpay_webhook_secret || '',
                razorpay_mode: data.razorpay?.razorpay_mode || 'sandbox',
                status: Boolean(data.razorpay?.status),
            },
            stripe: {
                stripe_publishable_key: data.stripe?.stripe_publishable_key || '',
                stripe_secret_key: data.stripe?.stripe_secret_key || '',
                stripe_webhook_secret: data.stripe?.stripe_webhook_secret || '',
                stripe_mode: data.stripe?.stripe_mode || 'sandbox',
                status: Boolean(data.stripe?.status),
            },
            paypal: {
                paypal_client_id: data.paypal?.paypal_client_id || '',
                paypal_secret_key: data.paypal?.paypal_secret_key || '',
                paypal_webhook_id: data.paypal?.paypal_webhook_id || '',
                paypal_mode: data.paypal?.paypal_mode || 'sandbox',
                status: Boolean(data.paypal?.status),
            },
        });
    }, []);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate) || !ownerId) return;

        const fetchBusinesses = async () => {
            try {
                setLoadingBusinesses(true);
                const res = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBusinesses_statustrue/${ownerId}`, {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                });
                const data = await res.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;

                const list = res.ok ? (Array.isArray(data) ? data : (data.businesses || [])) : [];
                setBusinesses(list);
                if (list.length > 0) {
                    setSelectedBusinessId(String(list[0].businessid));
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoadingBusinesses(false);
            }
        };

        fetchBusinesses();
    }, [adminPanelBackendPath, logoutUser, navigate, ownerId, token, translations.servererror]);

    useEffect(() => {
        if (!selectedBusinessId || !CheckToken(token, logoutUser, navigate) || !ownerId) return;

        const fetchGatewaySettings = async () => {
            try {
                setLoadingSettings(true);
                const res = await fetch(
                    `${adminPanelBackendPath}/Owner/System/GetBusinessPaymentGateways/${ownerId}/${selectedBusinessId}`,
                    {
                        method: 'GET',
                        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                    }
                );
                const data = await res.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;

                if (res.ok) {
                    hydrateGatewayPayload(data);
                } else {
                    setWarningMessage(data.message || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoadingSettings(false);
            }
        };

        fetchGatewaySettings();
    }, [adminPanelBackendPath, hydrateGatewayPayload, logoutUser, navigate, ownerId, selectedBusinessId, token, translations.servererror]);

    const updateField = (providerId, field, value) => {
        if (typeof value === 'string' && value.length === 1 && value === ' ') return;
        setGatewayForms((prev) => ({
            ...prev,
            [providerId]: {
                ...prev[providerId],
                [field]: value,
            },
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedBusinessId || !CheckToken(token, logoutUser, navigate)) return;

        try {
            setIsSaving(true);
            const currentForm = gatewayForms[activeGateway];
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/System/UpdateBusinessPaymentGateways/${ownerId}/${selectedBusinessId}`,
                {
                    method: 'PUT',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                    body: JSON.stringify({
                        gateway: activeGateway,
                        [activeGateway]: currentForm,
                    }),
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (res.ok) {
                hydrateGatewayPayload(data);
                setSuccessMessage(translations.updatepaymentgatewaysuccessfull);
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsSaving(false);
        }
    };

    const handleTestConnection = async () => {
        if (!selectedBusinessId || !CheckToken(token, logoutUser, navigate)) return;

        try {
            setIsTesting(true);
            const res = await fetch(
                `${adminPanelBackendPath}/Owner/System/TestBusinessPaymentGateway/${ownerId}/${selectedBusinessId}`,
                {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                    body: JSON.stringify({
                        provider: activeGateway,
                        [activeGateway]: gatewayForms[activeGateway],
                    }),
                }
            );
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (res.ok && data.ok) {
                setSuccessMessage(translations.connectionverified);
            } else {
                setWarningMessage(data.message || translations.connectionfailed);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.connectionfailed);
            setShowWarning(true);
        } finally {
            setIsTesting(false);
        }
    };

    const handleCopyWebhook = async () => {
        const url = webhookUrls[activeGateway];
        if (!url) return;
        try {
            await copyTextToClipboard(url);
            setSuccessMessage(translations.copiedtoclipboard);
        } catch {
            /* Clipboard failure handled silently */
        }
    };

    const activeProviderDef = PROVIDER_DEFS.find((p) => p.id === activeGateway) || PROVIDER_DEFS[0];
    const activeFormState = gatewayForms[activeGateway] || {};

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {successMessage && <AlertMessage message={successMessage} onClose={() => setSuccessMessage('')} />}

            <div className="OwnerPaymentGatewaySetting-container">
                {loadingBusinesses ? (
                    <FormSkeleton fields={4} />
                ) : businesses.length === 0 ? (
                    <div className="gateway-empty-state">{translations.noactivebusinesses}</div>
                ) : (
                    <>
                        <div className="gateway-header-card">
                            <div className="gateway-top-controls">
                                <div className="form-group">
                                    <Dropdown
                                        selectedValue={selectedBusinessId}
                                        onValueChange={(val) => setSelectedBusinessId(String(val))}
                                        label={translations.business}
                                        options={businesses.map((b) => ({
                                            label: b.businessname,
                                            value: String(b.businessid),
                                        }))}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.selectbusiness}
                                        showSearch={businesses.length > 5}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="gateway-subtabs">
                            {PROVIDER_DEFS.map((provider) => {
                                const isActiveTab = activeGateway === provider.id;
                                const isEnabled = Boolean(gatewayForms[provider.id]?.status);
                                return (
                                    <button
                                        key={provider.id}
                                        type="button"
                                        className={`gateway-subtab-btn ${isActiveTab ? 'active' : ''}`}
                                        onClick={() => setActiveGateway(provider.id)}
                                    >
                                        <span className={`gateway-tab-icon ${provider.iconClass}`} aria-hidden="true">
                                            {provider.icon}
                                        </span>
                                        <span>{translations[provider.labelKey]}</span>
                                        {isEnabled && <span className="gateway-active-dot" />}
                                    </button>
                                );
                            })}
                        </div>

                        {loadingSettings ? (
                            <FormSkeleton fields={6} />
                        ) : (
                            <div className="gateway-card">
                                <form onSubmit={handleSubmit}>
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label>{translations.status}</label>
                                            <CustomSwitch
                                                checked={Boolean(activeFormState.status)}
                                                onChange={(e) => updateField(activeGateway, 'status', e.target.checked)}
                                            />
                                        </div>

                                        <div className="form-group">
                                            <Dropdown
                                                selectedValue={activeFormState[activeProviderDef.modeField] || 'sandbox'}
                                                onValueChange={(val) => updateField(activeGateway, activeProviderDef.modeField, val)}
                                                label={translations[activeProviderDef.modeLabelKey]}
                                                options={modeOptions}
                                                labelKey="label"
                                                valueKey="value"
                                                placeholder={translations[activeProviderDef.modeLabelKey]}
                                                showSearch={false}
                                            />
                                        </div>
                                    </div>

                                    <div className="form-row">
                                        <div className="form-group">
                                            <label htmlFor={`${activeGateway}-public`}>
                                                {translations[activeProviderDef.publicLabelKey]}
                                            </label>
                                            <input
                                                type="text"
                                                id={`${activeGateway}-public`}
                                                placeholder={translations[activeProviderDef.publicPlaceholderKey]}
                                                value={activeFormState[activeProviderDef.publicField] || ''}
                                                onChange={(e) => updateField(activeGateway, activeProviderDef.publicField, e.target.value)}
                                                autoComplete="off"
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label htmlFor={`${activeGateway}-secret`}>
                                                {translations[activeProviderDef.secretLabelKey]}
                                            </label>
                                            <input
                                                type="text"
                                                id={`${activeGateway}-secret`}
                                                placeholder={translations[activeProviderDef.secretPlaceholderKey]}
                                                value={activeFormState[activeProviderDef.secretField] || ''}
                                                onChange={(e) => updateField(activeGateway, activeProviderDef.secretField, e.target.value)}
                                                autoComplete="off"
                                            />
                                        </div>
                                    </div>

                                    <div className="form-row">
                                        <div className="form-group">
                                            <label htmlFor={`${activeGateway}-webhook-secret`}>
                                                {translations[activeProviderDef.webhookLabelKey]}
                                            </label>
                                            <input
                                                type="text"
                                                id={`${activeGateway}-webhook-secret`}
                                                placeholder={translations[activeProviderDef.webhookPlaceholderKey]}
                                                value={activeFormState[activeProviderDef.webhookField] || ''}
                                                onChange={(e) => updateField(activeGateway, activeProviderDef.webhookField, e.target.value)}
                                                autoComplete="off"
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label htmlFor={`${activeGateway}-webhook-url`}>
                                                {translations.webhookurl}
                                            </label>
                                            <div className="webhook-copy-row">
                                                <input
                                                    type="text"
                                                    id={`${activeGateway}-webhook-url`}
                                                    value={webhookUrls[activeGateway] || ''}
                                                    readOnly
                                                />
                                                <button
                                                    type="button"
                                                    className="copy-webhook-btn"
                                                    onClick={handleCopyWebhook}
                                                    title={translations.copy}
                                                >
                                                    <ContentCopyIcon fontSize="small" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="button-group">
                                        <button
                                            type="button"
                                            className="test-btn"
                                            onClick={handleTestConnection}
                                            disabled={isTesting || isSaving}
                                        >
                                            {isTesting ? translations.testing : translations.testconnection}
                                        </button>
                                        <button
                                            type="submit"
                                            className="btn btn-success submit-btn"
                                            disabled={isSaving || isTesting}
                                        >
                                            {isSaving ? translations.saving : translations.save}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        )}
                    </>
                )}
            </div>
        </>
    );
};

export default PaymentGatewaySetting;
