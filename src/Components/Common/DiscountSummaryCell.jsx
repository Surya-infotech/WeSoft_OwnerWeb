import Tooltip from '@mui/material/Tooltip';
import { resolveDiscountBreakdown } from '../../utils/orderDiscountBreakdown';
import '../../Scss/Components/discountsummarycell.scss';

const DiscountSummaryCell = ({
    data,
    formatAmount,
    translations = {},
    showMinus = true,
    align = 'center',
}) => {
    const breakdown = resolveDiscountBreakdown(data);
    const total = Number(breakdown.totalDiscount || 0);
    const hasDiscount = total > 0;

    const rows = [];
    if (breakdown.hasPlanAndAllowanceSplit) {
        rows.push({
            key: 'membership-plan',
            label: `${translations.membershipplan}${breakdown.memberCode ? ` (${breakdown.memberCode})` : ''}`,
            amount: breakdown.membershipPlanDiscount,
        });
        rows.push({
            key: 'free-items',
            label: translations.freeitems,
            amount: breakdown.allowanceSavings,
        });
    } else if (breakdown.membershipDiscount > 0) {
        rows.push({
            key: 'membership',
            label: `${translations.membershipdiscount}${breakdown.memberCode ? ` (${breakdown.memberCode})` : ''}`,
            amount: breakdown.membershipDiscount,
        });
    }

    if (breakdown.couponDiscount > 0) {
        rows.push({
            key: 'coupon',
            label: `${translations.coupondiscount}${breakdown.couponCode ? ` (${breakdown.couponCode})` : ''}`,
            amount: breakdown.couponDiscount,
        });
    }

    if (breakdown.loyaltyDiscount > 0) {
        rows.push({
            key: 'loyalty',
            label: `${translations.loyaltypointsdiscount}${breakdown.pointsRedeemed > 0 ? ` (${breakdown.pointsRedeemed}${translations.loyaltypointsabbr ? ` ${translations.loyaltypointsabbr}` : ''})` : ''}`,
            amount: breakdown.loyaltyDiscount,
        });
    }

    const hasBreakdown = rows.length > 0;

    const tooltipContent = hasBreakdown ? (
        <div className="discount-breakdown-tooltip">
            {rows.map((r) => (
                <div className="discount-breakdown-row" key={r.key}>
                    <span className="discount-breakdown-label">{r.label}</span>
                    <span className="discount-breakdown-val">
                        {showMinus ? `- ${formatAmount(r.amount)}` : formatAmount(r.amount)}
                    </span>
                </div>
            ))}
            <div className="discount-breakdown-divider" />
            <div className="discount-breakdown-row is-total">
                <span className="discount-breakdown-label">{translations.total}</span>
                <span className="discount-breakdown-val">
                    {showMinus ? `- ${formatAmount(total)}` : formatAmount(total)}
                </span>
            </div>
        </div>
    ) : '';

    if (!hasDiscount) {
        return <span className="discount-cell-empty">-</span>;
    }

    return (
        <Tooltip
            title={tooltipContent}
            arrow
            placement="top"
            disableHoverListener={!hasBreakdown}
        >
            <span
                className={`discount-cell-sum ${hasBreakdown ? 'has-breakdown' : ''} align-${align}`}
            >
                {showMinus ? `- ${formatAmount(total)}` : formatAmount(total)}
            </span>
        </Tooltip>
    );
};

export default DiscountSummaryCell;
