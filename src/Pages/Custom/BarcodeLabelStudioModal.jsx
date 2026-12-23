import { useCallback, useEffect, useMemo, useState } from "react";
import DOMPurify from "dompurify";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import {
  Bluetooth,
  BluetoothConnected,
  ChevronLeft,
  ChevronRight,
  ContentCopy,
  DeleteOutline,
  Download,
  LocalPrintshop,
  Send,
} from "@mui/icons-material";
import { CircularProgress, IconButton, Tooltip } from "@mui/material";
import { useNavigate } from "react-router-dom";
import Dropdown from "../../Components/Dropdown/Dropdown";
import CustomSwitch from "./CustomSwitch";
import { useAuth } from "../../Middleware/Auth";
import { useLanguage } from "../../Context/useLanguage";
import { useBranchFiscal } from "../../Context/BranchFiscalContext";
import CheckToken from "../../utils/CheckToken";
import HandleUnauthorized from "../../utils/HandleUnauthorized";
import { copyTextToClipboard } from "../../utils/copyToClipboard";
import { toDatePickerFormat } from "../../utils/staffDateTimeFormat";
import {
  BARCODE_LABEL_TEMPLATES,
  buildPrepMetaLine,
  formatLabelPriceText,
  getDefaultTemplateForSource,
  getLabelTemplateById,
  renderBarcodeSvgMarkup,
} from "../../utils/barcodeLabelTemplates";
import {
  downloadZplFile,
  generateZplLabels,
  printBarcodeLabelsBrowser,
  sendZplToNetworkPrinter,
} from "../../utils/barcodeLabelDrivers";
import {
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  getPreviousBluetoothDevices,
  isBluetoothSupported,
  printBarcodeLabelsToBluetooth,
} from "../../utils/bluetoothPrinter";
import "../../Scss/Pages/Custom/barcodelabelstudio.scss";

const parseYmdToDate = (ymd) => {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(String(ymd).trim())) return null;
  const [y, m, d] = String(ymd).trim().split("-").map(Number);
  return new Date(y, m - 1, d);
};

