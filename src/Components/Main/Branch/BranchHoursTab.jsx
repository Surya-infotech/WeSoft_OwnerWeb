import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import TimeZone from '../../General/TimeZone';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import usePermissions from '../../../Hooks/usePermissions';
import "../../../Scss/Main/Branch/branchhourstab.scss";

const DAYS_OF_WEEK = [
    { dayid: 1, dayname: 'Monday', key: 'Monday' },
    { dayid: 2, dayname: 'Tuesday', key: 'Tuesday' },
    { dayid: 3, dayname: 'Wednesday', key: 'Wednesday' },
    { dayid: 4, dayname: 'Thursday', key: 'Thursday' },
    { dayid: 5, dayname: 'Friday', key: 'Friday' },
    { dayid: 6, dayname: 'Saturday', key: 'Saturday' },
    { dayid: 7, dayname: 'Sunday', key: 'Sunday' }
];

const DEFAULT_TIME = {
    hours: 12,
    minutes: 0,
    period: 'AM'
};

const DEFAULT_BREAKTIME = {
    breakstarttime: {
        breakstarttimeHour: 12,
        breakstarttimeMinute: 0,
        breakstartperiod: 'AM'
    },
    breakendtime: {
        breakendtimeHour: 12,
        breakendtimeMinute: 0,
        breakendperiod: 'PM'
    }
};

const HOURS_OPTIONS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES_OPTIONS = Array.from({ length: 60 }, (_, i) => i);
const PERIOD_OPTIONS = ['AM', 'PM'];

