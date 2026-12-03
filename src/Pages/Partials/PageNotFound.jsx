import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "../../Context/useLanguage";
import "../../Scss/Partials/pagenotfound.scss";

const PageNotFound = () => {
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.pagenotfound) document.title = translations.pagenotfound + " | " + softwareName;
    }, [translations, softwareName]);

    return (
        <div className="page-not-found">
            <div className="pnf-content">
                <h1 className="pnf-code">404</h1>
                <h2 className="pnf-title">{translations.pagenotfound}</h2>
                <p className="pnf-message">
                    {translations.pagenotfoundmessage}
                </p>
                <button type="button" className="pnf-btn" onClick={() => navigate("/Home/Dashboard")}>
                    {translations.gotodashboard}
                </button>
            </div>
        </div>
    );
};

export default PageNotFound;