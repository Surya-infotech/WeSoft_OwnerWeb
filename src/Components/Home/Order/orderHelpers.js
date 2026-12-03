import moment from "moment-timezone";

export const formatOrderDateTime = (
  dateString,
  dateFormat = "DD/MM/YYYY",
  timeFormat = "hh:mm A",
  timeZone = "Asia/Kolkata"
) => {
  if (!dateString) return "";
  const combinedFormat = `${dateFormat} ${timeFormat}`;

  if (typeof dateString === "string") {
    const trimmed = dateString.trim();
    if (!trimmed) return "";

    // 1. If it already matches the exact combinedFormat, return as-is
    const mCombined = moment(trimmed, combinedFormat, true);
    if (mCombined.isValid()) {
      return trimmed;
    }

    // 2. Try parsing against standard known formats
    const standardFormats = [
      "DD/MM/YYYY hh:mm A",
      "DD/MM/YYYY HH:mm:ss",
      "DD/MM/YYYY HH:mm",
      "YYYY-MM-DDTHH:mm:ss.SSSZ",
      "YYYY-MM-DDTHH:mm:ssZ",
      "YYYY-MM-DD HH:mm:ss",
      "YYYY-MM-DD",
      "MM/DD/YYYY hh:mm A",
      "MM/DD/YYYY HH:mm:ss",
      "YYYY/MM/DD hh:mm A"
    ];

    for (const fmt of standardFormats) {
      const m = moment.tz(trimmed, fmt, timeZone);
      if (m.isValid()) {
        const res = m.format(combinedFormat);
        if (!res.toLowerCase().includes("invalid")) {
          return res;
        }
      }
    }

    // 3. Try standard ISO parse
    const mIso = moment.tz(trimmed, timeZone);
    if (mIso.isValid()) {
      const res = mIso.format(combinedFormat);
      if (!res.toLowerCase().includes("invalid")) {
        return res;
      }
    }

    // 4. Try native Date
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      const mDate = moment.tz(d, timeZone);
      if (mDate.isValid()) {
        const res = mDate.format(combinedFormat);
        if (!res.toLowerCase().includes("invalid")) {
          return res;
        }
      }
    }

    // 5. If it's already a non-empty human-readable string, don't display "Invalid date"
    if (!trimmed.toLowerCase().includes("invalid")) {
      return trimmed;
    }
  }

  try {
    const m = moment.tz(dateString, timeZone);
    if (m.isValid()) {
      const res = m.format(combinedFormat);
      if (!res.toLowerCase().includes("invalid")) {
        return res;
      }
    }
    return new Date(dateString).toLocaleString();
  } catch {
    return String(dateString || "");
  }
};

export const formatOrderPrice = (price, order = {}) => {
  if (price === null || price === undefined) return "$0.00";
  const num = parseFloat(price) || 0;
  const symbol = order?.currencysymbol || order?.currencySymbol || "$";
  const position = order?.currencyposition || order?.currencyPosition || "left";
  const thousand = order?.thousandseparator || order?.thousandSeparator || ",";
  const decimal = order?.decimalseparator || order?.decimalSeparator || ".";
  const decimalPlaces = order?.decimal !== undefined ? parseInt(order.decimal, 10) : 2;

  let formattedPrice = num.toFixed(decimalPlaces);
  const parts = formattedPrice.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, thousand);
  formattedPrice = parts.join(decimal);

  if (position === "left") return `${symbol}${formattedPrice}`;
  if (position === "left-space") return `${symbol} ${formattedPrice}`;
  if (position === "right-space") return `${formattedPrice} ${symbol}`;
  if (position === "right") return `${formattedPrice}${symbol}`;
  return `${symbol}${formattedPrice}`;
};
