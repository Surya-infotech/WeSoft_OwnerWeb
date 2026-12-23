import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";
import { IconButton, Tooltip } from "@mui/material";
import PosOrder from "../../Components/Home/POS/PosOrder";
import LanguageDropdown from "../../Components/General/LanguageDropdown";
import BranchInactiveView from "../../Components/Public/BranchInactiveView";
import { useLanguage } from "../../Context/useLanguage";
import AlertMessage from "../../Pages/Custom/AlertMessage";
import WarningModal from "../../Pages/Custom/WarningModal";
import "../../Scss/Home/POS/pos.scss";
import "../../Scss/Public/public-pos-order.scss";

/**
 * Public POS Order Page
 * Renders the exact same design, layout, and functionality as the POS Order page with fullscreen support.
 */
const PublicPosOrder = () => {
    const { ownerId, branchId, stationId } = useParams();
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const location = useLocation();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [branchTitle, setBranchTitle] = useState("");
    const [isBranchInactive, setIsBranchInactive] = useState(false);
    const [retryKey, setRetryKey] = useState(0);

    const getFullscreenElement = () =>
        document.fullscreenElement ?? document.webkitFullscreenElement ?? null;

    const [isFullscreen, setIsFullscreen] = useState(() => !!getFullscreenElement());

    useEffect(() => {
        const syncFullscreen = () => setIsFullscreen(!!getFullscreenElement());
        document.addEventListener("fullscreenchange", syncFullscreen);
        document.addEventListener("webkitfullscreenchange", syncFullscreen);
        return () => {
            document.removeEventListener("fullscreenchange", syncFullscreen);
            document.removeEventListener("webkitfullscreenchange", syncFullscreen);
        };
    }, []);

    const handleFullscreenToggle = async () => {
        const root = document.documentElement;
        try {
            if (getFullscreenElement()) {
                if (document.exitFullscreen) await document.exitFullscreen();
                else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
            } else if (root.requestFullscreen) {
                await root.requestFullscreen();
            } else if (root.webkitRequestFullscreen) {
                await root.webkitRequestFullscreen();
            }
        } catch {
            /* ignore */
        }
    };

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.POS) {
            document.title = `${translations.POS}${branchTitle ? ` — ${branchTitle}` : ""} | ${softwareName}`;
        }
    }, [translations, branchTitle, softwareName]);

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

    const handleRetry = () => {
        setIsBranchInactive(false);
        setRetryKey((prev) => prev + 1);
    };

    if (!stationId) {
        return (
            <BranchInactiveView
                branchName={branchTitle}
                type="POS"
            />
        );
    }

    if (isBranchInactive) {
        return (
            <BranchInactiveView
                branchName={branchTitle}
                type="POS"
                onRetry={handleRetry}
            />
        );
    }

    return (
        <div className="POS-container public-pos-standalone">
            <div className="pos-container">
                <div className="public-pos-top-bar">
                    <div className="public-pos-top-bar-left">
                        <h6 className="pos-headingname">
                            {translations.POS}
                            {branchTitle ? <span className="public-pos-branch"> — {branchTitle}</span> : null}
                        </h6>
                    </div>

                    <div id="public-pos-header-printer-slot" className="public-pos-header-printer-slot" />

                    <div className="public-pos-top-bar-right">
                        <Tooltip
                            title={isFullscreen ? translations.exitfullscreen : translations.fullscreen}
                            arrow
                        >
                            <IconButton
                                type="button"
                                onClick={handleFullscreenToggle}
                                aria-label={isFullscreen ? translations.exitfullscreen : translations.fullscreen}
                                className="public-pos-icon-btn"
                            >
                                {isFullscreen ? (
                                    <FullscreenExitIcon />
                                ) : (
                                    <FullscreenIcon />
                                )}
                            </IconButton>
                        </Tooltip>
                        <LanguageDropdown />
                    </div>
                </div>
                <div className="pos-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    <PosOrder
                        key={retryKey}
                        selectedBranch={branchId}
                        ownerId={ownerId}
                        stationId={stationId}
                        isPublic={true}
                        printerSlotId="public-pos-header-printer-slot"
                        onBranchLoaded={setBranchTitle}
                        onBranchInactive={(info) => {
                            setIsBranchInactive(true);
                            if (info?.branchname) {
                                setBranchTitle(info.branchname);
                            }
                        }}
                    />
                </div>
            </div>
        </div>
    );
};

export default PublicPosOrder;