const formatDateToYmd = (dateObj) => {
  if (!dateObj) return "";
  const d = new Date(dateObj);
  if (isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const BarcodeLabelStudioModal = ({
  open,
  onClose,
  sourceType = "menu",
  sourceItems = [],
  purchaseId = null,
  branchId: initialBranchId = "",
}) => {
  const { ownerId, logoutUser } = useAuth();
  const { translations } = useLanguage();
  const { branches, selectedBranch: contextBranch, selectedBranchData } = useBranchFiscal();
  const navigate = useNavigate();

  const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
  const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
  const token = localStorage.getItem(tokenname);

  const [branchOverride, setBranchOverride] = useState(null);
  const activeBranchId = branchOverride !== null ? branchOverride : (initialBranchId || contextBranch || "");
  const activeBranchDateFormat =
    (branches || []).find((b) => String(b.branchid) === String(activeBranchId))?.dateFormat ||
    selectedBranchData?.dateFormat ||
    "DD/MM/YYYY";
  const pickerDateFormat = toDatePickerFormat(activeBranchDateFormat);
  const [templateId, setTemplateId] = useState(getDefaultTemplateForSource(sourceType));
  const [symbology, setSymbology] = useState("AUTO");
  const [showBusinessName, setShowBusinessName] = useState(true);
  const [showItemName, setShowItemName] = useState(true);
  const [showHumanCode, setShowHumanCode] = useState(true);
  const [showPrice, setShowPrice] = useState(sourceType === "menu");
  const [showPrepMeta, setShowPrepMeta] = useState(sourceType !== "menu");

  const [batchNo, setBatchNo] = useState("");
  const [packedDate, setPackedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState("");
  const [storageNote, setStorageNote] = useState("");

  const [labelRows, setLabelRows] = useState([]);
  const [loadedSignature, setLoadedSignature] = useState("");
  const [previewIdx, setPreviewIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const [activeDriverTab, setActiveDriverTab] = useState("browser");
  const [zplIp, setZplIp] = useState(() => localStorage.getItem("savoryops_zpl_ip") || "");
  const [zplPort, setZplPort] = useState(() => localStorage.getItem("savoryops_zpl_port") || "9100");
  const [zplRelayUrl, setZplRelayUrl] = useState(
    () => localStorage.getItem("savoryops_zpl_relay") || "http://localhost:9101/print-zpl"
  );
  const [zplSending, setZplSending] = useState(false);

  const [btPrinter, setBtPrinter] = useState(null);
  const [btConnecting, setBtConnecting] = useState(false);
  const [btPrinting, setBtPrinting] = useState(false);
  const [btPaperWidth, setBtPaperWidth] = useState("58mm");
  const [btCutBetween, setBtCutBetween] = useState(true);

  const serializedSourceKey = useMemo(() => JSON.stringify(sourceItems || []), [sourceItems]);
  const openSessionSignature = open ? `${sourceType}:${purchaseId || ""}:${serializedSourceKey}` : "";

  useEffect(() => {
    if (!open) {
      setLabelRows([]);
      setLoadedSignature("");
      setBranchOverride(null);
      setErrorMsg("");
      setStatusMsg("");
      setLoading(false);
      return;
    }
    setErrorMsg("");
    setStatusMsg("");
    setPreviewIdx(0);
    setTemplateId(getDefaultTemplateForSource(sourceType));
    setShowPrice(sourceType === "menu");
    setShowPrepMeta(sourceType !== "menu");
    setShowBusinessName(true);
    setShowItemName(true);
    setShowHumanCode(true);
    setBranchOverride(null);
    setBatchNo("");
    setPackedDate(new Date().toISOString().slice(0, 10));
    setExpiryDate("");
    setStorageNote("");
    setActiveDriverTab("browser");
  }, [open, sourceType, openSessionSignature]);

  const fetchLabelData = useCallback(async (signal) => {
    if (!open) return;
    if (sourceType !== "purchase" && (!sourceItems || sourceItems.length === 0)) {
      setLabelRows([]);
      setLoadedSignature(openSessionSignature);
      return;
    }
    if (sourceType === "purchase" && !purchaseId) {
      setLabelRows([]);
      setLoadedSignature(openSessionSignature);
      return;
    }
    if (!CheckToken(token, logoutUser, navigate)) return;

    setLoading(true);
    setErrorMsg("");
    try {
      const response = await fetch(
        `${adminPanelBackendPath}/Owner/Inventory/BuildBarcodeLabels/${ownerId}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "x-user": "admin",
          },
          body: JSON.stringify({
            sourceType,
            items: sourceItems,
            purchaseId,
            branchId: activeBranchId || null,
          }),
          signal,
        }
      );
      const data = await response.json();
      if (signal?.aborted) return;
      if (HandleUnauthorized(data, logoutUser, navigate)) return;

      if (!response.ok) {
        setErrorMsg(data?.message || translations.servererror);
        setLabelRows([]);
        setLoadedSignature(openSessionSignature);
        return;
      }

      const incoming = Array.isArray(data?.labels) ? data.labels : [];
      setLabelRows((prev) => {
        if (prev.length > 0 && prev.length === incoming.length) {
          const prevMap = new Map(prev.map((p) => [`${p.sourceType}-${p._id || p.sourceId}`, p]));
          return incoming.map((row) => {
            const match = prevMap.get(`${row.sourceType}-${row._id || row.sourceId}`);
            return match
              ? {
                ...row,
                copies: match.copies,
                barcodeValue: match.barcodeValue || row.barcodeValue,
                batchNo: match.batchNo ?? row.batchNo,
                packedDate: match.packedDate ?? row.packedDate,
                expiryDate: match.expiryDate ?? row.expiryDate,
                storageNote: match.storageNote ?? row.storageNote,
              }
              : row;
          });
        }
        return incoming;
      });

      if (incoming.length > 0 && sourceType === "purchase") {
        setBatchNo((cur) => cur || incoming[0].batchNo || "");
        setPackedDate((cur) => incoming[0].packedDate || cur);
      }
      setLoadedSignature(openSessionSignature);
    } catch (err) {
      if (err?.name === "AbortError") return;
      setErrorMsg(translations.servererror);
      setLabelRows([]);
      setLoadedSignature(openSessionSignature);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [
    open,
    openSessionSignature,
    sourceType,
    serializedSourceKey,
    purchaseId,
    activeBranchId,
    ownerId,
    token,
    adminPanelBackendPath,
    logoutUser,
    navigate,
    translations.servererror,
  ]);

  useEffect(() => {
    const controller = new AbortController();
    fetchLabelData(controller.signal);
    return () => controller.abort();
  }, [fetchLabelData]);

  // Reconnect previously paired Bluetooth device lazily if Bluetooth tab is opened
  useEffect(() => {
    if (!open || activeDriverTab !== "bluetooth" || btPrinter || !isBluetoothSupported()) return;
    let active = true;
    (async () => {
      try {
        const devices = await getPreviousBluetoothDevices();
        if (active && devices.length > 0) {
          const session = await connectBluetoothPrinter(devices[0]);
          if (active) setBtPrinter(session);
        }
      } catch {
        /* wait for manual connect */
      }
    })();
    return () => {
      active = false;
    };
  }, [open, activeDriverTab, btPrinter]);

  const effectiveLabels = useMemo(() => {
    return labelRows.map((row) => ({
      ...row,
      batchNo: batchNo || row.batchNo || "",
      packedDate: packedDate || row.packedDate || "",
      expiryDate: expiryDate || row.expiryDate || "",
      storageNote: storageNote || row.storageNote || "",
    }));
  }, [labelRows, batchNo, packedDate, expiryDate, storageNote]);

  const totalLabelsCount = useMemo(
    () =>
      effectiveLabels.reduce(
        (sum, r) => sum + Math.min(500, Math.max(1, Math.round(Number(r.copies) || 1))),
        0
      ),
    [effectiveLabels]
  );

  const selectedTemplate = useMemo(() => getLabelTemplateById(templateId), [templateId]);

  const templateOptions = useMemo(
    () =>
      BARCODE_LABEL_TEMPLATES.map((t) => ({
        label: translations[t.labelKey],
        value: t.id,
      })),
    [translations]
  );

  const symbologyOptions = useMemo(
    () => [
      { label: translations.symbologyauto, value: "AUTO" },
      { label: "CODE 128", value: "CODE128" },
      { label: "EAN-13", value: "EAN13" },
    ],
    [translations]
  );

  const branchOptions = useMemo(
    () =>
      (branches || []).map((b) => ({
        label: b.branchname,
        value: String(b.branchid),
      })),
    [branches]
  );

  const labelOptions = useMemo(
    () => ({
      showBusinessName,
      showItemName,
      showHumanCode,
      showPrice,
      showPrepMeta,
      symbology,
    }),
    [showBusinessName, showItemName, showHumanCode, showPrice, showPrepMeta, symbology]
  );

  const currentPreviewLabel = effectiveLabels[previewIdx] || effectiveLabels[0] || null;

  const previewBarcode = useMemo(() => {
    if (!currentPreviewLabel) return { svgMarkup: "", formatUsed: "CODE128" };
    return renderBarcodeSvgMarkup(currentPreviewLabel.barcodeValue, symbology, {
      height: selectedTemplate.barHeightPx,
      width: selectedTemplate.moduleWidth,
      displayValue: showHumanCode,
      fontSize: selectedTemplate.humanFontPx,
    });
  }, [currentPreviewLabel, symbology, selectedTemplate, showHumanCode]);

  const zplOutput = useMemo(() => {
    if (activeDriverTab !== "zpl" || effectiveLabels.length === 0) return "";
    return generateZplLabels({
      labels: effectiveLabels,
      templateId,
      options: labelOptions,
      translations,
    });
  }, [activeDriverTab, effectiveLabels, templateId, labelOptions, translations]);

  const handleRowChange = (idx, field, val) => {
    setLabelRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (field === "copies") {
          const parsed = parseInt(val, 10);
          return {
            ...row,
            copies: val === "" ? 1 : Math.min(500, Math.max(1, Number.isFinite(parsed) ? parsed : 1)),
          };
        }
        return { ...row, [field]: val };
      })
    );
  };

  const handleRemoveRow = (idx) => {
    setLabelRows((prev) => prev.filter((_, i) => i !== idx));
    setPreviewIdx(0);
  };

  const handleBrowserPrint = () => {
    setErrorMsg("");
    setStatusMsg("");
    const res = printBarcodeLabelsBrowser({
      labels: effectiveLabels,
      templateId,
      options: labelOptions,
      translations,
    });
    if (!res.ok) {
      setErrorMsg(translations.nolabelstoprint);
    } else {
      setStatusMsg(`${translations.labelsreadytoprint} (${res.count})`);
    }
  };

  const handleCopyZpl = async () => {
    try {
      await copyTextToClipboard(zplOutput);
      setStatusMsg(translations.zplcopiedsuccess);
      setErrorMsg("");
    } catch {
      setErrorMsg(translations.clipboardcopyfailed);
    }
  };

  const handleDownloadZpl = () => {
    const filePrefix = sourceType === "purchase" && purchaseId ? `grn-${purchaseId}` : sourceType;
    downloadZplFile(zplOutput, `savoryops-${filePrefix}-labels.zpl`);
    setStatusMsg(translations.zpldownloaded);
  };

  const handleSendZplNetwork = async () => {
    if (!zplIp.trim()) {
      setErrorMsg(translations.printeriprequired);
      return;
    }
    localStorage.setItem("savoryops_zpl_ip", zplIp.trim());
    localStorage.setItem("savoryops_zpl_port", zplPort.trim() || "9100");
    localStorage.setItem("savoryops_zpl_relay", zplRelayUrl.trim());

    setZplSending(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      await sendZplToNetworkPrinter({
        ip: zplIp.trim(),
        port: Number(zplPort) || 9100,
        relayUrl: zplRelayUrl.trim(),
        zpl: zplOutput,
      });
      setStatusMsg(`${translations.zplsenttoprinter} (${zplIp.trim()}:${zplPort || 9100})`);
    } catch (err) {
      setErrorMsg(err?.message || translations.zplrelayunreachable);
    } finally {
      setZplSending(false);
    }
  };

  const handleConnectBt = async () => {
    setBtConnecting(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const session = await connectBluetoothPrinter();
      setBtPrinter(session);
      setStatusMsg(`${translations.printerconnected}: ${session.name}`);
    } catch (err) {
      setErrorMsg(err?.message || translations.bluetoothnotsupported);
    } finally {
      setBtConnecting(false);
    }
  };

  const handleDisconnectBt = () => {
    if (btPrinter?.device) {
      disconnectBluetoothPrinter(btPrinter.device);
    }
    setBtPrinter(null);
    setStatusMsg(translations.printerdisconnected);
  };

  const handlePrintBt = async () => {
    if (!btPrinter?.txCharacteristic) {
      setErrorMsg(translations.printerisnotconnected);
      return;
    }
    setBtPrinting(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await printBarcodeLabelsToBluetooth(btPrinter, effectiveLabels, {
        ...labelOptions,
        paperWidth: btPaperWidth,
        cutBetweenLabels: btCutBetween,
        translations,
      });
      if (res.ok) {
        setStatusMsg(`${translations.labelsprintedvia}: ${btPrinter.name} (${res.count})`);
      }
    } catch (err) {
      setErrorMsg(err?.message || translations.servererror);
    } finally {
      setBtPrinting(false);
    }
  };

  if (!open) return null;

  const a4PageCount =
    selectedTemplate.category === "a4"
      ? Math.max(1, Math.ceil(totalLabelsCount / (selectedTemplate.perPage || 24)))
      : 0;

  return (
    <>
      <div
        className="modal fade show barcode-label-studio-modal"
        tabIndex="-1"
        role="dialog"
        aria-modal="true"
        onClick={onClose}
      >
        <div
          className="modal-dialog modal-dialog-centered modal-xl"
          role="document"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">{translations.barcodelabelstudio}</h5>
              <button
                type="button"
                className="btn-close closebtn"
                onClick={onClose}
                aria-label={translations.close}
              />
            </div>

            <div className="modal-body">
              {errorMsg && <div className="studio-banner studio-banner--error">{errorMsg}</div>}
              {statusMsg && <div className="studio-banner studio-banner--success">{statusMsg}</div>}

              {!errorMsg && loadedSignature !== openSessionSignature ? (
                <div className="studio-loading-box">
                  <CircularProgress size={32} />
                  <span>{translations.loadinglabels}</span>
                </div>
              ) : (
                <div className="studio-grid">
                  {/* LEFT COLUMN: Configuration + Queue */}
                  <div className="studio-config-col">
                    <div className="studio-card">
                      <h6 className="studio-card-title">{translations.labeltemplateandfields}</h6>

                      <div className="studio-form-grid">
                        {sourceType !== "purchase" && branchOptions.length > 0 && (
                          <div className="form-group studio-field">
                            <Dropdown
                              label={translations.branch}
                              options={branchOptions}
                              selectedValue={activeBranchId ? String(activeBranchId) : ""}
                              onValueChange={(val) => setBranchOverride(val)}
                              labelKey="label"
                              valueKey="value"
                              placeholder={translations.selectbranch}
                            />
                          </div>
                        )}

                        <div className={`form-group studio-field ${sourceType === "purchase" || branchOptions.length === 0 ? "studio-field--full" : ""}`.trim()}>
                          <Dropdown
                            label={translations.barcodesymbology}
                            options={symbologyOptions}
                            selectedValue={symbology}
                            onValueChange={(val) => setSymbology(val)}
                            labelKey="label"
                            valueKey="value"
                            showSearch={false}
                            placeholder={translations.barcodesymbology}
                          />
                        </div>

                        <div className="form-group studio-field studio-field--full">
                          <Dropdown
                            label={translations.labeltemplate}
                            options={templateOptions}
                            selectedValue={templateId}
                            onValueChange={(val) => setTemplateId(val)}
                            labelKey="label"
                            valueKey="value"
                            placeholder={translations.labeltemplate}
                          />
                        </div>
                      </div>

                      <div className="studio-toggles-grid">
                        <div className="studio-toggle-row">
                          <span>{translations.showbusinessbranchname}</span>
                          <CustomSwitch
                            checked={showBusinessName}
                            onChange={(e) => setShowBusinessName(e.target.checked)}
                          />
                        </div>
                        <div className="studio-toggle-row">
                          <span>{translations.showitemname}</span>
                          <CustomSwitch
                            checked={showItemName}
                            onChange={(e) => setShowItemName(e.target.checked)}
                          />
                        </div>
                        <div className="studio-toggle-row">
                          <span>{translations.showhumanbarcode}</span>
                          <CustomSwitch
                            checked={showHumanCode}
                            onChange={(e) => setShowHumanCode(e.target.checked)}
                          />
                        </div>
                        <div className="studio-toggle-row">
                          <span>{translations.showpricetaxtag}</span>
                          <CustomSwitch
                            checked={showPrice}
                            onChange={(e) => setShowPrice(e.target.checked)}
                          />
                        </div>
                        <div className="studio-toggle-row">
                          <span>{translations.showfifoprepinfo}</span>
                          <CustomSwitch
                            checked={showPrepMeta}
                            onChange={(e) => setShowPrepMeta(e.target.checked)}
                          />
                        </div>
                      </div>

                      {showPrepMeta && (
                        <div className="studio-fifo-grid">
                          <div className="form-group">
                            <label>{translations.batchnumber}</label>
                            <input
                              type="text"
                              className="form-control"
                              value={batchNo}
                              onChange={(e) => setBatchNo(e.target.value)}
                              placeholder={translations.batchnumberplaceholder}
                              autoComplete="off"
                            />
                          </div>
                          <div className="form-group">
                            <label>{translations.prepdate}</label>
                            <DatePicker
                              selected={parseYmdToDate(packedDate)}
                              onChange={(d) => setPackedDate(formatDateToYmd(d))}
                              dateFormat={pickerDateFormat}
                              placeholderText={translations.selectdate}
                              className="form-control"
                              autoComplete="off"
                              popperPlacement="bottom-start"
                              popperClassName="studio-datepicker-popper"
                              portalId="react-datepicker-portal"
                            />
                          </div>
                          <div className="form-group">
                            <label>{translations.expirydate}</label>
                            <DatePicker
                              selected={parseYmdToDate(expiryDate)}
                              onChange={(d) => setExpiryDate(formatDateToYmd(d))}
                              dateFormat={pickerDateFormat}
                              placeholderText={translations.selectdate}
                              className="form-control"
                              autoComplete="off"
                              popperPlacement="bottom-start"
                              popperClassName="studio-datepicker-popper"
                              portalId="react-datepicker-portal"
                              isClearable
                            />
                          </div>
                          <div className="form-group">
                            <label>{translations.shelfbinnote}</label>
                            <input
                              type="text"
                              className="form-control"
                              value={storageNote}
                              onChange={(e) => setStorageNote(e.target.value)}
                              placeholder={translations.shelfbinplaceholder}
                              autoComplete="off"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* QUEUE LIST */}
                    <div className="studio-card">
                      <div className="studio-card-header-inline">
                        <h6 className="studio-card-title">{translations.labelitemsqueue}</h6>
                        <span className="studio-count-pill">
                          {loading && <CircularProgress size={12} color="inherit" className="studio-count-spinner" />}
                          {totalLabelsCount} {translations.labelsword}
                        </span>
                      </div>

                      {effectiveLabels.length === 0 ? (
                        <p className="studio-empty-msg">{translations.nodatafound}</p>
                      ) : (
                        <div className="studio-queue-list">
                          {effectiveLabels.map((row, idx) => (
                            <div
                              key={`${row.sourceType}-${row._id || row.sourceId}-${idx}`}
                              className={`studio-queue-item ${idx === previewIdx ? "is-active" : ""}`}
                              onClick={() => setPreviewIdx(idx)}
                            >
                              <div className="queue-item-meta">
                                <div className="queue-item-title">{row.title}</div>
                                <div className="queue-item-sub">
                                  {row.subtitle ? `${row.subtitle} · ` : ""}
                                  <code>{row.barcodeValue}</code>
                                </div>
                              </div>

                              <div
                                className="queue-item-controls"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="text"
                                  className="form-control queue-code-input"
                                  value={row.barcodeValue || ""}
                                  onChange={(e) =>
                                    handleRowChange(idx, "barcodeValue", e.target.value)
                                  }
                                  title={translations.barcodecode}
                                />
                                <div className="queue-copies-box">
                                  <label>{translations.copies}</label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={500}
                                    className="form-control queue-copies-input"
                                    value={row.copies ?? 1}
                                    onChange={(e) =>
                                      handleRowChange(idx, "copies", e.target.value)
                                    }
                                  />
                                </div>
                                {effectiveLabels.length > 1 && (
                                  <Tooltip title={translations.delete} arrow>
                                    <IconButton
                                      size="small"
                                      className="queue-remove-btn"
                                      onClick={() => handleRemoveRow(idx)}
                                    >
                                      <DeleteOutline fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* RIGHT COLUMN: Live Sticker Preview + 3 Output Drivers */}
                  <div className="studio-preview-col">
                    <div className="studio-card studio-preview-card">
                      <div className="studio-card-header-inline">
                        <h6 className="studio-card-title">{translations.stickerpreview}</h6>
                        <div className="studio-preview-meta-badges">
                          <span className="studio-dim-badge">
                            {selectedTemplate.widthMm} × {selectedTemplate.heightMm} mm
                          </span>
                          {selectedTemplate.category === "a4" && (
                            <span className="studio-dim-badge">
                              {a4PageCount} {translations.a4sheetlabel}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="studio-sticker-stage">
                        {currentPreviewLabel ? (
                          <div
                            className="studio-sticker-mockup"
                            style={{
                              aspectRatio: `${selectedTemplate.widthMm} / ${selectedTemplate.heightMm}`,
                              maxWidth:
                                selectedTemplate.widthMm >= 80
                                  ? "340px"
                                  : selectedTemplate.widthMm >= 55
                                    ? "280px"
                                    : "240px",
                            }}
                          >
                            <div className="mockup-top">
                              {showBusinessName &&
                                (currentPreviewLabel.businessName ||
                                  currentPreviewLabel.branchName) && (
                                  <div className="mockup-brand">
                                    {Array.from(
                                      new Set(
                                        [
                                          currentPreviewLabel.businessName,
                                          currentPreviewLabel.branchName,
                                        ].filter(Boolean)
                                      )
                                    ).join(" · ")}
                                  </div>
                                )}
                              {showItemName && (
                                <div className="mockup-title">{currentPreviewLabel.title}</div>
                              )}
                              {currentPreviewLabel.subtitle && (
                                <div className="mockup-sub">
                                  {currentPreviewLabel.subtitle}
                                </div>
                              )}
                            </div>

                            <div
                              className="mockup-barcode"
                              dangerouslySetInnerHTML={{
                                __html: DOMPurify.sanitize(previewBarcode.svgMarkup || "", {
                                  USE_PROFILES: { svg: true },
                                }),
                              }}
                            />

                            <div className="mockup-bottom">
                              {showPrice && formatLabelPriceText(currentPreviewLabel) && (
                                <div className="mockup-price">
                                  {formatLabelPriceText(currentPreviewLabel)}
                                </div>
                              )}
                              {showPrepMeta &&
                                buildPrepMetaLine(currentPreviewLabel, translations) && (
                                  <div className="mockup-prep">
                                    {buildPrepMetaLine(currentPreviewLabel, translations)}
                                  </div>
                                )}
                            </div>
                          </div>
                        ) : (
                          <p className="studio-empty-msg">{translations.nodatafound}</p>
                        )}
                      </div>

                      {effectiveLabels.length > 1 && (
                        <div className="studio-preview-pager">
                          <IconButton
                            size="small"
                            disabled={previewIdx <= 0}
                            onClick={() => setPreviewIdx((p) => Math.max(0, p - 1))}
                          >
                            <ChevronLeft fontSize="small" />
                          </IconButton>
                          <span>
                            {previewIdx + 1} / {effectiveLabels.length}
                          </span>
                          <IconButton
                            size="small"
                            disabled={previewIdx >= effectiveLabels.length - 1}
                            onClick={() =>
                              setPreviewIdx((p) =>
                                Math.min(effectiveLabels.length - 1, p + 1)
                              )
                            }
                          >
                            <ChevronRight fontSize="small" />
                          </IconButton>
                        </div>
                      )}
                    </div>

                    {/* 3 PRINT DRIVERS */}
                    <div className="studio-card studio-drivers-card">
                      <div className="studio-driver-tabs" role="tablist">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={activeDriverTab === "browser"}
                          className={`driver-tab ${activeDriverTab === "browser" ? "active" : ""}`}
                          onClick={() => setActiveDriverTab("browser")}
                        >
                          <LocalPrintshop fontSize="small" />
                          <span>{translations.driverbrowserprint}</span>
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={activeDriverTab === "zpl"}
                          className={`driver-tab ${activeDriverTab === "zpl" ? "active" : ""}`}
                          onClick={() => setActiveDriverTab("zpl")}
                        >
                          <Download fontSize="small" />
                          <span>{translations.driverzebrazpl}</span>
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={activeDriverTab === "bluetooth"}
                          className={`driver-tab ${activeDriverTab === "bluetooth" ? "active" : ""}`}
                          onClick={() => setActiveDriverTab("bluetooth")}
                        >
                          <Bluetooth fontSize="small" />
                          <span>{translations.driverbluetoothpos}</span>
                        </button>
                      </div>

                      {activeDriverTab === "browser" && (
                        <div className="driver-panel">
                          <p className="driver-hint">{translations.driverbrowserprinthint}</p>
                        </div>
                      )}

                      {activeDriverTab === "zpl" && (
                        <div className="driver-panel">
                          <div className="zpl-actions-row">
                            <button
                              type="button"
                              className="studio-outline-btn"
                              disabled={!zplOutput}
                              onClick={handleCopyZpl}
                            >
                              <ContentCopy fontSize="small" />
                              <span>{translations.copyzpl}</span>
                            </button>
                          </div>

                          <div className="zpl-network-row">
                            <input
                              type="text"
                              className="form-control"
                              value={zplIp}
                              onChange={(e) => setZplIp(e.target.value)}
                              placeholder={translations.zebraprinteripplaceholder}
                            />
                            <input
                              type="number"
                              className="form-control zpl-port-input"
                              value={zplPort}
                              onChange={(e) => setZplPort(e.target.value)}
                              placeholder="9100"
                            />
                            <button
                              type="button"
                              className="studio-outline-btn"
                              disabled={zplSending || !zplOutput}
                              onClick={handleSendZplNetwork}
                            >
                              <Send fontSize="small" />
                              <span>{translations.sendtozebra}</span>
                            </button>
                          </div>

                          <input
                            type="text"
                            className="form-control zpl-relay-input"
                            value={zplRelayUrl}
                            onChange={(e) => setZplRelayUrl(e.target.value)}
                            placeholder="http://localhost:9101/print-zpl"
                          />

                          {zplOutput && (
                            <pre className="zpl-code-preview">{zplOutput.slice(0, 1200)}</pre>
                          )}
                        </div>
                      )}

                      {activeDriverTab === "bluetooth" && (
                        <div className="driver-panel">
                          {!isBluetoothSupported() ? (
                            <p className="driver-hint">{translations.bluetoothnotsupported}</p>
                          ) : (
                            <>
                              <div className="bt-status-bar">
                                {btPrinter?.txCharacteristic ? (
                                  <>
                                    <span className="bt-connected-badge">
                                      <BluetoothConnected fontSize="small" />
                                      {btPrinter.name} ({btPrinter.printerType})
                                    </span>
                                    <button
                                      type="button"
                                      className="studio-outline-btn"
                                      onClick={handleDisconnectBt}
                                    >
                                      {translations.disconnect}
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    className="studio-outline-btn"
                                    disabled={btConnecting}
                                    onClick={handleConnectBt}
                                  >
                                    <Bluetooth fontSize="small" />
                                    <span>
                                      {btConnecting
                                        ? translations.connectingtoprinter
                                        : translations.connectbluetoothprinter}
                                    </span>
                                  </button>
                                )}
                              </div>

                              <div className="bt-options-row">
                                <div className="form-group bt-roll-field">
                                  <Dropdown
                                    label={translations.rollwidth}
                                    options={[
                                      { label: "58mm", value: "58mm" },
                                      { label: "80mm", value: "80mm" },
                                    ]}
                                    selectedValue={btPaperWidth}
                                    onValueChange={(val) => setBtPaperWidth(val)}
                                    labelKey="label"
                                    valueKey="value"
                                    showSearch={false}
                                  />
                                </div>
                                <div className="studio-toggle-row">
                                  <span>{translations.cutbetweenstickers}</span>
                                  <CustomSwitch
                                    checked={btCutBetween}
                                    onChange={(e) => setBtCutBetween(e.target.checked)}
                                  />
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary cancelbtn"
                onClick={onClose}
              >
                {translations.cancel}
              </button>
              {activeDriverTab === "browser" && (
                <button
                  type="button"
                  className="btn btn-success submit-btn"
                  disabled={loading || effectiveLabels.length === 0}
                  onClick={handleBrowserPrint}
                >
                  <LocalPrintshop fontSize="small" />
                  <span>
                    {translations.printlabels} ({totalLabelsCount})
                  </span>
                </button>
              )}
              {activeDriverTab === "zpl" && (
                <button
                  type="button"
                  className="btn btn-success submit-btn"
                  disabled={loading || !zplOutput}
                  onClick={handleDownloadZpl}
                >
                  <Download fontSize="small" />
                  <span>{translations.downloadzpl}</span>
                </button>
              )}
              {activeDriverTab === "bluetooth" && (
                <button
                  type="button"
                  className="btn btn-success submit-btn"
                  disabled={
                    loading ||
                    btPrinting ||
                    !btPrinter?.txCharacteristic ||
                    effectiveLabels.length === 0
                  }
                  onClick={handlePrintBt}
                >
                  <LocalPrintshop fontSize="small" />
                  <span>
                    {btPrinting
                      ? translations.printing
                      : `${translations.printviabluetooth} (${totalLabelsCount})`}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop fade show barcode-label-studio-backdrop" />
    </>
  );
};

export default BarcodeLabelStudioModal;
