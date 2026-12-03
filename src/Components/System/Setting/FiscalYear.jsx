import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import "../../../Scss/System/Setting/fiscalyear.scss";
import GetFiscalYear from "./GetFiscalYear";
import SearchInput from "../../../Pages/Custom/SearchInput";
import usePermissions from "../../../Hooks/usePermissions";

const FiscalYear = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { canAdd } = usePermissions();
    const [searchValue, setSearchValue] = useState("");
    const handleAddNewClick = () => navigate(`/System/Setting/AddFiscalYear`);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.fiscalyear) document.title = translations.fiscalyear + " | " + softwareName;
    }, [translations, softwareName]);

    return (
        <div className="fiscal-year-container">
            <div className="add-new-button-section">
                <SearchInput
                    placeholder={translations.searchPlaceholder}
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                />
                {canAdd('setting') && (
                    <button type="button" className="add-new-btn" onClick={handleAddNewClick} >
                        {translations.addNew}
                    </button>
                )}
            </div>
            <GetFiscalYear searchValue={searchValue} />
        </div>
    );
};

export default FiscalYear;