const BranchHoursTab = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const { canEdit } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [loading, setLoading] = useState(true);
    const [timezone, setTimezone] = useState("");
    const [savedTimezone, setSavedTimezone] = useState("");
    const [workinghours, setWorkinghours] = useState([]);
    const [savedWorkinghours, setSavedWorkinghours] = useState([]);
    const [isEditMode, setIsEditMode] = useState(false);
    const [showBreaktime, setShowBreaktime] = useState({});

    const initializeBreaktimeState = useCallback((workinghours) => {
        const breaktimeState = {};
        workinghours.forEach(wh => {
            if (wh.breaktimes && wh.breaktimes.length > 0) {
                breaktimeState[wh.dayid] = true;
            }
        });
        return breaktimeState;
    }, []);

    const updateDayEntry = useCallback((prev, dayid, updates) => {
        const existingIndex = prev.findIndex(wh => wh.dayid === dayid);
        const dayInfo = DAYS_OF_WEEK.find(d => d.dayid === dayid);

        if (existingIndex >= 0) {
            const updated = [...prev];
            updated[existingIndex] = {
                ...updated[existingIndex],
                ...updates
            };
            return updated;
        } else {
            return [...prev, {
                dayid: dayid,
                dayname: dayInfo?.dayname || '',
                openingtime: null,
                closingtime: null,
                breaktimes: [],
                dayoff: false,
                ...updates
            }];
        }
    }, []);

    const parseOpeningTime = useCallback((openingtime) => {
        if (!openingtime || typeof openingtime !== 'object') {
            return { ...DEFAULT_TIME, period: 'AM' };
        }
        return {
            hours: openingtime.openingtimeHour || openingtime.hours || DEFAULT_TIME.hours,
            minutes: openingtime.openingtimeMinute || openingtime.minutes || DEFAULT_TIME.minutes,
            period: openingtime.openingperiod || openingtime.period || 'AM'
        };
    }, []);

    const parseClosingTime = useCallback((closingtime) => {
        if (!closingtime || typeof closingtime !== 'object') {
            return { ...DEFAULT_TIME, period: 'PM' };
        }
        return {
            hours: closingtime.closeingtimeHour || closingtime.hours || DEFAULT_TIME.hours,
            minutes: closingtime.closeingtimeMinute || closingtime.minutes || DEFAULT_TIME.minutes,
            period: closingtime.closeingperiod || closingtime.period || 'PM'
        };
    }, []);

    const parseBreakStartTime = useCallback((breakstarttime) => {
        if (!breakstarttime || typeof breakstarttime !== 'object') {
            return { ...DEFAULT_TIME, period: 'AM' };
        }
        return {
            hours: breakstarttime.breakstarttimeHour || breakstarttime.hours || DEFAULT_TIME.hours,
            minutes: breakstarttime.breakstarttimeMinute || breakstarttime.minutes || DEFAULT_TIME.minutes,
            period: breakstarttime.breakstartperiod || breakstarttime.period || 'AM'
        };
    }, []);

    const parseBreakEndTime = useCallback((breakendtime) => {
        if (!breakendtime || typeof breakendtime !== 'object') {
            return { ...DEFAULT_TIME, period: 'PM' };
        }
        return {
            hours: breakendtime.breakendtimeHour || breakendtime.hours || DEFAULT_TIME.hours,
            minutes: breakendtime.breakendtimeMinute || breakendtime.minutes || DEFAULT_TIME.minutes,
            period: breakendtime.breakendperiod || breakendtime.period || 'PM'
        };
    }, []);

    const formatTimeDisplay = useCallback((dayWorkingHours) => {
        if (!dayWorkingHours || dayWorkingHours.dayoff) {
            return translations.closed;
        }

        const openingTime = parseOpeningTime(dayWorkingHours.openingtime);
        const closingTime = parseClosingTime(dayWorkingHours.closingtime);

        if (openingTime.hours && openingTime.period && closingTime.hours && closingTime.period) {
            const formatMinutes = (minutes) => minutes.toString().padStart(2, '0');
            return `${openingTime.hours}:${formatMinutes(openingTime.minutes)} ${openingTime.period} - ${closingTime.hours}:${formatMinutes(closingTime.minutes)} ${closingTime.period}`;
        }

        return translations.open;
    }, [translations, parseOpeningTime, parseClosingTime]);

    const formatBreaktimeDisplay = useCallback((breaktime) => {
        if (!breaktime) return '';

        const breakStartParsed = parseBreakStartTime(breaktime.breakstarttime);
        const breakEndParsed = parseBreakEndTime(breaktime.breakendtime);

        if (breakStartParsed.hours && breakStartParsed.period && breakEndParsed.hours && breakEndParsed.period) {
            const formatMinutes = (minutes) => minutes.toString().padStart(2, '0');
            return `${breakStartParsed.hours}:${formatMinutes(breakStartParsed.minutes)} ${breakStartParsed.period} - ${breakEndParsed.hours}:${formatMinutes(breakEndParsed.minutes)} ${breakEndParsed.period}`;
        }

        return '';
    }, [parseBreakStartTime, parseBreakEndTime]);

    const getDayName = useCallback((day) => {
        if (!day) return '';

        const dayMap = {
            'Monday': translations.monday,
            'Tuesday': translations.tuesday,
            'Wednesday': translations.wednesday,
            'Thursday': translations.thursday,
            'Friday': translations.friday,
            'Saturday': translations.saturday,
            'Sunday': translations.sunday
        };

        const translatedDay = dayMap[day];
        return translatedDay || day;
    }, [translations]);

    const findDayWorkingHours = useCallback((dayid) => {
        return workinghours.find(wh => wh.dayid === dayid) || null;
    }, [workinghours]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchBranchHours = async () => {
            setLoading(true);
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBranchHours/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const data = await response.json();

                if (HandleUnauthorized(data, logoutUser, navigate)) return;

                if (response.ok) {
                    const branchHours = data.branchHours || data || null;

                    if (branchHours) {
                        if (branchHours.timezone) {
                            setTimezone(branchHours.timezone);
                            setSavedTimezone(branchHours.timezone);
                        }

                        if (branchHours.workinghours && Array.isArray(branchHours.workinghours)) {
                            setWorkinghours(branchHours.workinghours);
                            setSavedWorkinghours(branchHours.workinghours);
                            setShowBreaktime(initializeBreaktimeState(branchHours.workinghours));
                        } else {
                            setWorkinghours([]);
                            setSavedWorkinghours([]);
                        }
                    } else {
                        setWorkinghours([]);
                        setSavedWorkinghours([]);
                    }
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Branch not found": translations.branchnotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[data.message] || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchBranchHours();
    }, [adminPanelBackendPath, ownerId, id, token, logoutUser, navigate, translations, initializeBreaktimeState]);

    const handleSaveWorkingHours = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return false;

        try {
            const allDaysWorkingHours = DAYS_OF_WEEK.map(day => {
                const existingDay = workinghours.find(wh => wh.dayid === day.dayid);

                if (existingDay) {
                    const isDayOff = existingDay.dayoff !== undefined ? existingDay.dayoff : false;

                    return {
                        dayid: existingDay.dayid,
                        dayname: existingDay.dayname || day.dayname,
                        openingtime: isDayOff ? null : (existingDay.openingtime || null),
                        closingtime: isDayOff ? null : (existingDay.closingtime || null),
                        breaktimes: isDayOff ? [] : (existingDay.breaktimes && Array.isArray(existingDay.breaktimes)
                            ? existingDay.breaktimes.map(bt => ({
                                breakstarttime: bt.breakstarttime || null,
                                breakendtime: bt.breakendtime || null
                            }))
                            : []),
                        dayoff: isDayOff
                    };
                } else {
                    return {
                        dayid: day.dayid,
                        dayname: day.dayname,
                        openingtime: null,
                        closingtime: null,
                        breaktimes: [],
                        dayoff: false
                    };
                }
            });

            const payload = {
                timezone: timezone,
                workinghours: allDaysWorkingHours
            };

            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/UpdateBranchHours/${ownerId}/${id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify(payload),
            });

            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return false;

            if (response.ok) {
                if (data.timezone) {
                    setTimezone(data.timezone);
                    setSavedTimezone(data.timezone);
                }
                if (data.workinghours && Array.isArray(data.workinghours)) {
                    setWorkinghours(data.workinghours);
                    setSavedWorkinghours(data.workinghours);
                    setShowBreaktime(initializeBreaktimeState(data.workinghours));
                }
                setSuccessMessage(translations.branchhoursupdatesuccess);
                return true;
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Branch not found": translations.branchnotfound,
                    "Branch hours not found": translations.branchhoursnotfound
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
                return false;
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
            return false;
        }
    }, [token, logoutUser, navigate, workinghours, timezone, adminPanelBackendPath, ownerId, id, initializeBreaktimeState, translations]);

    const handleTimeZoneChange = useCallback((timeZone) => {
        setTimezone(timeZone);
    }, []);

    const handleEditClick = useCallback(() => {
        setIsEditMode(true);
    }, []);

    const handleCancelEdit = useCallback(() => {
        setWorkinghours(savedWorkinghours);
        setTimezone(savedTimezone);
        setShowBreaktime(initializeBreaktimeState(savedWorkinghours));
        setIsEditMode(false);
    }, [savedWorkinghours, savedTimezone, initializeBreaktimeState]);

    const handleUpdateClick = useCallback(async () => {
        const success = await handleSaveWorkingHours();
        if (success) {
            setIsEditMode(false);
        }
    }, [handleSaveWorkingHours]);

    const handleDayoffChange = useCallback((dayid, dayoff) => {
        setWorkinghours(prev => updateDayEntry(prev, dayid, { dayoff }));
    }, [updateDayEntry]);

    const handleOpeningTimeChange = useCallback((dayid, hours, minutes, period) => {
        const openingtime = {
            openingtimeHour: hours,
            openingtimeMinute: minutes,
            openingperiod: period
        };
        setWorkinghours(prev => updateDayEntry(prev, dayid, { openingtime }));
    }, [updateDayEntry]);

    const handleClosingTimeChange = useCallback((dayid, hours, minutes, period) => {
        const closingtime = {
            closeingtimeHour: hours,
            closeingtimeMinute: minutes,
            closeingperiod: period
        };
        setWorkinghours(prev => updateDayEntry(prev, dayid, { closingtime }));
    }, [updateDayEntry]);

    const handleAddBreaktime = useCallback((dayid) => {
        setShowBreaktime(prev => ({
            ...prev,
            [dayid]: true
        }));

        setWorkinghours(prev => {
            const existingIndex = prev.findIndex(wh => wh.dayid === dayid);

            if (existingIndex >= 0) {
                const updated = [...prev];
                const existingBreaktimes = updated[existingIndex].breaktimes || [];
                updated[existingIndex] = {
                    ...updated[existingIndex],
                    breaktimes: [...existingBreaktimes, { ...DEFAULT_BREAKTIME }]
                };
                return updated;
            } else {
                return updateDayEntry(prev, dayid, {
                    breaktimes: [{ ...DEFAULT_BREAKTIME }],
                    dayoff: false
                });
            }
        });
    }, [updateDayEntry]);

    const handleBreaktimeChange = useCallback((dayid, breakIndex, field, value) => {
        setWorkinghours(prev => {
            const existingIndex = prev.findIndex(wh => wh.dayid === dayid);
            if (existingIndex < 0) return prev;

            const updated = [...prev];
            const breaktimes = [...(updated[existingIndex].breaktimes || [])];

            if (!breaktimes[breakIndex]) {
                breaktimes[breakIndex] = { ...DEFAULT_BREAKTIME };
            }

            const currentBreaktime = breaktimes[breakIndex];

            if (field.startsWith('breakstart')) {
                const fieldMap = {
                    'breakstarttimeHour': 'breakstarttimeHour',
                    'breakstarttimeMinute': 'breakstarttimeMinute',
                    'breakstartperiod': 'breakstartperiod'
                };
                const mappedField = fieldMap[field];
                if (mappedField) {
                    breaktimes[breakIndex] = {
                        ...currentBreaktime,
                        breakstarttime: {
                            ...currentBreaktime.breakstarttime,
                            [mappedField]: value
                        }
                    };
                }
            }
            else if (field.startsWith('breakend')) {
                const fieldMap = {
                    'breakendtimeHour': 'breakendtimeHour',
                    'breakendtimeMinute': 'breakendtimeMinute',
                    'breakendperiod': 'breakendperiod'
                };
                const mappedField = fieldMap[field];
                if (mappedField) {
                    breaktimes[breakIndex] = {
                        ...currentBreaktime,
                        breakendtime: {
                            ...currentBreaktime.breakendtime,
                            [mappedField]: value
                        }
                    };
                }
            }

            updated[existingIndex] = {
                ...updated[existingIndex],
                breaktimes: breaktimes
            };
            return updated;
        });
    }, []);

    const handleRemoveBreaktime = useCallback((dayid, breakIndex) => {
        setWorkinghours(prev => {
            const existingIndex = prev.findIndex(wh => wh.dayid === dayid);
            if (existingIndex < 0) return prev;

            const updated = [...prev];
            const breaktimes = [...(updated[existingIndex].breaktimes || [])];
            breaktimes.splice(breakIndex, 1);

            updated[existingIndex] = {
                ...updated[existingIndex],
                breaktimes: breaktimes
            };

            if (breaktimes.length === 0) {
                setShowBreaktime(prevShow => ({
                    ...prevShow,
                    [dayid]: false
                }));
            }

            return updated;
        });
    }, []);

    const renderTimeInputs = useCallback((dayid, timeParsed, onChange, label) => {
        return (
            <div className="time-input-group">
                <label>{label}</label>
                <div className="time-fields">
                    <select
                        className="time-hour"
                        value={timeParsed.hours}
                        onChange={(e) => onChange(dayid, parseInt(e.target.value), timeParsed.minutes, timeParsed.period)}
                    >
                        {HOURS_OPTIONS.map(hour => (
                            <option key={hour} value={hour}>{hour}</option>
                        ))}
                    </select>
                    <span>:</span>
                    <select
                        className="time-minute"
                        value={timeParsed.minutes}
                        onChange={(e) => onChange(dayid, timeParsed.hours, parseInt(e.target.value), timeParsed.period)}
                    >
                        {MINUTES_OPTIONS.map(minute => (
                            <option key={minute} value={minute}>{minute.toString().padStart(2, '0')}</option>
                        ))}
                    </select>
                    <select
                        className="time-period"
                        value={timeParsed.period}
                        onChange={(e) => onChange(dayid, timeParsed.hours, timeParsed.minutes, e.target.value)}
                    >
                        {PERIOD_OPTIONS.map(period => (
                            <option key={period} value={period}>{period}</option>
                        ))}
                    </select>
                </div>
            </div>
        );
    }, []);

    const renderDays = useCallback(() => {
        return (
            <div className="days-list">
                {DAYS_OF_WEEK.map((day) => {
                    const dayWorkingHours = findDayWorkingHours(day.dayid);
                    const dayoff = dayWorkingHours?.dayoff ?? false;
                    const isClosed = dayoff;

                    const openingTimeParsed = dayWorkingHours
                        ? parseOpeningTime(dayWorkingHours.openingtime)
                        : { ...DEFAULT_TIME, period: 'AM' };
                    const closingTimeParsed = dayWorkingHours
                        ? parseClosingTime(dayWorkingHours.closingtime)
                        : { ...DEFAULT_TIME, period: 'PM' };

                    return (
                        <div key={day.dayid} className="day-item">
                            <div className="day-info">
                                <div className="day-header">
                                    <span className="day-name">{getDayName(day.key)}</span>
                                    {isEditMode ? (
                                        <label className="close-checkbox-label">
                                            <input
                                                type="checkbox"
                                                checked={dayoff}
                                                onChange={(e) => handleDayoffChange(day.dayid, e.target.checked)}
                                            />
                                            <span>{translations.close}</span>
                                        </label>
                                    ) : (
                                        isClosed ? (
                                            <span className="closed-label">{translations.closed}</span>
                                        ) : (
                                            <span className="open-label">{translations.open}</span>
                                        )
                                    )}
                                </div>
                                {!isEditMode && (
                                    <>
                                        {!isClosed && (
                                            <span className="day-time">
                                                {formatTimeDisplay(dayWorkingHours)}
                                            </span>
                                        )}
                                        {!isClosed && dayWorkingHours?.breaktimes && dayWorkingHours.breaktimes.length > 0 && (
                                            <div className="breaktime-display-section">
                                                {dayWorkingHours.breaktimes.map((breaktime, breakIndex) => {
                                                    const breaktimeDisplay = formatBreaktimeDisplay(breaktime);
                                                    if (!breaktimeDisplay) return null;
                                                    return (
                                                        <div key={breakIndex} className="breaktime-display-item">
                                                            <span className="breaktime-label">{translations.breaktime} {breakIndex + 1}:</span>
                                                            <span className="breaktime-time">{breaktimeDisplay}</span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </>
                                )}
                                {isEditMode && !dayoff && (
                                    <>
                                        <div className="time-inputs">
                                            {renderTimeInputs(
                                                day.dayid,
                                                openingTimeParsed,
                                                handleOpeningTimeChange,
                                                translations.openingtime
                                            )}
                                            {renderTimeInputs(
                                                day.dayid,
                                                closingTimeParsed,
                                                handleClosingTimeChange,
                                                translations.closingtime
                                            )}
                                        </div>
                                        <div className="breaktime-section">
                                            <div className="breaktime-header-section">
                                                {showBreaktime[day.dayid] && dayWorkingHours?.breaktimes && dayWorkingHours.breaktimes.length > 0 && (
                                                    <div className="breaktime-list">
                                                        {dayWorkingHours.breaktimes.map((breaktime, breakIndex) => {
                                                            const breakStartParsed = parseBreakStartTime(breaktime?.breakstarttime);
                                                            const breakEndParsed = parseBreakEndTime(breaktime?.breakendtime);

                                                            return (
                                                                <div key={breakIndex} className="breaktime-item">
                                                                    <div className="breaktime-head">
                                                                        <label>{translations.breaktime} {breakIndex + 1}</label>
                                                                        <IconButton
                                                                            className="remove-breaktime-btn"
                                                                            onClick={() => handleRemoveBreaktime(day.dayid, breakIndex)}
                                                                            aria-label={translations.remove}
                                                                            size="small"
                                                                        >
                                                                            <DeleteIcon />
                                                                        </IconButton>
                                                                    </div>
                                                                    <div className="breaktime-fields">
                                                                        <div className="breaktime-group">
                                                                            <label>{translations.breakstarttime}</label>
                                                                            <div className="time-fields">
                                                                                <select
                                                                                    className="time-hour"
                                                                                    value={breakStartParsed.hours}
                                                                                    onChange={(e) => handleBreaktimeChange(day.dayid, breakIndex, 'breakstarttimeHour', parseInt(e.target.value))}
                                                                                >
                                                                                    {HOURS_OPTIONS.map(hour => (
                                                                                        <option key={hour} value={hour}>{hour}</option>
                                                                                    ))}
                                                                                </select>
                                                                                <span>:</span>
                                                                                <select
                                                                                    className="time-minute"
                                                                                    value={breakStartParsed.minutes}
                                                                                    onChange={(e) => handleBreaktimeChange(day.dayid, breakIndex, 'breakstarttimeMinute', parseInt(e.target.value))}
                                                                                >
                                                                                    {MINUTES_OPTIONS.map(minute => (
                                                                                        <option key={minute} value={minute}>{minute.toString().padStart(2, '0')}</option>
                                                                                    ))}
                                                                                </select>
                                                                                <select
                                                                                    className="time-period"
                                                                                    value={breakStartParsed.period}
                                                                                    onChange={(e) => handleBreaktimeChange(day.dayid, breakIndex, 'breakstartperiod', e.target.value)}
                                                                                >
                                                                                    {PERIOD_OPTIONS.map(period => (
                                                                                        <option key={period} value={period}>{period}</option>
                                                                                    ))}
                                                                                </select>
                                                                            </div>
                                                                        </div>
                                                                        <div className="breaktime-group">
                                                                            <label>{translations.breakendtime}</label>
                                                                            <div className="time-fields">
                                                                                <select
                                                                                    className="time-hour"
                                                                                    value={breakEndParsed.hours}
                                                                                    onChange={(e) => handleBreaktimeChange(day.dayid, breakIndex, 'breakendtimeHour', parseInt(e.target.value))}
                                                                                >
                                                                                    {HOURS_OPTIONS.map(hour => (
                                                                                        <option key={hour} value={hour}>{hour}</option>
                                                                                    ))}
                                                                                </select>
                                                                                <span>:</span>
                                                                                <select
                                                                                    className="time-minute"
                                                                                    value={breakEndParsed.minutes}
                                                                                    onChange={(e) => handleBreaktimeChange(day.dayid, breakIndex, 'breakendtimeMinute', parseInt(e.target.value))}
                                                                                >
                                                                                    {MINUTES_OPTIONS.map(minute => (
                                                                                        <option key={minute} value={minute}>{minute.toString().padStart(2, '0')}</option>
                                                                                    ))}
                                                                                </select>
                                                                                <select
                                                                                    className="time-period"
                                                                                    value={breakEndParsed.period}
                                                                                    onChange={(e) => handleBreaktimeChange(day.dayid, breakIndex, 'breakendperiod', e.target.value)}
                                                                                >
                                                                                    {PERIOD_OPTIONS.map(period => (
                                                                                        <option key={period} value={period}>{period}</option>
                                                                                    ))}
                                                                                </select>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                className="btn btn-secondary add-breaktime-btn"
                                                onClick={() => handleAddBreaktime(day.dayid)}
                                            >
                                                {translations.addbreaktime}
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    }, [isEditMode, findDayWorkingHours, formatTimeDisplay, formatBreaktimeDisplay, getDayName, translations, showBreaktime, parseOpeningTime, parseClosingTime, parseBreakStartTime, parseBreakEndTime, handleDayoffChange, handleOpeningTimeChange, handleClosingTimeChange, handleBreaktimeChange, handleRemoveBreaktime, handleAddBreaktime, renderTimeInputs]);

    if (loading) {
        return <LoadingSpinner type="form" fields={7} />;
    }

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            {successMessage && <AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />}
            <div className="branchhours-card">
                <div className="hours-section">
                    <div className="timezone-section">
                        <div className="timezone-wrapper">
                            <div className="timezone-dropdown-wrapper">
                                <TimeZone
                                    selectedTimeZone={timezone}
                                    onTimeZoneChange={handleTimeZoneChange}
                                    disabled={!isEditMode}
                                />
                            </div>
                            <div className="timezone-actions">
                                {isEditMode ? (
                                    <>
                                        <button
                                            type="button"
                                            className="btn btn-secondary cancelbtn"
                                            onClick={handleCancelEdit}
                                        >
                                            {translations.cancel}
                                        </button>
                                        <button
                                            type="button"
                                            className="btn btn-primary update-btn"
                                            onClick={handleUpdateClick}
                                        >
                                            {translations.update}
                                        </button>
                                    </>
                                ) : (
                                    canEdit('branch') && (
                                        <Tooltip title={translations.edit} arrow>
                                            <button
                                                type="button"
                                                className="btn btn-primary edit-icon-btn"
                                                onClick={handleEditClick}
                                                aria-label={translations.edit}
                                            >
                                                <EditIcon fontSize="small" />
                                            </button>
                                        </Tooltip>
                                    )
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="days-display-section">
                        {renderDays()}
                    </div>
                </div>
            </div>
        </>
    );
};

export default BranchHoursTab;