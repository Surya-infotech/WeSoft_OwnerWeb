import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import HistoryIcon from '@mui/icons-material/History';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import DeliveryDiningIcon from '@mui/icons-material/DeliveryDining';
import TwoWheelerIcon from '@mui/icons-material/TwoWheeler';
import PersonIcon from '@mui/icons-material/Person';
import AddBusinessIcon from '@mui/icons-material/AddBusiness';
import StorefrontIcon from '@mui/icons-material/Storefront';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import TableBarIcon from '@mui/icons-material/TableBar';
import CurrencyExchangeOutlinedIcon from '@mui/icons-material/CurrencyExchangeOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import DownloadIcon from '@mui/icons-material/Download';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import CircularProgress from '@mui/material/CircularProgress';

import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import CardGiftcardOutlinedIcon from '@mui/icons-material/CardGiftcardOutlined';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import StarsOutlinedIcon from '@mui/icons-material/StarsOutlined';
import RedeemOutlinedIcon from '@mui/icons-material/RedeemOutlined';
import PhoneIcon from '@mui/icons-material/Phone';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CloseIcon from '@mui/icons-material/Close';
import Tooltip from '@mui/material/Tooltip';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import { formatOrderItemQtyLabel, getOrderItemBaseLineAmount, isWeightedOrderItem } from '../../../utils/scaleBarcodeParser';
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import WarningModal from '../../../Pages/Custom/WarningModal';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import OrderDetailSkeleton from '../../../Pages/Custom/OrderDetailSkeleton';
import '../../../Scss/Home/Order/orderdetail.scss';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import formatCurrency from '../../../utils/FormatCurrency';
import { downloadOrderInvoicePDF } from './orderInvoiceGenerator';
import PayByQrLinkModal from './PayByQrLinkModal';

/** Maps itemtype (e.g. Veg / Non-Veg) to 'veg' | 'nonveg' | null */
const getItemDietKind = (item) => {
    const raw = item?.itemtype ?? item?.itemType ?? "";
    const s = String(raw).trim().toLowerCase();
    const compact = s.replace(/-/g, "").replace(/\s+/g, "");
    if (compact === "nonveg" || compact === "nonvegetarian") return "nonveg";
    if (s === "vegetarian" || compact === "vegetarian" || compact === "veg") return "veg";
    return null;
};

