import CloseIcon from "@mui/icons-material/Close";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";

const PosCouponModal = ({
  translations,
  cartSubtotal,
  formatPrice,
  couponCodeInput,
  setCouponCodeInput,
  couponError,
  setCouponError,
  couponValidating,
  appliedCoupon,
  availableCoupons,
  eligibleCoupons,
  ineligibleCoupons,
  estimateCouponSaving,
  handleApplyCoupon,
  handleRemoveCoupon,
  closeCouponModal,
}) => {
  const renderCouponTicket = (c) => {
    const isEligible = Boolean(c?.isEligible);
    const dType = String(c.discounttype || "").toLowerCase();
    const dVal = Number(c.discountvalue) || 0;
    const hasDiscountMeta = dVal > 0 && (dType === "percentage" || dType === "fixed");
    const minAmt = Number(c.minorderamount) || 0;
    const maxCap = dType === "percentage" ? (Number(c.maxdiscountamount) || 0) : 0;
    const estSaving = isEligible ? estimateCouponSaving(c) : 0;
    const isCurrent = isEligible && appliedCoupon?.couponcode === c.couponcode;
    const showProgress = !isEligible && minAmt > 0 && cartSubtotal < minAmt;
    const progressPct = showProgress
      ? Math.min(100, Math.max(4, Math.round((cartSubtotal / minAmt) * 100)))
      : 0;

    return (
      <div
        key={c.couponid || c.couponcode}
        className={`pos-coupon-ticket ${isEligible ? "is-eligible" : "is-locked"} ${isCurrent ? "is-selected" : ""}`}
        onClick={() => {
          if (isEligible && !isCurrent && !couponValidating) {
            handleApplyCoupon(c.couponcode);
          }
        }}
      >
        <div className="pos-coupon-ticket-stub">
          {hasDiscountMeta ? (
            <>
              <span className="stub-value">
                {dType === "percentage" ? `${dVal}%` : formatPrice(dVal)}
              </span>
              <span className="stub-label">{translations.off}</span>
            </>
          ) : (
            <>
              {isEligible ? <LocalOfferIcon fontSize="small" /> : <LockOutlinedIcon fontSize="small" />}
              <span className="stub-label">{translations.coupon}</span>
            </>
          )}
        </div>
        <div className="pos-coupon-ticket-body">
          <div className="ticket-top">
            <div className="ticket-title-group">
              <span className="ticket-code">{c.couponcode}</span>
              {c.couponname && <span className="ticket-name">{c.couponname}</span>}
            </div>
            {isCurrent ? (
              <button
                type="button"
                className="ticket-remove-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemoveCoupon();
                }}
              >
                {translations.remove}
              </button>
            ) : isEligible ? (
              <button
                type="button"
                className="ticket-apply-btn"
                disabled={couponValidating}
                onClick={(e) => {
                  e.stopPropagation();
                  handleApplyCoupon(c.couponcode);
                }}
              >
                {translations.apply}
              </button>
            ) : (
              <span className="ticket-locked-badge" aria-label={c.ineligibleReason || translations.statuslocked}>
                <LockOutlinedIcon fontSize="inherit" />
                {showProgress ? <span>{progressPct}%</span> : null}
              </span>
            )}
          </div>
          {(minAmt > 0 || maxCap > 0 || (isEligible && estSaving > 0)) && (
            <div className="ticket-meta-row">
              {(minAmt > 0 || maxCap > 0) && (
                <div className="ticket-meta">
                  {minAmt > 0 && (
                    <span>{translations.minorder}: {formatPrice(minAmt)}</span>
                  )}
                  {maxCap > 0 && (
                    <span>{translations.max}: {formatPrice(maxCap)}</span>
                  )}
                </div>
              )}
              {isEligible && estSaving > 0 && (
                <div className="ticket-saving">
                  <CheckCircleOutlineIcon fontSize="inherit" />
                  <span>{translations.yousaved}: {formatPrice(estSaving)}</span>
                </div>
              )}
            </div>
          )}
          {!isEligible && c.ineligibleReason && (
            <div className="ticket-locked-footer">
              <div className="ticket-locked-reason">
                <span>{c.ineligibleReason}</span>
              </div>
              {showProgress && (
                <div className="ticket-progress-track" aria-hidden="true">
                  <div
                    className="ticket-progress-fill"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="pos-coupon-modal-backdrop"
      role="presentation"
      onClick={closeCouponModal}
    >
      <div
        className="pos-coupon-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pos-coupon-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pos-coupon-modal-head">
          <div className="pos-coupon-modal-title-wrap">
            <span className="pos-coupon-modal-icon">
              <LocalOfferIcon fontSize="small" />
            </span>
            <div>
              <h3 id="pos-coupon-modal-title" className="pos-coupon-modal-title">
                {translations.applycoupon || translations.availablecoupons}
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
            onClick={closeCouponModal}
          >
            <CloseIcon fontSize="small" />
          </button>
        </div>

        <div className="pos-coupon-modal-input-section">
          <div className="pos-coupon-modal-input-row">
            <input
              type="text"
              className="form-control"
              value={couponCodeInput}
              placeholder={translations.entercouponcode}
              onChange={(e) => {
                setCouponCodeInput(e.target.value.toUpperCase());
                if (couponError) setCouponError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleApplyCoupon();
                } else if (e.key === "Escape") {
                  closeCouponModal();
                }
              }}
              autoComplete="off"
              autoFocus
            />
            <button
              type="button"
              className="pos-coupon-modal-apply-btn"
              disabled={couponValidating}
              onClick={() => handleApplyCoupon()}
            >
              {couponValidating ? "..." : translations.apply}
            </button>
          </div>
          {couponError ? <p className="pos-coupon-modal-error">{couponError}</p> : null}
        </div>

        <div className="pos-coupon-modal-body">
          {availableCoupons.length === 0 ? (
            <div className="pos-coupon-empty">
              <LocalOfferIcon />
              <p>{translations.nocouponsfound}</p>
            </div>
          ) : (
            <>
              {eligibleCoupons.length > 0 && (
                <div className="pos-coupon-section">
                  <div className="pos-coupon-section-head">
                    <span className="dot is-eligible" />
                    <span>{translations.availablecoupons || translations.coupons} ({eligibleCoupons.length})</span>
                  </div>
                  <div className="pos-coupon-ticket-list">
                    {eligibleCoupons.map(renderCouponTicket)}
                  </div>
                </div>
              )}

              {ineligibleCoupons.length > 0 && (
                <div className="pos-coupon-section">
                  <div className="pos-coupon-section-head">
                    <span className="dot is-locked" />
                    <span>{translations.viewoffers || translations.coupons} ({ineligibleCoupons.length})</span>
                  </div>
                  <div className="pos-coupon-ticket-list">
                    {ineligibleCoupons.map(renderCouponTicket)}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default PosCouponModal;
