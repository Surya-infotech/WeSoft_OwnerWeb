import { useMemo, useRef } from "react";
import { Add, AutoFixHigh, DeleteOutline, QrCodeScanner } from "@mui/icons-material";
import { Tooltip } from "@mui/material";
import Dropdown from "../../Dropdown/Dropdown";
import { generateInternalEan13Barcode, normalizeBarcodeCode } from "../../../utils/barcodeUtils";

/**
 * Shared Ingredient Primary Barcode ("Generate from Code" / EAN-13 fallback)
 * and Pack / Case Barcodes repeater table used in AddIngredient and EditIngredient.
 */
const IngredientBarcodeFields = ({
  ownerId,
  ingredientCode = "",
  baseUnit = "",
  conversions = [],
  barcode = "",
  barcodes = [],
  onBarcodeChange,
  onBarcodesChange,
  translations = {},
}) => {
  const primaryInputRef = useRef(null);

  const unitOptions = useMemo(() => {
    const map = new Map();
    if (baseUnit) {
      map.set(baseUnit, {
        label: baseUnit,
        value: baseUnit,
        factor: 1,
      });
    }
    for (const conv of conversions || []) {
      const sym = normalizeBarcodeCode(conv?.unitsymbol);
      const factorNum = Number(conv?.conversionfactor);
      if (sym) {
        map.set(sym, {
          label: conv?.unitname ? `${conv.unitname} (${sym})` : sym,
          value: sym,
          factor: Number.isFinite(factorNum) && factorNum > 0 ? factorNum : 1,
        });
      }
    }
    return Array.from(map.values());
  }, [baseUnit, conversions]);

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

  const handleGenerateFromCode = () => {
    const cleanCode = normalizeBarcodeCode(ingredientCode);
    const nextCode = cleanCode || generateInternalEan13Barcode(ownerId);
    onBarcodeChange?.(nextCode);
    primaryInputRef.current?.focus();
  };

  const handleScanFocus = () => {
    primaryInputRef.current?.focus();
    primaryInputRef.current?.select?.();
  };

  const handleAddPackBarcode = () => {
    const firstOpt = unitOptions[0];
    onBarcodesChange?.([
      ...(barcodes || []),
      {
        code: "",
        label: "",
        unitSymbol: firstOpt?.value || baseUnit || "",
        conversionFactor: firstOpt?.factor || 1,
      },
    ]);
  };

  const handleUpdatePackBarcode = (index, field, value) => {
    const updated = (barcodes || []).map((entry, idx) => {
      if (idx !== index) return entry;
      if (field === "unitSymbol") {
        const matchedOpt = unitOptions.find((u) => u.value === value);
        return {
          ...entry,
          unitSymbol: value,
          conversionFactor: matchedOpt?.factor || entry.conversionFactor || 1,
        };
      }
      if (field === "conversionFactor") {
        return { ...entry, conversionFactor: value };
      }
      return { ...entry, [field]: value };
    });
    onBarcodesChange?.(updated);
  };

  const handleRemovePackBarcode = (index) => {
    onBarcodesChange?.((barcodes || []).filter((_, idx) => idx !== index));
  };

  return (
    <div className="ingredient-barcode-section">
      <div className="form-row ingredient-barcode-row">
        <div className="form-group full-width">
          <label>{translations.primarybarcode}</label>
          <div className="barcode-input-action-group">
            <input
              ref={primaryInputRef}
              type="text"
              name="barcode"
              autoComplete="off"
              data-barcode-scan-ignore="true"
              value={barcode}
              onChange={(e) => onBarcodeChange?.(e.target.value.trimStart())}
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
            <Tooltip title={translations.generatefromingredientcodehint} arrow>
              <button
                type="button"
                className="barcode-inline-btn barcode-inline-btn--primary"
                onClick={handleGenerateFromCode}
              >
                <AutoFixHigh fontSize="small" />
                <span>{translations.generatefromingredientcode}</span>
              </button>
            </Tooltip>
          </div>
        </div>
      </div>

      <div className="conversions-items-container ingredient-pack-barcodes-container">
        <div className="conversions-items-header-bar ingredient-pack-header-bar">
          <label className="section-label">{translations.packcasebarcodes}</label>
          <span className="section-hint">{translations.packcasebarcodeshint}</span>
        </div>

        {barcodes && barcodes.length > 0 && (
          <div className="conversions-items-table ingredient-pack-barcodes-table">
            <div className="table-header">
              <div className="col-barcode">{translations.barcodecode}</div>
              <div className="col-label">{translations.packlabel}</div>
              <div className="col-pack-unit">{translations.packunit}</div>
              <div className="col-factor">{translations.baseqtyfactor}</div>
              <div className="col-action" />
            </div>

            {barcodes.map((entry, idx) => (
              <div key={idx} className="table-row">
                <div className="col-barcode">
                  <input
                    type="text"
                    autoComplete="off"
                    data-barcode-scan-ignore="true"
                    value={entry.code || ""}
                    onChange={(e) => handleUpdatePackBarcode(idx, "code", e.target.value.trimStart())}
                    onKeyDown={(e) =>
                      handleScanKeyDown(e, (val) => handleUpdatePackBarcode(idx, "code", val))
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
                    onChange={(e) => handleUpdatePackBarcode(idx, "label", e.target.value.trimStart())}
                    placeholder={translations.packcaseplaceholder}
                    className="form-control"
                  />
                </div>
                <div className="col-pack-unit">
                  <Dropdown
                    options={unitOptions}
                    selectedValue={entry.unitSymbol || ""}
                    onValueChange={(val) => handleUpdatePackBarcode(idx, "unitSymbol", val)}
                    labelKey="label"
                    valueKey="value"
                    placeholder={translations.selectunit || translations.unit}
                  />
                </div>
                <div className="col-factor">
                  <input
                    type="number"
                    min="0.0001"
                    step="any"
                    value={entry.conversionFactor ?? 1}
                    onChange={(e) => handleUpdatePackBarcode(idx, "conversionFactor", e.target.value)}
                    placeholder="1"
                    className="form-control"
                  />
                </div>
                <div className="col-action">
                  <Tooltip title={translations.delete} arrow>
                    <button
                      type="button"
                      className="delete-row-btn"
                      onClick={() => handleRemovePackBarcode(idx)}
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
          className="add-conversion-inline-btn"
          onClick={handleAddPackBarcode}
        >
          <Add fontSize="small" /> {translations.addalternatebarcode}
        </button>
      </div>
    </div>
  );
};

export default IngredientBarcodeFields;
