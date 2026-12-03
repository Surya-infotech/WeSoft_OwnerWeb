import BluetoothIcon from "@mui/icons-material/Bluetooth";
import PrintIcon from "@mui/icons-material/Print";
import CircularProgress from "@mui/material/CircularProgress";
import { useLanguage } from "../../Context/useLanguage";
import "../../Scss/Public/public-kot-display.scss";

const BluetoothPrinterBar = ({
    printerSession,
    savedPrinterName,
    printerName,
    isConnecting,
    printerMessage,
    onConnect,
    onDisconnect,
    onTestPrint,
    branchTitle = "SavoryOps",
}) => {
    const { translations = {} } = useLanguage();

    return (
        <div
            className="public-kot-printer-bar"
            role="toolbar"
            aria-label={translations.bluetoothprintercontrols}
        >
            <div className="public-kot-printer-main-row">
                <div className="public-kot-printer-status-group">
                    <span
                        className={`public-kot-printer-badge ${printerSession?.txCharacteristic
                            ? "public-kot-printer-badge--connected"
                            : isConnecting
                                ? "public-kot-printer-badge--connecting"
                                : savedPrinterName
                                    ? "public-kot-printer-badge--connected"
                                    : ""
                            }`}
                    >
                        <span
                            className={`bt-pulse-dot ${printerSession?.txCharacteristic
                                ? "bt-pulse-dot--connected"
                                : isConnecting
                                    ? "bt-pulse-dot--connecting"
                                    : savedPrinterName
                                        ? "bt-pulse-dot--connected"
                                        : ""
                                }`}
                        />
                        <span>
                            {printerSession?.txCharacteristic
                                ? `${translations.printerconnected}: ${printerName}`
                                : isConnecting
                                    ? `${translations.connecting} ${printerName || savedPrinterName}...`
                                    : savedPrinterName
                                        ? `${translations.printersaved}: ${savedPrinterName}`
                                        : translations.printerdisconnected}
                        </span>
                    </span>
                </div>

                <div className="public-kot-printer-actions">
                    {!printerSession?.txCharacteristic && !savedPrinterName ? (
                        <button
                            type="button"
                            className="bt-btn bt-btn--connect"
                            onClick={() => onConnect(false)}
                            disabled={isConnecting}
                        >
                            {isConnecting ? (
                                <CircularProgress size={14} color="inherit" />
                            ) : (
                                <BluetoothIcon />
                            )}
                            <span>{translations.connectbluetoothprinter}</span>
                        </button>
                    ) : !printerSession?.txCharacteristic && savedPrinterName ? (
                        <>
                            <button
                                type="button"
                                className="bt-btn bt-btn--connect"
                                onClick={() => onConnect(true)}
                                disabled={isConnecting}
                            >
                                {isConnecting ? (
                                    <CircularProgress size={14} color="inherit" />
                                ) : (
                                    <BluetoothIcon />
                                )}
                                <span>{translations.reconnect}: {savedPrinterName}</span>
                            </button>
                            <button
                                type="button"
                                className="bt-btn bt-btn--test"
                                onClick={() => onConnect(false)}
                                disabled={isConnecting}
                                title={translations.changeprinter}
                            >
                                <span>{translations.changeprinter}</span>
                            </button>
                            <button
                                type="button"
                                className="bt-btn bt-btn--disconnect"
                                onClick={onDisconnect}
                            >
                                <span>{translations.disconnect}</span>
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                type="button"
                                className="bt-btn bt-btn--test"
                                onClick={() => onTestPrint(branchTitle)}
                                title={translations.testprint}
                            >
                                <PrintIcon />
                                <span>{translations.testprint}</span>
                            </button>
                            <button
                                type="button"
                                className="bt-btn bt-btn--disconnect"
                                onClick={onDisconnect}
                            >
                                <span>{translations.disconnect}</span>
                            </button>
                        </>
                    )}
                </div>
            </div>

            {printerMessage ? (
                <div className="public-kot-printer-message" role="status" aria-live="polite">
                    {printerMessage}
                </div>
            ) : null}
        </div>
    );
};

export default BluetoothPrinterBar;
