import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import PosOrder from '../../Components/Home/POS/PosOrder';
import { useLanguage } from '../../Context/useLanguage';
import AlertMessage from '../../Pages/Custom/AlertMessage';
import WarningModal from '../../Pages/Custom/WarningModal';
import "../../Scss/Home/POS/pos.scss";
import { useBranchFiscal } from '../../Context/BranchFiscalContext';

const POS = () => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const location = useLocation();
    const { selectedBranch, loading: contextLoading, branches } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [branchTitle, setBranchTitle] = useState("");
    const [prefillReservation, setPrefillReservation] = useState(() => location.state?.prefillReservation || null);

    const currentBranch = branches?.find(b => String(b.branchid) === String(selectedBranch) || String(b._id) === String(selectedBranch));
    const displayedBranch = branchTitle || currentBranch?.branchname || "";
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.POS) document.title = `${translations.POS}${displayedBranch ? ` — ${displayedBranch}` : ""} | ${softwareName}`;
    }, [translations, displayedBranch, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (location.state?.prefillReservation) {
            setPrefillReservation(location.state.prefillReservation);
            navigate(location.pathname, { replace: true });
        }
    }, [location.state, location.pathname, navigate]);

    return (<>
        <div className="POS-container">
            <div className="pos-container">
                <h6 className="pos-headingname">
                    {translations.POS}
                    {displayedBranch ? <span className="pos-branch-name"> — {displayedBranch}</span> : null}
                </h6>
                <div className="pos-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <PosOrder
                        selectedBranch={selectedBranch}
                        parentLoading={contextLoading}
                        onBranchLoaded={setBranchTitle}
                        prefillReservation={prefillReservation}
                        onPrefillConsumed={() => setPrefillReservation(null)}
                    />
                </div>
            </div>
        </div>
    </>);
};

export default POS;