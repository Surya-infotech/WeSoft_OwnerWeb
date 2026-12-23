import { useRef } from "react";
import { Add, AutoFixHigh, DeleteOutline, QrCodeScanner } from "@mui/icons-material";
import { Tooltip } from "@mui/material";
import CustomSwitch from "../../../Pages/Custom/CustomSwitch";
import Dropdown from "../../Dropdown/Dropdown";
import { generateInternalEan13Barcode, normalizeBarcodeCode } from "../../../utils/barcodeUtils";

/**
 * Shared SKU, Primary Barcode (Scan Here + Auto-Generate), and Alternate/Multi-Pack Barcodes section.
 * Matches OwnerWeb form-row and inline table repeater styling (AddIngredient / AddRecipe).
 */
const ItemBarcodeFields = ({
  ownerId,
  sku = "",
  barcode = "",
  secondaryBarcodes = [],
  pricingMode = "fixed",
  weightUnit = "kg",
  scalePluCode = "",
  allowManualWeightEntry = true,
  onSkuChange,
  onBarcodeChange,
  onSecondaryBarcodesChange,
  onPricingModeChange,
  onWeightUnitChange,
  onScalePluCodeChange,
  onAllowManualWeightChange,
  translations = {},
}) => {
  const primaryBarcodeInputRef = useRef(null);

  const handleScanKeyDown = (e, onCommit) => {
    if (e.key === "Enter" || e.key === "Tab") {
      if (e.key === "Enter") {
        e.preventDefault();
      }
      if (typeof onCommit === "function") {
        onCommit(normalizeBarcodeCode(e.target.value));
      }
    }
  };

  const handleAutoGenerate = () => {
    const generated = generateInternalEan13Barcode(ownerId);
    onBarcodeChange(generated);
    primaryBarcodeInputRef.current?.focus();
  };

  const handleScanFocus = () => {
    primaryBarcodeInputRef.current?.focus();
    primaryBarcodeInputRef.current?.select?.();
  };

  const handleAddSecondary = () => {
    onSecondaryBarcodesChange([
      ...secondaryBarcodes,
      { code: "", label: "", packQty: 1 },
    ]);
  };

  const handleUpdateSecondary = (index, field, value) => {
    const updated = secondaryBarcodes.map((entry, idx) => {
      if (idx !== index) return entry;
      if (field === "packQty") {
        const parsed = parseInt(value, 10);
        return {
          ...entry,
          packQty: value === "" ? "" : Math.max(1, Number.isFinite(parsed) ? parsed : 1),
        };
      }
      return { ...entry, [field]: value };
    });
    onSecondaryBarcodesChange(updated);
  };

  const handleRemoveSecondary = (index) => {
    onSecondaryBarcodesChange(secondaryBarcodes.filter((_, idx) => idx !== index));
  };

  return (
    <>
      {typeof onPricingModeChange === "function" && (
        <div className="pricing-mode-fields">
          <div className="form-row">
            <div className="form-group">
              <label>{translations.pricingmode}</label>
              <div className="radio-group pricing-mode-radios">
                <label className="radio-label">
                  <input
                    type="radio"
                    name="pricingMode"
                    value="fixed"
                    checked={pricingMode !== "weight"}
                    onChange={() => onPricingModeChange("fixed")}
                  />
                  <span className="radio-label-text">{translations.fixedunitprice}</span>
                </label>
                <label className="radio-label">
                  <input
                    type="radio"
                    name="pricingMode"
                    value="weight"
                    checked={pricingMode === "weight"}
                    onChange={() => onPricingModeChange("weight")}
                  />
                  <span className="radio-label-text">{translations.soldbyweight}</span>
                </label>
              </div>
            </div>

            {pricingMode === "weight" && (
              <div className="form-group">
                <label>{translations.allowmanualweightentry}</label>
                <div className="scale-manual-switch-wrap">
                  <CustomSwitch
                    checked={allowManualWeightEntry !== false}
                    onChange={(e) => onAllowManualWeightChange?.(e.target.checked)}
                  />
                </div>
              </div>
            )}
          </div>

          {pricingMode === "weight" && (
            <div className="form-row barcode-form-row scale-weight-config-row">
              <div className="form-group barcode-form-group">
                <Dropdown
                  label={translations.weightunit}
                  options={[
                    { label: "kg", value: "kg" },
                    { label: "g", value: "g" },
                    { label: "lb", value: "lb" },
                  ]}
                  selectedValue={weightUnit || "kg"}
                  onValueChange={(val) => onWeightUnitChange?.(val)}
                  labelKey="label"
                  valueKey="value"
                  showSearch={false}
                />
              </div>
              <div className="form-group barcode-form-group">
                <label>{translations.scaleplucode}</label>
                <input
                  type="text"
                  name="scalePluCode"
                  autoComplete="off"
                  data-barcode-scan-ignore="true"
                  value={scalePluCode}
                  onChange={(e) => onScalePluCodeChange?.(e.target.value.trimStart())}
                  placeholder={translations.scaleplucodeplaceholder}
                  className="form-control"
                />
                <small className="scale-field-hint">{translations.scaleplucodehint}</small>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="form-row barcode-form-row">
        <div className="form-group barcode-form-group">
          <label>{translations.sku}</label>
          <input
            type="text"
            name="sku"
            autoComplete="off"
            value={sku}
            onChange={(e) => onSkuChange(e.target.value.trimStart())}
            onKeyDown={(e) => handleScanKeyDown(e, onSkuChange)}
            placeholder={translations.skuplaceholder}
            className="form-control"
          />
        </div>

        <div className="form-group barcode-form-group">
          <label>{translations.primarybarcode}</label>
          <div className="barcode-input-action-group">
            <input
              ref={primaryBarcodeInputRef}
              type="text"
              name="barcode"
              autoComplete="off"
              data-barcode-scan-ignore="true"
              value={barcode}
              onChange={(e) => onBarcodeChange(e.target.value.trimStart())}
              onKeyDown={(e) => handleScanKeyDown(e, onBarcodeChange)}
              placeholder={translations.barcodeplaceholder}
              className="form-control"
            />
            <Tooltip title={translations.scanherehint} arrow>
              <button
                type="button"
                className="barcode-inline-btn"
                onClick={handleScanFocus}
              >
                <QrCodeScanner fontSize="small" />
                <span>{translations.scanhere}</span>
              </button>
            </Tooltip>
            <Tooltip title={translations.autogeneratebarcodehint} arrow>
              <button
                type="button"
                className="barcode-inline-btn barcode-inline-btn--primary"
                onClick={handleAutoGenerate}
              >
                <AutoFixHigh fontSize="small" />
                <span>{translations.autogeneratecode}</span>
              </button>
            </Tooltip>
          </div>
        </div>
      </div>

      <div className="secondary-barcodes-container">
        <div className="secondary-barcodes-header-bar">
          <label className="section-label">{translations.multipackbarcodes}</label>
          <span className="section-hint">{translations.multipackbarcodeshint}</span>
        </div>

        {secondaryBarcodes.length > 0 && (
          <div className="secondary-barcodes-table">
            <div className="table-header">
              <div className="col-barcode">{translations.barcodecode}</div>
              <div className="col-label">{translations.packlabel}</div>
              <div className="col-qty">{translations.packqty}</div>
              <div className="col-action" />
            </div>

            {secondaryBarcodes.map((entry, index) => (
              <div key={index} className="table-row">
                <div className="col-barcode">
                  <input
                    type="text"
                    autoComplete="off"
                    data-barcode-scan-ignore="true"
                    value={entry.code || ""}
                    onChange={(e) => handleUpdateSecondary(index, "code", e.target.value.trimStart())}
                    onKeyDown={(e) =>
                      handleScanKeyDown(e, (val) => handleUpdateSecondary(index, "code", val))
                    }
                    placeholder={translations.barcodeplaceholder}
                    className="form-control"
                  />
                </div>
                <div className="col-label">
                  <input
                    type="text"
                    autoComplete="off"
                    value={entry.label || ""}
                    onChange={(e) => handleUpdateSecondary(index, "label", e.target.value.trimStart())}
                    placeholder={translations.packlabelplaceholder}
                    className="form-control"
                  />
                </div>
                <div className="col-qty">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={entry.packQty ?? 1}
                    onChange={(e) => handleUpdateSecondary(index, "packQty", e.target.value)}
                    placeholder="1"
                    className="form-control"
                  />
                </div>
                <div className="col-action">
                  <Tooltip title={translations.delete} arrow>
                    <button
                      type="button"
                      className="delete-row-btn"
                      onClick={() => handleRemoveSecondary(index)}
                      aria-label={translations.delete}
                    >
                      <DeleteOutline fontSize="small" />
                    </button>
                  </Tooltip>
                </div>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          className="add-barcode-inline-btn"
          onClick={handleAddSecondary}
        >
          <Add fontSize="small" />
          <span>{translations.addalternatebarcode}</span>
        </button>
      </div>
    </>
  );
};

export default ItemBarcodeFields;
