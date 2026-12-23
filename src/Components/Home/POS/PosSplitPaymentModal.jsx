import PhoneInput from "react-phone-number-input";
import MultiDropdown from "../../Dropdown/MultiDropdown";
import PosGiftCardBar from "./PosGiftCardBar";
import PosCashbackWalletBar from "./PosCashbackWalletBar";
import "../../../Scss/Pages/Custom/deletemodal.scss";

/**
 * Checkout & split-payment modal for POS / Public POS: collects guest phone,
 * delivery address / dine-in tables, Gift Card tender, Cashback eligibility, and payment gateway method.
 */
export default function PosSplitPaymentModal({
  translations,
  shouldPrintOnOrder,
  closePaymentModal,
  selectedOrderTypeId,
  orderPhoneError,
  orderPhoneNumber,
  handleOrderPhoneChange,
  orderSubmitting,
  guestSummaryLoading,
  posGuestSummary,
  formatPrice,
  loyaltyLookup,
  isDeliveryOrderType,
  orderDeliveryAddressError,
  orderDeliveryAddress,
  setOrderDeliveryAddress,
  setOrderDeliveryAddressError,
  isDineInOrderType,
  orderTableError,
  tableDropdownOptions,
  selectedTables,
  setSelectedTables,
  setOrderTableError,
  selectedSeatedParties,
  selectedTableWarnings,
  isGiftCardsEnabled,
  isCashbackEnabled,
  ownerId,
  selectedBranch,
  isPublic,
  token,
  backendUrl,
  posGrossDueAfterDeposit,
  appliedGiftCards,
  setAppliedGiftCards,
  walletLookup,
  posRemainingDue,
  posGiftCardPaid,
  availablePaymentMethods,
  selectedPaymentMethodId,
  setSelectedPaymentMethodId,
  posGatewayConfig,
  selectedOnlineMode,
  setSelectedOnlineMode,
  handleCreateOrder,
  isGatewayQrSelected,
}) {
  return (
    <>
      <div
        className="modal fade show pos-payment-modal"
        tabIndex="-1"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pos-payment-modal-title"
        onClick={closePaymentModal}
      >
        <div
          className="modal-dialog modal-dialog-centered"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h5 id="pos-payment-modal-title" className="modal-title">
                {shouldPrintOnOrder ? translations.posorderandprint : translations.posaddorder}
              </h5>
              <button
                type="button"
                className="btn-close closebtn"
                onClick={closePaymentModal}
                disabled={orderSubmitting}
                aria-label={translations.close}
              />
            </div>
            <div className="modal-body pos-payment-modal-body">
              {selectedOrderTypeId !== "quick" && (
                <div className="pos-payment-field">
                  <label className="pos-payment-field-label" htmlFor="pos-order-phone">
                    {translations.phone}
                  </label>
                  <div
                    id="pos-order-phone"
                    className={`phone-input-wrapper ${orderPhoneError ? "has-phone-error" : ""}`}
                  >
                    <PhoneInput
                      international
                      placeholder={translations.phonenumberplaceholder}
                      value={orderPhoneNumber}
                      onChange={handleOrderPhoneChange}
                      defaultCountry="IN"
                      disabled={orderSubmitting}
                    />
                    {orderPhoneError ? (
                      <div className="pos-field-error-message">{orderPhoneError}</div>
                    ) : null}
                  </div>
                  {!isPublic && guestSummaryLoading && (
                    <div className="pos-guest-insight-loading">
                      {translations.checkingguesthistory}
                    </div>
                  )}
                  {!isPublic && !guestSummaryLoading && posGuestSummary && (
                    <div className="pos-guest-insight-strip">
                      <div className="insight-top-row">
                        <span className={`insight-segment-pill ${posGuestSummary.segment || "New"}`}>
                          {posGuestSummary.segment || translations.new}
                        </span>
                        {posGuestSummary.fullname && (
                          <strong className="insight-guest-name">{posGuestSummary.fullname}</strong>
                        )}
                        {posGuestSummary.activeMembershipBadge && (
                          <span
                            className="insight-member-badge"
                            style={{
                              backgroundColor: posGuestSummary.activeMembershipBadge.badgeColor || "#0d9488",
                            }}
                          >
                            {posGuestSummary.activeMembershipBadge.badgeText || "VIP"}
                          </span>
                        )}
                      </div>
                      <div className="insight-metrics-line">
                        <span>{posGuestSummary.totalVisits || 0} {translations.visits}</span>
                        <span>· {translations.avg} {formatPrice(posGuestSummary.avgSpend || 0)}</span>
                        {posGuestSummary.topItemName && (
                          <span>· {translations.fav}: <strong>{posGuestSummary.topItemName}</strong></span>
                        )}
                        {(posGuestSummary.loyaltyPointsBalance > 0 || Number(loyaltyLookup?.availablePoints || 0) > 0) && (
                          <span>
                            · {Math.max(Number(posGuestSummary.loyaltyPointsBalance || 0), Number(loyaltyLookup?.availablePoints || 0))}{" "}
                            {translations.loyaltypointsabbr}
                          </span>
                        )}
                      </div>
                      {(posGuestSummary.dietaryTags?.length > 0 || posGuestSummary.internalNotes) && (
                        <div className="insight-notes-row">
                          {posGuestSummary.dietaryTags?.map((tag, idx) => (
                            <span className="insight-dietary-pill" key={`${tag}-${idx}`}>
                              {tag}
                            </span>
                          ))}
                          {posGuestSummary.internalNotes && (
                            <span className="insight-staff-note">
                              {translations.note}: {posGuestSummary.internalNotes}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
              {isDeliveryOrderType && (
                <div className="pos-payment-field">
                  <label className="pos-payment-field-label" htmlFor="pos-delivery-address">
                    {translations.deliveryaddress}
                  </label>
                  <textarea
                    id="pos-delivery-address"
                    className={`pos-delivery-address-input ${orderDeliveryAddressError ? "has-field-error" : ""}`}
                    rows={3}
                    placeholder={translations.addressplaceholder}
                    value={orderDeliveryAddress}
                    onChange={(e) => {
                      setOrderDeliveryAddress(e.target.value);
                      if (orderDeliveryAddressError) setOrderDeliveryAddressError("");
                    }}
                    disabled={orderSubmitting}
                  />
                  {orderDeliveryAddressError ? (
                    <div className="pos-field-error-message">{orderDeliveryAddressError}</div>
                  ) : null}
                </div>
              )}
              {isDineInOrderType && (
                <div className="pos-payment-field pos-payment-field-table">
                  <label className="pos-payment-field-label">
                    {translations.tableno} <span className="text-danger">*</span>
                  </label>
                  <div className={`pos-table-dropdown-wrapper ${orderTableError ? "has-field-error" : ""}`}>
                    <MultiDropdown
                      placeholder={translations.selecttableno}
                      options={tableDropdownOptions}
                      selectedValue={selectedTables}
                      onValueChange={(val) => {
                        setSelectedTables(val || []);
                        if (orderTableError) setOrderTableError("");
                      }}
                      labelKey="label"
                      valueKey="value"
                    />
                    {orderTableError ? (
                      <div className="pos-field-error-message">{orderTableError}</div>
                    ) : null}
                    {selectedSeatedParties.length > 0 && (
                      <div className="pos-seated-reservation-banner">
                        {selectedSeatedParties.map((sr) => (
                          <div key={sr.reservationid}>
                            🪑 {translations.seatedparty}: {translations.resabbr}{sr.reservationid}
                            {sr.customername ? ` · ${sr.customername}` : ""}
                            {sr.guest ? ` (${sr.guest} ${translations.guests})` : ""}
                            {sr.deposit?.required && sr.deposit?.status === "paid" && Number(sr.deposit?.amount) > 0
                              ? ` · ${translations.depositpaid}: ${formatPrice(sr.deposit.amount)}`
                              : ""}
                          </div>
                        ))}
                      </div>
                    )}
                    {selectedTableWarnings.length > 0 && (
                      <div className="pos-reservation-warning-banner" role="alert">
                        {selectedTableWarnings.map((st) => {
                          const w = st.upcomingReservationWarning;
                          const timeHint = w.isWithinGrace
                            ? `${w.minutesRemaining}${translations.graceleftsuffix}`
                            : w.minutesUntil > 0
                              ? `${translations.insuffix} ${w.minutesUntil}${translations.minutesabbr}`
                              : translations.startingnow;
                          return (
                            <div key={st.value} className="pos-res-warn-item">
                              ⚠️ {st.tableno}: {translations.upcomingres} #{w.reservationid} @ {w.reservationtime} ({timeHint})
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
              {isGiftCardsEnabled && (
                <PosGiftCardBar
                  isGiftCardsEnabled={isGiftCardsEnabled}
                  ownerId={ownerId}
                  branchId={selectedBranch}
                  isPublic={isPublic}
                  token={token}
                  backendUrl={backendUrl}
                  formatPrice={formatPrice}
                  grossDue={posGrossDueAfterDeposit}
                  appliedGiftCards={appliedGiftCards}
                  onChangeGiftCards={setAppliedGiftCards}
                  disabled={orderSubmitting}
                />
              )}
              {isCashbackEnabled && (
                <PosCashbackWalletBar
                  isCashbackEnabled={isCashbackEnabled}
                  formatPrice={formatPrice}
                  walletLookup={walletLookup}
                />
              )}
              {(posRemainingDue > 0 || !posGiftCardPaid) && (
                <div className="pos-payment-field">
                  <label className="pos-payment-field-label">
                    {posGiftCardPaid > 0 ? translations.posremainingpaymentmethod : translations.paymentmethod}
                  </label>
                  <div
                    className="pos-payment-methods"
                    role="radiogroup"
                    aria-label={translations.paymentmethod}
                  >
                    {availablePaymentMethods.map((method) => {
                      const label = translations[method.translationKey] ?? method.id;
                      const isActive = selectedPaymentMethodId === method.id;
                      return (
                        <button
                          key={method.id}
                          type="button"
                          role="radio"
                          aria-checked={isActive}
                          className={`pos-payment-method-btn ${isActive ? "is-active" : ""}`}
                          onClick={() => setSelectedPaymentMethodId(method.id)}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  {selectedPaymentMethodId === "online" &&
                    posGatewayConfig.onlineEnabled &&
                    posGatewayConfig.gateways.length > 0 && (
                      <div className="pos-online-gateway-picker">
                        <span className="pos-online-gateway-label">
                          {translations.paybyqrlink || translations.paymentgateways}
                        </span>
                        <div className="pos-online-gateway-options">
                          {posGatewayConfig.gateways.map((gw) => (
                            <button
                              key={gw.id}
                              type="button"
                              className={`pos-online-gateway-btn ${selectedOnlineMode === gw.id ? "is-active" : ""}`}
                              onClick={() => setSelectedOnlineMode(gw.id)}
                            >
                              {translations[gw.id] || gw.name}
                            </button>
                          ))}
                          <button
                            type="button"
                            className={`pos-online-gateway-btn ${selectedOnlineMode === "counter" ? "is-active" : ""}`}
                            onClick={() => setSelectedOnlineMode("counter")}
                          >
                            {translations.counterterminal}
                          </button>
                        </div>
                      </div>
                    )}
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary cancelbtn"
                onClick={closePaymentModal}
                disabled={orderSubmitting}
              >
                {translations.cancel}
              </button>
              <button
                type="button"
                className="btn btn-success submit-btn"
                onClick={handleCreateOrder}
                disabled={orderSubmitting}
              >
                {orderSubmitting
                  ? translations.possalesubmitting
                  : (posRemainingDue <= 0 && posGiftCardPaid > 0)
                    ? translations.poscompletesplitpayment
                    : isGatewayQrSelected
                      ? (translations.paybyqrlink || translations.poscreateorder)
                      : shouldPrintOnOrder
                        ? translations.posorderandprint
                        : translations.poscreateorder}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div
        className="modal-backdrop fade show pos-payment-modal-backdrop"
        onClick={closePaymentModal}
      />
    </>
  );
}