const OrderDetail = () => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { id } = useParams();
    const { logoutUser, ownerId, userType, isManager, token: authToken } = useAuth();
    const isOwnerOrManager = userType === "Owner" || userType === "Manager" || Boolean(isManager);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token =
        authToken ||
        localStorage.getItem(tokenname) ||
        localStorage.getItem(import.meta.env.VITE_MANAGERTOKEN_NAME);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;
    const [isLoading, setIsLoading] = useState(true);
    const [order, setOrder] = useState(null);
    const [orderStatusLogs, setOrderStatusLogs] = useState([]);
    const [showOrderStatusModal, setShowOrderStatusModal] = useState(false);
    const [showKotStatusModal, setShowKotStatusModal] = useState(false);
    const [currentKotStatusLogs, setCurrentKotStatusLogs] = useState([]);
    const [currentKotNo, setCurrentKotNo] = useState("");
    const [showItemStatusModal, setShowItemStatusModal] = useState(false);
    const [currentItemStatusLogs, setCurrentItemStatusLogs] = useState([]);
    const [currentItemName, setCurrentItemName] = useState("");
    const [currentItemType, setCurrentItemType] = useState("");
    const [showCancelModal, setShowCancelModal] = useState(false);
    const [cancelReason, setCancelReason] = useState("");
    const [cancelReasonError, setCancelReasonError] = useState("");
    const [cancelLoading, setCancelLoading] = useState(false);
    const [refundViaGateway, setRefundViaGateway] = useState(true);
    const [showCancelKotModal, setShowCancelKotModal] = useState(false);
    const [targetKot, setTargetKot] = useState(null);
    const [cancelKotReason, setCancelKotReason] = useState("");
    const [cancelKotReasonError, setCancelKotReasonError] = useState("");
    const [cancelKotLoading, setCancelKotLoading] = useState(false);
    const [showCancelItemModal, setShowCancelItemModal] = useState(false);
    const [targetKotOfItem, setTargetKotOfItem] = useState(null);
    const [targetItem, setTargetItem] = useState(null);
    const [cancelItemReason, setCancelItemReason] = useState("");
    const [cancelItemReasonError, setCancelItemReasonError] = useState("");
    const [cancelItemLoading, setCancelItemLoading] = useState(false);
    const [showAssignDriverModal, setShowAssignDriverModal] = useState(false);
    const [deliveryDrivers, setDeliveryDrivers] = useState([]);
    const [isLoadingDrivers, setIsLoadingDrivers] = useState(false);
    const [selectedDriverId, setSelectedDriverId] = useState(null);
    const [selectedDriverName, setSelectedDriverName] = useState("");
    const [isAssigningDriver, setIsAssigningDriver] = useState(false);
    const [showCompleteModal, setShowCompleteModal] = useState(false);
    const [completeLoading, setCompleteLoading] = useState(false);
    const [showOnTheWayModal, setShowOnTheWayModal] = useState(false);
    const [onTheWayLoading, setOnTheWayLoading] = useState(false);
    const [isInvoicePrinting, setIsInvoicePrinting] = useState(false);
    const [showPayQrModal, setShowPayQrModal] = useState(false);

    const fetchOrderDetail = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setIsLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/GetOrderDetail/${ownerId}/${id}`, {
                method: 'GET',
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setOrder(result.order);
                setOrderStatusLogs(result.order.statusLogs || []);
            }
            else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Order not found": translations.ordernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsLoading(false);
        }
    }, [adminPanelBackendPath, id, logoutUser, navigate, ownerId, token, translations.ownernotfound, translations.ordernotfound, translations.servererror]);

    useEffect(() => {
        fetchOrderDetail();
    }, [fetchOrderDetail]);

    useEffect(() => {
        if (order?.orderno != null) {
            document.title = `#${order.orderno} ${translations.orderdetails} | ${softwareName}`;
        }
    }, [order?.orderno, translations.orderdetails, softwareName]);

    const handleShowOrderStatusModal = () => setShowOrderStatusModal(true);

    const handleShowKotStatusModal = (kotLogs, kotNo) => {
        let sanitizedLogs = Array.isArray(kotLogs) ? [...kotLogs] : [];
        const hasCancelledLog = sanitizedLogs.some(l => String(l.newkotStatus || "").toLowerCase() === "cancelled");
        if (hasCancelledLog) {
            const idx = sanitizedLogs.findIndex(l => String(l.newkotStatus || "").toLowerCase() === "cancelled");
            sanitizedLogs = sanitizedLogs.slice(0, idx + 1);
        }
        setCurrentKotStatusLogs(sanitizedLogs);
        setCurrentKotNo(kotNo);
        setShowKotStatusModal(true);
    };

    const handleShowItemStatusModal = (itemLogs, itemName, itemType = "") => {
        let sanitizedLogs = Array.isArray(itemLogs) ? [...itemLogs] : [];
        const hasCancelledLog = sanitizedLogs.some(l => String(l.newitemStatus || "").toLowerCase() === "cancelled");
        if (hasCancelledLog) {
            const idx = sanitizedLogs.findIndex(l => String(l.newitemStatus || "").toLowerCase() === "cancelled");
            sanitizedLogs = sanitizedLogs.slice(0, idx + 1);
        }
        setCurrentItemStatusLogs(sanitizedLogs);
        setCurrentItemName(itemName);
        setCurrentItemType(itemType);
        setShowItemStatusModal(true);
    };

    const renderDietIcon = (item) => {
        const dietKind = getItemDietKind(item);
        if (!dietKind) return null;

        const isVeg = dietKind === "veg";

        return (
            <span
                className={`item-diet-icon item-diet-icon--${dietKind}`}
                aria-label={isVeg ? translations.veg : translations.nonveg}
            >
                {isVeg ? (
                    <svg
                        width="15"
                        height="15"
                        viewBox="0 0 16 16"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="diet-svg"
                    >
                        <rect x="1" y="1" width="14" height="14" rx="3" stroke="#2e7d32" strokeWidth="1.6" fill="#ffffff" />
                        <circle cx="8" cy="8" r="3.75" fill="#2e7d32" />
                    </svg>
                ) : (
                    <svg
                        width="15"
                        height="15"
                        viewBox="0 0 16 16"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="diet-svg"
                    >
                        <rect x="1" y="1" width="14" height="14" rx="3" stroke="#c62828" strokeWidth="1.6" fill="#ffffff" />
                        <circle cx="8" cy="8" r="3.75" fill="#c62828" />
                    </svg>
                )}
            </span>
        );
    };

    const handlePaymentStatusUpdate = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/UpdatePaymentStatus/${ownerId}/${id}`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({ paymentStatus: "Paid" })
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setOrder((prev) => ({ ...prev, paymentStatus: "Paid" }));
                setAlertMessage(translations.paymentstatusupdated);
                fetchOrderDetail();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Order not found": translations.ordernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const handleDownloadInvoice = async () => {
        if (!order) {
            setWarningMessage(translations.cannotdownloadinvoice);
            setShowWarning(true);
            return;
        }
        setIsInvoicePrinting(true);
        try {
            const allKotItems = [];
            (order.kotDetails || []).forEach(kot => {
                (kot.kotItems || []).forEach(item => {
                    allKotItems.push({
                        ...item,
                        productname: item.itemname || item.productname,
                        quantity: item.qty ?? item.quantity ?? 1,
                        qty: item.qty ?? item.quantity ?? 1,
                        bundleItems: item.bundleItems || [],
                        bundleitems: item.bundleItems || [],
                        specialInstructions: item.specialInstructions || item.specialinstructions || "",
                    });
                });
            });

            const orderToDownload = {
                ...order,
                items: allKotItems.length > 0 ? allKotItems : (order.items || []),
                products: allKotItems.length > 0 ? allKotItems : (order.products || []),
                orderno: order.orderno,
                orderNo: order.orderno,
                businessname: order.businessname || order.businessName || "SavoryOps Restaurant",
                branchname: order.branchname || order.branchName || "",
                branchdetails: order.branchdetails || order.branchDetails || null,
                logourl: order.logourl || order.logoUrl || null,
                logobase64: order.logobase64 || null,
                customerName: order.customername || order.customerName || "Customer",
                customerPhone: order.customerPhone || order.customerphone || "",
                customerphone: order.customerPhone || order.customerphone || "",
                customerEmail: order.customerEmail || order.customeremail || "",
                customeremail: order.customerEmail || order.customeremail || "",
                currencysymbol: order.currencysymbol || order.currencySymbol || "$",
                currencyposition: order.currencyposition || order.currencyPosition || "left",
                decimal: order.decimal !== undefined ? order.decimal : 2,
                thousandseparator: order.thousandseparator || order.thousandSeparator || ",",
                decimalseparator: order.decimalseparator || order.decimalSeparator || ".",
                subtotalprice: order.subtotalprice ?? order.subtotalPrice ?? 0,
                discountAmount: order.discountAmount ?? order.coupon?.discountamount ?? order.discount ?? 0,
                coupon: order.coupon || null,
                membershipDiscountAmount: order.membershipDiscountAmount ?? 0,
                membership: order.membership || null,
                loyaltyPointsDiscount: order.loyaltyPointsDiscount ?? order.loyalty?.discountAmount ?? 0,
                loyalty: order.loyalty || null,
                totalprice: order.totalprice ?? order.totalPrice ?? 0,
                subtotalPrice: order.subtotalprice ?? order.subtotalPrice ?? 0,
                totalPrice: order.totalprice ?? order.totalPrice ?? 0,
                taxes: order.taxes || [],
                branchTaxes: order.branchTaxes || [],
                orderTypeTaxes: order.orderTypeTaxes || [],
                itemTaxes: order.itemTaxes || [],
                totaltax: order.totaltax ?? order.totalTax ?? 0,
                additionalCharges: order.additionalCharges || [],
                specialDayCharges: order.specialDayCharges || [],
                roundoff: order.roundoff,
                roundoffAmount: order.roundoffAmount || order.roundoff?.roundedAmount || 0,
                linkedReservationId: order.linkedReservationId ?? null,
                reservationDepositApplied: order.reservationDepositApplied || 0,
                balanceDue: order.balanceDue ?? null,
                giftCardPaidAmount: order.giftCardPaidAmount ?? order.splitPaymentSummary?.giftCardPaidAmount ?? 0,
                walletPaidAmount: order.walletPaidAmount ?? order.splitPaymentSummary?.walletPaidAmount ?? 0,
                remainingPaidAmount: order.remainingPaidAmount ?? order.splitPaymentSummary?.remainingPaidAmount ?? null,
                remainingPaymentMethod: order.remainingPaymentMethod ?? order.splitPaymentSummary?.remainingPaymentMethod ?? "",
                giftCardPayments: order.giftCardPayments || [],
                cashback: order.cashback || null,
                paymentstatus: order.paymentstatus || order.paymentStatus || "Paid",
                orderstatus: order.orderstatus || order.orderStatus || "Completed",
                ordertype: order.ordertype || order.orderType || "Dine-in",
                createdAt: order.rawCreatedAt || order.createdAt,
                rawCreatedAt: order.rawCreatedAt || order.createdAt,
                convertedOrderDateTime: order.convertedOrderDateTime,
                orderDateTime: order.convertedOrderDateTime || order.orderDateTime,
                convertedInvoiceDateTime: order.convertedInvoiceDateTime,
                invoiceDateTime: order.convertedInvoiceDateTime || order.invoiceDateTime,
                dateFormat: order.dateFormat || "DD/MM/YYYY",
                timeFormat: order.timeFormat || "hh:mm A",
                timeZone: order.timeZone || "Asia/Kolkata",
            };

            await downloadOrderInvoicePDF(
                orderToDownload,
                order.dateFormat || "DD/MM/YYYY",
                order.timeFormat || "hh:mm A",
                order.timeZone || "Asia/Kolkata",
                translations
            );

            setAlertMessage(translations.invoicepdfsaved);
        } catch (err) {
            console.error("Error generating invoice:", err);
            setWarningMessage(translations.failedtogenerateinvoice);
            setShowWarning(true);
        } finally {
            setIsInvoicePrinting(false);
        }
    };

    const handleCompleteOrder = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setCompleteLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/CompleteOrder/${ownerId}/${id}`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                const isDeliv = order && String(order.ordertype ?? "").trim().toLowerCase() === "delivery";
                const nextStatus = result?.order?.orderStatus || result?.order?.orderstatus || (isDeliv ? "Delivered" : "Completed");
                setOrder((prev) => ({
                    ...prev,
                    orderStatus: nextStatus,
                    kotDetails: (prev?.kotDetails || []).map((kot) => {
                        const isKotCancelled = String(kot.kotStatus || "").toLowerCase() === "cancelled";
                        return {
                            ...kot,
                            kotStatus: isKotCancelled ? "Cancelled" : "Completed",
                            kotItems: (kot.kotItems || []).map((item) => {
                                const isItemCancelled = isKotCancelled || String(item.itemStatus || item.itemstatus || "").toLowerCase() === "cancelled";
                                return {
                                    ...item,
                                    itemStatus: isItemCancelled ? "Cancelled" : "Completed",
                                };
                            })
                        };
                    })
                }));
                if (result?.order?.statusLogs) {
                    setOrderStatusLogs(result.order.statusLogs);
                } else {
                    setOrderStatusLogs((prev) => [
                        ...prev,
                        { newStatus: nextStatus, updatedAt: new Date().toISOString() }
                    ]);
                }
                setShowCompleteModal(false);
                setAlertMessage(isDeliv ? translations.orderdeliveredsuccess : translations.ordercompletedsuccessfully);
                fetchOrderDetail();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Order not found": translations.ordernotfound,
                    "Order is already completed": translations.orderisalreadycompleted,
                    "Order is already delivered": translations.orderisalreadydelivered,
                    "Cancelled order cannot be completed": translations.cancelledordercannotbecompleted,
                    "Cancelled order cannot be marked as delivered": translations.cancelledordercannotbecompleted,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setCompleteLoading(false);
        }
    };

    const handleMarkOnTheWay = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        setOnTheWayLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/MarkOrderOnTheWay/${ownerId}/${id}`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                const nextStatus = result?.order?.orderStatus || result?.order?.orderstatus || "On the Way";
                setOrder((prev) => ({
                    ...prev,
                    orderStatus: nextStatus,
                }));
                if (result?.order?.statusLogs) {
                    setOrderStatusLogs(result.order.statusLogs);
                } else {
                    setOrderStatusLogs((prev) => [
                        ...prev,
                        { newStatus: nextStatus, updatedAt: new Date().toISOString() }
                    ]);
                }
                setShowOnTheWayModal(false);
                setAlertMessage(translations.orderonthewaysuccess);
                fetchOrderDetail();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Order not found": translations.ordernotfound,
                    "Order is already on the way": translations.orderisalreadyontheway,
                    "Order is already completed or delivered": translations.orderisalreadycompleted,
                    "Cancelled order cannot be marked as on the way": translations.cancelledordercannotbecompleted,
                    "Only delivery orders can be marked as On the Way": translations.onlydeliveryorders,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setOnTheWayLoading(false);
        }
    };

    const applyGatewayRefundFeedback = (gatewayRefund, successMessage) => {
        if (gatewayRefund?.attempted) {
            if (gatewayRefund.ok) {
                const refundRef = gatewayRefund.providerRefundId ? ` (${gatewayRefund.providerRefundId})` : "";
                setAlertMessage(`${successMessage} — ${translations.gatewayrefundsuccess}${refundRef}`);
                return;
            }
            setAlertMessage(successMessage);
            setWarningMessage(
                gatewayRefund.message
                    ? `${translations.gatewayrefundfailed}: ${gatewayRefund.message}`
                    : translations.gatewayrefundfailed
            );
            setShowWarning(true);
            return;
        }
        setAlertMessage(successMessage);
    };

    const handleCancelOrder = async () => {
        if (isOrderCompleted || isOrderCompleteAndPaid || isOrderDeliveredAndPaid) {
            setWarningMessage(translations.ordercannotbecancelled);
            setShowWarning(true);
            setShowCancelModal(false);
            return;
        }

        const trimmedReason = cancelReason ? cancelReason.trim() : "";
        if (!trimmedReason) {
            setCancelReasonError(translations.cancellationreasonrequired);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;
        setCancelLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/CancelOrder/${ownerId}/${id}`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({ cancelReason: trimmedReason, refundViaGateway })
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setOrder((prev) => ({
                    ...prev,
                    orderStatus: "Cancelled",
                    cancelreason: trimmedReason,
                    cancelledby: result?.order?.cancelledby || prev?.cancelledby || "",
                    cancelledat: result?.order?.cancelledat || new Date().toISOString(),
                    paymentStatus: result?.order?.paymentStatus || result?.order?.paymentstatus || (prev?.paymentStatus === "Paid" ? "Refunded" : "Void")
                }));
                if (result?.order?.statusLogs) {
                    setOrderStatusLogs(result.order.statusLogs);
                } else {
                    setOrderStatusLogs((prev) => [
                        ...prev,
                        { newStatus: "Cancelled", updatedAt: new Date().toISOString() }
                    ]);
                }
                setShowCancelModal(false);
                await fetchOrderDetail();
                applyGatewayRefundFeedback(result?.gatewayRefund, translations.ordercancelledsuccessfully);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Order not found": translations.ordernotfound,
                    "Order is already cancelled": translations.orderisalreadycancelled,
                    "Completed and paid orders cannot be cancelled": translations.ordercannotbecancelled,
                    "Cancellation reason is required": translations.cancellationreasonrequired,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setCancelLoading(false);
        }
    };

    const handleOpenCancelKotModal = (kot) => {
        setTargetKot(kot);
        setCancelKotReason("");
        setCancelKotReasonError("");
        setRefundViaGateway(true);
        setShowCancelKotModal(true);
    };

    const handleCancelKot = async () => {
        if (isOrderCompleteAndPaid || isOrderDeliveredAndPaid) {
            setWarningMessage(translations.ordercannotbecancelled);
            setShowWarning(true);
            setShowCancelKotModal(false);
            return;
        }

        const trimmedReason = cancelKotReason ? cancelKotReason.trim() : "";
        if (!trimmedReason) {
            setCancelKotReasonError(translations.cancellationreasonrequired);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;
        setCancelKotLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/CancelKot/${ownerId}/${id}`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({ kotNo: targetKot?.kotNo, cancelReason: trimmedReason, refundViaGateway })
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setShowCancelKotModal(false);
                applyGatewayRefundFeedback(result?.gatewayRefund, translations.kotcancelledsuccessfully);
                await fetchOrderDetail();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Order not found": translations.ordernotfound,
                    "Order is already cancelled": translations.orderisalreadycancelled,
                    "Completed and paid orders cannot be cancelled": translations.ordercannotbecancelled,
                    "KOT is already cancelled": translations.kotisalreadycancelled,
                    "Completed KOT cannot be cancelled": translations.completedkotcannotbecancelled,
                    "Cancellation reason is required": translations.cancellationreasonrequired,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setCancelKotLoading(false);
        }
    };

    const handleOpenCancelItemModal = (kot, item) => {
        setTargetKotOfItem(kot);
        setTargetItem(item);
        setCancelItemReason("");
        setCancelItemReasonError("");
        setRefundViaGateway(true);
        setShowCancelItemModal(true);
    };

    const handleCancelItem = async () => {
        if (isOrderCompleteAndPaid || isOrderDeliveredAndPaid) {
            setWarningMessage(translations.ordercannotbecancelled);
            setShowWarning(true);
            setShowCancelItemModal(false);
            return;
        }

        const trimmedReason = cancelItemReason ? cancelItemReason.trim() : "";
        if (!trimmedReason) {
            setCancelItemReasonError(translations.cancellationreasonrequired);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;
        setCancelItemLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/CancelKotItem/${ownerId}/${id}`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({
                    kotNo: targetKotOfItem?.kotNo,
                    itemId: targetItem?._id || targetItem?.itemid,
                    cancelReason: trimmedReason,
                    refundViaGateway
                })
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setShowCancelItemModal(false);
                applyGatewayRefundFeedback(result?.gatewayRefund, translations.itemcancelledsuccessfully);
                await fetchOrderDetail();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Order not found": translations.ordernotfound,
                    "Order is already cancelled": translations.orderisalreadycancelled,
                    "Completed and paid orders cannot be cancelled": translations.ordercannotbecancelled,
                    "Item is already cancelled": translations.itemisalreadycancelled,
                    "Completed item cannot be cancelled": translations.completeditemcannotbecancelled,
                    "Cancellation reason is required": translations.cancellationreasonrequired,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setCancelItemLoading(false);
        }
    };

    const handleOpenAssignDriverModal = async () => {
        setSelectedDriverId(order?.assignedDriverId || null);
        setSelectedDriverName(order?.assignedDriverName || "");
        setDeliveryDrivers([]);
        setShowAssignDriverModal(true);
        setIsLoadingDrivers(true);

        if (!CheckToken(token, logoutUser, navigate)) {
            setIsLoadingDrivers(false);
            return;
        }

        try {
            const branchId = order?.branchId || order?.branchid;
            if (!branchId) {
                setWarningMessage(translations.branchhoursnotfound);
                setShowWarning(true);
                setIsLoadingDrivers(false);
                return;
            }

            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Home/GetDeliveryDrivers/${ownerId}/${branchId}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin"
                    }
                }
            );
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                const raw = Array.isArray(result) ? result : (result.drivers ?? []);
                const normalized = raw.map(d => ({
                    employeeid: d.employeeid,
                    employeeName: `${d.employeefirstname || ''} ${d.employeelastname || ''}`.trim() || d.employeename || '',
                    mobileNumber: d.phone || d.phonenumber || '',
                    profileurl: d.profileurl || ''
                }));
                setDeliveryDrivers(normalized);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsLoadingDrivers(false);
        }
    };

    const handleAssignDriver = async () => {
        if (!selectedDriverId) {
            setWarningMessage(translations.pleaseselectadriver);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;
        setIsAssigningDriver(true);

        try {
            const branchId = order?.branchId || order?.branchid;
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Home/AssignDriverToOrder/${id}/${ownerId}/${branchId}`,
                {
                    method: "PUT",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin"
                    },
                    body: JSON.stringify({ employeeId: selectedDriverId })
                }
            );
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                const assignedDriver = deliveryDrivers.find(d => d.employeeid === selectedDriverId);
                const driverName = assignedDriver ? assignedDriver.employeeName : selectedDriverName;
                const now = new Date().toLocaleString();

                setOrder((prev) => {
                    if (!prev) return prev;
                    const updatedKotDetails = (prev.kotDetails || []).map((kot) => {
                        const isKotCancelled = String(kot.kotStatus || "").toLowerCase() === "cancelled";
                        return {
                            ...kot,
                            kotStatus: isKotCancelled ? "Cancelled" : "Completed",
                            kotItems: (kot.kotItems || []).map((item) => {
                                const isItemCancelled = isKotCancelled || String(item.itemStatus || item.itemstatus || "").toLowerCase() === "cancelled";
                                return {
                                    ...item,
                                    itemStatus: isItemCancelled ? "Cancelled" : "Completed",
                                };
                            })
                        };
                    });

                    return {
                        ...prev,
                        orderStatus: "Driver Assigned",
                        assignedDriverId: selectedDriverId,
                        assignedDriverName: driverName,
                        driverAssignedAt: now,
                        kotDetails: updatedKotDetails
                    };
                });

                if (result?.order?.statusLogs) {
                    setOrderStatusLogs(result.order.statusLogs);
                } else {
                    setOrderStatusLogs((prev) => [
                        ...prev,
                        {
                            newStatus: "Driver Assigned",
                            updatedAt: now
                        }
                    ]);
                }

                setAlertMessage(translations.driverassignedsuccessfully);
                setShowAssignDriverModal(false);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Order not found": translations.ordernotfound,
                    "Delivery driver not found or not active for this branch.": translations.nodriveravailable,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsAssigningDriver(false);
        }
    };

    const statusTranslations = {
        'Pending': translations.pending,
        'Items Added': translations.itemadded,
        'Assigned': translations.assigned,
        'Completed': translations.completed,
        'Complete': translations.completed,
        'Payment Confirmed': translations.paymentconfirmed,
        'Open': translations.open,
        'Confirmed': translations.confirmed,
        'Running': translations.running,
        'Ready to Serve': translations.readytoserve,
        'Preparing': translations.preparing,
        'Driver Assigned': translations.driverassigned,
        'On the Way': translations.ontheway,
        'Delivered': translations.delivered,
        'Cancelled': translations.cancelled,
        'Rejected': translations.rejected,
        'Paid': translations.paid,
        'UnPaid': translations.unpaid,
        'Refunded': translations.refunded,
        'Void': translations.void,
    };

    const orderTypeTranslations = {
        'Delivery': translations.delivery,
        'Pickup': translations.pickup,
        'Takeaway': translations.takeaway,
        'Dine-in': translations.dinein,
        'Quick Order': translations.quickorder,
    };

    const paymentMethodTranslations = {
        Online: translations.online,
        Cash: translations.cash,
        GiftCard: translations.giftcards,
        Wallet: translations.wallet,
        Split: translations.splitpayment,
    };

    const getOrderPaymentMethod = (orderData) => {
        const raw = orderData?.paymentMethod ?? orderData?.pymentMethod;
        if (raw == null || raw === "") return "";
        return String(raw).trim();
    };

    const formatPaymentMethodLabel = (value) => {
        if (!value) return "";
        if (paymentMethodTranslations[value]) return paymentMethodTranslations[value];
        const lower = value.toLowerCase();
        if (lower === "online") return translations.online;
        if (lower === "cash") return translations.cash;
        if (lower === "giftcard") return translations.giftcards;
        if (lower === "wallet") return translations.wallet;
        if (lower === "split") return translations.splitpayment;
        return value;
    };

    const currentOrderStatus = order?.orderStatus || order?.orderstatus;
    const normalizedOrderStatus = String(currentOrderStatus || "").trim().toLowerCase();
    const isOrderCompleted = normalizedOrderStatus === "completed" || normalizedOrderStatus === "complete";
    const orderPaymentStatusVal = order?.paymentStatus || order?.paymentstatus;
    const displayPaymentStatus = currentOrderStatus === "Cancelled"
        ? (orderPaymentStatusVal === "Paid" ? "Refunded" : (orderPaymentStatusVal === "UnPaid" ? "Void" : (orderPaymentStatusVal || "Void")))
        : orderPaymentStatusVal;
    const isOrderCompleteAndPaid = Boolean(
        order &&
        (String(order.orderStatus || order.orderstatus || "").trim().toLowerCase() === "completed" || String(order.orderStatus || order.orderstatus || "").trim().toLowerCase() === "complete") &&
        (String(displayPaymentStatus || "").trim().toLowerCase() === "paid" || String(order.paymentStatus || order.paymentstatus || "").trim().toLowerCase() === "paid")
    );
    const isOrderDeliveredAndPaid = Boolean(
        order &&
        String(order.orderStatus || order.orderstatus || "").trim().toLowerCase() === "delivered" &&
        (String(displayPaymentStatus || "").trim().toLowerCase() === "paid" || String(order.paymentStatus || order.paymentstatus || "").trim().toLowerCase() === "paid")
    );
    const canDownloadInvoice = isOrderCompleteAndPaid || isOrderDeliveredAndPaid;
    const isOrderCancelled = Boolean(
        order &&
        String(order.orderStatus || order.orderstatus || "").trim().toLowerCase() === "cancelled"
    );
    const canCompleteOrder = Boolean(
        isOwnerOrManager &&
        order &&
        order.orderStatus !== "Completed" &&
        order.orderStatus !== "Complete" &&
        order.orderStatus !== "Cancelled" &&
        order.orderStatus !== "Delivered"
    );
    const orderPaymentMethod = order ? getOrderPaymentMethod(order) : "";
    const hasOnlineGatewayPayment = Boolean(
        order &&
        String(orderPaymentMethod || "").trim().toLowerCase() === "online" &&
        order.paymentTransactionRef &&
        String(orderPaymentStatusVal || "").trim().toLowerCase() === "paid"
    );

    const renderGatewayRefundOption = (inputId) => {
        if (!hasOnlineGatewayPayment) return null;
        return (
            <label htmlFor={inputId} className="gateway-refund-checkbox">
                <input
                    id={inputId}
                    type="checkbox"
                    checked={refundViaGateway}
                    onChange={(e) => setRefundViaGateway(e.target.checked)}
                    disabled={cancelLoading || cancelKotLoading || cancelItemLoading}
                />
                <span>{translations.automaticgatewayrefund}</span>
            </label>
        );
    };

    const isDeliveryOrder = order && String(order.ordertype ?? "").trim().toLowerCase() === "delivery";
    const isDriverAssigned = Boolean(
        order && String(order.orderStatus || order.orderstatus || "").trim().toLowerCase() === "driver assigned"
    );
    const canMarkOnTheWay = Boolean(
        isOwnerOrManager &&
        isDeliveryOrder &&
        isDriverAssigned &&
        order?.orderStatus !== "Cancelled"
    );
    const isQuickOrder = order && String(order.ordertype ?? order.orderType ?? "").trim().toLowerCase() === "quick order";
    const deliveryLocation = (() => {
        if (!order || !isDeliveryOrder) return null;
        const loc = order.locationdetails ?? order.locationDetails;
        if (!loc || typeof loc !== "object") return null;
        const hasAny = ["address", "addresstype", "city", "state", "country", "postalcode"].some(
            (key) => loc[key] != null && String(loc[key]).trim() !== ""
        );
        return hasAny ? loc : null;
    })();

    const formatOrderMoney = (amount) => {
        if (!order || amount === undefined || amount === null) return '';
        return formatCurrency(
            amount,
            order.decimal ?? 2,
            order.thousandseparator ?? order.thousandSeparator ?? ',',
            order.decimalseparator ?? order.decimalSeparator ?? '.',
            order.currencysymbol ?? order.currencySymbol ?? '',
            order.currencyposition ?? order.currencyPosition
        );
    };

    const beforeTaxCharges = (order?.additionalCharges || [])
        .concat(order?.specialDayCharges || [])
        .filter((c) => c.applicationtiming === "before_tax");

    const afterTaxCharges = (order?.additionalCharges || [])
        .concat(order?.specialDayCharges || [])
        .filter((c) => c.applicationtiming === "after_tax");

    const orderCoupon = order?.coupon || null;
    const orderDiscountAmount = Number(
        order?.discountAmount ?? orderCoupon?.discountamount ?? order?.discount ?? 0
    ) || 0;
    const orderMembership = order?.membership || null;
    const orderMembershipDiscountAmount = Number(
        order?.membershipDiscountAmount ??
        ((Number(orderMembership?.discountamount || 0) + Number(orderMembership?.allowanceSavings || 0)) || 0)
    ) || 0;
    const orderLoyalty = order?.loyalty || null;
    const orderLoyaltyDiscountAmount = Number(
        order?.loyaltyPointsDiscount ?? orderLoyalty?.discountAmount ?? 0
    ) || 0;

    const totalBeforeTaxChargeAmount = beforeTaxCharges.reduce(
        (sum, c) => sum + (Number(c.amount) || 0),
        0
    );

    const taxableBase =
        Math.max(0, (Number(order?.subtotalPrice) || 0) - orderDiscountAmount - orderMembershipDiscountAmount - orderLoyaltyDiscountAmount) +
        totalBeforeTaxChargeAmount;

    const isAllCancelled =
        order?.orderStatus === "Cancelled" ||
        (Array.isArray(order?.kotDetails) && order.kotDetails.length > 0 &&
            order.kotDetails.every(k =>
                k.kotStatus === "Cancelled" ||
                (Array.isArray(k.kotItems) && k.kotItems.every(i => i.itemStatus === "Cancelled"))
            )
        );

    const displayTaxes = (() => {
        if (!order) return [];
        let list = [];
        if (Array.isArray(order.taxes) && order.taxes.length > 0) {
            list = [...order.taxes];
        } else {
            const branch = Array.isArray(order.branchTaxes) ? order.branchTaxes : [];
            const orderType = Array.isArray(order.orderTypeTaxes) ? order.orderTypeTaxes : [];
            const itemLvl = Array.isArray(order.itemTaxes) ? order.itemTaxes : [];
            list = [...branch, ...orderType, ...itemLvl];
        }

        if (list.length === 0 && Array.isArray(order.kotDetails)) {
            const itemTaxMap = new Map();
            for (const kot of order.kotDetails) {
                if (!isAllCancelled && kot.kotStatus === 'Cancelled') continue;
                for (const item of (kot.kotItems || [])) {
                    if (!isAllCancelled && item.itemStatus === 'Cancelled') continue;
                    const itemTaxesList = (item.appliedTaxes && item.appliedTaxes.length > 0)
                        ? item.appliedTaxes
                        : (item.taxes || []);
                    for (const t of itemTaxesList) {
                        if (!t || !t.taxname) continue;
                        const key = t.taxid ?? t.taxname;
                        if (itemTaxMap.has(key)) {
                            const existing = itemTaxMap.get(key);
                            existing.calculatedAmount = (existing.calculatedAmount || 0) + (t.calculatedAmount || 0);
                        } else {
                            itemTaxMap.set(key, { ...t });
                        }
                    }
                }
            }
            list = Array.from(itemTaxMap.values());
        }

        // Deduplicate and aggregate taxes by taxid / taxname, filtering out invalid or inclusive taxes
        const validTaxes = list.filter(
            (t) => t && t.taxname && String(t.taxname).trim() !== "" && String(t.taxcomputation ?? "exclusive").toLowerCase() !== "inclusive"
        );
        const taxMap = new Map();
        for (const t of validTaxes) {
            const key = String(t.taxid ?? t.taxname);
            if (taxMap.has(key)) {
                const existing = taxMap.get(key);
                existing.calculatedAmount = (Number(existing.calculatedAmount) || 0) + (Number(t.calculatedAmount) || 0);
            } else {
                taxMap.set(key, { ...t, calculatedAmount: Number(t.calculatedAmount) || 0 });
            }
        }
        const dedupedTaxes = Array.from(taxMap.values());

        return dedupedTaxes;
    })();

    const getTaxAmount = (tax) => {
        if (taxableBase <= 0 && (!tax.calculatedAmount || Number(tax.calculatedAmount) === 0)) {
            return 0;
        }
        if (tax.calculatedAmount != null && !isNaN(Number(tax.calculatedAmount))) {
            return Number(tax.calculatedAmount);
        }
        const rate = Number(tax.price) || 0;
        const isPct = String(tax.taxtype ?? "percentage").toLowerCase() === "percentage";
        return isPct ? (taxableBase * rate) / 100 : rate;
    };

    const calculatedTotalTax = (order?.totaltax !== undefined && order?.totaltax !== null && !isNaN(Number(order.totaltax)))
        ? Number(order.totaltax)
        : displayTaxes.reduce((sum, t) => sum + getTaxAmount(t), 0);

    return (<>
        {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <DeleteModal
            open={showCancelModal}
            onClose={() => !cancelLoading && setShowCancelModal(false)}
            onDelete={handleCancelOrder}
            headingname={translations.cancelorder}
            isLoading={cancelLoading}
            confirmText={translations.cancelorder}
            cancelText={translations.cancel}
            customMessage={
                <div>
                    <p className="confirm-modal-msg">
                        {translations.confirmcancelordermsg}
                    </p>
                    <div className="form-group">
                        <label htmlFor="cancelReasonInput">
                            {translations.cancellationreason} <span className="required">*</span>
                        </label>
                        <input
                            id="cancelReasonInput"
                            type="text"
                            name="cancelreason"
                            autoComplete="off"
                            className={cancelReasonError ? "is-invalid" : ""}
                            placeholder={translations.enterreasonplaceholder}
                            value={cancelReason}
                            onChange={(e) => {
                                setCancelReason(e.target.value);
                                if (cancelReasonError) setCancelReasonError("");
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleCancelOrder();
                                }
                            }}
                            disabled={cancelLoading}
                            autoFocus
                        />
                        {cancelReasonError && (
                            <div className="invalid-feedback">{cancelReasonError}</div>
                        )}
                    </div>
                    {renderGatewayRefundOption("cancelOrderRefundViaGateway")}
                </div>
            }
        />
        <DeleteModal
            open={showCancelKotModal}
            onClose={() => !cancelKotLoading && setShowCancelKotModal(false)}
            onDelete={handleCancelKot}
            headingname={translations.cancelkot}
            isLoading={cancelKotLoading}
            confirmText={translations.cancelkot}
            cancelText={translations.cancel}
            customMessage={
                <div>
                    <p className="confirm-modal-msg">
                        {translations.confirmcancelkotmsg?.replace("{kotNo}", targetKot?.kotNo ?? "")}
                    </p>
                    <div className="form-group">
                        <label htmlFor="cancelKotReasonInput">
                            {translations.cancellationreason} <span className="required">*</span>
                        </label>
                        <input
                            id="cancelKotReasonInput"
                            type="text"
                            name="cancelkotreason"
                            autoComplete="off"
                            className={cancelKotReasonError ? "is-invalid" : ""}
                            placeholder={translations.enterreasonplaceholder}
                            value={cancelKotReason}
                            onChange={(e) => {
                                setCancelKotReason(e.target.value);
                                if (cancelKotReasonError) setCancelKotReasonError("");
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleCancelKot();
                                }
                            }}
                            disabled={cancelKotLoading}
                            autoFocus
                        />
                        {cancelKotReasonError && (
                            <div className="invalid-feedback">{cancelKotReasonError}</div>
                        )}
                    </div>
                    {renderGatewayRefundOption("cancelKotRefundViaGateway")}
                </div>
            }
        />
        <DeleteModal
            open={showCancelItemModal}
            onClose={() => !cancelItemLoading && setShowCancelItemModal(false)}
            onDelete={handleCancelItem}
            headingname={translations.cancelitem}
            isLoading={cancelItemLoading}
            confirmText={translations.cancelitem}
            cancelText={translations.cancel}
            customMessage={
                <div>
                    <p className="confirm-modal-msg">
                        {translations.confirmcancelitemmsg?.replace("{itemName}", targetItem?.itemname ?? "")}
                    </p>
                    <div className="form-group">
                        <label htmlFor="cancelItemReasonInput">
                            {translations.cancellationreason} <span className="required">*</span>
                        </label>
                        <input
                            id="cancelItemReasonInput"
                            type="text"
                            name="cancelitemreason"
                            autoComplete="off"
                            className={cancelItemReasonError ? "is-invalid" : ""}
                            placeholder={translations.enterreasonplaceholder}
                            value={cancelItemReason}
                            onChange={(e) => {
                                setCancelItemReason(e.target.value);
                                if (cancelItemReasonError) setCancelItemReasonError("");
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleCancelItem();
                                }
                            }}
                            disabled={cancelItemLoading}
                            autoFocus
                        />
                        {cancelItemReasonError && (
                            <div className="invalid-feedback">{cancelItemReasonError}</div>
                        )}
                    </div>
                    {renderGatewayRefundOption("cancelItemRefundViaGateway")}
                </div>
            }
        />
        <DeleteModal
            open={showOnTheWayModal}
            onClose={() => !onTheWayLoading && setShowOnTheWayModal(false)}
            onDelete={handleMarkOnTheWay}
            headingname={translations.ontheway}
            isLoading={onTheWayLoading}
            confirmText={translations.ontheway}
            cancelText={translations.cancel}
            confirmBtnClass="btn btn-info onthewaybtn"
            customMessage={
                <p className="confirm-modal-msg">
                    {translations.confirmonthewaymsg}
                </p>
            }
        />
        <DeleteModal
            open={showCompleteModal}
            onClose={() => !completeLoading && setShowCompleteModal(false)}
            onDelete={handleCompleteOrder}
            headingname={isDeliveryOrder ? translations.deliveredorder : translations.completeorder}
            isLoading={completeLoading}
            confirmText={isDeliveryOrder ? translations.deliveredorder : translations.completeorder}
            cancelText={translations.cancel}
            confirmBtnClass="btn btn-success completebtn"
            customMessage={
                <p className="confirm-modal-msg">
                    {isDeliveryOrder
                        ? translations.confirmdeliveredordermsg
                        : translations.confirmcompleteordermsg}
                </p>
            }
        />
        <PayByQrLinkModal
            open={showPayQrModal}
            onClose={() => setShowPayQrModal(false)}
            ownerId={ownerId}
            orderId={id}
            orderNo={order?.orderno}
            formattedAmount={formatOrderMoney(
                order?.balanceDue != null
                    ? order.balanceDue
                    : Math.max(0, Number(order?.totalPrice ?? order?.totalprice ?? 0) - Number(order?.reservationDepositApplied || 0))
            )}
            token={token}
            backendUrl={adminPanelBackendPath}
            channel="owner_panel"
            onPaymentSuccess={() => {
                setShowPayQrModal(false);
                setAlertMessage(translations.paymentreceived);
                fetchOrderDetail();
            }}
        />
        <div className="OrderDetail-container">
            <div className="orderdetail-container">
                <div className="orderdetail-page-head">
                    <h6 className="orderdetail-headingname">{translations.orderdetails}</h6>
                    <button
                        type="button"
                        className="orderdetail-back"
                        onClick={() => navigate('/Home/Order')}
                    >
                        <ArrowBackIcon className="orderdetail-back-icon" aria-hidden />
                        {translations.back}
                    </button>
                </div>
                <div className="orderdetail-form-container">
                    {isLoading ? (
                        <OrderDetailSkeleton />
                    ) : order ? (
                        <div className="orderdetail-card">
                            <div className="order-header-row">
                                <div className="order-header-title">
                                    <span className="order-number-title">
                                        {translations.orderno} #{order.orderno}
                                    </span>
                                    {order.ordertype && (
                                        <span className={`order-type-badge ${order.ordertype.replace(/\s+/g, '-').toLowerCase()}`}>
                                            {orderTypeTranslations[order.ordertype] || order.ordertype}
                                        </span>
                                    )}
                                </div>
                                <div className="right-buttons">
                                    {canDownloadInvoice && (
                                        <button
                                            type="button"
                                            className="status-button download-invoice-button"
                                            onClick={handleDownloadInvoice}
                                            disabled={isInvoicePrinting}
                                        >
                                            {isInvoicePrinting ? (
                                                <CircularProgress size={16} color="inherit" />
                                            ) : (
                                                <DownloadIcon className="button-icon" fontSize="small" />
                                            )}
                                            <span>
                                                {isInvoicePrinting ? translations.loading : translations.downloadinvoice}
                                            </span>
                                        </button>
                                    )}
                                    <button className="status-button" onClick={handleShowOrderStatusModal}>{translations.viewstatus}</button>
                                    {canMarkOnTheWay && (
                                        <button
                                            type="button"
                                            className="status-button ontheway-button"
                                            onClick={() => setShowOnTheWayModal(true)}
                                        >
                                            <TwoWheelerIcon className="button-icon" />
                                            {translations.ontheway}
                                        </button>
                                    )}
                                    {canCompleteOrder && (
                                        <button
                                            type="button"
                                            className="status-button complete-button"
                                            onClick={() => setShowCompleteModal(true)}
                                        >
                                            {isDeliveryOrder ? translations.deliveredorder : translations.completeorder}
                                        </button>
                                    )}
                                    {!isOrderCancelled &&
                                        String(orderPaymentStatusVal || "").trim().toLowerCase() !== "paid" &&
                                        String(orderPaymentStatusVal || "").trim().toLowerCase() !== "refunded" &&
                                        Number(
                                            order?.balanceDue != null
                                                ? order.balanceDue
                                                : Math.max(0, Number(order?.totalPrice ?? order?.totalprice ?? 0) - Number(order?.reservationDepositApplied || 0))
                                        ) > 0 && (
                                            <button
                                                type="button"
                                                className="status-button pay-qr-button"
                                                onClick={() => setShowPayQrModal(true)}
                                            >
                                                <QrCode2Icon className="button-icon" fontSize="small" />
                                                {translations.paybyqrlink}
                                            </button>
                                        )}
                                    {(order?.orderStatus === "Completed" || order?.orderStatus === "Complete" || order?.orderStatus === "Delivered") && order?.paymentStatus !== "Paid" && (
                                        <button className="status-button paid-button" onClick={handlePaymentStatusUpdate}>
                                            {translations.markaspaid}
                                        </button>
                                    )}
                                    {isDeliveryOrder &&
                                        order?.orderStatus !== "Cancelled" &&
                                        order?.orderStatus !== "Delivered" &&
                                        order?.orderStatus !== "On the Way" &&
                                        String(order?.orderStatus || order?.orderstatus || "").trim().toLowerCase() !== "on the way" && (
                                            <button
                                                type="button"
                                                className="status-button assign-driver-button"
                                                onClick={handleOpenAssignDriverModal}
                                            >
                                                <DeliveryDiningIcon className="button-icon" />
                                                {order?.assignedDriverName
                                                    ? translations.reassigndriver
                                                    : translations.assigndriver}
                                            </button>
                                        )}
                                    {!isQuickOrder && isOwnerOrManager && !isOrderCancelled && !isOrderCompleted && !isOrderDeliveredAndPaid && (
                                        <button
                                            type="button"
                                            className="status-button cancel-button"
                                            onClick={() => {
                                                setCancelReason("");
                                                setCancelReasonError("");
                                                setRefundViaGateway(true);
                                                setShowCancelModal(true);
                                            }}
                                        >
                                            {translations.cancelorder}
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="order-info-grid">
                                <div className="order-info-card branch-info-card" title={`${translations.branchname}: ${order.branchName || '-'}`}>
                                    <div className="info-card-icon-wrap branch-icon-wrap" aria-hidden="true">
                                        <AddBusinessIcon className="info-card-icon" />
                                    </div>
                                    <div className="info-card-text">
                                        <span className="info-card-value">{order.branchName || '-'}</span>
                                    </div>
                                </div>
                                <div className="order-info-card business-info-card" title={`${translations.businessname}: ${order.businessName || '-'}`}>
                                    <div className="info-card-icon-wrap business-icon-wrap" aria-hidden="true">
                                        <StorefrontIcon className="info-card-icon" />
                                    </div>
                                    <div className="info-card-text">
                                        <span className="info-card-value">{order.businessName || '-'}</span>
                                    </div>
                                </div>
                                {order.customername && (
                                    <div className="order-info-card customer-info-card" title={`${translations.customername}: ${order.customername}`}>
                                        <div className="info-card-icon-wrap customer-info-wrap customer-icon-wrap" aria-hidden="true">
                                            <PersonIcon className="info-card-icon" />
                                        </div>
                                        <div className="info-card-text">
                                            <span className="info-card-value">{order.customername}</span>
                                        </div>
                                    </div>
                                )}
                                {order.employeename && (
                                    <div className="order-info-card employee-info-card" title={`${translations.employeename}: ${order.employeename}`}>
                                        <div className="info-card-icon-wrap employee-icon-wrap" aria-hidden="true">
                                            <BadgeOutlinedIcon className="info-card-icon" />
                                        </div>
                                        <div className="info-card-text">
                                            <span className="info-card-value">{order.employeename}</span>
                                        </div>
                                    </div>
                                )}
                                {orderPaymentMethod && (
                                    <div className="order-info-card payment-info-card" title={`${translations.paymentmethod}: ${formatPaymentMethodLabel(orderPaymentMethod)}`}>
                                        <div className="info-card-icon-wrap payment-icon-wrap" aria-hidden="true">
                                            <PaymentsOutlinedIcon className="info-card-icon" />
                                        </div>
                                        <div className="info-card-text">
                                            <span className="info-card-value">
                                                {formatPaymentMethodLabel(orderPaymentMethod)}
                                                {order.paymentProvider ? (
                                                    <span className="payment-provider-tag">
                                                        {translations[String(order.paymentProvider).toLowerCase()] || order.paymentProvider}
                                                    </span>
                                                ) : null}
                                            </span>
                                            {order.paymentTransactionRef ? (
                                                <span className="payment-ref-meta">
                                                    {order.paymentTransactionRef}
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>
                                )}
                                {currentOrderStatus && (
                                    <div
                                        className={`order-info-card order-status-info-card status-${currentOrderStatus ? currentOrderStatus.replace(/\s+/g, '-').toLowerCase() : ''}`}
                                        title={`${translations.orderstatus}: ${statusTranslations[currentOrderStatus] || currentOrderStatus}`}
                                    >
                                        <div className="info-card-icon-wrap order-status-icon-wrap" aria-hidden="true">
                                            <FactCheckOutlinedIcon className="info-card-icon" />
                                        </div>
                                        <div className="info-card-text">
                                            <span className="info-card-value">
                                                {statusTranslations[currentOrderStatus] || currentOrderStatus}
                                            </span>
                                        </div>
                                    </div>
                                )}
                                {displayPaymentStatus && (
                                    <div
                                        className={`order-info-card payment-status-info-card status-${displayPaymentStatus ? displayPaymentStatus.replace(/\s+/g, '-').toLowerCase() : ''}`}
                                        title={`${translations.paymentstatus}: ${statusTranslations[displayPaymentStatus] || displayPaymentStatus}`}
                                    >
                                        <div className="info-card-icon-wrap payment-status-icon-wrap" aria-hidden="true">
                                            {String(displayPaymentStatus).trim().toLowerCase() === 'unpaid' ? (
                                                <ErrorOutlineIcon className="info-card-icon" />
                                            ) : (
                                                <CheckCircleOutlineIcon className="info-card-icon" />
                                            )}
                                        </div>
                                        <div className="info-card-text">
                                            <span className="info-card-value">
                                                {statusTranslations[displayPaymentStatus] || displayPaymentStatus}
                                            </span>
                                        </div>
                                    </div>
                                )}
                                {(order.convertedOrderDateTime || order.orderDateTime || order.createdAt) && (
                                    <div
                                        className="order-info-card date-info-card order-date-info-card"
                                        title={`${translations.orderdate}: ${order.convertedOrderDateTime || order.orderDateTime || order.createdAt}`}
                                    >
                                        <div className="info-card-icon-wrap date-icon-wrap order-date-icon-wrap" aria-hidden="true">
                                            <CalendarTodayOutlinedIcon className="info-card-icon" />
                                        </div>
                                        <div className="info-card-text">
                                            <span className="info-card-value">
                                                {order.convertedOrderDateTime || order.orderDateTime || order.createdAt}
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {order?.orderStatus === "Cancelled" && (
                                <div className="order-cancellation-banner">
                                    <div className="cancellation-header">
                                        <div className="cancellation-meta">
                                            {order.cancelledby && (
                                                <p><strong>{translations.cancelledby}:</strong> {order.cancelledby}</p>
                                            )}
                                            {order.cancelledat && (
                                                <p><strong>{translations.cancelledat}:</strong> {order.cancelledat}</p>
                                            )}
                                        </div>
                                        <div className="cancellation-badge">
                                            <strong>{translations.cancelled}</strong>
                                        </div>
                                    </div>
                                    {order.cancelreason && (
                                        <div className="cancellation-reason">
                                            <p><strong>{translations.cancellationreason}:</strong> {order.cancelreason}</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {(deliveryLocation || order?.assignedDriverName) && (
                                <div className={`delivery-driver-row ${deliveryLocation && order?.assignedDriverName ? "two-col" : "single-col"}`}>
                                    {deliveryLocation && (
                                        <div className="delivery-location-card">
                                            <div className="delivery-location-card__row">
                                                <div className="delivery-location-card__left">
                                                    <span className="delivery-location-card__icon-wrap" aria-hidden="true">
                                                        <LocationOnIcon className="delivery-location-card__icon" />
                                                    </span>
                                                    <div className="delivery-location-card__text-wrap">
                                                        <div className="delivery-location-card__label-line">
                                                            <span className="delivery-location-card__title">
                                                                {translations.deliveryaddress}
                                                            </span>
                                                            {deliveryLocation.addresstype && (
                                                                <span className="delivery-location-card__type-badge">
                                                                    {deliveryLocation.addresstype}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="delivery-location-card__details-line">
                                                            <span className="delivery-location-card__address">
                                                                {[
                                                                    deliveryLocation.address,
                                                                    deliveryLocation.city,
                                                                    deliveryLocation.state,
                                                                    deliveryLocation.country,
                                                                    deliveryLocation.postalcode
                                                                ].filter(Boolean).join(", ")}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {order?.assignedDriverName && (
                                        <div className="assigned-driver-card">
                                            <div className="assigned-driver-card__header">
                                                <div className="assigned-driver-card__title-group">
                                                    <span className="assigned-driver-card__icon-wrap" aria-hidden="true">
                                                        <DeliveryDiningIcon className="assigned-driver-card__icon" />
                                                    </span>
                                                    <div>
                                                        <h6 className="assigned-driver-card__title">
                                                            {translations.assigneddriver}
                                                        </h6>
                                                        <span className="assigned-driver-card__name">
                                                            {order.assignedDriverName}
                                                        </span>
                                                    </div>
                                                </div>
                                                {order.driverAssignedAt && (
                                                    <span className="assigned-driver-card__time">
                                                        {order.driverAssignedAt}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {(() => {
                                const areatableList = Array.isArray(order.areatabledetails) ? order.areatabledetails : [];
                                const hasAreaTableDetails = areatableList.length > 0 || Boolean(order.tableno) || Boolean(order.areaname);
                                if (!hasAreaTableDetails) return null;

                                return (
                                    <div className="dining-seating-card">
                                        <div className="dining-areas-grid">
                                            {areatableList.length > 0 ? (
                                                areatableList.map((areaTable, idx) => {
                                                    const areaTables = Array.isArray(areaTable?.tables) ? areaTable.tables : [];
                                                    return (
                                                        <div key={idx} className="dining-area-pill-card">
                                                            <div className="dining-area-pill-card__header">
                                                                <span className="dining-area-pill-card__name">
                                                                    {areaTable?.areaname || '-'}
                                                                </span>
                                                            </div>
                                                            <div className="dining-area-pill-card__tables">
                                                                {areaTables.length > 0 ? (
                                                                    areaTables.map((t, tIdx) => {
                                                                        const tableNum = typeof t === 'object' && t !== null
                                                                            ? (t.tableno || t.tableNo || t.tablename || t.tableName || '-')
                                                                            : String(t || '-');
                                                                        return (
                                                                            <span key={tIdx} className="dining-table-chip">
                                                                                <TableBarIcon className="table-chip-icon" />
                                                                                <span className="table-chip-text">{tableNum}</span>
                                                                            </span>
                                                                        );
                                                                    })
                                                                ) : (
                                                                    <span className="dining-table-chip empty">-</span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            ) : (
                                                <div className="dining-area-pill-card">
                                                    <div className="dining-area-pill-card__header">
                                                        <span className="dining-area-pill-card__name">
                                                            {order.areaname || translations.areaname}
                                                        </span>
                                                    </div>
                                                    {order.tableno && (
                                                        <div className="dining-area-pill-card__tables">
                                                            <span className="dining-table-chip">
                                                                <TableBarIcon className="table-chip-icon" />
                                                                <span className="table-chip-text">{order.tableno}</span>
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })()}

                            {order.kotDetails && order.kotDetails.length > 0 ? (
                                <div className="kot-sections-container">
                                    {order.kotDetails.map((kot, kotIndex) => {
                                        const isKotCancelled = String(kot.kotStatus || '').toLowerCase() === 'cancelled';
                                        return (
                                            <div key={kotIndex} className={`kot-section ${isKotCancelled ? 'is-cancelled' : ''}`}>
                                                <div className="kot-header-bar">
                                                    <div className="kot-header-left">
                                                        <span className="kot-badge-num">{translations.kotno} #{kot.kotNo}</span>
                                                        {kot.kotGeneratedAt && (
                                                            <span className="kot-date-pill">
                                                                {kot.kotGeneratedAt}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="kot-header-right">
                                                        {!isOrderCancelled && (!isOrderCompleteAndPaid || isKotCancelled) && (
                                                            <span className={`kot-status-display status ${kot.kotStatus ? kot.kotStatus.replace(/\s+/g, '-').toLowerCase() : ''}`}>
                                                                {statusTranslations[kot.kotStatus] || (isKotCancelled ? translations.cancelled : kot.kotStatus)}
                                                            </span>
                                                        )}
                                                        <Tooltip title={translations.statushistory} arrow placement="bottom">
                                                            <button
                                                                type="button"
                                                                className="kot-action-icon-btn history-btn"
                                                                onClick={() => handleShowKotStatusModal(kot.kotstatusLogs || [], kot.kotNo)}
                                                                aria-label={translations.statushistory}
                                                            >
                                                                <HistoryIcon />
                                                            </button>
                                                        </Tooltip>
                                                        {!isQuickOrder &&
                                                            isOwnerOrManager &&
                                                            order?.orderStatus !== "Cancelled" &&
                                                            !isOrderCompleteAndPaid &&
                                                            !isOrderDeliveredAndPaid &&
                                                            !isKotCancelled &&
                                                            kot.kotStatus !== "Completed" && (
                                                                <Tooltip title={translations.cancelkot} arrow placement="bottom">
                                                                    <button
                                                                        type="button"
                                                                        className="kot-action-icon-btn cancel-btn"
                                                                        onClick={() => handleOpenCancelKotModal(kot)}
                                                                        aria-label={translations.cancelkot}
                                                                    >
                                                                        <CloseIcon />
                                                                    </button>
                                                                </Tooltip>
                                                            )}
                                                    </div>
                                                </div>
                                                {order?.orderStatus !== "Cancelled" && isKotCancelled && (kot.cancelledby || kot.cancelledat || kot.cancelreason) && (
                                                    <div className="kot-cancellation-details">
                                                        {kot.cancelledby && (
                                                            <p><strong>{translations.cancelledby}:</strong> {kot.cancelledby}</p>
                                                        )}
                                                        {kot.cancelledat && (
                                                            <p><strong>{translations.cancelledat}:</strong> {kot.cancelledat}</p>
                                                        )}
                                                        {kot.cancelreason && (
                                                            <p><strong>{translations.cancellationreason}:</strong> {kot.cancelreason}</p>
                                                        )}
                                                    </div>
                                                )}
                                                <div className="kot-items-grid">
                                                    {kot.kotItems?.map((item, itemIndex) => {
                                                        const isItemCancelled = String(item.itemStatus || item.itemstatus || '').toLowerCase() === 'cancelled';
                                                        const dietKind = getItemDietKind(item);
                                                        const dealTypeClass = item.isDeal
                                                            ? `is-deal is-deal--${String(item.bundletype || "combo").toLowerCase()}`
                                                            : "";
                                                        return (
                                                            <div
                                                                key={itemIndex}
                                                                className={`item-card ${isItemCancelled ? 'is-cancelled' : ''} ${dealTypeClass} is-${dietKind || 'neutral'}`}
                                                            >
                                                                <div className="item-card-top">
                                                                    <div className="item-header-row">
                                                                        <div className="item-name-wrap">
                                                                            {renderDietIcon(item)}
                                                                            <span className="item-name-text" title={item.itemname}>
                                                                                <span>{item.itemname}</span>
                                                                                {item.isDeal && (
                                                                                    <span className={`item-deal-tag item-deal-tag--${String(item.bundletype || "combo").toLowerCase()}`}>
                                                                                        {translations[String(item.bundletype || "").toLowerCase()] || item.bundletype || translations.deal}
                                                                                    </span>
                                                                                )}
                                                                            </span>
                                                                        </div>
                                                                        <div className="item-action-badges">
                                                                            {!isOrderCancelled && item.itemStatus && (!isOrderCompleteAndPaid || isItemCancelled) && (
                                                                                <span className={`item-status-pill status ${item.itemStatus.replace(/\s+/g, '-').toLowerCase()}`}>
                                                                                    {statusTranslations[item.itemStatus] || (isItemCancelled ? translations.cancelled : item.itemStatus)}
                                                                                </span>
                                                                            )}
                                                                            {item.itemstatusLogs && item.itemstatusLogs.length > 0 && (
                                                                                <Tooltip title={translations.statushistory} arrow placement="bottom">
                                                                                    <button
                                                                                        type="button"
                                                                                        className="item-icon-btn history"
                                                                                        onClick={() => handleShowItemStatusModal(item.itemstatusLogs, item.itemname, item.itemtype || item.itemType)}
                                                                                        aria-label={translations.statushistory}
                                                                                    >
                                                                                        <HistoryIcon />
                                                                                    </button>
                                                                                </Tooltip>
                                                                            )}
                                                                            {!isQuickOrder &&
                                                                                isOwnerOrManager &&
                                                                                order?.orderStatus !== "Cancelled" &&
                                                                                !isOrderCompleteAndPaid &&
                                                                                !isOrderDeliveredAndPaid &&
                                                                                !isKotCancelled &&
                                                                                !isItemCancelled &&
                                                                                item.itemStatus !== "Completed" && (
                                                                                    <Tooltip title={translations.cancelitem} arrow placement="bottom">
                                                                                        <button
                                                                                            type="button"
                                                                                            className="item-icon-btn cancel"
                                                                                            onClick={() => handleOpenCancelItemModal(kot, item)}
                                                                                            aria-label={translations.cancelitem}
                                                                                        >
                                                                                            <CloseIcon />
                                                                                        </button>
                                                                                    </Tooltip>
                                                                                )}
                                                                        </div>
                                                                    </div>

                                                                    <div className="item-pricing-bar">
                                                                        <div className="item-qty-tag">
                                                                            <span className="item-qty-pill">
                                                                                {isWeightedOrderItem(item)
                                                                                    ? <strong>{formatOrderItemQtyLabel(item)}</strong>
                                                                                    : <>{translations.qty} <strong>x{item.qty}</strong></>}
                                                                            </span>
                                                                            {(isWeightedOrderItem(item) || Number(item.qty) > 1) && (
                                                                                <span className="item-unit-rate">
                                                                                    ({formatOrderMoney(item.price)}{isWeightedOrderItem(item) ? `/${item.weightUnit || "kg"}` : ""})
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        <span className="item-unit-cost">
                                                                            {formatOrderMoney(getOrderItemBaseLineAmount(item))}
                                                                        </span>
                                                                    </div>

                                                                    {item.bundleItems && Array.isArray(item.bundleItems) && item.bundleItems.length > 0 && (
                                                                        <div className="item-bundle-box">
                                                                            <div className="bundle-box-heading">
                                                                                <span className="bundle-box-dot"></span>
                                                                                <strong>{translations.includeditems}</strong>
                                                                                <span className="bundle-count-pill">{item.bundleItems.length}</span>
                                                                            </div>
                                                                            <div className="bundle-items-flow">
                                                                                {item.bundleItems.map((bi, biIdx) => {
                                                                                    const isUnlimDeal = String(item.bundletype || "").toLowerCase() === "unlimited";
                                                                                    const isItemUnlim = isUnlimDeal && Boolean(bi.isunlimited ?? bi.isUnlimited);
                                                                                    const qty = bi.quantity ?? bi.qty ?? 1;
                                                                                    return (
                                                                                        <div key={biIdx} className="bundle-item-row">
                                                                                            {isItemUnlim ? (
                                                                                                <span className="bundle-pill-qty bundle-pill-qty--unlim" title={translations.unlimited}>∞</span>
                                                                                            ) : (
                                                                                                <span className="bundle-pill-qty">{qty}x</span>
                                                                                            )}
                                                                                            <span className="bundle-item-name">{bi.itemname}</span>
                                                                                        </div>
                                                                                    );
                                                                                })}
                                                                            </div>
                                                                        </div>
                                                                    )}

                                                                    {item.addons && item.addons.length > 0 && (
                                                                        <div className="item-addons-box">
                                                                            <div className="addons-box-heading">
                                                                                <strong>{translations.AddOns}</strong>
                                                                                <span className="addons-count-pill">{item.addons.length}</span>
                                                                            </div>
                                                                            <ul className="addons-list">
                                                                                {item.addons.map((addon, addonIndex) => (
                                                                                    <li key={addonIndex} className="addon-line">
                                                                                        <div className="addon-info">
                                                                                            <span className="addon-plus">+</span>
                                                                                            <span className="addon-title">{addon.addonname}</span>
                                                                                        </div>
                                                                                        <span className="addon-cost">+{formatOrderMoney(addon.addonprice)}</span>
                                                                                    </li>
                                                                                ))}
                                                                            </ul>
                                                                        </div>
                                                                    )}

                                                                    {item.specialInstructions && (
                                                                        <div className="item-instructions-alert">
                                                                            <span className="instructions-title">
                                                                                {translations.specialinstructions}:
                                                                            </span>
                                                                            <span className="instructions-body">
                                                                                {item.specialInstructions}
                                                                            </span>
                                                                        </div>
                                                                    )}

                                                                    {!isKotCancelled && isItemCancelled && (item.cancelledby || item.cancelledat || item.cancelreason) && (
                                                                        <div className="item-cancellation-details">
                                                                            {item.cancelledby && (
                                                                                <p><strong>{translations.cancelledby}:</strong> {item.cancelledby}</p>
                                                                            )}
                                                                            {item.cancelledat && (
                                                                                <p><strong>{translations.cancelledat}:</strong> {item.cancelledat}</p>
                                                                            )}
                                                                            {item.cancelreason && (
                                                                                <p><strong>{translations.cancellationreason}:</strong> {item.cancelreason}</p>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                <div className="item-total-footer">
                                                                    <span className="total-label">{translations.total}</span>
                                                                    <span className="total-amount">
                                                                        {(() => {
                                                                            const isPaidOrder = String(displayPaymentStatus || order?.paymentStatus || order?.paymentstatus || "").toLowerCase() === "paid" || String(displayPaymentStatus || order?.paymentStatus || order?.paymentstatus || "").toLowerCase() === "refunded";
                                                                            const isCancelled = String(order?.orderStatus || order?.orderstatus || "").toLowerCase() === "cancelled";
                                                                            if (isPaidOrder || isCancelled) {
                                                                                const itemQty = Number(item.qty ?? item.quantity) || 1;
                                                                                const selectedAddons = (item.addons || []).filter(a => a.selected === true || a.selected === undefined);
                                                                                const addonMultiplier = isWeightedOrderItem(item) ? 1 : itemQty;
                                                                                const addonsTotal = selectedAddons.reduce((sum, a) => sum + (parseFloat(a.addonprice ?? a.price ?? 0) * addonMultiplier), 0);
                                                                                const regularAmt = getOrderItemBaseLineAmount(item) + addonsTotal;
                                                                                const displayVal = (item.amount != null && Number(item.amount) > 0) ? Number(item.amount) : regularAmt;
                                                                                return formatOrderMoney(displayVal);
                                                                            }
                                                                            if (item.itemStatus === "Cancelled") {
                                                                                return formatOrderMoney(0);
                                                                            }
                                                                            return formatOrderMoney(item.amount);
                                                                        })()}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p>{translations.noiteminthisorder}</p>
                            )}

                            <div className="summary-section">
                                <div className="order-details-section bill-summary-section">
                                    <div className="section-header-outside">
                                        <div className="section-header-left">
                                            <AccountBalanceWalletOutlinedIcon className="section-header-icon" />
                                            <h3>{translations.billdetails}</h3>
                                        </div>
                                    </div>
                                    <div className="detail-card bill-summary-card">
                                        <div className="bill-rows-container">
                                            {/* Subtotal */}
                                            <div className="bill-row subtotal-row">
                                                <span className="label">
                                                    {translations.subtotal}
                                                </span>
                                                <span className="value">
                                                    {formatOrderMoney(order.subtotalPrice)}
                                                </span>
                                            </div>

                                            {/* Membership Discount & Perks */}
                                            {orderMembershipDiscountAmount > 0 && (() => {
                                                const allowSave = Number(orderMembership?.allowanceSavings || 0);
                                                const planSave = Number(orderMembership?.discountamount || 0);
                                                const afterMember = Math.max(0, (Number(order.subtotalPrice) || 0) - orderMembershipDiscountAmount);
                                                return (
                                                    <>
                                                        <div className="bill-row discount-row membership-discount-row">
                                                            <span className="label">
                                                                <span>{translations.membershipdiscount}</span>
                                                                {orderMembership?.memberCode && (
                                                                    <span className="rate-badge">
                                                                        ({orderMembership.badgeText || "VIP"} · {orderMembership.memberCode})
                                                                    </span>
                                                                )}
                                                            </span>
                                                            <span className="value">
                                                                {`- ${formatOrderMoney(orderMembershipDiscountAmount)}`}
                                                            </span>
                                                        </div>
                                                        {allowSave > 0 && planSave > 0 && (
                                                            <div className="bill-row bill-row--subhint">
                                                                <span className="label">
                                                                    {translations.freeitems} {formatOrderMoney(allowSave)} · {translations.plan} {formatOrderMoney(planSave)}
                                                                </span>
                                                            </div>
                                                        )}
                                                        {orderMembershipDiscountAmount > 0 && orderDiscountAmount > 0 && (
                                                            <div className="bill-row bill-row--after-member">
                                                                <span className="label">{translations.aftermembership}</span>
                                                                <span className="value">{formatOrderMoney(afterMember)}</span>
                                                            </div>
                                                        )}
                                                    </>
                                                );
                                            })()}

                                            {/* Coupon Discount */}
                                            {orderDiscountAmount > 0 && (
                                                <div className="bill-row discount-row bill-row--coupon-emerald">
                                                    <span className="label">
                                                        <span>{translations.discount}</span>
                                                        {orderCoupon?.couponcode && (
                                                            <span className="rate-badge">
                                                                ({orderCoupon.couponcode}
                                                                {String(orderCoupon.discounttype || '').toLowerCase() === 'percentage' && Number(orderCoupon.discountvalue) > 0
                                                                    ? ` · ${orderCoupon.discountvalue}%`
                                                                    : ''})
                                                            </span>
                                                        )}
                                                    </span>
                                                    <span className="value">
                                                        - {formatOrderMoney(orderDiscountAmount)}
                                                    </span>
                                                </div>
                                            )}

                                            {/* Loyalty Points Discount */}
                                            {orderLoyaltyDiscountAmount > 0 && (
                                                <div className="bill-row discount-row bill-row--loyalty-amber">
                                                    <span className="label">
                                                        <span>{translations.loyaltypointsdiscount}</span>
                                                        {orderLoyalty?.rewardTitle ? (
                                                            <span className="rate-badge">
                                                                ({orderLoyalty.rewardTitle})
                                                            </span>
                                                        ) : Number(orderLoyalty?.pointsRedeemed || 0) > 0 ? (
                                                            <span className="rate-badge">
                                                                ({orderLoyalty.pointsRedeemed} {translations.loyaltypointsabbr})
                                                            </span>
                                                        ) : null}
                                                    </span>
                                                    <span className="value">
                                                        - {formatOrderMoney(orderLoyaltyDiscountAmount)}
                                                    </span>
                                                </div>
                                            )}

                                            {(orderMembershipDiscountAmount > 0 || orderDiscountAmount > 0 || orderLoyaltyDiscountAmount > 0) && (
                                                <div className="bill-row bill-row--net-subtotal">
                                                    <span className="label">{translations.netsubtotal}</span>
                                                    <span className="value">
                                                        {formatOrderMoney(Math.max(0, (Number(order.subtotalPrice) || 0) - orderMembershipDiscountAmount - orderDiscountAmount - orderLoyaltyDiscountAmount))}
                                                    </span>
                                                </div>
                                            )}

                                            {/* Before-Tax Additional Charges */}
                                            {beforeTaxCharges.map((chg, idx) => {
                                                const isPct = String(chg.chargetype || "").toLowerCase() === "percentage";
                                                const valLabel =
                                                    chg.chargevalue != null && chg.chargevalue !== ""
                                                        ? isPct
                                                            ? ` (${chg.chargevalue}%)`
                                                            : ` (${formatOrderMoney(chg.chargevalue)})`
                                                        : "";
                                                return (
                                                    <div key={`btc-${idx}`} className="bill-row charge">
                                                        <span className="label">
                                                            <span>{chg.name || chg.chargename || chg.eventname}</span>
                                                            {valLabel && <span className="rate-badge">{valLabel}</span>}
                                                        </span>
                                                        <span className="value">
                                                            {formatOrderMoney(chg.amount)}
                                                        </span>
                                                    </div>
                                                );
                                            })}

                                            {/* Itemized Taxes */}
                                            {displayTaxes.length > 0 && (
                                                <div className="bill-tax-card">
                                                    <div className="tax-card-header tax-card-header--flex">
                                                        <span className="tax-card-title tax-card-title--left">
                                                            {translations.taxes}
                                                        </span>
                                                        {displayTaxes.length > 1 && (
                                                            <span className="tax-card-badge tax-card-badge--right">
                                                                {displayTaxes.length} {translations.taxes ? translations.taxes.toLowerCase() : translations.taxes}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="tax-card-items">
                                                        {displayTaxes.map((tax, idx) => {
                                                            const taxPrice = getTaxAmount(tax);
                                                            const rateLabel =
                                                                tax.taxtype === "percentage"
                                                                    ? ` (${tax.price}%)`
                                                                    : ` (${formatOrderMoney(tax.price)})`;
                                                            return (
                                                                <div key={`tax-${idx}`} className="tax-card-row">
                                                                    <span className="tax-label">
                                                                        <span className="tax-bullet">+</span>
                                                                        <span className="tax-name">{tax.taxname}</span>
                                                                        {rateLabel && <span className="tax-rate">{rateLabel}</span>}
                                                                    </span>
                                                                    <span className="tax-value">
                                                                        {formatOrderMoney(taxPrice)}
                                                                    </span>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>

                                                    {/* Total Tax (if more than 1 tax) */}
                                                    {displayTaxes.length > 1 && (
                                                        <div className="tax-card-total-row">
                                                            <span className="total-tax-label">
                                                                {translations.totaltax}
                                                            </span>
                                                            <span className="total-tax-value">
                                                                {formatOrderMoney(calculatedTotalTax)}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {/* After-Tax Additional Charges */}
                                            {afterTaxCharges.map((chg, idx) => {
                                                const isPct = String(chg.chargetype || "").toLowerCase() === "percentage";
                                                const valLabel =
                                                    chg.chargevalue != null && chg.chargevalue !== ""
                                                        ? isPct
                                                            ? ` (${chg.chargevalue}%)`
                                                            : ` (${formatOrderMoney(chg.chargevalue)})`
                                                        : "";
                                                return (
                                                    <div key={`atc-${idx}`} className="bill-row charge">
                                                        <span className="label">
                                                            <span>{chg.name || chg.chargename || chg.eventname}</span>
                                                            {valLabel && <span className="rate-badge">{valLabel}</span>}
                                                        </span>
                                                        <span className="value">
                                                            {formatOrderMoney(chg.amount)}
                                                        </span>
                                                    </div>
                                                );
                                            })}

                                            {/* Round Off */}
                                            {(order.roundoff?.status || Number(order.roundoffAmount || 0) !== 0 || (order.roundoff?.roundedAmount != null && Number(order.roundoff?.roundedAmount) !== 0)) && (() => {
                                                const roVal = Number(order.roundoff?.roundedAmount ?? order.roundoffAmount ?? 0);
                                                const sign = roVal > 0 ? "+ " : roVal < 0 ? "- " : "";
                                                return (
                                                    <div className="bill-row roundoff">
                                                        <span className="label">
                                                            {translations.roundoff}
                                                        </span>
                                                        <span className={`value ${roVal < 0 ? "negative" : ""}`}>
                                                            {sign}{formatOrderMoney(Math.abs(roVal))}
                                                        </span>
                                                    </div>
                                                );
                                            })()}

                                            {/* Grand Total / To Pay */}
                                            <div className="bill-grand-total">
                                                <div className="grand-label">
                                                    <div className="grand-icon-wrap">
                                                        <AccountBalanceWalletOutlinedIcon fontSize="small" />
                                                    </div>
                                                    <span>{translations.totalprice}</span>
                                                </div>
                                                <span className="grand-value">
                                                    {formatOrderMoney(order.totalPrice)}
                                                </span>
                                            </div>

                                            {Number(order?.reservationDepositApplied || 0) > 0 && (() => {
                                                const grossBill = Number(order.totalPrice ?? order.totalprice ?? 0);
                                                const depApplied = Number(order.reservationDepositApplied || 0);
                                                const netDue = order.balanceDue != null
                                                    ? Math.max(0, Number(order.balanceDue))
                                                    : Math.max(0, grossBill - depApplied);
                                                return (
                                                    <div className="bill-deposit-deduction-card">
                                                        <div className="deposit-deduct-row">
                                                            <span>
                                                                {translations.advancedepositapplied}
                                                                {order.linkedReservationId ? ` (${translations.resabbr}${order.linkedReservationId})` : ''}
                                                            </span>
                                                            <strong>- {formatOrderMoney(depApplied)}</strong>
                                                        </div>
                                                        <div className="deposit-balance-row">
                                                            <span>{translations.balancedue}</span>
                                                            <strong>{formatOrderMoney(netDue)}</strong>
                                                        </div>
                                                    </div>
                                                );
                                            })()}

                                            {(() => {
                                                const gcPaid = Number(order.giftCardPaidAmount ?? order.splitPaymentSummary?.giftCardPaidAmount ?? 0);
                                                const walPaid = Number(order.walletPaidAmount ?? order.splitPaymentSummary?.walletPaidAmount ?? 0);
                                                const remMethod = order.remainingPaymentMethod ?? order.splitPaymentSummary?.remainingPaymentMethod ?? "";
                                                const remPaid = Number(order.remainingPaidAmount ?? order.splitPaymentSummary?.remainingPaidAmount ?? 0);
                                                const cbEarned = Number(order.cashback?.cashbackAmount ?? order.cashbackEarnedAmount ?? 0);
                                                const gcCodes = (Array.isArray(order.giftCardPayments) ? order.giftCardPayments : [])
                                                    .map((p) => p?.maskedCode || (p?.cardNumberLast4 ? `****-${p.cardNumberLast4}` : ""))
                                                    .filter(Boolean);
                                                if (gcPaid <= 0 && walPaid <= 0 && cbEarned <= 0) return null;
                                                const hasSplitRows = (gcPaid > 0 || walPaid > 0);
                                                return (
                                                    <div className="bill-payment-card">
                                                        {hasSplitRows && (
                                                            <>
                                                                <div className="bill-payment-card-head">
                                                                    <span className="bill-payment-card-title">
                                                                        {translations.paymentdetails}
                                                                    </span>
                                                                    {remPaid > 0 && (
                                                                        <span className="bill-payment-card-badge">
                                                                            {translations.splitpayment}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="bill-payment-items">
                                                                    {gcPaid > 0 && (
                                                                        <div className="bill-payment-row bill-payment-row--giftcard">
                                                                            <span className="payment-row-label">
                                                                                <CardGiftcardOutlinedIcon className="payment-row-icon" />
                                                                                <span>{translations.giftcardpaid}</span>
                                                                                {gcCodes.length > 0 && (
                                                                                    <span className="payment-code-pill">
                                                                                        {gcCodes.join(", ")}
                                                                                    </span>
                                                                                )}
                                                                            </span>
                                                                            <span className="payment-row-value">
                                                                                - {formatOrderMoney(gcPaid)}
                                                                            </span>
                                                                        </div>
                                                                    )}
                                                                    {walPaid > 0 && (
                                                                        <div className="bill-payment-row bill-payment-row--wallet">
                                                                            <span className="payment-row-label">
                                                                                <AccountBalanceWalletOutlinedIcon className="payment-row-icon" />
                                                                                <span>{translations.walletpaid}</span>
                                                                            </span>
                                                                            <span className="payment-row-value">
                                                                                - {formatOrderMoney(walPaid)}
                                                                            </span>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                {remPaid > 0 && (
                                                                    <div className="bill-payment-remaining-row">
                                                                        <span className="remaining-label">
                                                                            <PaymentsOutlinedIcon className="payment-row-icon" />
                                                                            <span>
                                                                                {remMethod ? formatPaymentMethodLabel(remMethod) : translations.remainingpaid}
                                                                            </span>
                                                                        </span>
                                                                        <span className="remaining-value">
                                                                            {formatOrderMoney(remPaid)}
                                                                        </span>
                                                                    </div>
                                                                )}
                                                            </>
                                                        )}
                                                        {cbEarned > 0 && (
                                                            <div className={`bill-payment-cashback-row ${hasSplitRows ? "has-divider" : ""}`}>
                                                                <span className="cashback-label">
                                                                    <LocalOfferOutlinedIcon className="payment-row-icon" />
                                                                    <span>{translations.cashbackearned}</span>
                                                                </span>
                                                                <span className="cashback-value">
                                                                    +{formatOrderMoney(cbEarned)} ({translations.addedtowallet})
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })()}

                                            {orderLoyalty &&
                                                (Number(orderLoyalty.pointsRedeemed || 0) > 0 ||
                                                    Number(orderLoyalty.pointsEarned || 0) > 0 ||
                                                    orderLoyalty.availablePointsAfter != null) && (() => {
                                                        const ptsRedeemed = Number(orderLoyalty.pointsRedeemed || 0);
                                                        const ptsEarned = Number(orderLoyalty.pointsEarned || 0);
                                                        const hasActivity = ptsRedeemed > 0 || ptsEarned > 0;
                                                        return (
                                                            <div className="bill-loyalty-summary-card">
                                                                <div className="loyalty-card-head">
                                                                    <span className="loyalty-card-title">
                                                                        {translations.loyaltyrewards}
                                                                    </span>
                                                                    {ptsEarned > 0 && (
                                                                        <span className="loyalty-card-badge">
                                                                            +{ptsEarned} {translations.loyaltypointsabbr}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                {hasActivity && (
                                                                    <div className="loyalty-card-items">
                                                                        {ptsRedeemed > 0 && (
                                                                            <div className="loyalty-summary-row loyalty-summary-row--redeemed">
                                                                                <span className="loyalty-row-label">
                                                                                    <RedeemOutlinedIcon className="loyalty-row-icon" />
                                                                                    <span>{translations.loyaltypointsredeemed}</span>
                                                                                </span>
                                                                                <span className="loyalty-row-value">
                                                                                    -{ptsRedeemed} {translations.loyaltypointsabbr}
                                                                                </span>
                                                                            </div>
                                                                        )}
                                                                        {ptsEarned > 0 && (
                                                                            <div className="loyalty-summary-row loyalty-summary-row--earned">
                                                                                <span className="loyalty-row-label">
                                                                                    <StarsOutlinedIcon className="loyalty-row-icon" />
                                                                                    <span>{translations.loyaltypointsearned}</span>
                                                                                </span>
                                                                                <span className="loyalty-row-value">
                                                                                    +{ptsEarned} {translations.loyaltypointsabbr}
                                                                                </span>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                )}
                                                                {orderLoyalty.availablePointsAfter != null && (
                                                                    <div className={`loyalty-balance-row ${hasActivity ? "has-divider" : ""}`}>
                                                                        <span className="balance-label">
                                                                            <AccountBalanceWalletOutlinedIcon className="loyalty-row-icon" />
                                                                            <span>{translations.loyaltyupdatedbalance}</span>
                                                                        </span>
                                                                        <span className="balance-value">
                                                                            {orderLoyalty.availablePointsAfter} {translations.loyaltypointsabbr}
                                                                        </span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })()}

                                            {/* Refund Amount Banner */}
                                            {(() => {
                                                const currentPayStatus = String(displayPaymentStatus || order.paymentStatus || order.paymentstatus || "").toLowerCase();
                                                const isPaidOrRefunded = currentPayStatus === "paid" || currentPayStatus === "refunded";
                                                if (!isPaidOrRefunded) return null;

                                                const refundAmt = Number(order.refundAmount || 0) > 0
                                                    ? Number(order.refundAmount)
                                                    : (currentPayStatus === "refunded" ? Number(order.totalPrice || 0) : 0);
                                                if (refundAmt <= 0) return null;

                                                const refundList = Array.isArray(order.refundDetails) ? order.refundDetails : [];
                                                const itemNames = refundList
                                                    .filter(r => r.itemname)
                                                    .map(r => `${r.itemname} (x${r.qty || 1})`);
                                                return (
                                                    <div className="bill-refund-banner">
                                                        <div className="refund-label">
                                                            <div className="refund-icon-wrap">
                                                                <CurrencyExchangeOutlinedIcon fontSize="small" />
                                                            </div>
                                                            <div className="refund-text-group">
                                                                <span className="refund-title">
                                                                    {translations.refundamount}
                                                                </span>
                                                                {itemNames.length > 0 && (
                                                                    <span className="refund-subtitle">
                                                                        {itemNames.join(", ")}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <span className="refund-value">
                                                            {formatOrderMoney(refundAmt)}
                                                        </span>
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : null}

                    {showOrderStatusModal && (
                        <div className="modal-overlay" onClick={() => setShowOrderStatusModal(false)}>
                            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                                <h4>{translations.viewstatus}</h4>
                                <div className="step-progress">
                                    {orderStatusLogs.length > 0 &&
                                        orderStatusLogs.map((log, index) => {
                                            const employeeName = log.updatedByEmployeeName || (log.newStatus === "Cancelled" ? order?.cancelledby : null) || order?.employeename;
                                            return (
                                                <div key={index} className={`step ${log.newStatus ? log.newStatus.replace(/\s+/g, '-').toLowerCase() : ''}`}>
                                                    <div className="circle"></div>
                                                    <div className="step-content">
                                                        <div className="log-status-info">
                                                            <p className={`log-status ${log.newStatus ? log.newStatus.replace(/\s+/g, '-').toLowerCase() : ''}`}>
                                                                {statusTranslations[log.newStatus] || log.newStatus}
                                                            </p>
                                                            {employeeName && (
                                                                <p className="log-employee">
                                                                    <PersonIcon className="log-employee-icon" />
                                                                    <span>{employeeName}</span>
                                                                </p>
                                                            )}
                                                        </div>
                                                        <p className="log-time">{log.updatedAt}</p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                </div>
                                <button onClick={() => setShowOrderStatusModal(false)}>{translations.close}</button>
                            </div>
                        </div>
                    )}

                    {showKotStatusModal && (
                        <div className="modal-overlay" onClick={() => setShowKotStatusModal(false)}>
                            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                                <h4>{translations.kotno} #{currentKotNo} {translations.statushistory}</h4>
                                <div className="step-progress">
                                    {currentKotStatusLogs.length > 0 ? (
                                        currentKotStatusLogs.map((log, index) => (
                                            <div key={index} className={`step ${log.newkotStatus ? log.newkotStatus.replace(/\s+/g, '-').toLowerCase() : ''}`}>
                                                <div className="circle"></div>
                                                <div className="step-content">
                                                    <p className={`log-status ${log.newkotStatus ? log.newkotStatus.replace(/\s+/g, '-').toLowerCase() : ''}`}>
                                                        {statusTranslations[log.newkotStatus] || log.newkotStatus}
                                                    </p>
                                                    <p className="log-time">{log.updatedAt}</p>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <p>{translations.nostatushistoryfoundforkot}</p>
                                    )}
                                </div>
                                <button onClick={() => setShowKotStatusModal(false)}>{translations.close}</button>
                            </div>
                        </div>
                    )}

                    {showItemStatusModal && (
                        <div className="modal-overlay" onClick={() => setShowItemStatusModal(false)}>
                            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                                <h4>
                                    {currentItemType && renderDietIcon({ itemtype: currentItemType })}
                                    <span>{currentItemName} {translations.statushistory}</span>
                                </h4>
                                <div className="step-progress">
                                    {currentItemStatusLogs.length > 0 ? (
                                        currentItemStatusLogs.map((log, index) => (
                                            <div key={index} className={`step ${log.newitemStatus ? log.newitemStatus.replace(/\s+/g, '-').toLowerCase() : ''}`}>
                                                <div className="circle"></div>
                                                <div className="step-content">
                                                    <p className={`log-status ${log.newitemStatus ? log.newitemStatus.replace(/\s+/g, '-').toLowerCase() : ''}`}>
                                                        {statusTranslations[log.newitemStatus] || log.newitemStatus}
                                                    </p>
                                                    <p className="log-time">{log.updatedAt}</p>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <p>{translations.nostatushistoryfoundforitem}</p>
                                    )}
                                </div>
                                <button onClick={() => setShowItemStatusModal(false)}>{translations.close}</button>
                            </div>
                        </div>
                    )}

                    {showAssignDriverModal && (
                        <div className="modal-overlay" onClick={() => !isAssigningDriver && setShowAssignDriverModal(false)}>
                            <div className="modal-content assign-driver-modal" onClick={(e) => e.stopPropagation()}>
                                <div className="assign-driver-modal__header">
                                    <h4>
                                        <DeliveryDiningIcon />
                                        {translations.assigndeliverydriver}
                                    </h4>
                                    <button
                                        type="button"
                                        className="modal-close-btn"
                                        onClick={() => !isAssigningDriver && setShowAssignDriverModal(false)}
                                    >
                                        <CloseIcon />
                                    </button>
                                </div>
                                <div className="assign-driver-modal__body">
                                    {isLoadingDrivers ? (
                                        <div className="driver-loading-container">
                                            <div className="driver-spinner"></div>
                                            <p>{translations.loadingdrivers}</p>
                                        </div>
                                    ) : deliveryDrivers.length === 0 ? (
                                        <div className="driver-empty-container">
                                            <DeliveryDiningIcon />
                                            <p>{translations.nodriveravailable}</p>
                                        </div>
                                    ) : (
                                        <div className="driver-list">
                                            {deliveryDrivers.map((driver) => {
                                                const isSelected = selectedDriverId === driver.employeeid;
                                                return (
                                                    <div
                                                        key={driver.employeeid}
                                                        className={`driver-card ${isSelected ? 'selected' : ''}`}
                                                        onClick={() => {
                                                            setSelectedDriverId(driver.employeeid);
                                                            setSelectedDriverName(driver.employeeName);
                                                        }}
                                                    >
                                                        <div className="driver-card__left">
                                                            <div className={`driver-avatar ${isSelected ? 'selected' : ''}`}>
                                                                <PersonIcon />
                                                            </div>
                                                            <div className="driver-details">
                                                                <span className="driver-name">{driver.employeeName}</span>
                                                                {driver.mobileNumber && (
                                                                    <span className="driver-phone">
                                                                        <PhoneIcon />
                                                                        {driver.mobileNumber}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className="driver-card__check">
                                                            {isSelected && <CheckCircleIcon />}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                                <div className="assign-driver-modal__footer">
                                    <button
                                        type="button"
                                        className="cancel-btn"
                                        onClick={() => setShowAssignDriverModal(false)}
                                        disabled={isAssigningDriver}
                                    >
                                        {translations.cancel}
                                    </button>
                                    <button
                                        type="button"
                                        className="assign-btn"
                                        onClick={handleAssignDriver}
                                        disabled={!selectedDriverId || isAssigningDriver || isLoadingDrivers}
                                    >
                                        {isAssigningDriver ? translations.assigning : translations.assigndriver}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    </>);
};

export default OrderDetail;