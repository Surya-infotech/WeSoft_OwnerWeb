import { useEffect, useState } from "react";
import { useLanguage } from '../../Context/useLanguage';
import Dropdown from "../Dropdown/Dropdown";

const FALLBACK_TIMEZONES = [
    "UTC", "Africa/Cairo", "Africa/Johannesburg", "Africa/Lagos", "Africa/Nairobi",
    "America/Anchorage", "America/Argentina/Buenos_Aires", "America/Bogota", "America/Chicago",
    "America/Denver", "America/Halifax", "America/Los_Angeles", "America/Mexico_City",
    "America/New_York", "America/Phoenix", "America/Santiago", "America/Sao_Paulo",
    "America/Toronto", "America/Vancouver", "Asia/Bangkok", "Asia/Colombo", "Asia/Dhaka",
    "Asia/Dubai", "Asia/Hong_Kong", "Asia/Jakarta", "Asia/Karachi", "Asia/Kathmandu",
    "Asia/Kolkata", "Asia/Kuala_Lumpur", "Asia/Manila", "Asia/Riyadh", "Asia/Seoul",
    "Asia/Shanghai", "Asia/Singapore", "Asia/Taipei", "Asia/Tokyo", "Australia/Adelaide",
    "Australia/Brisbane", "Australia/Melbourne", "Australia/Perth", "Australia/Sydney",
    "Europe/Amsterdam", "Europe/Athens", "Europe/Berlin", "Europe/Brussels", "Europe/Dublin",
    "Europe/Helsinki", "Europe/Istanbul", "Europe/Lisbon", "Europe/London", "Europe/Madrid",
    "Europe/Moscow", "Europe/Paris", "Europe/Rome", "Europe/Stockholm", "Europe/Vienna",
    "Europe/Warsaw", "Pacific/Auckland", "Pacific/Fiji", "Pacific/Honolulu"
];

const TimeZone = ({selectedTimeZone, onTimeZoneChange, disabled = false}) => {
    const { translations } = useLanguage();
    const [timeZones, setTimeZones] = useState([]);
    
    const normalizeTimeZone = (tz) => {
        if (tz === "Asia/Calcutta" || tz === "Asia/Culcutta" || tz === "Asia/Culcatta") {
            return "Asia/Kolkata";
        }
        return tz || "";
    };

    const [selected, setSelected] = useState(() => normalizeTimeZone(selectedTimeZone));

    useEffect(() => {
        const normalized = normalizeTimeZone(selectedTimeZone);
        setSelected(normalized);
        if (normalized !== selectedTimeZone && typeof onTimeZoneChange === "function") {
            onTimeZoneChange(normalized);
        }
    }, [selectedTimeZone, onTimeZoneChange]);

    useEffect(() => {
        let zones = [];
        try {
            if (typeof Intl !== "undefined" && typeof Intl.supportedValuesOf === "function") {
                zones = Intl.supportedValuesOf('timeZone');
            }
        } catch (e) {
            console.error("Intl.supportedValuesOf not supported", e);
        }

        if (!zones || zones.length === 0) {
            zones = FALLBACK_TIMEZONES;
        }

        const mappedZones = zones
            .map(z => (z === "Asia/Calcutta" || z === "Asia/Culcutta" || z === "Asia/Culcatta") ? "Asia/Kolkata" : z)
            .filter((value, index, self) => self.indexOf(value) === index);
        setTimeZones(mappedZones);
    }, []);

    const getUTCOffset = (timeZone) => {
        try {
            const now = new Date();
            const utcDate = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));
            const tzDate = new Date(now.toLocaleString('en-US', { timeZone }));
            const diffMinutes = Math.round((tzDate.getTime() - utcDate.getTime()) / 60000);
            const hours = Math.floor(Math.abs(diffMinutes) / 60);
            const minutes = Math.abs(diffMinutes) % 60;
            const sign = diffMinutes >= 0 ? '+' : '-';
            return `${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
        } catch {
            return '+00:00';
        }
    };

    const options = timeZones.map((tz) => ({
        name: tz,
        label: `${tz} (UTC ${getUTCOffset(tz)})`
    }));

    return (
        <Dropdown
            selectedValue={selected}
            onValueChange={onTimeZoneChange}
            label={translations.timezone}
            options={options}
            labelKey="label"
            valueKey="name"
            placeholder={translations.selecttimezone}
            disabled={disabled}
        />
    );
};

export default TimeZone;