import { Card, CardContent, Typography } from '@mui/material';
import PhoneIcon from '@mui/icons-material/Phone';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import WarningModal from '../../../Pages/Custom/WarningModal';
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import "../../../Scss/Main/Business/branchestab.scss";

const BranchesTab = () => {
    const { translations } = useLanguage();
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const { id } = useParams();
    const navigate = useNavigate();
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [loading, setLoading] = useState(true);
    const [branches, setBranches] = useState([]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;

        const fetchBranches = async () => {
            setLoading(true);
            try {
                const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBusinessBranches/${ownerId}/${id}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (response.ok) {
                    setBranches(Array.isArray(data) ? data : []);
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[data.message] || translations.servererror);
                    setShowWarning(true);
                    setBranches([]);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
                setBranches([]);
            } finally {
                setLoading(false);
            }
        };

        fetchBranches();
    }, [adminPanelBackendPath, ownerId, id, token, logoutUser, navigate, translations]);

    const handleBranchClick = (branchId) => {
        navigate(`/Management/BranchOverview/${branchId}`);
    };

    if (loading) {
        return <LoadingSpinner type="detail" />;
    }

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="branches-tab-content">
                {branches && branches.length > 0 ? (
                    <div className="branches-grid">
                        {branches.map((branch) => (
                            <Card
                                key={branch._id}
                                className="branch-card-item"
                                onClick={() => handleBranchClick(branch._id)}
                            >
                                <CardContent>
                                    {branch.imageUrl && (
                                        <div className="branch-image-container">
                                            <img src={branch.imageUrl} alt={branch.branchname} className="branch-image" />
                                            <span className="branch-currency">
                                                {branch.currency} ({branch.currencysymbol})
                                            </span>
                                        </div>
                                    )}
                                    <div className="branch-card-head">
                                        <Typography variant="h6" className="branch-name">{branch.branchname}</Typography>
                                    </div>
                                    <div className="branch-info">
                                        <div className="branch-info-item">
                                            <PhoneIcon className="branch-icon" />
                                            <Typography variant="body2" className="branch-text">{branch.phone}</Typography>
                                        </div>
                                        <div className="branch-info-item">
                                            <LocationOnIcon className="branch-icon" />
                                            <Typography variant="body2" className="branch-text">
                                                {branch.address}, {branch.city}, {branch.state}, {branch.country}
                                                {branch.postalcode && ` - ${branch.postalcode}`}
                                            </Typography>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <div className="branches-empty">
                        <Typography variant="body1">{translations.nobranchesfound}</Typography>
                    </div>
                )}
            </div>
        </>
    );
};

export default BranchesTab;