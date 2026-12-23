import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import HistoryIcon from '@mui/icons-material/History';
import AddCommentIcon from '@mui/icons-material/AddComment';
import SendIcon from '@mui/icons-material/Send';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { useAuth } from '../../Middleware/Auth';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import { useLanguage } from '../../Context/useLanguage';
import useSubscriptionModules from '../../Hooks/useSubscriptionModules';
import usePermissions from '../../Hooks/usePermissions';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import '../../Scss/AI/aicopilot.scss';

const QUICK_PROMPT_KEYS = [
    'aiquickpromptsales',
    'aiquickpromptrestock',
    'aiquickpromptdishes',
    'aiquickpromptanomalies',
    'aiquickpromptkitchenratings',
];

const AiCopilotDrawer = ({ isOpen, onClose, initialPrompt = '' }) => {
    const navigate = useNavigate();
    const { ownerId, token, logoutUser } = useAuth();
    const { selectedBranch, selectedFiscalYear, branches } = useBranchFiscal();
    const { translations, language } = useLanguage();
    const { hasAiAccess } = useSubscriptionModules();
    const { canView } = usePermissions();

    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const [messages, setMessages] = useState([]);
    const [inputText, setInputText] = useState('');
    const [sessionId, setSessionId] = useState(null);
    const [sessions, setSessions] = useState([]);
    const [showHistory, setShowHistory] = useState(false);
    const [quota, setQuota] = useState(null);
    const [isSending, setIsSending] = useState(false);
    const [errorText, setErrorText] = useState('');
    const messagesEndRef = useRef(null);

    const activeBranchObj = branches?.find((b) => String(b.branchid) === String(selectedBranch));
    const branchLabel = activeBranchObj?.branchname || translations.allbranches;
    const quickPrompts = useMemo(
        () => QUICK_PROMPT_KEYS.map((k) => translations[k]).filter(Boolean),
        [translations]
    );

    const fetchStatusAndSessions = useCallback(async () => {
        if (!isOpen || !hasAiAccess || !canView('aiCopilot') || !ownerId || !token) return;
        try {
            const headers = {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
                'x-user': 'admin',
            };
            const [statusRes, sessRes] = await Promise.all([
                fetch(`${backendUrl}/Owner/AI/Status/${ownerId}`, { headers }),
                fetch(`${backendUrl}/Owner/AI/Sessions/${ownerId}`, { headers }),
            ]);
            const statusJson = await statusRes.json().catch(() => ({}));
            if (HandleUnauthorized(statusJson, logoutUser, navigate)) return;
            if (statusRes.ok && statusJson.quota) {
                setQuota(statusJson.quota);
            }
            if (sessRes.ok) {
                const sessJson = await sessRes.json().catch(() => ({}));
                setSessions(Array.isArray(sessJson.sessions) ? sessJson.sessions : []);
            }
        } catch {
            /* ignore background status fetch */
        }
    }, [backendUrl, canView, hasAiAccess, isOpen, logoutUser, navigate, ownerId, token]);

    useEffect(() => {
        if (isOpen) {
            fetchStatusAndSessions();
        }
    }, [isOpen, fetchStatusAndSessions]);

    useEffect(() => {
        if (isOpen && initialPrompt) {
            setInputText(initialPrompt);
        }
    }, [isOpen, initialPrompt]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isSending]);

    if (!isOpen || !hasAiAccess || !canView('aiCopilot')) return null;

    const handleSendPrompt = async (promptOverride = null) => {
        const cleanMsg = String(promptOverride ?? inputText).trim();
        if (!cleanMsg || isSending) return;
        if (!CheckToken(token, logoutUser, navigate)) return;

        setErrorText('');
        setIsSending(true);
        if (!promptOverride) setInputText('');

        const optimisticUser = { role: 'user', content: cleanMsg, createdAt: new Date().toISOString() };
        setMessages((prev) => [...prev, optimisticUser]);

        try {
            const response = await fetch(`${backendUrl}/Owner/AI/Chat/${ownerId}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
                body: JSON.stringify({
                    message: cleanMsg,
                    sessionId,
                    selectedBranch,
                    selectedFiscalYear,
                    days: 30,
                    language: language || 'English',
                }),
            });

            const data = await response.json().catch(() => ({}));
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (!response.ok) {
                setErrorText(data?.message || translations.servererror);
                setMessages((prev) => prev.slice(0, -1));
                return;
            }

            setSessionId(data.sessionId || sessionId);
            if (data.quota) setQuota(data.quota);

            setMessages((prev) => [
                ...prev,
                {
                    role: 'assistant',
                    content: data.reply || '',
                    cards: data.cards || [],
                    deepLinks: data.deepLinks || [],
                    toolsCalled: data.toolsCalled || [],
                    createdAt: new Date().toISOString(),
                },
            ]);
            fetchStatusAndSessions();
        } catch {
            setErrorText(translations.servererror);
            setMessages((prev) => prev.slice(0, -1));
        } finally {
            setIsSending(false);
        }
    };

    const handleLoadSession = async (targetSessionId) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const res = await fetch(`${backendUrl}/Owner/AI/Session/${ownerId}/${targetSessionId}`, {
                headers: { Authorization: `Bearer ${token}`, 'x-user': 'admin' },
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data?.session) {
                setSessionId(data.session.sessionid);
                setMessages(Array.isArray(data.session.messages) ? data.session.messages : []);
                setShowHistory(false);
                setErrorText('');
            }
        } catch {
            /* ignore */
        }
    };

    const handleDeleteSession = async (e, targetSessionId) => {
        e.stopPropagation();
        try {
            const res = await fetch(`${backendUrl}/Owner/AI/Session/${ownerId}/${targetSessionId}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}`, 'x-user': 'admin' },
            });
            if (res.ok) {
                setSessions((prev) => prev.filter((s) => s.sessionid !== targetSessionId));
                if (sessionId === targetSessionId) {
                    setSessionId(null);
                    setMessages([]);
                }
            }
        } catch {
            /* ignore */
        }
    };

    const handleNewChat = () => {
        setSessionId(null);
        setMessages([]);
        setErrorText('');
        setShowHistory(false);
    };

    const handleNavigateDeepLink = (path) => {
        onClose();
        navigate(path);
    };

    return (
        <div className="ai-copilot-backdrop" onClick={onClose}>
            <aside
                className="ai-copilot-drawer"
                onClick={(e) => e.stopPropagation()}
                aria-label={translations.aicopilot}
            >
                <div className="ai-drawer-header">
                    <div className="ai-drawer-title-wrap">
                        <span className="ai-sparkle-badge">
                            <AutoAwesomeIcon fontSize="small" />
                        </span>
                        <div className="ai-drawer-title-text">
                            <h5>{translations.aicopilot}</h5>
                            <div className="ai-context-meta">
                                {branchLabel} &bull; {translations.last30days}
                            </div>
                        </div>
                    </div>
                    <div className="ai-header-actions">
                        <button type="button" onClick={handleNewChat} title={translations.newchat} aria-label={translations.newchat}>
                            <AddCommentIcon fontSize="small" />
                        </button>
                        <button
                            type="button"
                            className={showHistory ? 'active' : ''}
                            onClick={() => setShowHistory((p) => !p)}
                            title={translations.chathistory}
                            aria-label={translations.chathistory}
                        >
                            <HistoryIcon fontSize="small" />
                        </button>
                        <button type="button" onClick={onClose} aria-label={translations.close} title={translations.close}>
                            <CloseIcon fontSize="small" />
                        </button>
                    </div>
                </div>

                {quota && (
                    <div className="ai-quota-strip">
                        <span className="ai-quota-item">
                            {quota.monthlyLimit != null
                                ? `${translations.queries}: ${quota.usedThisMonth || 0} / ${quota.monthlyLimit}`
                                : `${translations.queriesthismonth}: ${quota.usedThisMonth || 0}`}
                        </span>
                        {quota.dailyTokenCap != null && (
                            <span className="ai-quota-item">
                                {translations.todaytokensleft}: {Math.max(0, Number(quota.remainingTokensToday || 0)).toLocaleString()}
                            </span>
                        )}
                    </div>
                )}

                {showHistory && (
                    <div className="ai-history-panel">
                        {sessions.length === 0 ? (
                            <div className="ai-history-empty">{translations.nochatconversations}</div>
                        ) : (
                            sessions.map((s) => (
                                <div
                                    key={s.sessionid}
                                    className={`ai-history-item ${s.sessionid === sessionId ? 'active' : ''}`}
                                    onClick={() => handleLoadSession(s.sessionid)}
                                >
                                    <span className="ai-history-title">{s.title}</span>
                                    <button
                                        type="button"
                                        className="ai-history-delete-btn"
                                        onClick={(e) => handleDeleteSession(e, s.sessionid)}
                                        aria-label={translations.delete}
                                    >
                                        <DeleteOutlineIcon fontSize="small" />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                )}

                <div className="ai-messages-area">
                    {messages.length === 0 && (
                        <div className="ai-welcome-box">
                            <h6>{translations.askcopilotanything}</h6>
                            <p>{translations.aicopilotprivacynote}</p>
                            <div className="ai-prompt-chips">
                                {quickPrompts.map((q) => (
                                    <button key={q} type="button" onClick={() => handleSendPrompt(q)}>
                                        {q}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {messages.map((msg, idx) => (
                        <div key={idx} className={`ai-msg-bubble ${msg.role}`}>
                            <div>{msg.content}</div>
                            {msg.role === 'assistant' && Array.isArray(msg.cards) && msg.cards.length > 0 && (
                                <div className="ai-kpi-grid">
                                    {msg.cards.map((card, cIdx) => (
                                        <div key={cIdx} className="ai-kpi-card">
                                            <div className="kpi-label">{card.label}</div>
                                            <div className="kpi-value">{card.value}</div>
                                            {card.hint && <div className="kpi-hint">{card.hint}</div>}
                                        </div>
                                    ))}
                                </div>
                            )}
                            {msg.role === 'assistant' && Array.isArray(msg.deepLinks) && msg.deepLinks.length > 0 && (
                                <div className="ai-deeplinks">
                                    {msg.deepLinks.map((lnk) => (
                                        <button
                                            key={lnk.path}
                                            type="button"
                                            onClick={() => handleNavigateDeepLink(lnk.path)}
                                        >
                                            {lnk.label} <OpenInNewIcon className="ai-deeplink-icon" />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}

                    {isSending && (
                        <div className="ai-msg-bubble assistant">
                            {translations.analyzingrestaurantdata}
                        </div>
                    )}
                    {errorText && (
                        <div className="ai-msg-bubble assistant error">
                            {errorText}
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                <form
                    className="ai-input-footer"
                    onSubmit={(e) => {
                        e.preventDefault();
                        handleSendPrompt();
                    }}
                >
                    <div className="ai-input-row">
                        <input
                            type="text"
                            placeholder={translations.askcopilotplaceholder}
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            disabled={isSending}
                        />
                        <button type="submit" className="ai-send-btn" disabled={isSending || !inputText.trim()}>
                            <SendIcon fontSize="small" />
                        </button>
                    </div>
                </form>
            </aside>
        </div>
    );
};

export default AiCopilotDrawer;
