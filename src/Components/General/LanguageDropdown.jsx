import { useEffect, useState } from "react";
import Flag from "react-world-flags";
import { getLanguageOptions, resolveInitialLanguage } from "../../constants/languages";
import { useLanguage } from "../../Context/useLanguage";
import "../../Scss/Components/General/language-dropdown.scss";

/**
 * Language picker (flag + short code) — same behavior as HoriNavbar.
 * @param {boolean} [reloadOnChange] — reload the page after selection (owner shell uses this).
 */
const LanguageDropdown = ({ className = "", reloadOnChange = false }) => {
    const { language, changeLanguage } = useLanguage();
    const [isOpen, setIsOpen] = useState(false);
    const [selectedLanguage, setSelectedLanguage] = useState(
        () => language || resolveInitialLanguage(),
    );
    const languages = getLanguageOptions();

    useEffect(() => {
        if (!language) {
            changeLanguage(selectedLanguage);
        }
    }, [language, selectedLanguage, changeLanguage]);

    useEffect(() => {
        if (language) {
            setSelectedLanguage(language);
        }
    }, [language]);

    useEffect(() => {
        if (!isOpen) return undefined;
        const handleClickOutside = (event) => {
            const root = event.target.closest?.(".language-dropdown");
            if (!root) setIsOpen(false);
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [isOpen]);

    const selectedLang =
        languages.find((lang) => lang.name === selectedLanguage) ??
        languages[0];

    const handleLanguageSelect = (lang) => {
        setSelectedLanguage(lang.name);
        localStorage.setItem("selectedLanguage", lang.name);
        changeLanguage(lang.name);
        setIsOpen(false);
        if (reloadOnChange) {
            window.location.reload();
        }
    };

    return (
        <div
            className={`language-dropdown ${className}`.trim()}
            onClick={() => setIsOpen((open) => !open)}
        >
            <button type="button" aria-expanded={isOpen} aria-haspopup="listbox">
                <Flag
                    code={selectedLang?.code}
                    className="flag-icon"
                    alt={selectedLanguage}
                />
                <span className="language-dropdown__name">
                    {selectedLang?.short || selectedLanguage.substring(0, 3)}
                </span>
            </button>
            {isOpen ? (
                <div className="language-dropdown-menu" role="listbox">
                    <ul>
                        {languages.map((lang) => (
                            <li
                                key={lang.name}
                                role="option"
                                aria-selected={lang.name === selectedLanguage}
                                className={
                                    lang.name === selectedLanguage ? "selected" : ""
                                }
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleLanguageSelect(lang);
                                }}
                            >
                                <Flag
                                    code={lang.code}
                                    className="flag-icon"
                                    alt={lang.name}
                                />
                                <span className="language-dropdown__name">
                                    {lang.name}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
        </div>
    );
};

export default LanguageDropdown;
