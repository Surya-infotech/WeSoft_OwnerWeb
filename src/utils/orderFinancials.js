/**
 * Utility for computing and formatting order financial breakdown.
 * Consistently aligns the thermal receipt modal and receipt printing with the OrderDetail page (/Home/OrderDetail/:id).
 */

export const computeOrderFinancials = (order) => {
    if (!order) {
        return {
            subtotal: 0,
            taxableBase: 0,
            beforeTaxCharges: [],
            displayTaxes: [],
            getTaxAmount: () => 0,
            calculatedTotalTax: 0,
            afterTaxCharges: [],
            discountAmount: 0,
            membershipDiscountAmount: 0,
            membership: null,
            loyaltyPointsDiscount: 0,
            loyalty: null,
            hasRoundoff: false,
            roundoffAmount: 0,
            totalPrice: 0,
            linkedReservationId: null,
            reservationDepositApplied: 0,
            balanceDue: 0,
            hasReservationDeposit: false,
            giftCardPaidAmount: 0,
            walletPaidAmount: 0,
            remainingPaidAmount: 0,
            remainingPaymentMethod: "",
            giftCardPayments: [],
            cashbackEarnedAmount: 0,
            cashbackRuleTitle: "",
        };
    }

    const rawOrder = order.rawOrder || order;

    const subtotal = Number(
        order.subtotalprice ??
        order.subtotalPrice ??
        order.subtotal ??
        rawOrder.subtotalprice ??
        rawOrder.subtotalPrice ??
        rawOrder.subtotal ??
        0
    );

    const allCharges = []
        .concat(order.additionalCharges || [])
        .concat(order.specialDayCharges || [])
        .concat(rawOrder.additionalCharges || [])
        .concat(rawOrder.specialDayCharges || []);

    // Deduplicate charges by id or name
    const chargeMap = new Map();
    for (const c of allCharges) {
        if (!c) continue;
        const key = String(c._id ?? c.chargeid ?? c.name ?? c.chargename ?? c.eventname);
        if (!chargeMap.has(key)) {
            chargeMap.set(key, c);
        }
    }
    const dedupedCharges = Array.from(chargeMap.values());

    const beforeTaxCharges = dedupedCharges.filter((c) => {
        const timing = String(c.applicationtiming || c.applicationTiming || "").toLowerCase();
        return timing === "before_tax" || (timing !== "after_tax");
    });

    const afterTaxCharges = dedupedCharges.filter((c) => {
        const timing = String(c.applicationtiming || c.applicationTiming || "").toLowerCase();
        return timing === "after_tax";
    });

    const totalBeforeTaxChargeAmount = beforeTaxCharges.reduce(
        (sum, c) => sum + (Number(c.amount) || 0),
        0
    );

    const taxableBase = subtotal + totalBeforeTaxChargeAmount;

    let list = [];
    if (Array.isArray(order.taxes) && order.taxes.length > 0) {
        list = [...order.taxes];
    } else if (Array.isArray(rawOrder.taxes) && rawOrder.taxes.length > 0) {
        list = [...rawOrder.taxes];
    } else {
        const branch = Array.isArray(order.branchTaxes || rawOrder.branchTaxes) ? (order.branchTaxes || rawOrder.branchTaxes) : [];
        const orderType = Array.isArray(order.orderTypeTaxes || rawOrder.orderTypeTaxes) ? (order.orderTypeTaxes || rawOrder.orderTypeTaxes) : [];
        const itemLvl = Array.isArray(order.itemTaxes || rawOrder.itemTaxes) ? (order.itemTaxes || rawOrder.itemTaxes) : [];
        list = [...branch, ...orderType, ...itemLvl];
    }

    const kotDetails = order.kotDetails || rawOrder.kotDetails;
    if (list.length === 0 && Array.isArray(kotDetails)) {
        const itemTaxMap = new Map();
        for (const kot of kotDetails) {
            for (const item of (kot.kotItems || [])) {
                const itemTaxesList = (item.appliedTaxes && item.appliedTaxes.length > 0)
                    ? item.appliedTaxes
                    : (item.taxes || []);
                for (const t of itemTaxesList) {
                    if (!t || !t.taxname) continue;
                    const key = String(t.taxid ?? t.taxname);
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
            existing.calculatedAmount = Number(((Number(existing.calculatedAmount) || 0) + (Number(t.calculatedAmount) || 0)).toFixed(2));
        } else {
            taxMap.set(key, { ...t, calculatedAmount: Number(t.calculatedAmount) || 0 });
        }
    }
    const displayTaxes = Array.from(taxMap.values());

    const getTaxAmount = (tax) => {
        if (tax.calculatedAmount != null && Number(tax.calculatedAmount) > 0) {
            return Number(tax.calculatedAmount);
        }
        const rate = Number(tax.price) || 0;
        const isPct = String(tax.taxtype ?? "percentage").toLowerCase() === "percentage";
        return isPct ? (taxableBase * rate) / 100 : rate;
    };

    const calculatedTotalTax = (order?.totaltax ?? rawOrder?.totaltax) && Number(order?.totaltax ?? rawOrder?.totaltax) > 0
        ? Number(order?.totaltax ?? rawOrder?.totaltax)
        : displayTaxes.reduce((sum, t) => sum + getTaxAmount(t), 0);

    const discountAmount = Number(
        order.discountAmount ??
        order.coupon?.discountamount ??
        order.discount?.amount ??
        order.discount ??
        rawOrder.discountAmount ??
        rawOrder.coupon?.discountamount ??
        rawOrder.discount?.amount ??
        rawOrder.discount ??
        0
    );

    const coupon = order.coupon || rawOrder.coupon || null;
    const membership = order.membership || rawOrder.membership || null;
    const membershipDiscountAmount = Number(
        order.membershipDiscountAmount ??
        rawOrder.membershipDiscountAmount ??
        ((Number(membership?.discountamount || 0) + Number(membership?.allowanceSavings || 0)) || 0)
    ) || 0;

    const loyalty = order.loyalty || rawOrder.loyalty || null;
    const loyaltyPointsDiscount = Number(
        order.loyaltyPointsDiscount ??
        rawOrder.loyaltyPointsDiscount ??
        loyalty?.discountAmount ??
        0
    ) || 0;

    const roundoffObj = order.roundoff || rawOrder.roundoff;
    const rawRoundoffAmt = order.roundoffAmount ?? rawOrder.roundoffAmount ?? roundoffObj?.roundedAmount ?? 0;
    const hasRoundoff = Boolean(
        roundoffObj?.status ||
        rawRoundoffAmt !== 0 ||
        (roundoffObj?.roundedAmount != null)
    );
    const roundoffAmount = Number(roundoffObj?.roundedAmount ?? rawRoundoffAmt ?? 0);

    const totalPrice = Number(
        order.totalprice ??
        order.totalPrice ??
        order.grandTotal ??
        rawOrder.totalprice ??
        rawOrder.totalPrice ??
        rawOrder.grandTotal ??
        0
    );

    const linkedReservationId = order.linkedReservationId ?? rawOrder.linkedReservationId ?? null;
    const reservationDepositApplied = Number(
        order.reservationDepositApplied ?? rawOrder.reservationDepositApplied ?? 0
    ) || 0;
    const rawBalanceDue = order.balanceDue ?? rawOrder.balanceDue;
    const balanceDue = rawBalanceDue != null && !isNaN(Number(rawBalanceDue))
        ? Math.max(0, Number(rawBalanceDue))
        : Math.max(0, totalPrice - reservationDepositApplied);
    const hasReservationDeposit = reservationDepositApplied > 0;

    const giftCardPaidAmount = Number(
        order.giftCardPaidAmount ??
        rawOrder.giftCardPaidAmount ??
        order.splitPaymentSummary?.giftCardPaidAmount ??
        rawOrder.splitPaymentSummary?.giftCardPaidAmount ??
        0
    ) || 0;
    const walletPaidAmount = Number(
        order.walletPaidAmount ??
        rawOrder.walletPaidAmount ??
        order.splitPaymentSummary?.walletPaidAmount ??
        rawOrder.splitPaymentSummary?.walletPaidAmount ??
        0
    ) || 0;
    const remainingPaymentMethod = String(
        order.remainingPaymentMethod ??
        rawOrder.remainingPaymentMethod ??
        order.splitPaymentSummary?.remainingPaymentMethod ??
        rawOrder.splitPaymentSummary?.remainingPaymentMethod ??
        ""
    ).trim();
    const rawRemainingPaid =
        order.remainingPaidAmount ??
        rawOrder.remainingPaidAmount ??
        order.splitPaymentSummary?.remainingPaidAmount ??
        rawOrder.splitPaymentSummary?.remainingPaidAmount;
    const remainingPaidAmount = rawRemainingPaid != null && !isNaN(Number(rawRemainingPaid))
        ? Math.max(0, Number(rawRemainingPaid))
        : Math.max(0, balanceDue - giftCardPaidAmount - walletPaidAmount);
    const giftCardPayments = Array.isArray(order.giftCardPayments)
        ? order.giftCardPayments
        : Array.isArray(rawOrder.giftCardPayments)
            ? rawOrder.giftCardPayments
            : [];
    const cashbackEarnedAmount = Number(
        order.cashback?.cashbackAmount ??
        order.cashbackEarnedAmount ??
        rawOrder.cashback?.cashbackAmount ??
        rawOrder.cashbackEarnedAmount ??
        0
    ) || 0;
    const cashbackRuleTitle = String(
        order.cashback?.ruleTitle ?? rawOrder.cashback?.ruleTitle ?? ""
    ).trim();

    return {
        subtotal,
        taxableBase: Math.max(0, subtotal - discountAmount - membershipDiscountAmount - loyaltyPointsDiscount) + totalBeforeTaxChargeAmount,
        beforeTaxCharges,
        displayTaxes,
        getTaxAmount,
        calculatedTotalTax,
        afterTaxCharges,
        discountAmount,
        coupon,
        membershipDiscountAmount,
        membership,
        loyaltyPointsDiscount,
        loyalty,
        hasRoundoff,
        roundoffAmount,
        totalPrice,
        linkedReservationId,
        reservationDepositApplied,
        balanceDue,
        hasReservationDeposit,
        giftCardPaidAmount,
        walletPaidAmount,
        remainingPaidAmount,
        remainingPaymentMethod,
        giftCardPayments,
        cashbackEarnedAmount,
        cashbackRuleTitle,
    };
};

export const formatChargeLabel = (chg, formatMoney) => {
    const isPct = String(chg.chargetype || "").toLowerCase() === "percentage";
    const valLabel = chg.chargevalue != null && chg.chargevalue !== ""
        ? ` (${isPct ? `${chg.chargevalue}%` : formatMoney(chg.chargevalue)})`
        : "";
    const name = chg.name || chg.chargename || chg.eventname || "Charge";
    return `${name}${valLabel}`;
};

export const formatTaxLabel = (tax, formatMoney) => {
    const isPct = String(tax.taxtype || "").toLowerCase() === "percentage";
    const valLabel = isPct ? `${tax.price}%` : formatMoney(tax.price);
    return `${tax.taxname} (${valLabel})`;
};
