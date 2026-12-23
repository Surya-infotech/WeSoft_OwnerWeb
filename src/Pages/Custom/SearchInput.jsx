import { useLanguage } from "../../Context/useLanguage";

const SearchInput = ({ value, onChange, onKeyDown, placeholder, className = "" }) => {
    const { translations } = useLanguage();
    return (
        <div className={`search-input-container ${className}`.trim()}>
            <input
                type="text"
                className="search-input"
                placeholder={placeholder || translations.searchPlaceholder}
                value={value}
                onChange={onChange}
                onKeyDown={onKeyDown}
            />
        </div>
    );
};

export default SearchInput;