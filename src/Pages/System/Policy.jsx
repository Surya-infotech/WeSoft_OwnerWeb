import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import GetPolicy from '../../Components/System/Policy/GetPolicy';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import "../../Scss/System/Setting/fiscalyear.scss";
import SearchInput from '../Custom/SearchInput';

const Policy = ({ embedded = false }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { isManager } = useAuth();
    const [searchValue, setSearchValue] = useState("");

    useEffect(() => {
        if (embedded && isManager) {
            navigate('/Home/Dashboard', { replace: true });
        }
    }, [embedded, isManager, navigate]);

    if (!embedded) {
        return (
            <Navigate
                to="/System/Setting"
                state={{ ...(location.state || {}), activeTab: 'policies' }}
                replace
            />
        );
    }

    if (isManager) return null;

    const handleAddNewClick = () => navigate(`/System/AddPolicy`);

    return (
        <div className="fiscal-year-container">
            <div className="add-new-button-section">
                <SearchInput
                    placeholder={translations.searchPlaceholder}
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                />
                <button type="button" className="add-new-btn" onClick={handleAddNewClick}>
                    {translations.addNew}
                </button>
            </div>
            <GetPolicy searchValue={searchValue} />
        </div>
    );
};

export default Policy;