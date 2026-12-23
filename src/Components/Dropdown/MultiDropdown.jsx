import CloseIcon from "@mui/icons-material/Close";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import { useEffect, useRef, useState } from "react";
import "../../Scss/Components/General/multidropdown.scss";
import { useLanguage } from '../../Context/useLanguage';

const MultiDropdown = ({ selectedValue = [], onValueChange, label, options = [], labelKey, valueKey, placeholder, disabled = false }) => {
    const [selected, setSelected] = useState(selectedValue || []);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const dropdownRef = useRef(null);
    const { translations, isRtl } = useLanguage();

    const handleDropdownToggle = () => {
        if (!disabled) {
            setIsDropdownOpen(prev => !prev);
        }
    };

    const handleSelect = (item) => {
        if (disabled || item.disabled || item.isOccupied) return;
        const isSelected = selected.some((val) => String(val[valueKey]) === String(item[valueKey]));
        const newSelection = isSelected 
            ? selected.filter((val) => String(val[valueKey]) !== String(item[valueKey])) 
            : [...selected, item];
        setSelected(newSelection);
        if (onValueChange) {
            onValueChange(newSelection);
        }
    };

    const handleRemoveSelected = (item) => {
        if (disabled) return;
        const newSelection = selected.filter((val) => String(val[valueKey]) !== String(item[valueKey]));
        setSelected(newSelection);
        if (onValueChange) {
            onValueChange(newSelection);
        }
    };

    useEffect(() => {
        if (JSON.stringify(selected) !== JSON.stringify(selectedValue)) { 
            setSelected(selectedValue || []); 
        }
    }, [selectedValue]);

    useEffect(() => {
        if (!isDropdownOpen) {
            setSearchTerm("");
        }
    }, [isDropdownOpen]);

    const filteredOptions = (options || []).filter((item) => {
        const val = item[labelKey];
        return val ? String(val).toLowerCase().includes(searchTerm.toLowerCase()) : false;
    });

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsDropdownOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside, true);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside, true);
        };
    }, []);

    return (
        <div className="multidropdown-wrapper">
            {label && <label>{label}</label>}
            <div 
                className={`dropdown ${isDropdownOpen ? 'open is-open' : ''} ${isRtl ? 'rtl-dropdown' : ''}`} 
                ref={dropdownRef} 
                dir={isRtl ? 'rtl' : 'ltr'}
            >
                <button
                    className={`btn dropdown-toggle dropdownbtn ${isDropdownOpen ? 'open is-open' : ''}`}
                    type="button"
                    disabled={disabled}
                    onClick={handleDropdownToggle}
                    aria-expanded={isDropdownOpen ? "true" : "false"}
                >
                    <div className="selected-values">
                        {selected.length > 0 ? (
                            selected.map((item) => (
                                <span key={item[valueKey]} className="selected-item">
                                    {item[labelKey]}
                                    <CloseIcon
                                        className="close-icon"
                                        onClick={(e) => {
                                             e.stopPropagation();
                                             handleRemoveSelected(item);
                                        }}
                                    />
                                </span>
                            ))
                        ) : (
                            <span className="placeholder-text">{placeholder}</span>
                        )}
                    </div>
                    {isDropdownOpen ? <KeyboardArrowUpIcon className="dropdown-icon" /> : <KeyboardArrowDownIcon className="dropdown-icon" />}
                </button>

                {isDropdownOpen && (
                    <ul className={`dropdown-menu dropdownul show ${isRtl ? 'rtl-dropdownul' : ''}`} dir={isRtl ? 'rtl' : 'ltr'}>
                        <li className="dropdown-search-item">
                            <input
                                type="text"
                                className="dropdown-search-input"
                                placeholder={translations.searchPlaceholder}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                autoFocus
                                onClick={(e) => e.stopPropagation()}
                                dir={isRtl ? 'rtl' : 'ltr'}
                            />
                        </li>
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((item) => {
                                const isItemSelected = selected.some((val) => String(val[valueKey]) === String(item[valueKey]));
                                const isDisabled = Boolean(item.disabled || item.isOccupied);
                                return (
                                    <li
                                        key={item[valueKey]}
                                        className={isDisabled ? "disabled is-disabled" : ""}
                                        onClick={(e) => {
                                            if (isDisabled) {
                                                e.stopPropagation();
                                                return;
                                            }
                                            handleSelect(item);
                                        }}
                                    >
                                        <a
                                            className={`dropdown-item ${isItemSelected ? "selected" : ""} ${isDisabled ? "disabled is-disabled" : ""}`}
                                            aria-disabled={isDisabled}
                                        >
                                            {item[labelKey]}
                                        </a>
                                    </li>
                                );
                            })
                        ) : (
                            <li className="dropdown-no-record">{translations.norecordfound}</li>
                        )}
                    </ul>
                )}
            </div>
        </div>
    );
};

export default MultiDropdown;