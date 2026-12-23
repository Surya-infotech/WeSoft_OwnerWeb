import { useEffect, useState } from "react";
import ScaleOutlinedIcon from "@mui/icons-material/ScaleOutlined";
import { formatScaleWeightValue } from "../../../utils/scaleBarcodeParser";
import "../../../Scss/Pages/Custom/deletemodal.scss";

const QUICK_PRESETS_KG_LB = [0.25, 0.5, 1.0, 2.0];
const QUICK_PRESETS_GRAM = [100, 250, 500, 1000];

const PosWeightModal = ({
  open,
  item,
  unitPrice = 0,
  initialWeight = "",
  editLineKey = null,
  formatPrice,
  translations = {},
  onConfirm,
  onClose,
}) => {
  const unit = ["kg", "g", "lb"].includes(item?.weightUnit) ? item.weightUnit : "kg";
  const presets = unit === "g" ? QUICK_PRESETS_GRAM : QUICK_PRESETS_KG_LB;

  const [grossWeight, setGrossWeight] = useState("");
  const [tareWeight, setTareWeight] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (open) {
      setGrossWeight(initialWeight ? String(initialWeight) : "");
      setTareWeight("");
      setErrorMsg("");
    }
  }, [open, initialWeight]);

  if (!open || !item) return null;

  const grossNum = parseFloat(grossWeight) || 0;
  const tareNum = Math.max(0, parseFloat(tareWeight) || 0);
  const netRaw = grossNum - tareNum;
  const netWeight = unit === "g"
    ? parseFloat(Math.max(0, netRaw).toFixed(2))
    : parseFloat(Math.max(0, netRaw).toFixed(3));
  const rate = Number(unitPrice) || Number(item.price) || 0;
  const estimatedTotal = netWeight * rate;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!Number.isFinite(netWeight) || netWeight <= 0) {
      setErrorMsg(translations.invalidweightwarning);
      return;
    }
    onConfirm?.(netWeight, editLineKey);
  };

  return (
    <>
      <div
        className="modal fade show delete-modal pos-weight-modal-dialog"
        tabIndex="-1"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pos-weight-modal-title"
        onClick={onClose}
      >
        <div
          className="modal-dialog modal-dialog-centered"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-content">
            <div className="modal-header">
              <div className="pos-weight-header-title-wrap">
                <span className="pos-weight-header-icon">
                  <ScaleOutlinedIcon fontSize="small" />
                </span>
                <div>
                  <h5 id="pos-weight-modal-title" className="modal-title">
                    {item.itemname}
                  </h5>
                  <span className="pos-weight-header-sub">
                    {translations.enterweightfortare} • {formatPrice ? formatPrice(rate) : rate}/{unit}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="btn-close closebtn"
                aria-label={translations.close}
                onClick={onClose}
              />
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-body pos-weight-modal-body">
                <div className="pos-weight-field-row">
                  <div className="form-group pos-weight-field">
                    <label>{translations.grossweight} ({unit})</label>
                    <input
                      type="number"
                      className={`form-control${errorMsg ? " is-invalid" : ""}`}
                      data-barcode-scan-ignore="true"
                      step={unit === "g" ? "1" : "0.001"}
                      min="0"
                      autoFocus
                      placeholder={unit === "g" ? "350" : "0.350"}
                      value={grossWeight}
                      onChange={(e) => {
                        setGrossWeight(e.target.value);
                        setErrorMsg("");
                      }}
                    />
                  </div>

                  <div className="form-group pos-weight-field">
                    <label>{translations.tareweight} ({unit})</label>
                    <input
                      type="number"
                      className="form-control"
                      data-barcode-scan-ignore="true"
                      step={unit === "g" ? "1" : "0.001"}
                      min="0"
                      placeholder="0"
                      value={tareWeight}
                      onChange={(e) => {
                        setTareWeight(e.target.value);
                        setErrorMsg("");
                      }}
                    />
                  </div>
                </div>

                <div className="pos-weight-presets">
                  {presets.map((val) => (
                    <button
                      key={val}
                      type="button"
                      className="pos-weight-preset-btn"
                      onClick={() => {
                        setGrossWeight(String(unit === "g" ? val : val.toFixed(3)));
                        setErrorMsg("");
                      }}
                    >
                      {unit === "g" ? `${val} g` : `${val.toFixed(2)} ${unit}`}
                    </button>
                  ))}
                </div>

                <div className="pos-weight-summary-box">
                  <div className="pos-weight-summary-row">
                    <span>{translations.netweight}</span>
                    <strong>{formatScaleWeightValue(netWeight, unit)}</strong>
                  </div>
                  <div className="pos-weight-summary-row pos-weight-summary-row--total">
                    <span>{translations.estimatedtotal}</span>
                    <strong>{formatPrice ? formatPrice(estimatedTotal) : estimatedTotal.toFixed(2)}</strong>
                  </div>
                </div>

                {errorMsg ? <div className="pos-weight-error">{errorMsg}</div> : null}
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={onClose}>
                  {translations.cancel}
                </button>
                <button type="submit" className="btn btn-success pos-weight-confirm-btn">
                  {editLineKey ? translations.updateweight : translations.addtocart}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      <div className="modal-backdrop fade show modal-backdrop-top" onClick={onClose} />
    </>
  );
};

export default PosWeightModal;
