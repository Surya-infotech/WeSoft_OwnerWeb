/**
 * Resolves the summed discount amount and bifurcated breakdown for any order
 * document or aggregated report row without double-counting allowance savings.
 */
export const resolveDiscountBreakdown = (source = {}) => {
    const memObj = source?.membership || null;
    const couponObj = source?.coupon || null;
    const loyaltyObj = source?.loyalty || null;

    const explicitPlanDisc =
        source?.membershipPlanDiscount != null
            ? Number(source.membershipPlanDiscount) || 0
            : Number(memObj?.discountamount || 0) || 0;
    const explicitAllowSave =
        source?.membershipAllowanceSavings != null
            ? Number(source.membershipAllowanceSavings) || 0
            : Number(memObj?.allowanceSavings || 0) || 0;

    let membershipDiscount = 0;
    if (source?.totalMembershipDiscount != null) {
        membershipDiscount = Number(source.totalMembershipDiscount) || 0;
    } else if (source?.membershipDiscount != null) {
        membershipDiscount = Number(source.membershipDiscount) || 0;
    } else if (Number(source?.membershipDiscountAmount || 0) > 0) {
        membershipDiscount = Number(source.membershipDiscountAmount) || 0;
    } else if (source?.membershipSavings != null) {
        membershipDiscount = Number(source.membershipSavings) || 0;
    } else {
        membershipDiscount = explicitPlanDisc + explicitAllowSave;
    }

    const couponDiscount =
        Number(
            source?.totalCouponDiscount ??
            source?.couponDiscount ??
            source?.discountAmount ??
            couponObj?.discountamount ??
            0
        ) || 0;

    const loyaltyDiscount =
        Number(
            source?.totalLoyaltyDiscount ??
            source?.loyaltyDiscount ??
            source?.loyaltyPointsDiscount ??
            loyaltyObj?.discountAmount ??
            0
        ) || 0;

    const sumFromParts = membershipDiscount + couponDiscount + loyaltyDiscount;
    const rawTotal =
        source?.totalDiscount ??
        source?.totalDiscountsIssued ??
        source?.totalDiscountAmount;
    const totalDiscount = sumFromParts > 0 ? sumFromParts : Number(rawTotal) || 0;

    const hasPlanAndAllowanceSplit =
        explicitPlanDisc > 0 &&
        explicitAllowSave > 0 &&
        Math.abs(explicitPlanDisc + explicitAllowSave - membershipDiscount) <= 0.02;

    return {
        totalDiscount,
        membershipDiscount,
        membershipPlanDiscount: hasPlanAndAllowanceSplit ? explicitPlanDisc : 0,
        allowanceSavings: hasPlanAndAllowanceSplit ? explicitAllowSave : 0,
        hasPlanAndAllowanceSplit,
        memberCode: memObj?.memberCode || source?.memberCode || '',
        couponDiscount,
        couponCode: couponObj?.couponcode || source?.couponcode || '',
        loyaltyDiscount,
        pointsRedeemed: Number(loyaltyObj?.pointsRedeemed || 0) || 0,
    };
};
