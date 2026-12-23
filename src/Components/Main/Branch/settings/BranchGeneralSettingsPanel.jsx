import CustomSwitch from "../../../../Pages/Custom/CustomSwitch";
import { PremiumBadge } from "../../../../Hooks/useSubscriptionModules";
import Dropdown from "../../../Dropdown/Dropdown";
import MultiDropdown from "../../../Dropdown/MultiDropdown";
import { formatCurrencyFromDetails } from "../../../../utils/FormatCurrency";
import { computeEan13CheckDigit, normalizeScaleBarcodeConfig, parseScaleBarcode } from "../../../../utils/scaleBarcodeParser";
import { getTaxDisplayValue } from "./branchSettingsUtils";

const BranchGeneralSettingsPanel = ({
  translations,
  branchSetting,
  setBranchSetting,
  generalSwitches,
  hasTableReservationAccess,
  switchesDisabled,
  saving,
  canEdit,
  handleToggle,
  taxList,
  taxOptions,
  handleOrderTypeToggle,
  handleOrderTypeTaxSelection,
  handleAfterHoursStatusToggle,
  handleAfterHoursTypeToggle,
  scaleTestBarcode,
  setScaleTestBarcode,
  branchCurrency,
}) => {
  const scaleCfg = normalizeScaleBarcodeConfig(branchSetting.scaleBarcodeConfig);
  const updateScaleCfg = (patch) => {
    setBranchSetting((prev) => ({
      ...prev,
      scaleBarcodeConfig: normalizeScaleBarcodeConfig({
        ...(prev.scaleBarcodeConfig || {}),
        ...patch,
      }),
    }));
  };
  const handleGenerateSampleScaleBarcode = () => {
    const firstPrefix = (scaleCfg.prefixes && scaleCfg.prefixes[0]) || "20";
    const pluSample = "142".padStart(scaleCfg.pluDigits, "0").slice(-scaleCfg.pluDigits);
    const valRaw = scaleCfg.mode === "price_embedded" ? "63000" : "00350";
    const valSample = valRaw.padStart(scaleCfg.valueDigits, "0").slice(-scaleCfg.valueDigits);
    const midCheck = scaleCfg.hasMiddleCheckDigit || (2 + scaleCfg.pluDigits + scaleCfg.valueDigits === 11) ? "0" : "";
    const base12 = `${firstPrefix}${pluSample}${midCheck}${valSample}`.slice(0, 12).padEnd(12, "0");
    const checkDigit = computeEan13CheckDigit(base12);
    setScaleTestBarcode(checkDigit != null ? `${base12}${checkDigit}` : base12);
  };
  const parsedScaleSample = scaleTestBarcode.trim()
    ? parseScaleBarcode(scaleTestBarcode, scaleCfg, { ignoreEnabled: true })
    : null;
  const totalLayoutDigits =
    2 + scaleCfg.pluDigits + (scaleCfg.hasMiddleCheckDigit ? 1 : 0) + scaleCfg.valueDigits + 1;
  const hasInvalidDigitLayout = totalLayoutDigits > 13;
  const scaleReasonMessages = {
    not_13_digits: translations.scaleerrornot13digits,
    invalid_ean13_check_digit: translations.scaleerrorinvalidcheckdigit,
    prefix_mismatch: translations.scaleerrorprefixmismatch,
    invalid_digit_layout: translations.scaleerrorinvaliddigitlayout,
    zero_or_invalid_value: translations.scaleerrorzerovalue,
    scale_config_disabled: translations.scaleerrordisabled,
  };

  const enabledBranchTypes = (branchSetting.ordertypes || []).filter((ot) => ot.isEnabled);
  const selectedAfterHoursTypes = branchSetting.afterHoursOrdering?.allowedOrderTypes || [];

  return (
    <>
      <div className="branchsettings-list">
        {generalSwitches.map(({ field, label }) => {
          const isTableResDisabled = field === "tablereservation" && !hasTableReservationAccess;
          return (
            <div key={field} className="setting-item compact">
              <div className="setting-item-label-wrap">
                <span className="setting-label">{label}</span>
                {isTableResDisabled && (
                  <PremiumBadge title={translations.premiumfeature} />
                )}
              </div>
              <CustomSwitch
                checked={isTableResDisabled ? false : branchSetting[field]}
                onChange={handleToggle(field)}
                disabled={switchesDisabled || saving || isTableResDisabled || !canEdit("branch")}
              />
            </div>
          );
        })}
      </div>

      {/* Order Types Section */}
      <div className="setting-section-card">
        <h4>{translations.ordertypessettings}</h4>
        <div className="grid-2-col gap-18 align-start">
          {(branchSetting.ordertypes || []).map((ot) => {
            const otSelectedTaxes = (ot.taxes || []).map((tax) => {
              const fullTax = taxList.find((t) => t.taxid === tax.taxid);
              if (fullTax) {
                const taxValue = getTaxDisplayValue(fullTax);
                const computationLabel = fullTax.taxcomputation ? ` (${translations[fullTax.taxcomputation] || fullTax.taxcomputation})` : "";
                return { label: `${tax.taxname} (${taxValue})${computationLabel}`, value: tax.taxid };
              }
              return { label: tax.taxname, value: tax.taxid };
            });

            const labelText = translations.ordertypecustomtaxes?.replace("{orderType}", ot.ordertypename) || "";
            const placeholderText = translations.selectordertypespecifictaxes?.replace("{orderType}", ot.ordertypename) || "";

            return (
              <div key={ot.ordertypename} className={`ordertype-item-card ${ot.isEnabled ? "is-enabled" : ""}`}>
                <div className={`ordertype-header ${ot.isEnabled ? "is-enabled" : ""}`}>
                  <span className="setting-label">{ot.ordertypename}</span>
                  <CustomSwitch
                    checked={ot.isEnabled}
                    onChange={(e) => handleOrderTypeToggle(ot.ordertypeid, e.target.checked)}
                    disabled={switchesDisabled || saving || !canEdit("branch")}
                  />
                </div>
                {ot.isEnabled && (
                  <div className="ordertype-taxes">
                    <MultiDropdown
                      label={labelText}
                      options={taxOptions}
                      selectedValue={otSelectedTaxes}
                      onValueChange={(val) => handleOrderTypeTaxSelection(ot.ordertypeid, val)}
                      labelKey="label"
                      valueKey="value"
                      placeholder={placeholderText}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* After-Hours Ordering Settings Section */}
      <div className="setting-section-card">
        <div className={`section-header-flex ${branchSetting.afterHoursOrdering?.status ? "" : "no-border"}`}>
          <div>
            <h4>{translations.afterhoursorderingsettings}</h4>
            <span className="section-desc">
              {translations.afterhoursorderingdesc}
            </span>
          </div>
          <CustomSwitch
            checked={branchSetting.afterHoursOrdering?.status || false}
            onChange={(e) => handleAfterHoursStatusToggle(e.target.checked)}
            disabled={switchesDisabled || saving || !canEdit("branch")}
          />
        </div>

        {branchSetting.afterHoursOrdering?.status && (
          <div className="afterhours-body margin-top-15">
            <div className="afterhours-subgroup">
              {enabledBranchTypes.length === 0 ? (
                <div className="afterhours-empty-warning">
                  ⚠️ {translations.noenabledordertypesforafterhours}
                </div>
              ) : (
                <div className="afterhours-ordertypes-grid">
                  {enabledBranchTypes.map((ot) => {
                    const isSelected = selectedAfterHoursTypes.includes(ot.ordertypename);
                    return (
                      <div
                        key={ot.ordertypename}
                        className={`afterhours-type-card ${isSelected ? "is-selected" : ""}`}
                        onClick={() => canEdit("branch") && !saving && handleAfterHoursTypeToggle(ot.ordertypename)}
                      >
                        <div className="afterhours-type-checkbox">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            disabled={switchesDisabled || saving || !canEdit("branch")}
                          />
                        </div>
                        <div className="afterhours-type-info">
                          <span className="type-name">{ot.ordertypename}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Weighing Scale Barcode Settings Section */}
      <div className="setting-section-card margin-top-15">
        <div className={`section-header-flex ${scaleCfg.enabled ? "" : "no-border"}`}>
          <div>
            <h4>{translations.scalebarcodesettings}</h4>
            <span className="section-desc">{translations.scalebarcodesettingsdesc}</span>
          </div>
          <CustomSwitch
            checked={scaleCfg.enabled}
            onChange={(e) => updateScaleCfg({ enabled: e.target.checked })}
            disabled={switchesDisabled || saving || !canEdit("branch")}
          />
        </div>

        {scaleCfg.enabled && (
          <div className="scale-settings-body margin-top-15">
            <div className="grid-2-col gap-18">
              <div className="scale-dropdown-wrap">
                <Dropdown
                  label={translations.scalebarcodemode}
                  options={[
                    { label: translations.scaleweightembedded, value: "weight_embedded" },
                    { label: translations.scalepriceembedded, value: "price_embedded" },
                  ]}
                  selectedValue={scaleCfg.mode}
                  onValueChange={(val) =>
                    updateScaleCfg({
                      mode: val,
                      valueDecimals: val === "price_embedded" ? 2 : 3,
                    })
                  }
                  labelKey="label"
                  valueKey="value"
                  showSearch={false}
                />
              </div>

              <div className="res-rule-field">
                <label className="setting-label">{translations.scaleprefixes}</label>
                <input
                  type="text"
                  className="res-rule-input"
                  value={(scaleCfg.prefixes || []).join(", ")}
                  onChange={(e) => {
                    const list = e.target.value
                      .split(",")
                      .map((p) => p.trim())
                      .filter((p) => /^\d{2}$/.test(p));
                    if (list.length > 0) updateScaleCfg({ prefixes: list });
                  }}
                  disabled={switchesDisabled || saving || !canEdit("branch")}
                />
              </div>

              <div className="res-rule-field">
                <label className="setting-label">{translations.scalepludigits}</label>
                <input
                  type="number"
                  min={3}
                  max={6}
                  className="res-rule-input"
                  value={scaleCfg.pluDigits}
                  onChange={(e) => updateScaleCfg({ pluDigits: Number(e.target.value) })}
                  disabled={switchesDisabled || saving || !canEdit("branch")}
                />
              </div>

              <div className="res-rule-field">
                <label className="setting-label">{translations.scalevaluedigits}</label>
                <input
                  type="number"
                  min={4}
                  max={6}
                  className="res-rule-input"
                  value={scaleCfg.valueDigits}
                  onChange={(e) => updateScaleCfg({ valueDigits: Number(e.target.value) })}
                  disabled={switchesDisabled || saving || !canEdit("branch")}
                />
              </div>

              <div className="res-rule-field">
                <label className="setting-label">{translations.scalevaluedecimals}</label>
                <input
                  type="number"
                  min={0}
                  max={4}
                  className="res-rule-input"
                  value={scaleCfg.valueDecimals}
                  onChange={(e) => updateScaleCfg({ valueDecimals: Number(e.target.value) })}
                  disabled={switchesDisabled || saving || !canEdit("branch")}
                />
              </div>

              <div className="scale-switches-col">
                <div className="setting-item compact">
                  <span className="setting-label">{translations.scalehasmiddlecheckdigit}</span>
                  <CustomSwitch
                    checked={scaleCfg.hasMiddleCheckDigit}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      const nextPlu =
                        checked && scaleCfg.pluDigits + scaleCfg.valueDigits > 9
                          ? Math.max(3, 9 - scaleCfg.valueDigits)
                          : scaleCfg.pluDigits;
                      updateScaleCfg({ hasMiddleCheckDigit: checked, pluDigits: nextPlu });
                    }}
                    disabled={switchesDisabled || saving || !canEdit("branch")}
                  />
                </div>
                {scaleCfg.mode === "price_embedded" && (
                  <div className="setting-item compact">
                    <span className="setting-label">{translations.scaleuseexactembeddedprice}</span>
                    <CustomSwitch
                      checked={scaleCfg.useExactEmbeddedPrice}
                      onChange={(e) => updateScaleCfg({ useExactEmbeddedPrice: e.target.checked })}
                      disabled={switchesDisabled || saving || !canEdit("branch")}
                    />
                  </div>
                )}
              </div>
            </div>

            {hasInvalidDigitLayout && (
              <div className="scale-test-result is-invalid margin-top-12">
                <span>{translations.scaleerrorinvaliddigitlayout}</span>
              </div>
            )}

            <div className="scale-test-decoder-box margin-top-15">
              <div className="scale-test-decoder-head">
                <span>{translations.testscannerdecoder}</span>
                <button
                  type="button"
                  className="scale-sample-btn"
                  onClick={handleGenerateSampleScaleBarcode}
                >
                  {translations.generatesamplebarcode}
                </button>
              </div>
              <input
                type="text"
                data-barcode-scan-ignore="true"
                className="scale-test-input"
                placeholder={translations.testscannerdecoderplaceholder}
                value={scaleTestBarcode}
                onChange={(e) => setScaleTestBarcode(e.target.value.trimStart())}
              />
              {parsedScaleSample && (
                <div className={`scale-test-result ${parsedScaleSample.isScaleBarcode ? "is-valid" : "is-invalid"}`}>
                  {parsedScaleSample.isScaleBarcode ? (
                    <>
                      <span>{translations.scaleprefix}: <strong>{parsedScaleSample.prefix}</strong></span>
                      <span>{translations.scaleplucode}: <strong>{parsedScaleSample.pluCode}</strong></span>
                      <span>
                        {parsedScaleSample.mode === "price_embedded" ? translations.price : translations.netweight}:{" "}
                        <strong>
                          {parsedScaleSample.mode === "price_embedded"
                            ? formatCurrencyFromDetails(parsedScaleSample.parsedPrice, branchCurrency)
                            : parsedScaleSample.parsedWeight}
                        </strong>
                      </span>
                    </>
                  ) : (
                    <span>
                      {scaleReasonMessages[parsedScaleSample.reason] ||
                        parsedScaleSample.reason}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default BranchGeneralSettingsPanel;
