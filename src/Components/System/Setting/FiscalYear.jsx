import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import "../../../Scss/System/Setting/fiscalyear.scss";
import GetFiscalYear from "./GetFiscalYear";
import usePermissions from "../../../Hooks/usePermissions";

const FiscalYear = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { canAdd } = usePermissions();
    const handleAddNewClick = () => navigate(`/System/Setting/AddFiscalYear`);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.fiscalyear) document.title = translations.fiscalyear + " | " + softwareName;
    }, [translations, softwareName]);

    return (
        <div className="fiscal-year-container">
            {canAdd('setting') && (
                <div className="add-new-button-section add-new-button-section--end">
                    <button type="button" className="add-new-btn" onClick={handleAddNewClick} >
                        {translations.addNew}
                    </button>
                </div>
            )}
            <GetFiscalYear />
        </div>
    );
};

export default FiscalYear;