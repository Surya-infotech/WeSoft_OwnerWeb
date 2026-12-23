import { useState, useMemo } from 'react';
import Dropdown from '../Dropdown/Dropdown';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { useLanguage } from '../../Context/useLanguage';
import '../../Scss/Report/ReportDateFilter.scss';

const formatDate = (d) => {
    if (!d) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

const parseDate = (str) => {
    if (!str) return null;
    const parts = str.split('-');
    if (parts.length === 3) {
        return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
    return new Date(str);
};

const ReportDateFilter = ({ onDateChange }) => {
    const { translations } = useLanguage();
    const [dateRangeFilter, setDateRangeFilter] = useState('all');
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');

    const dateRangeOptions = useMemo(() => [
        { value: 'all', label: translations.alldates },
        { value: 'today', label: translations.today },
        { value: 'week', label: translations.thisweek },
        { value: 'month', label: translations.thismonth },
        { value: 'custom', label: translations.custom }
    ], [translations]);

    const handleFilterChange = (val) => {
        setDateRangeFilter(val);
        const today = new Date();

        if (val === 'all') {
            setFromDate('');
            setToDate('');
            onDateChange({ fromDate: null, toDate: null, preset: 'all' });
        } else if (val === 'today') {
            const t = formatDate(today);
            setFromDate(t);
            setToDate(t);
            onDateChange({ fromDate: t, toDate: t, preset: 'today' });
        } else if (val === 'week') {
            const past = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
            const f = formatDate(past);
            const t = formatDate(today);
            setFromDate(f);
            setToDate(t);
            onDateChange({ fromDate: f, toDate: t, preset: 'week' });
        } else if (val === 'month') {
            const past = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
            const f = formatDate(past);
            const t = formatDate(today);
            setFromDate(f);
            setToDate(t);
            onDateChange({ fromDate: f, toDate: t, preset: 'month' });
        } else if (val === 'custom') {
            if (fromDate || toDate) {
                onDateChange({ fromDate: fromDate || null, toDate: toDate || null, preset: 'custom' });
            }
        }
    };

    const handleFromDateChange = (date) => {
        const formatted = formatDate(date);
        setFromDate(formatted);
        onDateChange({ fromDate: formatted || null, toDate: toDate || null, preset: 'custom' });
    };

    const handleToDateChange = (date) => {
        const formatted = formatDate(date);
        setToDate(formatted);
        onDateChange({ fromDate: fromDate || null, toDate: formatted || null, preset: 'custom' });
    };

    return (
        <div className="report-filter-bar">
            <div className="filter-dropdown-wrapper">
                <Dropdown
                    options={dateRangeOptions}
                    selectedValue={dateRangeFilter}
                    onValueChange={handleFilterChange}
                    labelKey="label"
                    valueKey="value"
                    placeholder={translations.alldates}
                    showSearch={false}
                />
            </div>

            {dateRangeFilter === 'custom' && (
                <div className="custom-date-pickers">
                    <DatePicker
                        selected={parseDate(fromDate)}
                        onChange={handleFromDateChange}
                        dateFormat="yyyy-MM-dd"
                        className="form-control"
                        placeholderText={translations.fromdate}
                    />
                    <DatePicker
                        selected={parseDate(toDate)}
                        onChange={handleToDateChange}
                        dateFormat="yyyy-MM-dd"
                        className="form-control"
                        placeholderText={translations.todate}
                    />
                </div>
            )}
        </div>
    );
};

export default ReportDateFilter;
