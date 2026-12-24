import { useCallback, useEffect, useRef, useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import CardMembershipIcon from "@mui/icons-material/CardMembership";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import PauseCircleOutlineIcon from "@mui/icons-material/PauseCircleOutline";
import PrintIcon from "@mui/icons-material/Print";
import RemoveIcon from "@mui/icons-material/Remove";
import ScaleOutlinedIcon from "@mui/icons-material/ScaleOutlined";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import { formatDealItemsSummary } from "../../../utils/dealItemFormatter";
import { formatScaleWeightValue, isWeightedOrderItem } from "../../../utils/scaleBarcodeParser";

/**
 * Right-hand POS Cart & Billing sidebar: order-type tabs, cart items,
 * membership & coupon bars, expandable tax/charges summary, and order action buttons.
 */
export default function PosCartSidebar({
  translations,
  cartItemCount,
  orderTypeTabs,
  orderTypeTabLabel,
  selectedOrderTypeId,
  isBranchClosed,
  isAfterHours,
  allowedAfterHoursTypes,
  setWarningMessage,
  isDineInOrderTypeName,
  cartLines,
  setSelectedOrderTypeId,
  findItemById,
  dealsBundles,
  getAddonsForItem,
  highlightedCartItemId,
  renderDietIcon,
  formatPrice,
  lineTotal,
  removeCartLine,
  setWeightModalState,
  adjustLineQty,
  openEditAddonsForLine,
  updateLineSpecialRequest,
  isMembershipEnabled,
  appliedMembership,
  membershipRemovedByUser,
  openMemberModal,
  billingTaxComputation,
  setMembershipRemovedByUser,
  setAppliedMembership,
  setMemberCodeInput,
  setMemberLookupError,
  isCouponEnabled,
  appliedCoupon,
  openCouponModal,
  handleRemoveCoupon,
  eligibleCoupons,
  availableCoupons,
  couponError,
  couponDrawerOpen,
  showPriceBreakdown,
  setShowPriceBreakdown,
  posDepositSummary,
  showAddOrder,
  billingActionDisabled,
  openPaymentModal,
  isCurrentTabBlocked,
  currentTab,
  aiUpsellSuggestions = [],
  onAddUpsellSuggestion = null,
}) {
  const upsellScrollRef = useRef(null);
  const [upsellScrollState, setUpsellScrollState] = useState({
    hasOverflow: false,
    canScrollLeft: false,
    canScrollRight: false,
  });

  const updateUpsellScrollState = useCallback(() => {
    const el = upsellScrollRef.current;
    if (!el) return;
    const hasOverflow = el.scrollWidth > el.clientWidth + 2;
    const isRtl =
      typeof window !== "undefined" &&
      window.getComputedStyle(el).direction === "rtl";
    if (isRtl) {
      const maxOffset = Math.max(0, el.scrollWidth - el.clientWidth);
      const absLeft = Math.abs(el.scrollLeft);
      setUpsellScrollState({
        hasOverflow,
        canScrollLeft: absLeft < maxOffset - 2,
        canScrollRight: absLeft > 2,
      });
    } else {
      setUpsellScrollState({
        hasOverflow,
        canScrollLeft: el.scrollLeft > 2,
        canScrollRight: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
      });
    }
  }, []);

  useEffect(() => {
    updateUpsellScrollState();
    const el = upsellScrollRef.current;
    if (!el) return undefined;
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => updateUpsellScrollState())
        : null;
    resizeObserver?.observe(el);
    window.addEventListener("resize", updateUpsellScrollState);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener("resize", updateUpsellScrollState);
    };
  }, [aiUpsellSuggestions, updateUpsellScrollState]);

  const scrollUpsellChips = (direction) => {
    const el = upsellScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 170, behavior: "smooth" });
  };

  return (
    <div className="pos-billing-panel">
      <div className="pos-billing-header">
        <h3 className="pos-billing-title">
          {translations.poscart}
          <span className="pos-billing-count"> ({cartItemCount})</span>
        </h3>
        <div className="pos-billing-order-type">
          <div
            className="pos-order-type-tabs"
            role="tablist"
            aria-label={translations.ordertype}
          >
            {orderTypeTabs.map((ot) => {
              const label = orderTypeTabLabel(ot, translations);
              const isActive = selectedOrderTypeId === ot.id;
              const isBlocked = isBranchClosed && (
                !isAfterHours || !allowedAfterHoursTypes.includes(String(ot.ordertypename || "").toLowerCase())
              );
              return (
                <button
                  key={ot.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`pos-order-type-tab ${isActive ? "is-active" : ""} ${isBlocked ? "is-blocked-tab" : ""}`}
                  title={isBlocked ? `${ot.ordertypename} ${translations.blockedoutsidehours}` : label}
                  onClick={() => {
                    if (isBlocked) {
                      setWarningMessage(`${ot.ordertypename} ${translations.notavailableafterhours}`);
                      return;
                    }
                    const isTabAllowedForUnlimited = ot.id === "quick" || isDineInOrderTypeName(ot.ordertypename);
                    if (!isTabAllowedForUnlimited) {
                      const hasUnlimitedDeal = cartLines.some(
                        (l) => l.isDeal && String(l.bundletype || "").toLowerCase() === "unlimited"
                      );
                      if (hasUnlimitedDeal) {
                        setWarningMessage(translations.unlimiteddealorderrestrictioncart);
                        return;
                      }
                    }
                    setSelectedOrderTypeId(ot.id);
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="pos-billing-lines">
        {cartLines.length === 0 ? (
          <div className="pos-billing-empty-state">
            <div className="pos-billing-empty-icon">
              <AddShoppingCartIcon />
            </div>
            <p className="pos-billing-empty">{translations.posemptycart}</p>
          </div>
        ) : (
          <ul className="pos-billing-line-list">
            {cartLines.map((line) => {
              const qty = Math.max(1, Number(line.quantity) || 1);
              const catalogItem = line.isDeal ? null : findItemById(line.itemid);
              const canEditAddons = line.isDeal
                ? Boolean(
                  dealsBundles.find((d) => String(d.dealsbundlesid) === String(line.dealsbundlesid))?.addons?.length > 0
                )
                : Boolean(catalogItem && getAddonsForItem(catalogItem).length > 0);
              return (
                <li
                  key={line.key}
                  className={`pos-billing-line${!line.isDeal && highlightedCartItemId && String(line.itemid) === highlightedCartItemId ? " pos-billing-line--scan-highlight" : ""}`}
                >
                  <div className="pos-billing-line-row">
                    <div className="pos-billing-line-main">
                      {line.imageUrl ? (
                        <img
                          src={line.imageUrl}
                          alt=""
                          className="pos-billing-line-thumb"
                        />
                      ) : (
                        <span
                          className="pos-billing-line-thumb-fallback"
                          aria-hidden
                        />
                      )}
                      <div className="pos-billing-line-text">
                        <span className="pos-billing-line-name">
                          {renderDietIcon(catalogItem, line)}
                          <span>{line.itemname}</span>
                          {line.isDeal ? (
                            <span className="pos-deal-badge-pill">
                              {line.bundletype || translations.combo}
                            </span>
                          ) : null}
                        </span>
                        {line.isDeal && Array.isArray(line.bundleItems) && line.bundleItems.length > 0 ? (
                          <div className="pos-billing-bundle-summary">
                            {formatDealItemsSummary(line.bundleItems, line.bundletype, translations)}
                          </div>
                        ) : null}
                        {line.addons?.length ? (
                          <ul className="pos-billing-line-addons">
                            {line.addons.map((a) => (
                              <li key={a.id}>
                                + {a.name}{" "}
                                <span className="pos-billing-line-addon-price">
                                  {formatPrice(a.price)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    </div>
                    <div className="pos-billing-line-end">
                      <span className="pos-billing-line-price">
                        {formatPrice(lineTotal(line))}
                      </span>
                      <button
                        type="button"
                        className="pos-billing-line-remove"
                        onClick={() => removeCartLine(line.key)}
                        aria-label={translations.delete}
                        title={translations.delete}
                      >
                        <DeleteOutlineIcon
                          className="pos-billing-line-remove-icon"
                          aria-hidden
                        />
                      </button>
                    </div>
                  </div>

                  <div className="pos-billing-line-controls">
                    <div className="pos-billing-qty">
                      {isWeightedOrderItem(line) ? (
                        <button
                          type="button"
                          className="pos-billing-weight-btn"
                          onClick={() =>
                            setWeightModalState({
                              item: catalogItem || line,
                              unitPrice: line.price,
                              initialWeight: line.quantity,
                              editLineKey: line.key,
                            })
                          }
                          title={translations.editweight}
                        >
                          <ScaleOutlinedIcon className="pos-billing-qty-icon" aria-hidden />
                          <span>{formatScaleWeightValue(line.quantity, line.weightUnit)}</span>
                          <EditOutlinedIcon className="pos-billing-edit-weight-icon" aria-hidden />
                        </button>
                      ) : (
                        <div className="pos-billing-qty-stepper">
                          <button
                            type="button"
                            className="pos-billing-qty-btn"
                            onClick={() => adjustLineQty(line.key, -1)}
                            disabled={qty <= 1}
                            aria-label={translations.posdecreasequantity}
                          >
                            <RemoveIcon
                              className="pos-billing-qty-icon"
                              aria-hidden
                            />
                          </button>
                          <span className="pos-billing-qty-value">{qty}</span>
                          <button
                            type="button"
                            className="pos-billing-qty-btn"
                            onClick={() => adjustLineQty(line.key, 1)}
                            aria-label={translations.posincreasequantity}
                          >
                            <AddIcon
                              className="pos-billing-qty-icon"
                              aria-hidden
                            />
                          </button>
                        </div>
                      )}
                    </div>
                    {canEditAddons ? (
                      <button
                        type="button"
                        className="pos-billing-edit-addons"
                        onClick={() => openEditAddonsForLine(line)}
                      >
                        <EditOutlinedIcon
                          className="pos-billing-edit-addons-icon"
                          aria-hidden
                        />
                        <span>{translations.editaddon}</span>
                      </button>
                    ) : null}
                  </div>

                  <label className="pos-billing-special-label">
                    <span className="pos-visually-hidden">
                      {translations.posspecialrequest}
                    </span>
                    <input
                      type="text"
                      className="pos-billing-special-input"
                      placeholder={
                        translations.posspecialrequest ||
                        translations.specialinstructions
                      }
                      value={line.specialRequest ?? ""}
                      onChange={(e) =>
                        updateLineSpecialRequest(line.key, e.target.value)
                      }
                      maxLength={240}
                      autoComplete="off"
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="pos-billing-footer">
        {isMembershipEnabled && cartLines.length > 0 && (
          <div className="pos-coupon-compact-wrap pos-coupon-compact-wrap--mb">
            {appliedMembership?.membership && !membershipRemovedByUser ? (
              <div
                className="pos-coupon-compact-bar is-applied is-single-line pos-coupon-compact-bar--membership"
                style={{
                  borderColor: appliedMembership.membership.badgeColor,
                }}
              >
                <div
                  className="pos-perk-line-left"
                  role="button"
                  tabIndex={0}
                  onClick={openMemberModal}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openMemberModal();
                    }
                  }}
                  title={`${appliedMembership.membership.planname} (${appliedMembership.membership.memberCode})`}
                >
                  <span
                    className="pos-member-compact-vip"
                    style={{
                      backgroundColor: appliedMembership.membership.badgeColor || "#6200EA",
                    }}
                  >
                    <CardMembershipIcon className="pos-icon-11" />
                    {appliedMembership.membership.badgeText || "VIP"}
                  </span>
                  <span className="code">{appliedMembership.membership.memberCode}</span>
                  {billingTaxComputation.membershipDiscountAmount > 0 && (
                    <span className="pos-perk-saved-pill">
                      {`-${formatPrice(billingTaxComputation.membershipDiscountAmount)}`}
                    </span>
                  )}
                </div>
                <div className="pos-coupon-applied-actions">
                  <button
                    type="button"
                    className="pos-coupon-change-btn"
                    onClick={openMemberModal}
                  >
                    {translations.changeprinter}
                  </button>
                  <button
                    type="button"
                    className="pos-coupon-remove-btn"
                    aria-label={translations.remove}
                    title={translations.remove}
                    onClick={() => {
                      setMembershipRemovedByUser(true);
                      setAppliedMembership(null);
                      setMemberCodeInput("");
                      setMemberLookupError("");
                    }}
                  >
                    <CloseIcon className="pos-icon-14" />
                  </button>
                </div>
              </div>
            ) : (
              <div
                className="pos-coupon-compact-bar"
                role="button"
                tabIndex={0}
                onClick={openMemberModal}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openMemberModal();
                  }
                }}
              >
                <span className="pos-coupon-bar-left">
                  <span className="pos-coupon-bar-icon">
                    <CardMembershipIcon fontSize="small" />
                  </span>
                  <span className="pos-coupon-bar-label">
                    {translations.applymembership}
                  </span>
                </span>
                <span className="pos-coupon-bar-right">
                  <span className="pos-coupon-offers-pill has-eligible">
                    {translations.entercode}
                  </span>
                  <ChevronRightIcon className="pos-coupon-bar-arrow" fontSize="small" />
                </span>
              </div>
            )}
          </div>
        )}

        {isCouponEnabled && cartLines.length > 0 && (() => {
          const isCouponBlocked = Boolean(billingTaxComputation.couponBlockedByMembership);
          const isZeroRemaining = Boolean(billingTaxComputation.couponCoveredByZeroRemaining);
          const isCouponDisabled = isCouponBlocked || isZeroRemaining;
          const blockedHint = isZeroRemaining
            ? translations.couponnotneededzerototal
            : translations.couponblockedbymembership;

          return (
            <div className="pos-coupon-compact-wrap">
              {appliedCoupon && !isZeroRemaining ? (
                <div className={`pos-coupon-compact-bar is-applied is-single-line ${isCouponBlocked ? "is-paused" : ""}`}>
                  <div
                    className="pos-perk-line-left"
                    role={isCouponBlocked ? undefined : "button"}
                    tabIndex={isCouponBlocked ? undefined : 0}
                    title={isCouponBlocked ? blockedHint : undefined}
                    onClick={!isCouponBlocked ? openCouponModal : undefined}
                    onKeyDown={(e) => {
                      if (!isCouponBlocked && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        openCouponModal();
                      }
                    }}
                  >
                    <span className="pos-coupon-applied-icon">
                      {isCouponBlocked ? (
                        <PauseCircleOutlineIcon className="pos-icon-16" />
                      ) : (
                        <CheckCircleOutlineIcon className="pos-icon-16" />
                      )}
                    </span>
                    <span className="code">{appliedCoupon.couponcode}</span>
                    {isCouponBlocked ? (
                      <span className="pos-perk-paused-pill">
                        {translations.paused} · {translations.notstackablewithmembership}
                      </span>
                    ) : (
                      billingTaxComputation.discountAmount > 0 && (
                        <span className="pos-perk-saved-pill">
                          -{formatPrice(billingTaxComputation.discountAmount)}
                        </span>
                      )
                    )}
                  </div>
                  <div className="pos-coupon-applied-actions">
                    {!isCouponBlocked && (
                      <button
                        type="button"
                        className="pos-coupon-change-btn"
                        onClick={openCouponModal}
                      >
                        {translations.changeprinter}
                      </button>
                    )}
                    <button
                      type="button"
                      className="pos-coupon-remove-btn"
                      aria-label={translations.remove}
                      title={translations.remove}
                      onClick={handleRemoveCoupon}
                    >
                      <CloseIcon className="pos-icon-14" />
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={`pos-coupon-compact-bar ${isCouponDisabled ? "is-disabled" : ""}`}
                  role={isCouponDisabled ? undefined : "button"}
                  tabIndex={isCouponDisabled ? -1 : 0}
                  aria-disabled={isCouponDisabled}
                  title={isCouponDisabled ? blockedHint : undefined}
                  onClick={!isCouponDisabled ? openCouponModal : undefined}
                  onKeyDown={(e) => {
                    if (!isCouponDisabled && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      openCouponModal();
                    }
                  }}
                >
                  <span className="pos-coupon-bar-left">
                    <span className="pos-coupon-bar-icon">
                      {isCouponDisabled ? <LockOutlinedIcon fontSize="small" /> : <LocalOfferIcon fontSize="small" />}
                    </span>
                    <span className="pos-coupon-bar-label">
                      {translations.applycoupon || translations.coupon}
                    </span>
                  </span>
                  <span className="pos-coupon-bar-right">
                    {isCouponDisabled ? (
                      <span className="pos-coupon-offers-pill is-blocked">
                        {isZeroRemaining
                          ? (translations.coveredbymembership)
                          : (translations.couponblockedshort)}
                      </span>
                    ) : (
                      <>
                        <span className={`pos-coupon-offers-pill ${eligibleCoupons.length > 0 ? "has-eligible" : ""}`}>
                          {availableCoupons.length > 0
                            ? `${translations.viewoffers || translations.coupons} (${availableCoupons.length})`
                            : translations.apply}
                        </span>
                        <ChevronRightIcon fontSize="small" className="pos-coupon-bar-arrow" />
                      </>
                    )}
                  </span>
                </div>
              )}
              {couponError && !couponDrawerOpen ? (
                <p className="pos-coupon-inline-error">{couponError}</p>
              ) : null}
            </div>
          );
        })()}

        {cartLines.length > 0 && Array.isArray(aiUpsellSuggestions) && aiUpsellSuggestions.length > 0 && (
          <div className="pos-ai-upsell-strip" aria-label={translations.frequentlypaired}>
            <div className="pos-ai-upsell-top">
              <div className="pos-ai-upsell-title">
                <AutoAwesomeIcon className="pos-ai-upsell-sparkle" aria-hidden />
                <span>{translations.frequentlypaired}</span>
              </div>
              {upsellScrollState.hasOverflow && (
                <div className="pos-ai-upsell-nav">
                  <button
                    type="button"
                    className="pos-ai-upsell-nav-btn"
                    onClick={() => scrollUpsellChips(-1)}
                    disabled={!upsellScrollState.canScrollLeft}
                    aria-label={translations.previous}
                  >
                    <ChevronLeftIcon className="pos-ai-upsell-nav-icon" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="pos-ai-upsell-nav-btn"
                    onClick={() => scrollUpsellChips(1)}
                    disabled={!upsellScrollState.canScrollRight}
                    aria-label={translations.next}
                  >
                    <ChevronRightIcon className="pos-ai-upsell-nav-icon" aria-hidden />
                  </button>
                </div>
              )}
            </div>
            <div
              ref={upsellScrollRef}
              className="pos-ai-upsell-chips"
              onScroll={updateUpsellScrollState}
            >
              {aiUpsellSuggestions.map((sug) => (
                <button
                  key={sug.itemid}
                  type="button"
                  className="pos-ai-upsell-chip"
                  onClick={() => onAddUpsellSuggestion?.(sug)}
                  title={sug.pairedWithItemName ? `Often ordered with ${sug.pairedWithItemName}` : sug.itemname}
                >
                  <span className="upsell-add-badge" aria-hidden>
                    <AddIcon className="upsell-add-icon" />
                  </span>
                  <span className="upsell-name">{sug.itemname}</span>
                  <span className="upsell-price">{formatPrice(sug.price)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pos-billing-totals">
          {showPriceBreakdown && (
            <div
              className="pos-billing-breakdown-popover"
              role="region"
              aria-label={translations.billdetails}
            >
              <div className="pos-billing-breakdown-head">
                <span>{translations.billdetails}</span>
                <button
                  type="button"
                  className="pos-billing-breakdown-close"
                  aria-label={translations.close}
                  onClick={() => setShowPriceBreakdown(false)}
                >
                  <CloseIcon className="pos-icon-14" />
                </button>
              </div>
              <div className="pos-billing-breakdown-list">
                <div className="pos-billing-row">
                  <span>{translations.subtotal}</span>
                  <span>{formatPrice(cartLines.length === 0 ? 0 : billingTaxComputation.subtotal)}</span>
                </div>

                {cartLines.length > 0 && billingTaxComputation.membershipDiscountAmount > 0 && (() => {
                  const memObj = billingTaxComputation.membership || {};
                  const allowSave = Number(memObj.allowanceSavings || 0);
                  const planSave = Number(memObj.orderDiscount ?? memObj.discountamount ?? 0);
                  return (
                    <>
                      <div className="pos-billing-row pos-billing-row--discount is-membership">
                        <span>
                          {translations.membershipdiscount}
                          {memObj.memberCode ? ` (${memObj.memberCode})` : ""}
                        </span>
                        <span>- {formatPrice(billingTaxComputation.membershipDiscountAmount)}</span>
                      </div>
                      {allowSave > 0 && planSave > 0 && (
                        <div className="pos-billing-row pos-billing-row--subhint">
                          <span>
                            {translations.freeitems} {formatPrice(allowSave)} ·{" "}
                            {translations.plan} {formatPrice(planSave)}
                          </span>
                        </div>
                      )}
                      {billingTaxComputation.discountAmount > 0 && (
                        <div className="pos-billing-row pos-billing-row--intermediate">
                          <span>{translations.aftermembership}</span>
                          <span>{formatPrice(billingTaxComputation.remainingAfterMembership)}</span>
                        </div>
                      )}
                    </>
                  );
                })()}

                {cartLines.length > 0 && billingTaxComputation.discountAmount > 0 && (() => {
                  const cp = billingTaxComputation.coupon;
                  const cpLabel = cp?.couponcode
                    ? String(cp.discounttype || "").toLowerCase() === "percentage" && Number(cp.discountvalue) > 0
                      ? ` (${cp.couponcode} · ${cp.discountvalue}%)`
                      : ` (${cp.couponcode})`
                    : "";
                  return (
                    <div className="pos-billing-row pos-billing-row--discount">
                      <span>
                        {translations.discount}
                        {cpLabel}
                      </span>
                      <span>- {formatPrice(billingTaxComputation.discountAmount)}</span>
                    </div>
                  );
                })()}

                {cartLines.length > 0 &&
                  (billingTaxComputation.membershipDiscountAmount > 0 || billingTaxComputation.discountAmount > 0) && (
                    <div className="pos-billing-row pos-billing-row--intermediate">
                      <span>{translations.netsubtotal}</span>
                      <span>{formatPrice(billingTaxComputation.netSubtotal)}</span>
                    </div>
                  )}

                {cartLines.length > 0 && billingTaxComputation.estimatedEarnPoints > 0 && (
                  <div className="pos-billing-row pos-billing-row--subhint pos-billing-row--earn-hint">
                    <span>
                      {translations.loyaltywillearn} +{billingTaxComputation.estimatedEarnPoints} {translations.loyaltypointsabbr}
                    </span>
                  </div>
                )}

                {cartLines.length > 0 && billingTaxComputation.beforeTaxCharges?.map((c) => (
                  <div key={c.id} className="pos-billing-row pos-billing-row--tax">
                    <span className="pos-billing-tax-name">
                      {c.name}{" "}
                      {c.val != null && c.val !== "" ? (
                        <span className="pos-billing-tax-rate">
                          ({c.chargetype === "percentage" ? `${c.val}%` : formatPrice(c.val)})
                        </span>
                      ) : null}
                    </span>
                    <span>{formatPrice(c.amount)}</span>
                  </div>
                ))}

                {cartLines.length > 0 && billingTaxComputation.rows.length > 0 ? (
                  <div
                    className="pos-billing-tax-block"
                    role="group"
                    aria-label={translations.Taxes}
                  >
                    {billingTaxComputation.rows.map((row) => (
                      <div
                        key={String(row.taxid ?? row.taxname)}
                        className="pos-billing-row pos-billing-row--tax"
                      >
                        <span className="pos-billing-tax-name">
                          {row.taxname}{" "}
                          <span className="pos-billing-tax-rate">
                            ({row.isPct ? `${row.rate}%` : formatPrice(row.rate)})
                          </span>
                        </span>
                        <span>{formatPrice(row.amount)}</span>
                      </div>
                    ))}
                    {billingTaxComputation.rows.length > 1 ? (
                      <div className="pos-billing-row">
                        <span>{translations.totaltax}</span>
                        <span>{formatPrice(billingTaxComputation.totalTax)}</span>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {cartLines.length > 0 && billingTaxComputation.afterTaxCharges?.map((c) => (
                  <div key={c.id} className="pos-billing-row pos-billing-row--tax">
                    <span className="pos-billing-tax-name">
                      {c.name}{" "}
                      {c.val != null && c.val !== "" ? (
                        <span className="pos-billing-tax-rate">
                          ({c.chargetype === "percentage" ? `${c.val}%` : formatPrice(c.val)})
                        </span>
                      ) : null}
                    </span>
                    <span>{formatPrice(c.amount)}</span>
                  </div>
                ))}

                {cartLines.length > 0 && billingTaxComputation.roundoff?.status ? (() => {
                  const roVal = Number(billingTaxComputation.roundoff.roundedAmount || 0);
                  const roSign = roVal > 0 ? "+ " : roVal < 0 ? "- " : "";
                  return (
                    <div className="pos-billing-row pos-billing-row--tax">
                      <span>
                        {translations.roundoff} ({billingTaxComputation.roundoff.displayLabel || billingTaxComputation.roundoff.roundtype})
                      </span>
                      <span>{`${roSign}${formatPrice(Math.abs(roVal))}`}</span>
                    </div>
                  );
                })() : null}
              </div>
            </div>
          )}

          {cartLines.length > 0 && (() => {
            const totalSaved =
              Number(billingTaxComputation.membershipDiscountAmount || 0) +
              Number(billingTaxComputation.discountAmount || 0);
            return (
              <div className="pos-billing-quick-summary">
                <span>
                  {translations.subtotal}: {formatPrice(billingTaxComputation.subtotal)}
                </span>
                {totalSaved > 0 && (
                  <span className="saved-highlight">
                    {translations.saved}: -{formatPrice(totalSaved)}
                  </span>
                )}
              </div>
            );
          })()}

          <div
            className="pos-billing-row pos-billing-row--total pos-billing-row--toggle"
            onClick={() => setShowPriceBreakdown((prev) => !prev)}
            role="button"
            tabIndex={0}
            aria-expanded={showPriceBreakdown}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setShowPriceBreakdown((prev) => !prev);
              }
            }}
          >
            <div className="pos-billing-total-label-wrap">
              <span>{translations.total}</span>
              <span className="pos-billing-details-chip">
                <span>{showPriceBreakdown ? (translations.hide) : (translations.details)}</span>
                {showPriceBreakdown ? (
                  <KeyboardArrowDownIcon className="pos-icon-16" />
                ) : (
                  <KeyboardArrowUpIcon className="pos-icon-16" />
                )}
              </span>
            </div>
            <span>{formatPrice(cartLines.length === 0 ? 0 : billingTaxComputation.grandTotal)}</span>
          </div>

          {cartLines.length > 0 && posDepositSummary && (
            <div className="pos-deposit-deduction-banner">
              <div className="pos-deposit-deduction-row">
                <span>{translations.advancedepositapplied} ({translations.resabbr}{posDepositSummary.reservationId})</span>
                <span>-{formatPrice(posDepositSummary.appliedAmount)}</span>
              </div>
              <div className="pos-deposit-balance-row">
                <span>{translations.balancedue}</span>
                <span>{formatPrice(posDepositSummary.balanceDue)}</span>
              </div>
              {posDepositSummary.excessAmount > 0 && (
                <div className="pos-deposit-excess-note">
                  {posDepositSummary.requiresExcessRefund
                    ? `${translations.depositexceedsbillby} ${formatPrice(posDepositSummary.excessAmount)} · ${translations.refunddifferencedue}`
                    : `${translations.depositexceedsbillby} ${formatPrice(posDepositSummary.excessAmount)} · ${translations.retainedasminimumspend}`}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {showAddOrder ? (
        <div className="pos-billing-actions">
          <button
            type="button"
            className="pos-billing-btn pos-billing-btn--add-order"
            disabled={billingActionDisabled}
            onClick={() => openPaymentModal(false)}
            title={isCurrentTabBlocked ? `${currentTab?.ordertypename} is blocked after hours` : translations.posaddorder}
          >
            {isCurrentTabBlocked ? translations.blockedafterhours : translations.posaddorder}
          </button>
          <button
            type="button"
            className="pos-billing-btn pos-billing-btn--order-print"
            disabled={billingActionDisabled}
            onClick={() => openPaymentModal(true)}
            title={isCurrentTabBlocked ? `${currentTab?.ordertypename} is blocked after hours` : translations.posorderandprint}
          >
            <PrintIcon className="pos-btn-icon" />
            <span>{isCurrentTabBlocked ? translations.blockedafterhours : translations.posorderandprint}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
