import { useMemo, useState } from "react";
import CardGiftcardIcon from "@mui/icons-material/CardGiftcard";
import CloseIcon from "@mui/icons-material/Close";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import { useLanguage } from "../../../Context/useLanguage";
import useBarcodeScannerListener from "../../../Hooks/useBarcodeScannerListener";
import {
    extractGiftCardQrToken,
    resolveScannedGiftCardItem,
    verifyPosGiftCardQrBalance,
} from "../../../utils/barcodeUtils";
import PosBarcodeScannerModal from "./PosBarcodeScannerModal";
import "../../../Scss/Home/POS/posgiftcard.scss";

const QR_FORMATS = ["qr_code"];
const roundMoney = (v) => Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;

const PosGiftCardBar = ({
    isGiftCardsEnabled = false,
    ownerId,
    branchId,
    isPublic = false,
    token,
    backendUrl,
    formatPrice,
    grossDue = 0,
    appliedGiftCards = [],
    onChangeGiftCards,
    disabled = false,
}) => {
    const { translations } = useLanguage();
    const [cardChecking, setCardChecking] = useState(false);
    const [cardError, setCardError] = useState("");
    const [scannerOpen, setScannerOpen] = useState(false);

    const giftCardTotal = useMemo(
        () => roundMoney(appliedGiftCards.reduce((sum, c) => sum + Math.max(0, Number(c.amount || 0)), 0)),
        [appliedGiftCards]
    );
    const remainingDue = roundMoney(Math.max(0, Number(grossDue || 0) - giftCardTotal));

    const handleScanGiftCardQr = async (rawScanned) => {
        if (!isGiftCardsEnabled || disabled || cardChecking || remainingDue <= 0) {
            return { ok: false, message: "" };
        }
        const qrToken = extractGiftCardQrToken(rawScanned);
        if (!qrToken) {
            setCardError(translations.gcentercoderequired);
            return { ok: false, message: translations.gcentercoderequired };
        }
        setCardError("");
        setCardChecking(true);
        try {
            const checkRes = await verifyPosGiftCardQrBalance({
                backendUrl,
                ownerId,
                branchId,
                isPublic,
                token,
                qrToken,
            });
            if (!checkRes.ok || !checkRes.giftCard) {
                const msg = checkRes.message || translations.servererror;
                setCardError(msg);
                return { ok: false, message: msg };
            }
            const resolved = resolveScannedGiftCardItem({
                giftCard: checkRes.giftCard,
                qrToken: checkRes.qrToken,
                grossDue,
                appliedGiftCards,
            });
            if (resolved.errorKey) {
                const msg = translations[resolved.errorKey];
                setCardError(msg);
                return { ok: false, message: msg };
            }
            onChangeGiftCards?.([...appliedGiftCards, resolved.entry]);
            return {
                ok: true,
                message: `${checkRes.giftCard.maskedCode} (${formatPrice(checkRes.giftCard.currentBalance)})`,
            };
        } catch {
            setCardError(translations.servererror);
            return { ok: false, message: translations.servererror };
        } finally {
            setCardChecking(false);
        }
    };

    // Accept hardware 2D QR scanner bursts inside the checkout modal
    useBarcodeScannerListener({
        onScan: (raw) => {
            if (extractGiftCardQrToken(raw)) {
                handleScanGiftCardQr(raw);
            }
        },
        enabled: Boolean(isGiftCardsEnabled && !disabled && !cardChecking && !scannerOpen && remainingDue > 0),
    });

    if (!isGiftCardsEnabled) return null;

    const handleCardAmountChange = (giftCardId, rawVal) => {
        const val = Math.max(0, Number(rawVal || 0));
        onChangeGiftCards?.(
            appliedGiftCards.map((c) => {
                if (Number(c.giftCardId) !== Number(giftCardId)) return c;
                const otherTotal = appliedGiftCards
                    .filter((x) => Number(x.giftCardId) !== Number(giftCardId))
                    .reduce((s, x) => s + Number(x.amount || 0), 0);
                const maxForThis = Math.min(Number(c.availableBalance || 0), Math.max(0, Number(grossDue || 0) - otherTotal));
                return { ...c, amount: roundMoney(Math.min(val, maxForThis)) };
            })
        );
    };

    const handleRemoveCard = (giftCardId) => {
        onChangeGiftCards?.(appliedGiftCards.filter((c) => Number(c.giftCardId) !== Number(giftCardId)));
    };

    return (
        <div className="pos-giftcard-box">
            <div className="pos-gc-header">
                <strong>
                    <CardGiftcardIcon fontSize="small" />
                    <span>{translations.giftcards}</span>
                </strong>
                <button
                    type="button"
                    className="pos-gc-qr-scan-btn"
                    onClick={() => {
                        setCardError("");
                        setScannerOpen(true);
                    }}
                    disabled={disabled || cardChecking || remainingDue <= 0}
                >
                    <QrCodeScannerIcon fontSize="small" />
                    <span>{cardChecking ? "..." : translations.camerascan}</span>
                </button>
            </div>

            {(cardError || appliedGiftCards.length > 0) && (
                <div className="pos-gc-section">
                    {cardError ? (
                        <div className="pos-gc-error">{cardError}</div>
                    ) : null}

                    {appliedGiftCards.map((gc) => (
                        <div key={gc.giftCardId} className="pos-gc-applied-chip">
                            <div>
                                <strong>{gc.maskedCode}</strong>
                                <div className="pos-gc-balance-sub">
                                    {translations.loyaltyavailablebalance}: {formatPrice(gc.availableBalance)}
                                </div>
                            </div>
                            <div className="pos-gc-chip-controls">
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="0.01"
                                    className="pos-gc-amount-input"
                                    value={gc.amount}
                                    onKeyDown={(e) => {
                                        if (["e", "E", "+", "-"].includes(e.key)) {
                                            e.preventDefault();
                                        }
                                    }}
                                    onChange={(e) => handleCardAmountChange(gc.giftCardId, e.target.value)}
                                    disabled={disabled}
                                    aria-label={translations.Amount}
                                />
                                <button
                                    type="button"
                                    className="pos-gc-remove-btn"
                                    onClick={() => handleRemoveCard(gc.giftCardId)}
                                    disabled={disabled}
                                    aria-label={translations.remove}
                                    title={translations.remove}
                                >
                                    <CloseIcon fontSize="small" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {giftCardTotal > 0 && (
                <div className="pos-gc-summary">
                    <div className="pos-gc-summary-row">
                        <span>{translations.giftcardpaid}:</span>
                        <span>- {formatPrice(giftCardTotal)}</span>
                    </div>
                    <div className="pos-gc-summary-row highlight">
                        <span>{translations.posremainingtopay}:</span>
                        <span>{formatPrice(remainingDue)}</span>
                    </div>
                </div>
            )}

            <PosBarcodeScannerModal
                open={scannerOpen}
                onClose={() => setScannerOpen(false)}
                onBarcodeDetected={(raw) => handleScanGiftCardQr(raw)}
                hideManualInput
                formats={QR_FORMATS}
                title={`${translations.giftcards} — ${translations.camerascan}`}
                usePortal
            />
        </div>
    );
};

export default PosGiftCardBar;
