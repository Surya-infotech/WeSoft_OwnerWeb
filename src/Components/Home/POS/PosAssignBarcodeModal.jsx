import { useEffect, useMemo, useState } from "react";
import CloseIcon from "@mui/icons-material/Close";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import CircularProgress from "@mui/material/CircularProgress";
import Dropdown from "../../Dropdown/Dropdown";
import { useLanguage } from "../../../Context/useLanguage";
import { normalizeBarcodeCode } from "../../../utils/barcodeUtils";

/**
 * Quick-assigns an unmapped scanned barcode to an active catalog item directly from POS.
 */
const PosAssignBarcodeModal = ({
  open,
  initialCode = "",
  ownerId,
  token,
  backendUrl,
  onClose,
  onAssigned,
}) => {
  const { translations } = useLanguage();
  const [loadingItems, setLoadingItems] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [items, setItems] = useState([]);
  const [selectedItemMongoId, setSelectedItemMongoId] = useState("");
  const [assignMode, setAssignMode] = useState("primary"); // primary | secondary
  const [barcodeValue, setBarcodeValue] = useState(initialCode);
  const [packLabel, setPackLabel] = useState("");
  const [packQty, setPackQty] = useState(1);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    setBarcodeValue(normalizeBarcodeCode(initialCode));
    setAssignMode("primary");
    setPackLabel("");
    setPackQty(1);
    setErrorMsg("");
    setSelectedItemMongoId("");
  }, [open, initialCode]);

  useEffect(() => {
    if (!open || !ownerId || !token || !backendUrl) return;
    let cancelled = false;

    const loadOwnerItems = async () => {
      setLoadingItems(true);
      setErrorMsg("");
      try {
        const res = await fetch(`${backendUrl}/Owner/Menu/GetItem_statustrue/${ownerId}`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "x-user": "admin",
          },
        });
        const data = await res.json().catch(() => []);
        if (!cancelled) {
          if (res.ok && Array.isArray(data)) {
            setItems(data);
          } else {
            setErrorMsg(data?.message || translations.servererror);
          }
        }
      } catch {
        if (!cancelled) {
          setErrorMsg(translations.servererror);
        }
      } finally {
        if (!cancelled) {
          setLoadingItems(false);
        }
      }
    };

    loadOwnerItems();
    return () => {
      cancelled = true;
    };
  }, [open, ownerId, token, backendUrl, translations.servererror]);

  const itemOptions = useMemo(() => {
    return (items || []).map((it) => {
      const codeHint = it.barcode
        ? ` [${it.barcode}]`
        : it.sku
          ? ` [${it.sku}]`
          : "";
      return {
        value: String(it._id),
        label: `${it.itemname}${codeHint}`,
      };
    });
  }, [items]);

  const selectedFullItem = useMemo(
    () => (items || []).find((it) => String(it._id) === String(selectedItemMongoId)) || null,
    [items, selectedItemMongoId]
  );

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanCode = normalizeBarcodeCode(barcodeValue);
    if (!selectedFullItem) {
      setErrorMsg(translations.selectitemtoassign);
      return;
    }
    if (!cleanCode) {
      setErrorMsg(translations.barcoderequired);
      return;
    }

    setSubmitting(true);
    setErrorMsg("");

    try {
      const existingSecondary = Array.isArray(selectedFullItem.secondaryBarcodes)
        ? selectedFullItem.secondaryBarcodes.map((s) => ({
          code: normalizeBarcodeCode(s?.code),
          label: normalizeBarcodeCode(s?.label),
          packQty: Math.max(1, Number(s?.packQty) || 1),
        })).filter((s) => Boolean(s.code))
        : [];

      const nextPrimaryBarcode =
        assignMode === "primary"
          ? cleanCode
          : normalizeBarcodeCode(selectedFullItem.barcode);

      const safePackQty = Math.max(1, parseInt(packQty, 10) || 1);
      const nextSecondaryBarcodes =
        assignMode === "secondary"
          ? [
            ...existingSecondary.filter((s) => s.code !== cleanCode),
            {
              code: cleanCode,
              label: normalizeBarcodeCode(packLabel),
              packQty: safePackQty,
            },
          ]
          : existingSecondary;

      const formData = new FormData();
      formData.append("menuid", selectedFullItem.menuid);
      formData.append("itemcategoryid", selectedFullItem.itemcategoryid);
      formData.append("itemname", selectedFullItem.itemname);
      formData.append("description", selectedFullItem.description || "-");
      formData.append("preparationtime", selectedFullItem.preparationtime || 1);
      formData.append("itemtype", selectedFullItem.itemtype || "Veg");
      formData.append("status", selectedFullItem.status !== false);
      formData.append("sku", normalizeBarcodeCode(selectedFullItem.sku));
      formData.append("barcode", nextPrimaryBarcode);
      formData.append("secondaryBarcodes", JSON.stringify(nextSecondaryBarcodes));
      (selectedFullItem.addons || []).forEach((addon) => {
        if (addon?.addonid != null) {
          formData.append("addonids[]", addon.addonid);
        }
      });

      const res = await fetch(`${backendUrl}/Owner/Menu/UpdateItem/${ownerId}/${selectedFullItem._id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "x-user": "admin",
        },
        body: formData,
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(result?.message || translations.servererror);
        setSubmitting(false);
        return;
      }

      onAssigned?.({
        updatedItem: result?.updatedItem || {
          ...selectedFullItem,
          barcode: nextPrimaryBarcode,
          secondaryBarcodes: nextSecondaryBarcodes,
        },
        code: cleanCode,
        mode: assignMode,
        packQty: assignMode === "secondary" ? safePackQty : 1,
        label: assignMode === "secondary" ? normalizeBarcodeCode(packLabel) : "",
      });
      onClose?.();
    } catch {
      setErrorMsg(translations.servererror);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="pos-coupon-modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="pos-coupon-modal pos-assign-barcode-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pos-assign-barcode-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pos-coupon-modal-head">
          <div className="pos-coupon-modal-title-wrap">
            <span className="pos-coupon-modal-icon">
              <QrCode2Icon fontSize="small" />
            </span>
            <div>
              <h3 id="pos-assign-barcode-title" className="pos-coupon-modal-title">
                {translations.assigntoexistingitem}
              </h3>
              <p className="pos-coupon-modal-subtitle">
                {translations.barcodecode}: <strong>{barcodeValue}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            className="pos-coupon-modal-close"
            aria-label={translations.close}
            onClick={onClose}
          >
            <CloseIcon fontSize="small" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="pos-assign-barcode-form" data-barcode-scan-ignore="true">
          <div className="pos-assign-barcode-field">
            <label>{translations.barcodecode}</label>
            <input
              type="text"
              value={barcodeValue}
              onChange={(e) => setBarcodeValue(e.target.value)}
              placeholder={translations.barcodeplaceholder}
              required
            />
          </div>

          <div className="pos-assign-barcode-field">
            {loadingItems ? (
              <div className="pos-assign-loading">
                <CircularProgress size={18} />
                <span>{translations.loading}</span>
              </div>
            ) : (
              <Dropdown
                label={translations.Item}
                options={itemOptions}
                selectedValue={selectedItemMongoId}
                onValueChange={setSelectedItemMongoId}
                labelKey="label"
                valueKey="value"
                placeholder={translations.selectitemtoassign}
                showSearch={true}
              />
            )}
          </div>

          <div className="pos-assign-barcode-field">
            <label>{translations.assignbarcodetype}</label>
            <div className="pos-assign-mode-pills">
              <button
                type="button"
                className={`pos-assign-mode-btn ${assignMode === "primary" ? "is-active" : ""}`}
                onClick={() => setAssignMode("primary")}
              >
                {translations.primarybarcode}
              </button>
              <button
                type="button"
                className={`pos-assign-mode-btn ${assignMode === "secondary" ? "is-active" : ""}`}
                onClick={() => setAssignMode("secondary")}
              >
                {translations.multipackbarcodes}
              </button>
            </div>
          </div>

          {assignMode === "secondary" && (
            <div className="pos-assign-secondary-grid">
              <div className="pos-assign-barcode-field">
                <label>{translations.packlabel}</label>
                <input
                  type="text"
                  value={packLabel}
                  onChange={(e) => setPackLabel(e.target.value)}
                  placeholder={translations.packlabelplaceholder}
                />
              </div>
              <div className="pos-assign-barcode-field">
                <label>{translations.packqty}</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={packQty}
                  onChange={(e) => setPackQty(e.target.value)}
                />
              </div>
            </div>
          )}

          {errorMsg ? <p className="pos-coupon-modal-error">{errorMsg}</p> : null}

          <div className="pos-addon-modal-actions">
            <button
              type="button"
              className="pos-item-action-btn pos-item-action-btn-secondary"
              onClick={onClose}
            >
              {translations.cancel}
            </button>
            <button
              type="submit"
              className="pos-item-action-btn pos-item-action-btn-primary"
              disabled={submitting || loadingItems}
            >
              {submitting ? "..." : translations.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PosAssignBarcodeModal;
