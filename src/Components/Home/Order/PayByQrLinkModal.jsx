import { useCallback, useEffect, useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import CircularProgress from "@mui/material/CircularProgress";
import { useLanguage } from "../../../Context/useLanguage";
import "../../../Scss/Home/Order/paybyqrlink.scss";

const PayByQrLinkModal = ({
    open,
    onClose,
    ownerId,
    orderId,
    orderNo,
    formattedAmount,
    token,
    backendUrl,
    onPaymentSuccess,
    onLinkGenerated,
    channel = "owner_panel",
    isPublic = false,
    branchId = null,
    initialProvider = "auto",
    collectedByName = "",
    mode = "order",
    membershipId = null,
    memberCode = "",
    planId = null,
    preGeneratedLinkData = null,
}) => {
    const { translations } = useLanguage();
    const isMembershipMode = mode === "membership";
    const isReservationDepositMode = mode === "reservation_deposit";
    const entityId = isMembershipMode ? (membershipId ?? orderId) : orderId;
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [linkData, setLinkData] = useState(null);
    const [selectedProvider, setSelectedProvider] = useState(initialProvider || "auto");
    const [copied, setCopied] = useState(false);
    const [paidConfirmed, setPaidConfirmed] = useState(false);

    const generateLink = useCallback(
        async (providerToUse = initialProvider || "auto") => {
            if (!ownerId || !entityId || !backendUrl || (!isPublic && !token)) return;
            setLoading(true);
            setError("");
            setCopied(false);
            try {
                const endpoint = isMembershipMode
                    ? `${backendUrl}/Owner/Marketing/CreateMembershipPaymentLink/${ownerId}/${entityId}`
                    : isReservationDepositMode
                        ? `${backendUrl}/Owner/Home/CreateReservationDepositLink/${ownerId}/${entityId}`
                        : isPublic
                            ? `${backendUrl}/Owner/Home/PublicCreateOrderPaymentLink/${ownerId}/${entityId}`
                            : `${backendUrl}/Owner/Home/CreateOrderPaymentLink/${ownerId}/${entityId}`;
                const headers = isPublic && !isMembershipMode && !isReservationDepositMode
                    ? { "Content-Type": "application/json" }
                    : {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    };
                const res = await fetch(endpoint, {
                    method: "POST",
                    headers,
                    body: JSON.stringify({
                        provider: providerToUse,
                        channel,
                        ...(branchId ? { branchId } : {}),
                        ...(collectedByName ? { collectedByName } : {}),
                        ...(isMembershipMode && planId != null ? { planId } : {}),
                    }),
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    setError(data?.message || translations.servererror);
                    setLinkData(null);
                    return;
                }
                setLinkData(data);
                setSelectedProvider(data.provider || providerToUse);
                if (onLinkGenerated) onLinkGenerated(data);
            } catch {
                setError(translations.servererror);
                setLinkData(null);
            } finally {
                setLoading(false);
            }
        },
        [ownerId, entityId, isMembershipMode, isReservationDepositMode, planId, backendUrl, token, isPublic, branchId, collectedByName, channel, initialProvider, onLinkGenerated, translations.servererror]
    );

    useEffect(() => {
        if (!open) {
            setLinkData(null);
            setError("");
            setPaidConfirmed(false);
            setSelectedProvider(initialProvider || "auto");
            return;
        }
        if ((isMembershipMode || isReservationDepositMode) && preGeneratedLinkData?.transactionRef) {
            setLinkData(preGeneratedLinkData);
            setSelectedProvider(preGeneratedLinkData.provider || initialProvider || "auto");
            setError("");
            return;
        }
        generateLink(initialProvider || "auto");
    }, [open, initialProvider, isMembershipMode, isReservationDepositMode, preGeneratedLinkData, generateLink]);

    useEffect(() => {
        if (!open || !linkData?.transactionRef || paidConfirmed || !entityId) return undefined;

        const pollTimer = setInterval(async () => {
            try {
                const statusUrl = isMembershipMode
                    ? `${backendUrl}/Owner/Marketing/GetMembershipPaymentLinkStatus/${ownerId}/${entityId}/${linkData.transactionRef}`
                    : isReservationDepositMode
                        ? `${backendUrl}/Owner/Home/ReservationDepositLinkStatus/${ownerId}/${entityId}/${linkData.transactionRef}`
                        : isPublic
                            ? `${backendUrl}/Owner/Home/PublicOrderPaymentLinkStatus/${ownerId}/${entityId}/${linkData.transactionRef}`
                            : `${backendUrl}/Owner/Home/OrderPaymentLinkStatus/${ownerId}/${entityId}/${linkData.transactionRef}`;
                const statusHeaders = isPublic && !isMembershipMode && !isReservationDepositMode
                    ? { "Content-Type": "application/json" }
                    : {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    };
                const res = await fetch(statusUrl, {
                    method: "GET",
                    headers: statusHeaders,
                });
                if (!res.ok) return;
                const statusRes = await res.json().catch(() => ({}));
                if (
                    statusRes?.isPaid ||
                    statusRes?.depositStatus === "paid" ||
                    statusRes?.status === "paid" ||
                    statusRes?.orderPaymentStatus === "Paid"
                ) {
                    setPaidConfirmed(true);
                    if (onPaymentSuccess) onPaymentSuccess(statusRes);
                }
            } catch {
                // Keep polling silently on transient network glitches
            }
        }, 2500);

        return () => clearInterval(pollTimer);
    }, [open, linkData?.transactionRef, paidConfirmed, backendUrl, ownerId, entityId, isMembershipMode, isReservationDepositMode, token, isPublic, onPaymentSuccess]);

    if (!open) return null;

    const handleCopy = async () => {
        if (!linkData?.paymentUrl) return;
        try {
            await navigator.clipboard.writeText(linkData.paymentUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            setCopied(false);
        }
    };

    const gateways = Array.isArray(linkData?.availableGateways) ? linkData.availableGateways : [];

    return (
        <div className="pay-qr-modal-overlay" onClick={() => !loading && onClose()}>
            <div className="pay-qr-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
                <div className="pay-qr-modal__header">
                    <div className="pay-qr-title-wrap">
                        <QrCode2Icon className="pay-qr-title-icon" />
                        <div>
                            <h4>{translations.paybyqrlink}</h4>
                            <span className="pay-qr-subtitle">
                                {isMembershipMode
                                    ? `${memberCode || (entityId ? `#${entityId}` : "")}${formattedAmount ? ` · ${formattedAmount}` : ""}`
                                    : isReservationDepositMode
                                        ? `Reservation #${orderNo}${formattedAmount ? ` · ${formattedAmount}` : ""}`
                                        : `${translations.orderno} #${orderNo} · ${formattedAmount}`}
                            </span>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="pay-qr-close-btn"
                        onClick={onClose}
                        aria-label={translations.close}
                    >
                        <CloseIcon fontSize="small" />
                    </button>
                </div>

                {gateways.length > 1 && !paidConfirmed && (
                    <div className="pay-qr-provider-tabs">
                        {gateways.map((gw) => (
                            <button
                                key={gw.id}
                                type="button"
                                className={`pay-qr-provider-btn ${selectedProvider === gw.id ? "active" : ""}`}
                                onClick={() => generateLink(gw.id)}
                                disabled={loading}
                            >
                                {translations[gw.id] || gw.name}
                            </button>
                        ))}
                    </div>
                )}

                <div className="pay-qr-body">
                    {loading ? (
                        <div className="pay-qr-loading">
                            <CircularProgress size={32} />
                            <span>{translations.loading}</span>
                        </div>
                    ) : error ? (
                        <div className="pay-qr-error">
                            <p>{error}</p>
                            <button type="button" className="pay-qr-retry-btn" onClick={() => generateLink(selectedProvider)}>
                                {translations.retry}
                            </button>
                        </div>
                    ) : paidConfirmed ? (
                        <div className="pay-qr-success">
                            <CheckCircleIcon className="pay-qr-success-icon" />
                            <h5>{translations.paymentreceived}</h5>
                            <p>{linkData?.transactionRef}</p>
                        </div>
                    ) : linkData ? (
                        <>
                            <p className="pay-qr-scan-hint">{translations.scanqrtopay}</p>
                            {linkData.qrCodeDataUrl ? (
                                <div className="pay-qr-code-box">
                                    <img src={linkData.qrCodeDataUrl} alt={translations.paybyqrlink} />
                                </div>
                            ) : null}
                            <div className="pay-qr-link-box">
                                <input type="text" readOnly value={linkData.paymentUrl || ""} />
                                <button type="button" onClick={handleCopy}>
                                    <ContentCopyIcon fontSize="small" />
                                    <span>{copied ? translations.linkcopied : translations.copylink}</span>
                                </button>
                                <a href={linkData.paymentUrl} target="_blank" rel="noreferrer" className="pay-qr-open-link">
                                    <OpenInNewIcon fontSize="small" />
                                </a>
                            </div>
                            <div className="pay-qr-waiting-badge">
                                <CircularProgress size={14} color="inherit" />
                                <span>{translations.waitingforpayment}</span>
                            </div>
                        </>
                    ) : null}
                </div>
            </div>
        </div>
    );
};

export default PayByQrLinkModal;