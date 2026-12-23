import { formatPhoneNumberIntl } from "react-phone-number-input";

/**
 * Formats a stored phone string or normalized digits into an international display string.
 */
export const formatDisplayPhone = (rawPhone) => {
    const trimmed = String(rawPhone || "").trim();
    if (!trimmed || trimmed === "-") return "-";
    const digits = trimmed.replace(/\D/g, "");
    const e164Candidate = trimmed.startsWith("+") ? trimmed : digits ? `+${digits}` : "";
    return (e164Candidate && formatPhoneNumberIntl(e164Candidate)) || trimmed;
};
