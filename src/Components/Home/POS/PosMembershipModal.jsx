import CloseIcon from "@mui/icons-material/Close";
import CardMembershipIcon from "@mui/icons-material/CardMembership";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";

const PosMembershipModal = ({
  translations,
  cartSubtotal,
  formatPrice,
  memberCodeInput,
  setMemberCodeInput,
  memberLookupError,
  setMemberLookupError,
  memberValidating,
  appliedMembership,
  appliedCoupon,
  billingTaxComputation,
  handleApplyMembershipInput,
  onRemoveMembership,
  closeMemberModal,
}) => (
  <div
    className="pos-coupon-modal-backdrop"
    role="presentation"
    onClick={closeMemberModal}
  >
    <div
      className="pos-coupon-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pos-member-modal-title"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="pos-coupon-modal-head">
        <div className="pos-coupon-modal-title-wrap">
          <span className="pos-coupon-modal-icon pos-member-modal-icon">
            <CardMembershipIcon fontSize="small" />
          </span>
          <div>
            <h3 id="pos-member-modal-title" className="pos-coupon-modal-title">
              {translations.applymembership}
            </h3>
            <p className="pos-coupon-modal-subtitle">
              {translations.subtotal}: <strong>{formatPrice(cartSubtotal)}</strong>
            </p>
          </div>
        </div>
        <button
          type="button"
          className="pos-coupon-modal-close"
          aria-label={translations.close}
          onClick={closeMemberModal}
        >
          <CloseIcon fontSize="small" />
        </button>
      </div>

      <div className="pos-coupon-modal-input-section">
        <div className="pos-coupon-modal-input-row">
          <input
            type="text"
            value={memberCodeInput}
            placeholder={translations.entermembercode || translations.membercode}
            onChange={(e) => {
              setMemberCodeInput(e.target.value.toUpperCase());
              if (memberLookupError) setMemberLookupError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleApplyMembershipInput();
              } else if (e.key === "Escape") {
                closeMemberModal();
              }
            }}
            autoComplete="off"
            autoFocus
          />
          <button
            type="button"
            className="pos-coupon-modal-apply-btn"
            disabled={memberValidating}
            onClick={handleApplyMembershipInput}
          >
            {memberValidating ? "..." : translations.apply}
          </button>
        </div>
        {memberLookupError ? <p className="pos-coupon-modal-error">{memberLookupError}</p> : null}
      </div>

      <div className="pos-coupon-modal-body">
        {appliedMembership?.membership ? (
          <div
            className="pos-member-applied-card"
            style={{
              borderColor: appliedMembership.membership.badgeColor || "#0d9488",
            }}
          >
            <div className="pos-member-applied-head">
              <div className="pos-member-applied-info">
                <div className="pos-member-badges">
                  <span
                    className="pos-member-vip-pill"
                    style={{
                      backgroundColor: appliedMembership.membership.badgeColor || "#0d9488",
                    }}
                  >
                    <CardMembershipIcon className="pos-icon-13" />
                    {appliedMembership.membership.badgeText || "VIP"}
                  </span>
                  <span className="pos-member-code-pill">
                    {appliedMembership.membership.memberCode}
                  </span>
                </div>
                <div className="pos-member-plan-name">
                  {appliedMembership.membership.planname}
                </div>
              </div>
              <button
                type="button"
                className="pos-member-remove-btn"
                onClick={onRemoveMembership}
              >
                {translations.remove}
              </button>
            </div>
            <div className="pos-member-applied-footer">
              <div className="pos-member-saving">
                <CheckCircleOutlineIcon className="pos-icon-16" />
                <span>
                  {translations.yousaved}:{" "}
                  <strong>{formatPrice(billingTaxComputation.membershipDiscountAmount || 0)}</strong>
                </span>
              </div>
              {appliedMembership.allowCouponStacking && (
                <div className="pos-member-benefit-tags">
                  <span className="benefit-tag">
                    {translations.promocouponsallowed}
                  </span>
                </div>
              )}
            </div>
            {appliedCoupon && !appliedMembership.allowCouponStacking && billingTaxComputation.membershipDiscountAmount > 0 && (
              <div className="pos-member-stack-warning">
                {translations.coupon} <strong>{appliedCoupon.couponcode}</strong> {translations.couponpausedstacking}
              </div>
            )}
          </div>
        ) : (
          <div className="pos-coupon-empty">
            <CardMembershipIcon />
            <p className="pos-member-empty-hint">
              {translations.memberlookuphint}
            </p>
          </div>
        )}
      </div>
    </div>
  </div>
);

export default PosMembershipModal;
