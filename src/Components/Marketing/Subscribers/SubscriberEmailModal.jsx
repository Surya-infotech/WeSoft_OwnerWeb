import { useState, useEffect, useRef } from 'react';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import SendIcon from '@mui/icons-material/Send';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EditIcon from '@mui/icons-material/Edit';
import GroupIcon from '@mui/icons-material/Group';
import PersonIcon from '@mui/icons-material/Person';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CircularProgress from '@mui/material/CircularProgress';
import { useAuth } from '../../../Middleware/Auth';

const SubscriberEmailModal = ({
    open,
    onClose,
    mode = 'selected', // 'all' | 'selected' | 'single'
    selectedSubscribers = [],
    totalCount = 0,
    onSuccess,
    translations = {},
}) => {
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const { ownerId } = useAuth();

    const textareaRef = useRef(null);
    const [subject, setSubject] = useState('');
    const [message, setMessage] = useState('');
    const [activeTab, setActiveTab] = useState('edit'); // 'edit' | 'preview'
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [confirmAllOpen, setConfirmAllOpen] = useState(false);

    useEffect(() => {
        if (open) {
            setErrorMsg('');
            setActiveTab('edit');
            setConfirmAllOpen(false);
            setSubject('');
            setMessage('');
        }
    }, [open]);

    if (!open) return null;

    const handleInsertTag = (tag) => {
        const textarea = textareaRef.current;
        if (!textarea) {
            setMessage((prev) => (prev ? `${prev} ${tag}` : tag));
            return;
        }

        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const currentVal = textarea.value || '';

        if (typeof start === 'number' && typeof end === 'number') {
            const before = currentVal.substring(0, start);
            const after = currentVal.substring(end);
            const nextValue = `${before}${tag}${after}`;
            setMessage(nextValue);

            setTimeout(() => {
                textarea.focus();
                const newPos = start + tag.length;
                textarea.setSelectionRange(newPos, newPos);
            }, 0);
        } else {
            setMessage((prev) => (prev ? `${prev} ${tag}` : tag));
        }
    };

    const getRecipientSummary = () => {
        if (mode === 'all') {
            return {
                title: (translations.allsubscribersrecipients).replace('{count}', totalCount),
                badge: translations.broadcasttoall,
                icon: <GroupIcon fontSize="small" />,
            };
        }
        if (mode === 'single' && selectedSubscribers.length === 1) {
            const s = selectedSubscribers[0];
            return {
                title: `<${s.email}>`,
                badge: translations.singlerecipient,
                icon: <PersonIcon fontSize="small" />,
            };
        }
        return {
            title: (translations.selectedsubscriberscount).replace('{count}', selectedSubscribers.length),
            badge: (translations.selectedcount).replace('{count}', selectedSubscribers.length),
            icon: <CheckCircleOutlineIcon fontSize="small" />,
        };
    };

    const recipientSummary = getRecipientSummary();

    const getPreviewBody = () => {
        if (!message) return '';
        const sampleEmail = selectedSubscribers.length > 0 && selectedSubscribers[0].email
            ? selectedSubscribers[0].email
            : 'subscriber@example.com';
        const sampleDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

        return message
            .replace(/\{\{email\}\}/gi, sampleEmail)
            .replace(/\{\{date\}\}/gi, sampleDate);
    };

    const handleSendSubmit = async () => {
        if (!subject.trim()) {
            setErrorMsg(translations.subjectRequired);
            return;
        }
        if (!message.trim()) {
            setErrorMsg(translations.messageRequired);
            return;
        }

        if (mode === 'all' && !confirmAllOpen) {
            setConfirmAllOpen(true);
            return;
        }

        try {
            setIsSubmitting(true);
            setErrorMsg('');

            const payload = {
                mode,
                subject: subject.trim(),
                message: message.trim(),
                subscriberIds: mode === 'all' ? [] : selectedSubscribers.map((s) => s._id),
                singleEmail: mode === 'single' && selectedSubscribers.length === 1 ? selectedSubscribers[0].email : undefined,
            };

            const response = await fetch(`${adminPanelBackendPath}/Owner/Marketing/SendSubscriberEmail/${ownerId}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin',
                },
                body: JSON.stringify(payload),
            });

            const data = await response.json();
            if (!response.ok) {
                setErrorMsg(data.message || translations.servererror);
                return;
            }

            if (onSuccess) {
                onSuccess(data.message || translations.subscriberemailsuccess);
            }
            onClose();
        } catch {
            setErrorMsg(translations.servererror);
        } finally {
            setIsSubmitting(false);
            setConfirmAllOpen(false);
        }
    };

    return (
        <div
            className="modal fade show subscriber-email-modal"
            style={{ display: 'block' }}
            tabIndex="-1"
            role="dialog"
            aria-modal="true"
        >
            <div className="subscriber-email-modal-backdrop" onClick={!isSubmitting ? onClose : undefined} />
            <div className="subscriber-email-modal-dialog-wrapper">
                <div className="modal-dialog modal-dialog-centered modal-lg">
                    <div className="modal-content">
                        {/* Header */}
                        <div className="modal-header">
                            <div className="subscriber-email-header-title">
                                <MailOutlineIcon className="subscriber-email-header-icon" />
                                <div>
                                    <h5 className="modal-title mb-0">
                                        {mode === 'all'
                                            ? translations.sendemailtoallsubscribers
                                            : mode === 'single'
                                                ? translations.sendemailtosubscriber
                                                : `${translations.sendemailtoselected} (${selectedSubscribers.length})`}
                                    </h5>
                                    <span className="subscriber-email-header-subtitle">
                                        {translations.sendemailsubtitle}
                                    </span>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="btn-close"
                                onClick={onClose}
                                disabled={isSubmitting}
                                aria-label={translations.close}
                            />
                        </div>

                        {/* Body */}
                        <div className="modal-body subscriber-email-modal-body">
                            {errorMsg && (
                                <div className="alert alert-danger subscriber-email-alert" role="alert">
                                    {errorMsg}
                                </div>
                            )}

                            {/* Recipient Target Banner */}
                            <div className="subscriber-email-recipient-banner">
                                <div className="recipient-banner-left">
                                    {recipientSummary.icon}
                                    <span className="recipient-banner-title">{recipientSummary.title}</span>
                                </div>
                                <span className={`recipient-banner-badge ${mode}`}>{recipientSummary.badge}</span>
                            </div>

                            {/* Selected Subscribers preview list if 2-6 subscribers selected */}
                            {mode === 'selected' && selectedSubscribers.length > 0 && selectedSubscribers.length <= 6 && (
                                <div className="subscriber-email-chips-list">
                                    {selectedSubscribers.map((s) => (
                                        <span key={s._id} className="subscriber-email-chip" title={s.email}>
                                            &lt;{s.email}&gt;
                                        </span>
                                    ))}
                                </div>
                            )}

                            {/* Subject */}
                            <div className="form-group">
                                <label htmlFor="subscriberEmailSubject">
                                    {translations.emailsubject} <span className="text-danger">*</span>
                                </label>
                                <input
                                    type="text"
                                    id="subscriberEmailSubject"
                                    name="subscriber_email_subject"
                                    autoComplete="off"
                                    autoCorrect="off"
                                    spellCheck="false"
                                    placeholder={translations.emailsubjectplaceholder}
                                    value={subject}
                                    onChange={(e) => setSubject(e.target.value)}
                                    disabled={isSubmitting}
                                />
                            </div>

                            {/* Tabs: Edit / Preview */}
                            <div className="subscriber-email-tabs-wrapper">
                                <div className="subscriber-email-tabs" role="tablist">
                                    <button
                                        type="button"
                                        className={`subscriber-email-tab ${activeTab === 'edit' ? 'active' : ''}`}
                                        onClick={() => setActiveTab('edit')}
                                    >
                                        <EditIcon fontSize="small" /> {translations.editmessage}
                                    </button>
                                    <button
                                        type="button"
                                        className={`subscriber-email-tab ${activeTab === 'preview' ? 'active' : ''}`}
                                        onClick={() => setActiveTab('preview')}
                                    >
                                        <VisibilityIcon fontSize="small" /> {translations.livepreview}
                                    </button>
                                </div>

                                {activeTab === 'edit' && (
                                    <div className="subscriber-email-variable-helpers">
                                        <span className="variable-helpers-label">{translations.insertvariable}</span>
                                        <button
                                            type="button"
                                            className="variable-btn"
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => handleInsertTag('{{email}}')}
                                            title={translations.replacewithrecipientemail}
                                        >
                                            + {'{{email}}'}
                                        </button>
                                        <button
                                            type="button"
                                            className="variable-btn"
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => handleInsertTag('{{date}}')}
                                            title={translations.replacewithtodaysdate}
                                        >
                                            + {'{{date}}'}
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Editor View */}
                            {activeTab === 'edit' ? (
                                <div className="subscriber-email-editor-container">
                                    <textarea
                                        ref={textareaRef}
                                        className="subscriber-email-textarea"
                                        rows={8}
                                        name="subscriber_email_message"
                                        autoComplete="off"
                                        placeholder={translations.emailmessageplaceholder}
                                        value={message}
                                        onChange={(e) => setMessage(e.target.value)}
                                        disabled={isSubmitting}
                                    />
                                </div>
                            ) : (
                                /* Live Preview View */
                                <div className="subscriber-email-preview-box">
                                    <div className="preview-top-bar">
                                        <span className="preview-label">{translations.subjectprefix}</span>
                                        <span className="preview-subject">{subject || translations.nosubject}</span>
                                    </div>
                                    <div className="preview-body-content">
                                        {getPreviewBody() ? (
                                            getPreviewBody()
                                                .split('\n\n')
                                                .map((para, idx) => (
                                                    <p key={idx}>{para}</p>
                                                ))
                                        ) : (
                                            <p className="text-muted fst-italic">
                                                {translations.nomessagecontentyet}
                                            </p>
                                        )}
                                    </div>
                                    <div className="preview-footer-note">
                                        &copy; {new Date().getFullYear()} SavoryOps Technologies. Reply-To: info@savoryops.com
                                    </div>
                                </div>
                            )}

                            {/* Safety Confirmation for 'All' */}
                            {confirmAllOpen && (
                                <div className="subscriber-email-confirm-all-banner">
                                    <div className="confirm-icon-box">⚠️</div>
                                    <div className="confirm-text-box">
                                        <strong>{translations.confirmbroadcast}</strong>{' '}
                                        {(translations.confirmbroadcastmsg).replace('{count}', totalCount)}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Footer Actions */}
                        <div className="modal-footer subscriber-email-modal-footer">
                            <button
                                type="button"
                                className="btn btn-outline-secondary"
                                onClick={onClose}
                                disabled={isSubmitting}
                            >
                                {translations.cancel}
                            </button>

                            <button
                                type="button"
                                className="btn btn-success subscriber-email-send-btn"
                                onClick={handleSendSubmit}
                                disabled={isSubmitting || !subject.trim() || !message.trim()}
                            >
                                {isSubmitting ? (
                                    <>
                                        <CircularProgress size={16} color="inherit" className="me-2" />
                                        {translations.sending}
                                    </>
                                ) : confirmAllOpen ? (
                                    <>
                                        <SendIcon fontSize="small" className="me-1" />
                                        {translations.yessendtoall} ({totalCount})
                                    </>
                                ) : (
                                    <>
                                        <SendIcon fontSize="small" className="me-1" />
                                        {mode === 'all'
                                            ? `${translations.sendtoall} (${totalCount})`
                                            : mode === 'single'
                                                ? translations.sendemail
                                                : `${translations.sendemailtoselected} (${selectedSubscribers.length})`}
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SubscriberEmailModal;