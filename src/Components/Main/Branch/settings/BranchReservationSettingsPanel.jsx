import CustomSwitch from "../../../../Pages/Custom/CustomSwitch";
import Dropdown from "../../../Dropdown/Dropdown";
import MultiDropdown from "../../../Dropdown/MultiDropdown";
import {
  PEAK_DAY_OPTIONS,
  DEFAULT_RESERVATION_SETTINGS,
  DEPOSIT_NUMERIC_FIELDS,
  RESERVATION_NUMERIC_FIELDS,
  buildDepositPolicyPreview,
} from "./branchSettingsUtils";

const BranchReservationSettingsPanel = ({
  translations,
  branchSetting,
  setBranchSetting,
  branchCurrency,
  areaList,
  switchesDisabled,
  saving,
  canEdit,
  handleToggle,
  handleReservationNumberChange,
  handleReservationNumberBlur,
  handleDepositAmountChange,
  handleDepositAmountBlur,
  handleTogglePeakDay,
  handleVipAreaSelection,
}) => {
  if (!branchSetting.tablereservation) {
    return (
      <div className="setting-section-card">
        <div className="setting-item compact">
          <span className="setting-label">{translations.tablereservation}</span>
          <CustomSwitch
            checked={Boolean(branchSetting.tablereservation)}
            onChange={handleToggle("tablereservation")}
            disabled={switchesDisabled || saving || !canEdit("branch")}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="setting-section-card">
      <h4>{translations.reservationslotrules}</h4>
      <div className="grid-4-col gap-12 margin-top-10">
        {RESERVATION_NUMERIC_FIELDS.map((field) => (
          <div key={field.key} className="res-rule-field">
            <label className="setting-label">
              {translations[field.labelKey]}
            </label>
            <input
              type="number"
              min={field.min}
              max={field.max}
              placeholder={translations[field.placeholderKey]}
              className="res-rule-input"
              value={branchSetting.reservationSettings?.[field.key] ?? field.defaultValue}
              onChange={handleReservationNumberChange(field.key)}
              onBlur={handleReservationNumberBlur(field)}
              disabled={switchesDisabled || saving || !canEdit("branch")}
            />
          </div>
        ))}
      </div>
      <div className="grid-2-col gap-12 margin-top-12">
        <div className="setting-item compact">
          <span className="setting-label">
            {translations.holdpendingslots}
          </span>
          <CustomSwitch
            checked={branchSetting.reservationSettings?.holdPendingSlots ?? true}
            onChange={(e) => setBranchSetting((prev) => ({
              ...prev,
              reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), holdPendingSlots: e.target.checked },
            }))}
            disabled={switchesDisabled || saving || !canEdit("branch")}
          />
        </div>
        <div className="setting-item compact">
          <span className="setting-label">
            {translations.allowcustomerfloorpick}
          </span>
          <CustomSwitch
            checked={branchSetting.reservationSettings?.allowCustomerTablePick ?? true}
            onChange={(e) => setBranchSetting((prev) => ({
              ...prev,
              reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), allowCustomerTablePick: e.target.checked },
            }))}
            disabled={switchesDisabled || saving || !canEdit("branch")}
          />
        </div>
      </div>

      {/* Phase 1: Reservation Deposit & Refund Rules */}
      <div className="deposit-policy-subpanel">
        <div className="deposit-subpanel-title-row with-toggle">
          <h5>{translations.reservationdepositrefundrules}</h5>
          <div className="deposit-header-switch">
            <span className="deposit-toggle-label">
              {translations.requireadvancebookingdeposit}
            </span>
            <CustomSwitch
              checked={Boolean(branchSetting.reservationSettings?.requireDeposit)}
              onChange={(e) => setBranchSetting((prev) => ({
                ...prev,
                reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), requireDeposit: e.target.checked },
              }))}
              disabled={switchesDisabled || saving || !canEdit("branch")}
            />
          </div>
        </div>

        {branchSetting.reservationSettings?.requireDeposit && (
          <>
            <div className="deposit-policy-preview">
              {buildDepositPolicyPreview(branchSetting.reservationSettings, branchCurrency)}
            </div>

            <div className="grid-3-col gap-12 margin-top-12">
              <div className="res-rule-field">
                <label className="setting-label">
                  {translations.deposittrigger}
                </label>
                <Dropdown
                  options={[
                    { label: translations.triggeralways, value: "always" },
                    { label: translations.triggerminpartysize, value: "min_party_size" },
                    { label: translations.triggerpeakhours, value: "peak_hours" },
                    { label: translations.triggervipareas, value: "vip_areas" },
                  ]}
                  selectedValue={branchSetting.reservationSettings?.depositTrigger || "min_party_size"}
                  onValueChange={(val) => setBranchSetting((prev) => ({
                    ...prev,
                    reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), depositTrigger: val },
                  }))}
                  labelKey="label"
                  valueKey="value"
                  placeholder={translations.selectdeposittrigger}
                  showSearch={false}
                  disabled={switchesDisabled || saving || !canEdit("branch")}
                />
              </div>

              <div className="res-rule-field">
                <label className="setting-label">
                  {translations.depositmode}
                </label>
                <Dropdown
                  options={[
                    { label: translations.depositflatperbooking, value: "flat_per_booking" },
                    { label: translations.depositperguest, value: "per_guest" },
                  ]}
                  selectedValue={branchSetting.reservationSettings?.depositMode || "flat_per_booking"}
                  onValueChange={(val) => setBranchSetting((prev) => ({
                    ...prev,
                    reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), depositMode: val },
                  }))}
                  labelKey="label"
                  valueKey="value"
                  placeholder={translations.selectdepositmode}
                  showSearch={false}
                  disabled={switchesDisabled || saving || !canEdit("branch")}
                />
              </div>

              {branchSetting.reservationSettings?.depositTrigger === "min_party_size" && (
                <div className="res-rule-field">
                  <label className="setting-label">
                    {translations.minpartysizefordeposit}
                  </label>
                  <input
                    type="number"
                    min={DEPOSIT_NUMERIC_FIELDS.minPartySizeForDeposit.min}
                    max={DEPOSIT_NUMERIC_FIELDS.minPartySizeForDeposit.max}
                    placeholder={translations.minpartysizeplaceholder}
                    className="res-rule-input"
                    value={branchSetting.reservationSettings?.minPartySizeForDeposit ?? DEFAULT_RESERVATION_SETTINGS.minPartySizeForDeposit}
                    onChange={handleReservationNumberChange("minPartySizeForDeposit")}
                    onBlur={handleReservationNumberBlur(DEPOSIT_NUMERIC_FIELDS.minPartySizeForDeposit)}
                    disabled={switchesDisabled || saving || !canEdit("branch")}
                  />
                </div>
              )}

              {branchSetting.reservationSettings?.depositTrigger === "peak_hours" && (
                <>
                  <div className="res-rule-field deposit-full-span">
                    <label className="setting-label">
                      {translations.peakdays}
                    </label>
                    <div className="deposit-days-pills">
                      {PEAK_DAY_OPTIONS.map((dayCode) => {
                        const selected = (branchSetting.reservationSettings?.peakDays || []).includes(dayCode);
                        return (
                          <button
                            key={dayCode}
                            type="button"
                            className={`day-pill-btn ${selected ? "is-selected" : ""}`}
                            onClick={() => handleTogglePeakDay(dayCode)}
                            disabled={switchesDisabled || saving || !canEdit("branch")}
                          >
                            {dayCode}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="res-rule-field">
                    <label className="setting-label">
                      {translations.peakstarttime}
                    </label>
                    <input
                      type="time"
                      className="res-rule-input"
                      value={branchSetting.reservationSettings?.peakStartTime || "18:00"}
                      onChange={(e) => setBranchSetting((prev) => ({
                        ...prev,
                        reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), peakStartTime: e.target.value },
                      }))}
                      disabled={switchesDisabled || saving || !canEdit("branch")}
                    />
                  </div>
                  <div className="res-rule-field">
                    <label className="setting-label">
                      {translations.peakendtime}
                    </label>
                    <input
                      type="time"
                      className="res-rule-input"
                      value={branchSetting.reservationSettings?.peakEndTime || "23:00"}
                      onChange={(e) => setBranchSetting((prev) => ({
                        ...prev,
                        reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), peakEndTime: e.target.value },
                      }))}
                      disabled={switchesDisabled || saving || !canEdit("branch")}
                    />
                  </div>
                </>
              )}

              {branchSetting.reservationSettings?.depositTrigger === "vip_areas" && (
                <div className="res-rule-field deposit-full-span">
                  {areaList.length > 0 ? (
                    <MultiDropdown
                      label={translations.vipdiningareas}
                      options={areaList.map((a) => ({ label: a.areaname, value: Number(a.areaid) }))}
                      selectedValue={areaList
                        .filter((a) => (branchSetting.reservationSettings?.vipAreaIds || []).includes(Number(a.areaid)))
                        .map((a) => ({ label: a.areaname, value: Number(a.areaid) }))}
                      onValueChange={handleVipAreaSelection}
                      labelKey="label"
                      valueKey="value"
                      placeholder={translations.selectvipareas}
                    />
                  ) : (
                    <>
                      <label className="setting-label">
                        {translations.vipdiningareas}
                      </label>
                      <div className="deposit-area-empty">
                        {translations.noareasconfigured}
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="res-rule-field">
                <label className="setting-label">
                  {translations.depositamount}
                </label>
                <div className="deposit-amount-wrap">
                  {branchCurrency?.currencysymbol && (
                    <span className="deposit-currency-prefix">{branchCurrency.currencysymbol}</span>
                  )}
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder={translations.depositamountplaceholder}
                    className="res-rule-input"
                    value={branchSetting.reservationSettings?.depositAmount ?? 0}
                    onChange={handleDepositAmountChange}
                    onBlur={handleDepositAmountBlur}
                    disabled={switchesDisabled || saving || !canEdit("branch")}
                  />
                </div>
              </div>

              <div className="res-rule-field">
                <label className="setting-label">
                  {translations.pendingpaymentholdmins}
                </label>
                <input
                  type="number"
                  min={DEPOSIT_NUMERIC_FIELDS.pendingPaymentHoldMinutes.min}
                  max={DEPOSIT_NUMERIC_FIELDS.pendingPaymentHoldMinutes.max}
                  placeholder={translations.pendingpaymentholdplaceholder}
                  className="res-rule-input"
                  value={branchSetting.reservationSettings?.pendingPaymentHoldMinutes ?? DEFAULT_RESERVATION_SETTINGS.pendingPaymentHoldMinutes}
                  onChange={handleReservationNumberChange("pendingPaymentHoldMinutes")}
                  onBlur={handleReservationNumberBlur(DEPOSIT_NUMERIC_FIELDS.pendingPaymentHoldMinutes)}
                  disabled={switchesDisabled || saving || !canEdit("branch")}
                />
              </div>

              <div className="res-rule-field">
                <label className="setting-label">
                  {translations.freecancellationhoursbefore}
                </label>
                <input
                  type="number"
                  min={DEPOSIT_NUMERIC_FIELDS.freeCancellationHoursBefore.min}
                  max={DEPOSIT_NUMERIC_FIELDS.freeCancellationHoursBefore.max}
                  placeholder={translations.freecancelplaceholder}
                  className="res-rule-input"
                  value={branchSetting.reservationSettings?.freeCancellationHoursBefore ?? DEFAULT_RESERVATION_SETTINGS.freeCancellationHoursBefore}
                  onChange={handleReservationNumberChange("freeCancellationHoursBefore")}
                  onBlur={handleReservationNumberBlur(DEPOSIT_NUMERIC_FIELDS.freeCancellationHoursBefore)}
                  disabled={switchesDisabled || saving || !canEdit("branch")}
                />
              </div>

              <div className="res-rule-field">
                <label className="setting-label">
                  {translations.partialrefundhoursbefore}
                </label>
                <input
                  type="number"
                  min={DEPOSIT_NUMERIC_FIELDS.partialRefundHoursBefore.min}
                  max={DEPOSIT_NUMERIC_FIELDS.partialRefundHoursBefore.max}
                  placeholder={translations.partialcutoffplaceholder}
                  className="res-rule-input"
                  value={branchSetting.reservationSettings?.partialRefundHoursBefore ?? DEFAULT_RESERVATION_SETTINGS.partialRefundHoursBefore}
                  onChange={handleReservationNumberChange("partialRefundHoursBefore")}
                  onBlur={handleReservationNumberBlur(DEPOSIT_NUMERIC_FIELDS.partialRefundHoursBefore)}
                  disabled={switchesDisabled || saving || !canEdit("branch")}
                />
              </div>

              <div className="res-rule-field">
                <label className="setting-label">
                  {translations.partialrefundpercent}
                </label>
                <input
                  type="number"
                  min={DEPOSIT_NUMERIC_FIELDS.partialRefundPercent.min}
                  max={DEPOSIT_NUMERIC_FIELDS.partialRefundPercent.max}
                  placeholder={translations.partialpercentplaceholder}
                  className="res-rule-input"
                  value={branchSetting.reservationSettings?.partialRefundPercent ?? DEFAULT_RESERVATION_SETTINGS.partialRefundPercent}
                  onChange={handleReservationNumberChange("partialRefundPercent")}
                  onBlur={handleReservationNumberBlur(DEPOSIT_NUMERIC_FIELDS.partialRefundPercent)}
                  disabled={switchesDisabled || saving || !canEdit("branch")}
                />
              </div>

              <div className="res-rule-field">
                <label className="setting-label">
                  {translations.ifdepositexceedsbill}
                </label>
                <Dropdown
                  options={[
                    { label: translations.exceedbillnorefund, value: "no_refund" },
                    { label: translations.exceedbillrefunddiff, value: "refund_difference" },
                  ]}
                  selectedValue={branchSetting.reservationSettings?.ifDepositExceedsBill || "no_refund"}
                  onValueChange={(val) => setBranchSetting((prev) => ({
                    ...prev,
                    reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), ifDepositExceedsBill: val },
                  }))}
                  labelKey="label"
                  valueKey="value"
                  placeholder={translations.selectexceedbillpolicy}
                  showSearch={false}
                  disabled={switchesDisabled || saving || !canEdit("branch")}
                />
              </div>

              <div className="setting-item compact">
                <span className="setting-label">
                  {translations.vipmembershipwaivesdeposit}
                </span>
                <CustomSwitch
                  checked={Boolean(branchSetting.reservationSettings?.vipMembershipWaivesDeposit)}
                  onChange={(e) => setBranchSetting((prev) => ({
                    ...prev,
                    reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), vipMembershipWaivesDeposit: e.target.checked },
                  }))}
                  disabled={switchesDisabled || saving || !canEdit("branch")}
                />
              </div>

              <div className="setting-item compact">
                <span className="setting-label">
                  {translations.forfeitonnoshow}
                </span>
                <CustomSwitch
                  checked={branchSetting.reservationSettings?.forfeitOnNoShow ?? true}
                  onChange={(e) => setBranchSetting((prev) => ({
                    ...prev,
                    reservationSettings: { ...(prev.reservationSettings || DEFAULT_RESERVATION_SETTINGS), forfeitOnNoShow: e.target.checked },
                  }))}
                  disabled={switchesDisabled || saving || !canEdit("branch")}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default BranchReservationSettingsPanel;
