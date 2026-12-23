import { useEffect, useState, useMemo, useCallback } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import PrintIcon from '@mui/icons-material/Print';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import formatCurrency from '../../../utils/FormatCurrency';
import { useLanguage } from '../../../Context/useLanguage';
import {
    DEFAULT_ORDER_PRINT_SETTINGS,
    DEFAULT_ORDER_HEADER_ROWS,
    formatFullBranchAddress,
    resolveReceiptFieldValue,
} from '../../../utils/bluetoothPrinter';
import { computeOrderFinancials, formatChargeLabel, formatTaxLabel } from '../../../utils/orderFinancials';
import { formatOrderItemQtyLabel, getOrderItemBaseLineAmount, isWeightedOrderItem } from '../../../utils/scaleBarcodeParser';
import '../../../Scss/Home/TableOrders/tableorders.scss';

const RECEIPT_HEADER_FIELDS = [
    { key: "orderType" },
    { key: "invoiceNo" },
    { key: "orderNo" },
    { key: "kotNo" },
    { key: "dateTime" },
    { key: "tableDetails" },
    { key: "serverName" },
    { key: "cashierName" },
    { key: "customerDetails" },
    { key: "none" },
];

const OrderReceiptModal = ({ open, onClose, orderData, branchInfo, onPrint }) => {
    const { translations } = useLanguage();

    const resolveInitialSettings = useCallback(() => {
        const candidate =
            branchInfo?.orderPrintSettings ||
            branchInfo?.orderPrintSetting ||
            branchInfo?.branchSetting?.orderPrintSetting;

        if (candidate && typeof candidate === 'object') {
            return {
                ...DEFAULT_ORDER_PRINT_SETTINGS,
                ...candidate,
                headerRows: (Array.isArray(candidate.headerRows) && candidate.headerRows.length > 0)
                    ? candidate.headerRows
                    : DEFAULT_ORDER_HEADER_ROWS,
            };
        }


        return DEFAULT_ORDER_PRINT_SETTINGS;
    }, [branchInfo]);

    const [orderSettings, setOrderSettings] = useState(resolveInitialSettings);

    // Sync settings whenever branchInfo or open state changes
    useEffect(() => {
        if (!open) return;
        setOrderSettings(resolveInitialSettings());

        // Also fetch from API if not already present in branchInfo
        const hasDirectSettings = Boolean(
            branchInfo?.orderPrintSettings ||
            branchInfo?.orderPrintSetting ||
            branchInfo?.branchSetting?.orderPrintSetting
        );

        if (!hasDirectSettings) {
            const branchId = branchInfo?._id || branchInfo?.branchid;
            const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
            const token = localStorage.getItem(import.meta.env.VITE_OWNERTOKEN_NAME) || localStorage.getItem(import.meta.env.VITE_MANAGERTOKEN_NAME);
            const ownerId = localStorage.getItem("ownerId") || branchInfo?.ownerid;

            if (adminPanelBackendPath && token && ownerId && branchId) {
                fetch(`${adminPanelBackendPath}/Owner/Main/GetBranchSetting/${ownerId}/${branchId}`, {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                })
                    .then((res) => res.json())
                    .then((data) => {
                        if (data?.branchSetting?.orderPrintSetting) {
                            const oSetting = data.branchSetting.orderPrintSetting;
                            const merged = {
                                ...DEFAULT_ORDER_PRINT_SETTINGS,
                                ...oSetting,
                                headerRows: (Array.isArray(oSetting.headerRows) && oSetting.headerRows.length > 0)
                                    ? oSetting.headerRows
                                    : DEFAULT_ORDER_HEADER_ROWS,
                            };
                            setOrderSettings(merged);
                        }
                    })
                    .catch(() => { });
            }
        }
    }, [open, branchInfo, resolveInitialSettings]);

    const getFieldLabel = useCallback((fieldKey) => {
        const fieldLabels = {
            orderType: translations.ordertype,
            tableDetails: translations.table,
            serverName: translations.server || translations.waiter,
            customerName: translations.Customer,
            dateTime: translations.datetime || translations.date,
            date: translations.date,
            orderNo: translations.orderno,
            kotNo: translations.kotno,
            invoiceNo: translations.invoiceno,
            cashierName: translations.cashier,
            customerDetails: translations.Customer,
            none: translations.noneempty,
        };
        return fieldLabels[fieldKey] || "";
    }, [translations]);

    const curr = {
        decimal: orderData?.decimal ?? branchInfo?.decimal ?? 2,
        thousandseparator: orderData?.thousandSeparator ?? orderData?.thousandseparator ?? branchInfo?.thousandseparator ?? ',',
        decimalseparator: orderData?.decimalSeparator ?? orderData?.decimalseparator ?? branchInfo?.decimalseparator ?? '.',
        currencysymbol: orderData?.currencySymbol ?? orderData?.currencysymbol ?? branchInfo?.currencysymbol ?? '$',
        currencyposition: orderData?.currencyPosition ?? orderData?.currencyposition ?? branchInfo?.currencyposition ?? 'left',
    };

    const formatMoney = useCallback((val) => formatCurrency(
        val ?? 0,
        curr.decimal,
        curr.thousandseparator,
        curr.decimalseparator,
        curr.currencysymbol,
        curr.currencyposition
    ), [curr.decimal, curr.thousandseparator, curr.decimalseparator, curr.currencysymbol, curr.currencyposition]);

    const financials = useMemo(
        () => (orderData ? computeOrderFinancials(orderData, formatMoney) : null),
        [orderData, formatMoney]
    );

    if (!open || !orderData || !financials) return null;

    const businessName =
        branchInfo?.businessname ||
        branchInfo?.businessName ||
        orderData?.businessName ||
        "SAVORYOPS RESTAURANT";

    const branchName =
        branchInfo?.branchname ||
        branchInfo?.branchName ||
        orderData?.branchName ||
        "Main Branch";

    const branchAddress =
        formatFullBranchAddress(branchInfo) ||
        branchInfo?.address ||
        branchInfo?.location ||
        "";

    const branchPhone =
        branchInfo?.phone ||
        branchInfo?.mobileNumber ||
        orderData?.branchPhone ||
        "";

    const taxValue =
        orderSettings.taxNumberValue ||
        branchInfo?.taxnumber ||
        branchInfo?.taxNumber ||
        branchInfo?.gstin ||
        "";

    const taxLabel =
        orderSettings.taxNumberLabel ||
        "GSTIN";

    const items = orderData.items || [];
    const paperWidthClass = orderSettings.paperWidth === "80mm" ? "thermal-receipt--80mm" : "thermal-receipt--58mm";

    return (
        <div className="receipt-modal-backdrop" onClick={onClose}>
            <div className="receipt-modal-content" onClick={(e) => e.stopPropagation()}>
                {/* Header (Heading on Left, Close on Right) */}
                <div className="receipt-modal-header">
                    <h5>
                        <ReceiptLongIcon className="receipt-header-icon" />
                        <span>{translations.Order} #{orderData.orderno} {translations.receipt}</span>
                    </h5>
                    <button type="button" className="close-modal-btn" onClick={onClose} aria-label={translations.close}>
                        <CloseIcon />
                    </button>
                </div>

                {/* Body (Live thermal receipt styled according to Branch Print Settings) */}
                <div className="receipt-modal-body">
                    <div className={`thermal-receipt ${paperWidthClass}`}>
                        {/* Business Name */}
                        {orderSettings.showBusinessName !== false && (
                            <div className="receipt-center receipt-title">
                                {businessName.toUpperCase()}
                            </div>
                        )}

                        {/* Branch Name */}
                        {orderSettings.showBranchName !== false && (
                            <div className={`receipt-center ${orderSettings.showBusinessName !== false ? "receipt-subtitle" : "receipt-title"}`}>
                                {branchName.toUpperCase()}
                            </div>
                        )}

                        {/* Tagline */}
                        {orderSettings.headerTagline ? (
                            <div className="receipt-center receipt-tagline">
                                {`"${orderSettings.headerTagline}"`}
                            </div>
                        ) : null}

                        {/* Branch Address */}
                        {orderSettings.showAddress !== false && branchAddress ? (
                            <div className="receipt-center receipt-address">
                                {branchAddress}
                            </div>
                        ) : null}

                        {/* Contact / Phone */}
                        {orderSettings.showContact !== false && branchPhone ? (
                            <div className="receipt-center receipt-contact">
                                {translations.tel}: {branchPhone}
                            </div>
                        ) : null}

                        {/* Tax Number */}
                        {orderSettings.showTaxNumber && taxValue ? (
                            <div className="receipt-center receipt-taxno">
                                {taxLabel ? `${taxLabel}: ` : ""}{taxValue}
                            </div>
                        ) : null}

                        <div className="receipt-double-divider" />

                        {/* Dynamic Header Rows (Configured in Branch Settings) */}
                        {(() => {
                            const rowsToRender =
                                orderSettings.headerRows && orderSettings.headerRows.length > 0
                                    ? orderSettings.headerRows
                                    : DEFAULT_ORDER_HEADER_ROWS;

                            const getFieldData = (fieldKey) => {
                                if (!fieldKey || fieldKey === "none") return null;
                                return RECEIPT_HEADER_FIELDS.find((f) => f.key === fieldKey) || null;
                            };

                            return rowsToRender.map((row, rowIdx) => {
                                const leftDef = getFieldData(row.left?.field);
                                const rightDef = row.columns === 2 ? getFieldData(row.right?.field) : null;

                                if (!leftDef && !rightDef) return null;

                                const leftVal = leftDef ? resolveReceiptFieldValue(leftDef.key, orderData) : "";
                                const rightVal = rightDef ? resolveReceiptFieldValue(rightDef.key, orderData) : "";

                                // If both values are empty, skip rendering this row
                                if (!leftVal && !rightVal) return null;

                                if (row.columns === 1 || !rightDef) {
                                    const activeDef = leftDef || rightDef;
                                    const activeVal = leftVal || rightVal;
                                    if (!activeVal) return null;
                                    const showLbl = leftDef ? row.left?.showLabel !== false : row.right?.showLabel !== false;

                                    return (
                                        <div
                                            key={row.id || rowIdx}
                                            className={`receipt-meta-row ${!showLbl ? "no-labels" : ""}`}
                                        >
                                            {showLbl ? (
                                                <span className="meta-lbl">{getFieldLabel(activeDef.key)}: </span>
                                            ) : null}
                                            <span className="meta-val">{activeVal}</span>
                                        </div>
                                    );
                                }

                                return (
                                    <div key={row.id || rowIdx} className="receipt-meta-row receipt-meta-2col">
                                        <div className="meta-col meta-col-left">
                                            {leftDef && leftVal ? (
                                                <>
                                                    {row.left?.showLabel !== false ? (
                                                        <span className="meta-lbl">{getFieldLabel(leftDef.key)}: </span>
                                                    ) : null}
                                                    <span className="meta-val">{leftVal}</span>
                                                </>
                                            ) : null}
                                        </div>
                                        <div className="meta-col meta-col-right">
                                            {rightDef && rightVal ? (
                                                <>
                                                    {row.right?.showLabel !== false ? (
                                                        <span className="meta-lbl">{getFieldLabel(rightDef.key)}: </span>
                                                    ) : null}
                                                    <span className="meta-val">{rightVal}</span>
                                                </>
                                            ) : null}
                                        </div>
                                    </div>
                                );
                            });
                        })()}

                        <div className="receipt-solid-divider" />

                        {/* Items Table Header */}
                        <div className={`receipt-table-header ${orderSettings.showItemPrice !== false ? "with-price" : "grid-3col"}`}>
                            <span className="col-item">{translations.Item}</span>
                            <span className="col-qty">{translations.qty}</span>
                            {orderSettings.showItemPrice !== false ? (
                                <span className="col-price">{translations.price}</span>
                            ) : null}
                            <span className="col-amount">{translations.amount}</span>
                        </div>

                        <div className="receipt-divider" />

                        {/* Items Rows */}
                        {items.length > 0 ? (
                            items.map((it, idx) => {
                                const itPrice = Number(it.price || 0);
                                const itQtyLabel = formatOrderItemQtyLabel(it, { prefixFixed: "" });
                                const itAmt = getOrderItemBaseLineAmount(it);
                                const itPriceDisplay = isWeightedOrderItem(it)
                                    ? `${formatMoney(itPrice)}/${it.weightUnit || "kg"}`
                                    : formatMoney(itPrice);

                                return (
                                    <div key={idx} className="receipt-item-row">
                                        <div className={`item-main ${orderSettings.showItemPrice !== false ? "with-price" : "grid-3col"}`}>
                                            <span className="col-item">{it.name}</span>
                                            <span className="col-qty">{itQtyLabel}</span>
                                            {orderSettings.showItemPrice !== false ? (
                                                <span className="col-price">{itPriceDisplay}</span>
                                            ) : null}
                                            <span className="col-amount">{formatMoney(itAmt)}</span>
                                        </div>

                                        {/* Addons */}
                                        {orderSettings.showItemAddons !== false && it.addons && it.addons.length > 0 && (
                                            it.addons.map((a, aidx) => (
                                                <div key={aidx} className="item-addon">
                                                    <span className="addon-name">+ {a.name}</span>
                                                    {orderSettings.showAddonPrice !== false && Number(a.price) > 0 ? (
                                                        <span className="addon-price">+ {formatMoney(a.price)}</span>
                                                    ) : null}
                                                </div>
                                            ))
                                        )}

                                        {/* Special Instructions */}
                                        {orderSettings.showSpecialInstructions !== false && it.specialInstructions && (
                                            <div className="item-instruction">{translations.notes}: {it.specialInstructions}</div>
                                        )}
                                    </div>
                                );
                            })
                        ) : (
                            <div className="receipt-empty-items">
                                {translations.noitemslisted}
                            </div>
                        )}

                        <div className="receipt-solid-divider" />

                        {/* Financial Totals */}
                        {orderSettings.showSubtotal !== false && (
                            <div className="receipt-meta-row">
                                <span className="meta-lbl">{translations.subtotal}</span>
                                <span className="meta-val">{formatMoney(financials.subtotal)}</span>
                            </div>
                        )}

                        {/* Membership Discount (before Coupon) */}
                        {orderSettings.showDiscount !== false && financials.membershipDiscountAmount > 0 && (() => {
                            const allowSave = Number(financials.membership?.allowanceSavings || 0);
                            const planSave = Number(financials.membership?.discountamount || 0);
                            const afterMem = Math.max(0, (Number(financials.subtotal) || 0) - financials.membershipDiscountAmount);
                            return (
                                <>
                                    <div className="receipt-meta-row receipt-discount-row">
                                        <span className="meta-lbl">
                                            {translations.membershipdiscount}
                                            {financials.membership?.memberCode ? ` (${financials.membership.memberCode})` : ""}
                                        </span>
                                        <span className="meta-val">- {formatMoney(financials.membershipDiscountAmount)}</span>
                                    </div>
                                    {allowSave > 0 && planSave > 0 && (
                                        <div className="receipt-meta-row receipt-meta-row--subhint">
                                            <span className="meta-lbl">
                                                {translations.freeitems} {formatMoney(allowSave)} · {translations.plan} {formatMoney(planSave)}
                                            </span>
                                            <span className="meta-val" />
                                        </div>
                                    )}
                                    {financials.discountAmount > 0 && (
                                        <div className="receipt-meta-row">
                                            <span className="meta-lbl">{translations.aftermembership}</span>
                                            <span className="meta-val">{formatMoney(afterMem)}</span>
                                        </div>
                                    )}
                                </>
                            );
                        })()}

                        {/* Coupon Discount */}
                        {orderSettings.showDiscount !== false && financials.discountAmount > 0 && (
                            <div className="receipt-meta-row receipt-discount-row">
                                <span className="meta-lbl">
                                    {translations.discount}
                                    {orderData?.coupon?.couponcode ? ` (${orderData.coupon.couponcode})` : ""}
                                </span>
                                <span className="meta-val">- {formatMoney(financials.discountAmount)}</span>
                            </div>
                        )}

                        {/* Loyalty Points Discount */}
                        {orderSettings.showLoyaltyPoints !== false && financials.loyaltyPointsDiscount > 0 && (
                            <div className="receipt-meta-row receipt-discount-row">
                                <span className="meta-lbl">
                                    {translations.loyaltypointsdiscount}
                                    {financials.loyalty?.pointsRedeemed > 0
                                        ? ` (${financials.loyalty.pointsRedeemed} ${translations.loyaltypointsabbr})`
                                        : ""}
                                </span>
                                <span className="meta-val">- {formatMoney(financials.loyaltyPointsDiscount)}</span>
                            </div>
                        )}

                        {(orderSettings.showDiscount !== false || orderSettings.showLoyaltyPoints !== false) &&
                            (financials.membershipDiscountAmount > 0 || financials.discountAmount > 0 || financials.loyaltyPointsDiscount > 0) && (
                                <div className="receipt-meta-row receipt-meta-row--semibold">
                                    <span className="meta-lbl">{translations.netsubtotal}</span>
                                    <span className="meta-val">
                                        {formatMoney(Math.max(0, (Number(financials.subtotal) || 0) - financials.membershipDiscountAmount - financials.discountAmount - financials.loyaltyPointsDiscount))}
                                    </span>
                                </div>
                            )}

                        {/* Extra Charges */}
                        {orderSettings.showExtraCharges !== false && Number(orderData.extraCharges || 0) > 0 && (
                            <div className="receipt-meta-row receipt-charges-row">
                                <span className="meta-lbl">{translations.extracharges}</span>
                                <span className="meta-val">{formatMoney(orderData.extraCharges)}</span>
                            </div>
                        )}

                        {/* Before-Tax Charges */}
                        {orderSettings.showAdditionalCharges !== false && financials.beforeTaxCharges.length > 0 && (
                            financials.beforeTaxCharges.map((chg, idx) => (
                                <div key={`before-${idx}`} className="receipt-meta-row receipt-charges-row">
                                    <span className="meta-lbl">{formatChargeLabel(chg, formatMoney)}</span>
                                    <span className="meta-val">{formatMoney(chg.amount)}</span>
                                </div>
                            ))
                        )}

                        {/* Deduplicated Exclusive Tax Breakdown */}
                        {orderSettings.showTaxBreakdown !== false && financials.displayTaxes.length > 0 && (
                            financials.displayTaxes.map((tax, idx) => {
                                const taxAmt = financials.getTaxAmount(tax);
                                return (
                                    <div key={`tax-${idx}`} className="receipt-meta-row receipt-tax-breakdown-row">
                                        <span className="meta-lbl">{formatTaxLabel(tax, formatMoney)}</span>
                                        <span className="meta-val">{formatMoney(taxAmt)}</span>
                                    </div>
                                );
                            })
                        )}

                        {/* Total Tax (when multiple taxes exist) */}
                        {orderSettings.showTaxBreakdown !== false && financials.displayTaxes.length > 1 && (
                            <div className="receipt-meta-row receipt-totaltax-row">
                                <span className="meta-lbl">{translations.totaltax}</span>
                                <span className="meta-val">{formatMoney(financials.calculatedTotalTax)}</span>
                            </div>
                        )}

                        {/* After-Tax Charges */}
                        {orderSettings.showAdditionalCharges !== false && financials.afterTaxCharges.length > 0 && (
                            financials.afterTaxCharges.map((chg, idx) => (
                                <div key={`after-${idx}`} className="receipt-meta-row receipt-charges-row">
                                    <span className="meta-lbl">{formatChargeLabel(chg, formatMoney)}</span>
                                    <span className="meta-val">{formatMoney(chg.amount)}</span>
                                </div>
                            ))
                        )}

                        {/* Round Off */}
                        {orderSettings.showRoundOff !== false && (financials.hasRoundoff || orderData.roundoff?.status || Number(orderData.roundoffAmount || 0) !== 0 || orderData.roundoff?.roundedAmount != null) && (() => {
                            const roVal = Number(financials.roundoffAmount || 0);
                            const roSign = roVal > 0 ? "+ " : roVal < 0 ? "- " : "";
                            return (
                                <div className="receipt-meta-row receipt-roundoff-row">
                                    <span className="meta-lbl">{translations.roundoff}</span>
                                    <span className="meta-val">{`${roSign}${formatMoney(Math.abs(roVal))}`}</span>
                                </div>
                            );
                        })()}

                        <div className="receipt-double-divider" />

                        {/* Total Price / Grand Total */}
                        <div className="receipt-total-row">
                            <span className="total-lbl">{translations.totalprice || translations.grandtotal}</span>
                            <span className="total-val">{formatMoney(financials.totalPrice)}</span>
                        </div>

                        {financials.hasReservationDeposit && (
                            <>
                                <div className="receipt-meta-row receipt-meta-row--earned">
                                    <span className="meta-lbl">
                                        {translations.advancedepositapplied}
                                        {financials.linkedReservationId ? ` (#${financials.linkedReservationId})` : ""}:
                                    </span>
                                    <span className="meta-val">-{formatMoney(financials.reservationDepositApplied)}</span>
                                </div>
                                <div className="receipt-meta-row receipt-meta-row--bold">
                                    <span className="meta-lbl">{translations.balancedue}:</span>
                                    <span className="meta-val">{formatMoney(financials.balanceDue)}</span>
                                </div>
                            </>
                        )}

                        {/* Split-Tender Breakdown (Gift Card / Wallet) */}
                        {(financials.giftCardPaidAmount > 0 || financials.walletPaidAmount > 0) && (
                            <>
                                {financials.giftCardPaidAmount > 0 && (
                                    <div className="receipt-meta-row receipt-meta-row--semibold">
                                        <span className="meta-lbl">{translations.giftcardpaid}:</span>
                                        <span className="meta-val">-{formatMoney(financials.giftCardPaidAmount)}</span>
                                    </div>
                                )}
                                {financials.walletPaidAmount > 0 && (
                                    <div className="receipt-meta-row receipt-meta-row--semibold">
                                        <span className="meta-lbl">{translations.walletpaid}:</span>
                                        <span className="meta-val">-{formatMoney(financials.walletPaidAmount)}</span>
                                    </div>
                                )}
                                {financials.remainingPaidAmount > 0 && (
                                    <div className="receipt-meta-row">
                                        <span className="meta-lbl">
                                            {financials.remainingPaymentMethod || translations.remainingpaid}:
                                        </span>
                                        <span className="meta-val">{formatMoney(financials.remainingPaidAmount)}</span>
                                    </div>
                                )}
                            </>
                        )}

                        {/* Payment Mode */}
                        {orderSettings.showPaymentMode !== false && (orderData.paymentMethod || orderData.paymentStatus) && (
                            <div className="receipt-meta-row receipt-payment-row">
                                <span className="meta-lbl">{translations.paymentmode}:</span>
                                <span className="meta-val">
                                    {[orderData.paymentMethod, orderData.paymentStatus].filter(Boolean).join(" / ")}
                                </span>
                            </div>
                        )}

                        {financials.cashbackEarnedAmount > 0 && (
                            <div className="receipt-meta-row receipt-meta-row--earned">
                                <span className="meta-lbl">{translations.cashbackearned}:</span>
                                <span className="meta-val">
                                    +{formatMoney(financials.cashbackEarnedAmount)} ({translations.addedtowallet})
                                </span>
                            </div>
                        )}

                        <div className="receipt-solid-divider" />

                        {/* Loyalty Summary */}
                        {orderSettings.showLoyaltyPoints !== false && financials.loyalty && (
                            financials.loyalty.pointsRedeemed > 0 ||
                            financials.loyalty.pointsEarned > 0 ||
                            financials.loyalty.availablePointsAfter != null
                        ) && (
                                <>
                                    {Number(financials.loyalty.pointsRedeemed || 0) > 0 && (
                                        <div className="receipt-meta-row">
                                            <span className="meta-lbl">{translations.loyaltypointsredeemed}:</span>
                                            <span className="meta-val">{financials.loyalty.pointsRedeemed}</span>
                                        </div>
                                    )}
                                    {Number(financials.loyalty.pointsEarned || 0) > 0 && (
                                        <div className="receipt-meta-row">
                                            <span className="meta-lbl">{translations.loyaltypointsearned}:</span>
                                            <span className="meta-val">+{financials.loyalty.pointsEarned}</span>
                                        </div>
                                    )}
                                    {financials.loyalty.availablePointsAfter != null && (
                                        <div className="receipt-meta-row">
                                            <span className="meta-lbl">{translations.loyaltyupdatedbalance}:</span>
                                            <span className="meta-val">
                                                {financials.loyalty.availablePointsAfter} {translations.loyaltypointsabbr}
                                            </span>
                                        </div>
                                    )}
                                    <div className="receipt-solid-divider" />
                                </>
                            )}

                        {/* Footer Message */}
                        {orderSettings.footerMessage ? (
                            <div className="receipt-footer">
                                {orderSettings.footerMessage}
                            </div>
                        ) : null}
                    </div>
                </div>

                {/* Footer Controls */}
                <div className="receipt-modal-footer">
                    <button type="button" className="cancel-btn" onClick={onClose}>
                        {translations.close}
                    </button>
                    <button type="button" className="print-btn" onClick={() => onPrint(orderData, orderSettings)}>
                        <PrintIcon />
                        <span>{translations.printreceipt}</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default OrderReceiptModal;
