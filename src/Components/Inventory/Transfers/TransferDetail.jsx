import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import Tooltip from '@mui/material/Tooltip';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import WarningModal from '../../../Pages/Custom/WarningModal';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import "../../../Scss/Inventory/Transfers/transfer.scss";

const TransferDetail = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const { hasInventoryAccess } = useSubscriptionModules();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const [loading, setLoading] = useState(true);
    const [transfer, setTransfer] = useState(null);
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [receiveItems, setReceiveItems] = useState([]);
    const [isSubmittingReceive, setIsSubmittingReceive] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [showCancelModal, setShowCancelModal] = useState(false);
    const [isCancelling, setIsCancelling] = useState(false);

    const statusTranslations = {
        'Pending': translations.pending,
        'Dispatched': translations.dispatched,
        'Received': translations.received,
        'Partially Received': translations.partiallyreceived,
        'Cancelled': translations.cancelled,
        'Rejected': translations.rejected,
    };

    const formatStatusDate = (dateStr) => {
        if (!dateStr) return "-";
        try {
            const raw = String(dateStr).includes("T") ? dateStr : String(dateStr).replace(" ", "T");
            const d = new Date(raw);
            if (isNaN(d.getTime())) {
                return String(dateStr).replace("T", " ").slice(0, 19);
            }
            const day = String(d.getDate()).padStart(2, '0');
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const year = d.getFullYear();
            let hours = d.getHours();
            const minutes = String(d.getMinutes()).padStart(2, '0');
            const ampm = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12;
            hours = hours ? hours : 12;
            const formattedHours = String(hours).padStart(2, '0');
            return `${month}/${day}/${year} ${formattedHours}:${minutes} ${ampm}`;
        } catch {
            return String(dateStr).replace("T", " ").slice(0, 19);
        }
    };

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.transferdetails) document.title = translations.transferdetails + " | " + softwareName;
    }, [translations, softwareName]);

    const fetchDetail = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setLoading(true);
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/GetTransfer/${ownerId}/${id}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                }
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok && data && !data.message) {
                setTransfer(data);
            }
        } catch (err) {
            console.error("Fetch transfer detail error:", err);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [id, ownerId, token, adminPanelBackendPath, logoutUser, navigate, translations]);

    useEffect(() => {
        fetchDetail();
    }, [fetchDetail]);

    useEffect(() => {
        if (transfer && Array.isArray(transfer.items)) {
            setReceiveItems(transfer.items.map(it => ({
                ingredientid: it.ingredientid,
                ingredientname: it.ingredientname,
                quantity: Number(it.quantity) || 0,
                baseunit: it.baseunit || "",
                receivedquantity: it.receivedquantity != null ? Number(it.receivedquantity) : Number(it.quantity) || 0,
                rejectedquantity: it.rejectedquantity != null ? Number(it.rejectedquantity) : 0,
                rejectreason: it.rejectreason || ""
            })));
        }
    }, [transfer]);

    const handleReceivedQtyChange = (idx, val) => {
        setReceiveItems(prev => {
            const next = [...prev];
            const item = { ...next[idx] };
            const maxQty = item.quantity;
            let num = val === "" ? "" : Number(val);

            if (num !== "" && !isNaN(num)) {
                if (num < 0) num = 0;
                if (num > maxQty) num = maxQty;
                item.receivedquantity = num;
                item.rejectedquantity = Math.round((maxQty - num) * 1000) / 1000;
            } else {
                item.receivedquantity = "";
                item.rejectedquantity = maxQty;
            }
            next[idx] = item;
            return next;
        });
    };

    const handleRejectedQtyChange = (idx, val) => {
        setReceiveItems(prev => {
            const next = [...prev];
            const item = { ...next[idx] };
            const maxQty = item.quantity;
            let num = val === "" ? "" : Number(val);

            if (num !== "" && !isNaN(num)) {
                if (num < 0) num = 0;
                if (num > maxQty) num = maxQty;
                item.rejectedquantity = num;
                item.receivedquantity = Math.round((maxQty - num) * 1000) / 1000;
            } else {
                item.rejectedquantity = "";
                item.receivedquantity = maxQty;
            }
            next[idx] = item;
            return next;
        });
    };

    const handleRejectReasonChange = (idx, val) => {
        setReceiveItems(prev => {
            const next = [...prev];
            next[idx] = { ...next[idx], rejectreason: val };
            return next;
        });
    };

    const handleAcceptAllRow = (idx) => {
        if (!hasInventoryAccess) return;
        setReceiveItems(prev => {
            const next = [...prev];
            const item = { ...next[idx] };
            item.receivedquantity = item.quantity;
            item.rejectedquantity = 0;
            item.rejectreason = "";
            next[idx] = item;
            return next;
        });
    };

    const handleRejectAllRow = (idx) => {
        if (!hasInventoryAccess) return;
        setReceiveItems(prev => {
            const next = [...prev];
            const item = { ...next[idx] };
            item.receivedquantity = 0;
            item.rejectedquantity = item.quantity;
            next[idx] = item;
            return next;
        });
    };

    const handleAcceptEntireTransfer = () => {
        if (!hasInventoryAccess) return;
        setReceiveItems(prev => prev.map(item => ({
            ...item,
            receivedquantity: item.quantity,
            rejectedquantity: 0,
            rejectreason: ""
        })));
    };

    const handleRejectEntireTransfer = () => {
        if (!hasInventoryAccess) return;
        setReceiveItems(prev => prev.map(item => ({
            ...item,
            receivedquantity: 0,
            rejectedquantity: item.quantity
        })));
    };

    const handleConfirmReceive = async () => {
        if (!hasInventoryAccess) return;
        if (!CheckToken(token, logoutUser, navigate)) return;

        for (const it of receiveItems) {
            if (it.receivedquantity === "" || isNaN(Number(it.receivedquantity))) {
                setWarningMessage(translations.entervalidreceivedqty.replace("{item}", it.ingredientname || ""));
                setShowWarning(true);
                return;
            }
            if (Number(it.rejectedquantity) > 0 && !it.rejectreason?.trim()) {
                setWarningMessage(
                    translations.enterrejectionreasonqty
                        .replace("{item}", it.ingredientname || "")
                        .replace("{qty}", `${it.rejectedquantity} ${it.baseunit || ""}`.trim())
                );
                setShowWarning(true);
                return;
            }
        }

        try {
            setIsSubmittingReceive(true);
            const payload = {
                items: receiveItems.map(it => ({
                    ingredientid: Number(it.ingredientid),
                    receivedquantity: Number(it.receivedquantity) || 0,
                    rejectedquantity: Number(it.rejectedquantity) || 0,
                    rejectreason: it.rejectreason || ""
                }))
            };

            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/ReceiveTransfer/${ownerId}/${transfer?._id}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                },
                body: JSON.stringify(payload)
            });

            const resData = await response.json();
            if (HandleUnauthorized(resData, logoutUser, navigate)) return;

            if (response.ok) {
                setAlertMessage(resData.message || translations.stocktransferreceivedsuccessfully);
                fetchDetail();
            } else {
                setWarningMessage(resData.message || translations.servererror);
                setShowWarning(true);
            }
        } catch (err) {
            console.error("Receive transfer error:", err);
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsSubmittingReceive(false);
        }
    };

    const handleCancelTransfer = async () => {
        if (!hasInventoryAccess) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        if (!transfer) return;
        try {
            setIsCancelling(true);
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/CancelTransfer/${ownerId}/${transfer._id}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin"
                }
            });
            const resData = await response.json();
            if (HandleUnauthorized(resData, logoutUser, navigate)) return;
            if (response.ok) {
                setAlertMessage(resData.message || translations.transfercancelledsuccessfully);
                setShowCancelModal(false);
                fetchDetail();
            } else {
                setWarningMessage(resData.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsCancelling(false);
        }
    };

    if (loading) return <LoadingSpinner type="detail" />;
    if (!transfer) {
        return (
            <div className="Transfer-container">
                <div className="transfer-container">
                    <div className="transfer-header-top">
                        <h6 className="transfer-headingname">{translations.transferdetails}</h6>
                        <button
                            type="button"
                            className="transfer-back"
                            onClick={() => navigate('/Inventory/Transfers')}
                        >
                            <ArrowBackIcon className="transfer-back-icon" aria-hidden />
                            {translations.back}
                        </button>
                    </div>
                    <div className="transfer-form-container">
                        <p>{translations.nodatafound}</p>
                    </div>
                </div>
            </div>
        );
    }

    const isDispatched = transfer.status === "Dispatched";
    const isCompleted = transfer.status === "Received" || transfer.status === "Rejected";

    const totalReceivedCount = receiveItems.reduce((acc, it) => acc + (Number(it.receivedquantity) || 0), 0);
    const totalRejectedCount = receiveItems.reduce((acc, it) => acc + (Number(it.rejectedquantity) || 0), 0);

    return (
        <>
            {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="Transfer-container">
                <div className="transfer-container">
                    <div className="transfer-header-top">
                        <h6 className="transfer-headingname">{translations.transferdetails}: {transfer.transferno}</h6>
                        <button
                            type="button"
                            className="transfer-back"
                            onClick={() => navigate('/Inventory/Transfers')}
                        >
                            <ArrowBackIcon className="transfer-back-icon" aria-hidden />
                            {translations.back}
                        </button>
                    </div>
                    <div className="transfer-form-container">
                        <div className="button-container">
                            <div className="right-buttons">
                                {hasInventoryAccess && (transfer.status === "Pending" || transfer.status === "Dispatched") && (
                                    <button
                                        type="button"
                                        className="cancel-button"
                                        onClick={() => setShowCancelModal(true)}
                                    >
                                        {translations.canceltransfer}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="status-button"
                                    onClick={() => setShowStatusModal(true)}
                                >
                                    {translations.viewstatus}
                                </button>
                            </div>
                        </div>

                        <div className={`transfer-detail-meta-grid ${transfer.notes && transfer.notes.trim() ? 'has-notes' : ''}`}>
                            <div><strong>{translations.frombranch}:</strong> {transfer.frombranchname}</div>
                            <div><strong>{translations.tobranch}:</strong> {transfer.tobranchname}</div>
                            <div><strong>{translations.date}:</strong> {(transfer.transferdate) ? (transfer.transferdate).split("T")[0] : (transfer.createdAt ? transfer.createdAt.split("T")[0] : "-")}</div>
                            <div>
                                <strong>{translations.status}:</strong>{" "}
                                <span
                                    className={`transfer-status-clickable status-${transfer.status}`}
                                    onClick={() => setShowStatusModal(true)}
                                    title={translations.viewstatus}
                                >
                                    {transfer.status}
                                </span>
                            </div>
                            {transfer.createdby && (
                                <div>
                                    <strong>{translations.createdby}:</strong> {transfer.createdby}
                                </div>
                            )}
                        </div>
                        {Boolean(transfer.notes && transfer.notes.trim()) && (
                            <div className="transfer-notes-block">
                                <strong>{translations.notes}:</strong> {transfer.notes}
                            </div>
                        )}

                        {/* Interactive Verification Table for Dispatched Status */}
                        {isDispatched ? (
                            <div>
                                <div className="verify-header-bar">
                                    <h6 className="verify-title">
                                        {translations.verifyandreceivestock}
                                    </h6>
                                    {hasInventoryAccess && (
                                        <div className="bulk-actions">
                                            <button
                                                type="button"
                                                className="bulk-btn bulk-accept"
                                                onClick={handleAcceptEntireTransfer}
                                            >
                                                ✓ {translations.acceptall}
                                            </button>
                                            <button
                                                type="button"
                                                className="bulk-btn bulk-reject"
                                                onClick={handleRejectEntireTransfer}
                                            >
                                                ✕ {translations.rejectall}
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <div className="tablediv">
                                    <table className="transfertable">
                                        <thead>
                                            <tr>
                                                <th>{translations.ingredientname}</th>
                                                <th>{translations.dispatchedqty}</th>
                                                <th>{translations.receivedqty}</th>
                                                <th>{translations.rejectedqty}</th>
                                                <th>{translations.rejectionreason}</th>
                                                {hasInventoryAccess && <th className="text-center">{translations.actions}</th>}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {receiveItems.map((item, idx) => {
                                                const hasRejected = Number(item.rejectedquantity) > 0;
                                                return (
                                                    <tr key={idx}>
                                                        <td className="font-semibold">{item.ingredientname}</td>
                                                        <td>{item.quantity} {item.baseunit || ""}</td>
                                                        <td>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                max={item.quantity}
                                                                step="any"
                                                                className="verify-qty-input"
                                                                value={item.receivedquantity}
                                                                onChange={(e) => handleReceivedQtyChange(idx, e.target.value)}
                                                                disabled={!hasInventoryAccess}
                                                            />
                                                        </td>
                                                        <td>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                max={item.quantity}
                                                                step="any"
                                                                className={`verify-qty-input ${hasRejected ? "error" : ""}`}
                                                                value={item.rejectedquantity}
                                                                onChange={(e) => handleRejectedQtyChange(idx, e.target.value)}
                                                                disabled={!hasInventoryAccess}
                                                            />
                                                        </td>
                                                        <td>
                                                            {hasRejected ? (
                                                                <input
                                                                    type="text"
                                                                    className="verify-reason-input"
                                                                    placeholder={translations.enterrejectionreason}
                                                                    value={item.rejectreason}
                                                                    onChange={(e) => handleRejectReasonChange(idx, e.target.value)}
                                                                    disabled={!hasInventoryAccess}
                                                                />
                                                            ) : (
                                                                <span>—</span>
                                                            )}
                                                        </td>
                                                        {hasInventoryAccess && (
                                                            <td className="text-center">
                                                                <Tooltip title={translations.acceptall} arrow>
                                                                    <button
                                                                        type="button"
                                                                        className="row-action-icon-btn accept"
                                                                        onClick={() => handleAcceptAllRow(idx)}
                                                                        aria-label={translations.acceptfull}
                                                                    >
                                                                        <CheckIcon fontSize="small" />
                                                                    </button>
                                                                </Tooltip>
                                                                <Tooltip title={translations.rejectall} arrow>
                                                                    <button
                                                                        type="button"
                                                                        className="row-action-icon-btn reject"
                                                                        onClick={() => handleRejectAllRow(idx)}
                                                                        aria-label={translations.rejectall}
                                                                    >
                                                                        <CloseIcon fontSize="small" />
                                                                    </button>
                                                                </Tooltip>
                                                            </td>
                                                        )}
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="verify-summary-bar">
                                    <div className="summary-stats">
                                        <span className="stat-badge">
                                            <strong>{translations.totalitems}:</strong> {receiveItems.length}
                                        </span>
                                        <span className="stat-badge stat-received">
                                            <strong>{translations.totalreceived}:</strong> {totalReceivedCount}
                                        </span>
                                        {totalRejectedCount > 0 && (
                                            <span className="stat-badge stat-rejected">
                                                <strong>{translations.totalrejected}:</strong> {totalRejectedCount}
                                            </span>
                                        )}
                                    </div>
                                    {hasInventoryAccess && (
                                        <button
                                            type="button"
                                            className="receive-action-btn"
                                            onClick={handleConfirmReceive}
                                            disabled={isSubmittingReceive}
                                        >
                                            {isSubmittingReceive ? (translations.processing) : (translations.confirmandreceive)}
                                        </button>
                                    )}
                                </div>
                            </div>
                        ) : isCompleted ? (
                            /* Verified Summary Table for Received / Rejected Status */
                            <div className="tablediv">
                                <table className="transfertable">
                                    <thead>
                                        <tr>
                                            <th>{translations.ingredientname}</th>
                                            <th>{translations.dispatchedqty}</th>
                                            <th>{translations.receivedqty}</th>
                                            <th>{translations.rejectedqty}</th>
                                            <th>{translations.rejectionreason}</th>
                                            <th>{translations.status}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(transfer.items || []).map((item, idx) => {
                                            const rcvQty = item.receivedquantity != null ? Number(item.receivedquantity) : Number(item.quantity);
                                            const rejQty = item.rejectedquantity != null ? Number(item.rejectedquantity) : 0;
                                            const itemStatus = item.itemstatus || (rcvQty === item.quantity ? "Received" : (rcvQty === 0 ? "Rejected" : "Partially Received"));

                                            return (
                                                <tr key={idx}>
                                                    <td className="font-semibold">{item.ingredientname}</td>
                                                    <td>{item.quantity} {item.baseunit || ""}</td>
                                                    <td className="text-success-color font-semibold">
                                                        {rcvQty} {item.baseunit || ""}
                                                    </td>
                                                    <td className={rejQty > 0 ? "text-danger-color font-semibold" : ""}>
                                                        {rejQty > 0 ? `${rejQty} ${item.baseunit || ""}` : "—"}
                                                    </td>
                                                    <td>{item.rejectreason || "—"}</td>
                                                    <td>
                                                        <span className={`item-status-pill ${itemStatus.replace(/\s+/g, '-').toLowerCase()}`}>
                                                            {statusTranslations[itemStatus] || itemStatus}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            /* Simple Table for Pending Status */
                            <div className="tablediv">
                                <table className="transfertable">
                                    <thead>
                                        <tr>
                                            <th>{translations.ingredientname}</th>
                                            <th>{translations.quantity}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(transfer.items || []).map((item, idx) => (
                                            <tr key={idx}>
                                                <td className="font-semibold">{item.ingredientname}</td>
                                                <td>{item.quantity} {item.baseunit || ""}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {showStatusModal && (
                            <div className="status-modal-overlay" onClick={() => setShowStatusModal(false)}>
                                <div className="status-modal-content" onClick={(e) => e.stopPropagation()}>
                                    <h4>{translations.viewstatus}</h4>
                                    <div className="step-progress">
                                        {Array.isArray(transfer.statushistory) && transfer.statushistory.length > 0 ? (
                                            transfer.statushistory.map((log, index) => {
                                                const statusKey = (log.status || '').replace(/\s+/g, '-').toLowerCase();
                                                return (
                                                    <div key={index} className={`step ${statusKey}`}>
                                                        <div className="circle"></div>
                                                        <div className="step-content">
                                                            <div className="step-status-info">
                                                                <p className={`log-status ${statusKey}`}>
                                                                    {statusTranslations[log.status] || log.status}
                                                                </p>
                                                                {log.createdby && (
                                                                    <p className="log-user">{log.createdby}</p>
                                                                )}
                                                            </div>
                                                            <p className="log-time">{formatStatusDate(log.createdat)}</p>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        ) : (
                                            <p>{translations.nodatafound}</p>
                                        )}
                                    </div>
                                    <button type="button" onClick={() => setShowStatusModal(false)}>
                                        {translations.close}
                                    </button>
                                </div>
                            </div>
                        )}

                        {showCancelModal && (
                            <DeleteModal
                                open={showCancelModal}
                                onClose={() => !isCancelling && setShowCancelModal(false)}
                                onDelete={handleCancelTransfer}
                                headingname={translations.canceltransfer}
                                isLoading={isCancelling}
                                confirmText={translations.canceltransfer}
                                cancelText={translations.close}
                                customMessage={
                                    <p className="cancel-transfer-message">
                                        {translations.canceltransferconfirm} <strong>{transfer?.transferno}</strong>?
                                        {transfer?.status === "Dispatched" && (
                                            <span className="cancel-transfer-note">
                                                {translations.canceltransfernote} ({transfer?.frombranchname}).
                                            </span>
                                        )}
                                    </p>
                                }
                            />
                        )}
                    </div>
                </div>
            </div>
        </>
    );
};

export default TransferDetail;