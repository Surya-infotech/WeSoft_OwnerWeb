import { useEffect, useState, useCallback, useMemo } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import moment from "moment";
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import "react-phone-number-input/style.css";
import CloseIcon from "@mui/icons-material/Close";
import PaymentsIcon from "@mui/icons-material/Payments";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import GppGoodIcon from "@mui/icons-material/GppGood";
import TableBarIcon from "@mui/icons-material/TableBar";
import CircularProgress from "@mui/material/CircularProgress";
import FloorPlanCanvas from "../../ManageTables/FloorPlan/FloorPlanCanvas";
import { useLanguage } from "../../../Context/useLanguage";

const getTodayIso = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
};

const HostReservationModal = ({
    open,
    onClose,
    ownerId,
    branchId,
    fiscalYearId,
    token,
    backendUrl,
    onCreated,
    onError,
}) => {
    const { translations } = useLanguage();
    const [customername, setCustomername] = useState("");
    const [phone, setPhone] = useState("");
    const [phoneError, setPhoneError] = useState("");
    const [reservationdate, setReservationdate] = useState(getTodayIso());
    const [reservationtime, setReservationtime] = useState("19:00");
    const [guest, setGuest] = useState(2);
    const [specialnotes, setSpecialnotes] = useState("");

    const [showFloorPicker, setShowFloorPicker] = useState(false);
    const [floorLoading, setFloorLoading] = useState(false);
    const [floorAvailability, setFloorAvailability] = useState({ areas: [], tables: [] });
    const [selectedTableIds, setSelectedTableIds] = useState([]);
    const [combineTables, setCombineTables] = useState(false);
    const [allowCapacityOverride, setAllowCapacityOverride] = useState(false);

    const [quoteLoading, setQuoteLoading] = useState(false);
    const [quoteState, setQuoteState] = useState({ quote: null, gateways: [], onlineEnabled: false });
    const [depositAction, setDepositAction] = useState("collect_desk"); // collect_desk | payment_link | waive
    const [paymentMethod, setPaymentMethod] = useState("Cash");
    const [selectedProvider, setSelectedProvider] = useState("auto");
    const [managerPin, setManagerPin] = useState("");
    const [waiveReason, setWaiveReason] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [localError, setLocalError] = useState("");

    useEffect(() => {
        if (!open) {
            setCustomername("");
            setPhone("");
            setPhoneError("");
            setReservationdate(getTodayIso());
            setReservationtime("19:00");
            setGuest(2);
            setSpecialnotes("");
            setShowFloorPicker(false);
            setSelectedTableIds([]);
            setCombineTables(false);
            setAllowCapacityOverride(false);
            setDepositAction("collect_desk");
            setPaymentMethod("Cash");
            setSelectedProvider("auto");
            setManagerPin("");
            setWaiveReason("");
            setLocalError("");
        }
    }, [open]);

    const selectedAreaIds = useMemo(() => {
        if (selectedTableIds.length === 0) return [];
        const matched = (floorAvailability.tables || []).filter((t) => selectedTableIds.includes(Number(t.tableid)));
        return [...new Set(matched.map((t) => Number(t.areaid)).filter(Boolean))];
    }, [floorAvailability.tables, selectedTableIds]);

    const fetchQuote = useCallback(async () => {
        if (!open || !ownerId || !branchId || !reservationdate || !reservationtime || !token) return;
        setQuoteLoading(true);
        try {
            const res = await fetch(`${backendUrl}/Owner/Home/ReservationDepositQuote/${ownerId}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify({
                    branchId: Number(branchId),
                    guestCount: Math.max(1, Number(guest) || 1),
                    areaIds: selectedAreaIds,
                    reservationDate: reservationdate,
                    reservationTime: reservationtime,
                    phone: phone.trim(),
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                const gateways = Array.isArray(data.gateways) ? data.gateways : [];
                setQuoteState({
                    quote: data.quote || null,
                    gateways,
                    onlineEnabled: Boolean(data.onlineEnabled),
                });
                if (gateways.length > 0) {
                    setSelectedProvider((prev) => (prev === "auto" ? gateways[0].id : prev));
                }
            }
        } catch {
            // Quote preview failure should not block typing
        } finally {
            setQuoteLoading(false);
        }
    }, [open, ownerId, branchId, reservationdate, reservationtime, guest, selectedAreaIds, phone, token, backendUrl]);

    useEffect(() => {
        if (!open) return undefined;
        const timer = setTimeout(() => {
            fetchQuote();
        }, 300);
        return () => clearTimeout(timer);
    }, [open, fetchQuote]);

    const loadFloorAvailability = useCallback(async () => {
        if (!open || !ownerId || !branchId || !reservationdate || !reservationtime || !token) return;
        setFloorLoading(true);
        try {
            const params = new URLSearchParams({
                date: reservationdate,
                time: reservationtime,
                guests: String(Math.max(1, Number(guest) || 1)),
                mode: "staff",
            });
            const res = await fetch(
                `${backendUrl}/Owner/Home/GetReservationFloorAvailability/${ownerId}/${branchId}?${params.toString()}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                }
            );
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                setFloorAvailability({
                    areas: Array.isArray(data.areas) ? data.areas : [],
                    tables: Array.isArray(data.tables) ? data.tables : [],
                });
            }
        } catch {
            setFloorAvailability({ areas: [], tables: [] });
        } finally {
            setFloorLoading(false);
        }
    }, [open, ownerId, branchId, reservationdate, reservationtime, guest, token, backendUrl]);

    useEffect(() => {
        if (open && showFloorPicker) {
            loadFloorAvailability();
        }
    }, [open, showFloorPicker, loadFloorAvailability]);

    if (!open) return null;

    const quote = quoteState.quote;
    const requiresDeposit = Boolean(quote?.required);

    const handlePhoneChange = (value) => {
        setPhone(value || "");
        if (!value || value.trim() === "") {
            setPhoneError("");
            return;
        }
        try {
            if (isValidPhoneNumber(value)) {
                setPhoneError("");
            } else if (value.length >= 10) {
                setPhoneError(translations.invalidphonenumber);
            } else {
                setPhoneError("");
            }
        } catch {
            setPhoneError(value.length >= 10 ? translations.invalidphonenumber : "");
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLocalError("");

        if (!customername.trim() || !phone.trim() || !reservationdate || !reservationtime) {
            setLocalError("Customer name, phone, date, and time are required.");
            return;
        }
        try {
            if (!isValidPhoneNumber(phone)) {
                setPhoneError(translations.invalidphonenumber);
                setLocalError(translations.invalidphonenumber);
                return;
            }
        } catch {
            setPhoneError(translations.invalidphonenumber);
            setLocalError(translations.invalidphonenumber);
            return;
        }
        if (requiresDeposit && depositAction === "waive") {
            if (!managerPin.trim()) {
                setLocalError("Manager PIN is required to waive the deposit.");
                return;
            }
            if (!waiveReason.trim()) {
                setLocalError("Waive reason is required.");
                return;
            }
        }

        setSubmitting(true);
        try {
            const res = await fetch(`${backendUrl}/Owner/Home/AddHostTableReservation/${ownerId}/${branchId}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "x-user": "admin",
                },
                body: JSON.stringify({
                    fiscalyearid: fiscalYearId ? Number(fiscalYearId) : undefined,
                    customername: customername.trim(),
                    phone: phone.trim(),
                    reservationdate,
                    reservationtime,
                    guest: Math.max(1, Number(guest) || 1),
                    tableIds: selectedTableIds,
                    allowCapacityOverride: allowCapacityOverride || combineTables,
                    specialnotes: specialnotes.trim(),
                    depositAction: requiresDeposit ? depositAction : "none",
                    paymentMethod: depositAction === "collect_desk" ? paymentMethod : undefined,
                    provider: depositAction === "payment_link" ? selectedProvider : undefined,
                    managerPin: depositAction === "waive" ? managerPin.trim() : undefined,
                    waiveReason: depositAction === "waive" ? waiveReason.trim() : undefined,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setLocalError(data?.message || translations.servererror);
                return;
            }
            if (onCreated) onCreated(data);
        } catch {
            const msg = translations.servererror;
            setLocalError(msg);
            if (onError) onError(msg);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="host-res-modal-overlay" onClick={() => !submitting && onClose()}>
            <div
                className={`host-res-modal ${showFloorPicker ? "wide" : ""}`}
                role="dialog"
                aria-modal="true"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="host-res-modal-head">
                    <h5>{translations.newphonehostreservation}</h5>
                    <button
                        type="button"
                        className="btn-close-modal"
                        onClick={onClose}
                        disabled={submitting}
                        aria-label={translations.close}
                    >
                        <CloseIcon fontSize="small" />
                    </button>
                </div>

                <form className="host-res-form" onSubmit={handleSubmit}>
                    {localError ? <div className="host-res-error">{localError}</div> : null}

                    <div className="host-res-modal-body">
                        <div className="form-row">
                            <div className="form-group">
                                <label htmlFor="hostCustName">
                                    {translations.customername} <span className="required-asterisk">*</span>
                                </label>
                                <input
                                    id="hostCustName"
                                    type="text"
                                    className="form-control"
                                    value={customername}
                                    onChange={(e) => setCustomername(e.target.value)}
                                    placeholder={translations.entercustomername}
                                />
                            </div>
                            <div className="form-group phone-group">
                                <label htmlFor="hostCustPhone">
                                    {translations.phone} <span className="required-asterisk">*</span>
                                </label>
                                <div className={`phone-input-wrapper ${phoneError ? "has-phone-error" : ""}`}>
                                    <PhoneInput
                                        id="hostCustPhone"
                                        international
                                        placeholder={translations.phonenumberplaceholder}
                                        value={phone}
                                        onChange={handlePhoneChange}
                                        defaultCountry="IN"
                                        autoComplete="off"
                                    />
                                    {phoneError ? <div className="phone-error-message">{phoneError}</div> : null}
                                </div>
                            </div>
                        </div>

                        <div className="form-row">
                            <div className="form-group">
                                <label htmlFor="hostResDate">
                                    {translations.date} <span className="required-asterisk">*</span>
                                </label>
                                <DatePicker
                                    id="hostResDate"
                                    name="reservationdate"
                                    className="form-control"
                                    selected={reservationdate ? moment(reservationdate, "YYYY-MM-DD").toDate() : null}
                                    onChange={(date) => setReservationdate(date ? moment(date).format("YYYY-MM-DD") : "")}
                                    minDate={new Date()}
                                    dateFormat="dd/MM/yyyy"
                                    placeholderText={translations.selectdate}
                                    autoComplete="off"
                                    onKeyDown={(e) => e.preventDefault()}
                                    popperPlacement="bottom-start"
                                    popperClassName="host-res-datepicker-popper"
                                    portalId="react-datepicker-portal"
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label htmlFor="hostResTime">
                                    {translations.time} <span className="required-asterisk">*</span>
                                </label>
                                <input
                                    id="hostResTime"
                                    type="time"
                                    className="form-control"
                                    value={reservationtime}
                                    onChange={(e) => setReservationtime(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="form-row">
                            <div className="form-group">
                                <label htmlFor="hostResGuest">
                                    {translations.guest} <span className="required-asterisk">*</span>
                                </label>
                                <input
                                    id="hostResGuest"
                                    type="number"
                                    className="form-control"
                                    min={1}
                                    max={50}
                                    value={guest}
                                    onChange={(e) => setGuest(e.target.value)}
                                    placeholder={translations.enterguestcount}
                                />
                            </div>
                            <div className="form-group">
                                <label htmlFor="hostResNotes">{translations.specialnotes}</label>
                                <input
                                    id="hostResNotes"
                                    type="text"
                                    className="form-control"
                                    value={specialnotes}
                                    onChange={(e) => setSpecialnotes(e.target.value)}
                                    placeholder={translations.specialnotesplaceholder}
                                />
                            </div>
                        </div>

                        <div className="host-floor-toggle-row">
                            <button
                                type="button"
                                className="host-floor-toggle-btn"
                                onClick={() => setShowFloorPicker((prev) => !prev)}
                            >
                                <TableBarIcon fontSize="small" />
                                {showFloorPicker ? translations.hidefloortablepicker : translations.assignspecifictablesopt}
                                {selectedTableIds.length > 0 ? ` · ${selectedTableIds.length} ${translations.selectedcountlabel}` : ""}
                            </button>
                        </div>

                        {showFloorPicker && (
                            <div className="host-floor-picker-wrap">
                                <div className="host-floor-options">
                                    <label className="checkbox-label">
                                        <input
                                            type="checkbox"
                                            checked={combineTables}
                                            onChange={(e) => {
                                                setCombineTables(e.target.checked);
                                                if (!e.target.checked && selectedTableIds.length > 1) {
                                                    setSelectedTableIds([selectedTableIds[0]]);
                                                }
                                            }}
                                        />
                                        <span>{translations.combinetables}</span>
                                    </label>
                                    <label className="checkbox-label">
                                        <input
                                            type="checkbox"
                                            checked={allowCapacityOverride}
                                            onChange={(e) => setAllowCapacityOverride(e.target.checked)}
                                        />
                                        <span>{translations.overridecapacity}</span>
                                    </label>
                                </div>
                                {floorLoading ? (
                                    <div className="host-floor-spinner"><CircularProgress size={24} /></div>
                                ) : (
                                    <FloorPlanCanvas
                                        mode="picker"
                                        areas={floorAvailability.areas}
                                        tables={floorAvailability.tables}
                                        selectedTableIds={selectedTableIds}
                                        onSelectionChange={setSelectedTableIds}
                                        allowMultiSelect={combineTables}
                                        allowUnderCapacitySelect={allowCapacityOverride || combineTables}
                                        compact
                                    />
                                )}
                            </div>
                        )}

                        <div className={`host-deposit-banner ${requiresDeposit ? "required" : quote?.waivedByMembership ? "vip" : "none"}`}>
                            <div className="host-deposit-banner-top">
                                <strong>
                                    {quoteLoading
                                        ? translations.checkingdepositpolicy
                                        : quote?.waivedByMembership
                                            ? translations.vipdepositwaiverapplied
                                            : requiresDeposit
                                                ? `${translations.bookingdepositrequired}: ${quote.currencySymbol || quote.currency || "$"}${Number(quote.amount || 0).toFixed(quote.decimal ?? 2)}`
                                                : translations.nobookingdepositrequired}
                                </strong>
                                {quote?.triggerMatched && quote?.depositTrigger ? (
                                    <span className="host-deposit-sub">
                                        {translations.triggercolon}: {String(quote.depositTrigger).replace(/_/g, " ")}
                                    </span>
                                ) : null}
                            </div>
                            {(requiresDeposit || quote?.waivedByMembership) && quote?.policyText ? (
                                <p className="host-deposit-policy">{quote.policyText}</p>
                            ) : null}

                            {requiresDeposit && (
                                <div className="host-deposit-capture-options">
                                    <div className="host-capture-tabs">
                                        <button
                                            type="button"
                                            className={`host-capture-tab ${depositAction === "collect_desk" ? "active" : ""}`}
                                            onClick={() => setDepositAction("collect_desk")}
                                        >
                                            <PaymentsIcon fontSize="small" /> {translations.collectatdesk}
                                        </button>
                                        <button
                                            type="button"
                                            className={`host-capture-tab ${depositAction === "payment_link" ? "active" : ""}`}
                                            onClick={() => setDepositAction("payment_link")}
                                            disabled={!quoteState.onlineEnabled}
                                        >
                                            <QrCode2Icon fontSize="small" /> {translations.paymentlinkqr}
                                        </button>
                                        <button
                                            type="button"
                                            className={`host-capture-tab ${depositAction === "waive" ? "active" : ""}`}
                                            onClick={() => setDepositAction("waive")}
                                        >
                                            <GppGoodIcon fontSize="small" /> {translations.waivemanagerpin}
                                        </button>
                                    </div>

                                    {depositAction === "collect_desk" && (
                                        <div className="host-capture-panel">
                                            <span>{translations.deskpaymentmethod}:</span>
                                            <div className="host-method-pills">
                                                {["Cash", "Card"].map((m) => (
                                                    <button
                                                        key={m}
                                                        type="button"
                                                        className={`host-pill ${paymentMethod === m ? "active" : ""}`}
                                                        onClick={() => setPaymentMethod(m)}
                                                    >
                                                        {m === "Cash" ? translations.cash : translations.card}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {depositAction === "payment_link" && (
                                        <div className="host-capture-panel">
                                            {quoteState.onlineEnabled && quoteState.gateways.length > 0 ? (
                                                <>
                                                    <span>{translations.qrlinkslotholdprefix} {quote?.pendingPaymentHoldMinutes || 15}{translations.qrlinkslotholdsuffix}</span>
                                                    {quoteState.gateways.length > 1 && (
                                                        <div className="host-method-pills">
                                                            {quoteState.gateways.map((gw) => (
                                                                <button
                                                                    key={gw.id}
                                                                    type="button"
                                                                    className={`host-pill ${selectedProvider === gw.id ? "active" : ""}`}
                                                                    onClick={() => setSelectedProvider(gw.id)}
                                                                >
                                                                    {gw.name}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}
                                                </>
                                            ) : (
                                                <span className="host-gateway-error">{translations.noactiveonlinegateway}</span>
                                            )}
                                        </div>
                                    )}

                                    {depositAction === "waive" && (
                                        <div className="host-capture-panel waive-grid">
                                            <div className="form-group">
                                                <label htmlFor="hostManagerPin">
                                                    {translations.managerpin} <span className="required-asterisk">*</span>
                                                </label>
                                                <input
                                                    id="hostManagerPin"
                                                    type="password"
                                                    className="form-control"
                                                    value={managerPin}
                                                    onChange={(e) => setManagerPin(e.target.value)}
                                                    placeholder={translations.entermanagerpin}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label htmlFor="hostWaiveReason">
                                                    {translations.waivereason} <span className="required-asterisk">*</span>
                                                </label>
                                                <input
                                                    id="hostWaiveReason"
                                                    type="text"
                                                    className="form-control"
                                                    value={waiveReason}
                                                    onChange={(e) => setWaiveReason(e.target.value)}
                                                    placeholder={translations.waivereasonplaceholder}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="host-res-modal-foot">
                        <button type="button" className="cancelbtn" onClick={onClose} disabled={submitting}>
                            {translations.cancel}
                        </button>
                        <button type="submit" className="savebtn" disabled={submitting}>
                            {submitting
                                ? translations.updating
                                : requiresDeposit && depositAction === "payment_link"
                                    ? "Hold Slot & Generate Link"
                                    : requiresDeposit && depositAction === "collect_desk"
                                        ? `Collect ${quote?.currencySymbol || "$"}${Number(quote?.amount || 0).toFixed(quote?.decimal ?? 2)} (${paymentMethod}) & Confirm`
                                        : requiresDeposit && depositAction === "waive"
                                            ? "Waive Deposit & Confirm"
                                            : "Create Reservation"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default HostReservationModal;