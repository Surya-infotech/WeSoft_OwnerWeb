import { useCallback, useEffect, useRef, useState } from "react";
import {
    connectBluetoothPrinter,
    disconnectBluetoothPrinter,
    getPreviousBluetoothDevices,
    isBluetoothSupported,
    printTestSlip,
} from "../utils/bluetoothPrinter";
import { useLanguage } from "../Context/useLanguage";

export const useBluetoothPrinter = (defaultBranchTitle = "SavoryOps") => {
    const { translations = {} } = useLanguage();

    const [bluetoothDevice, setBluetoothDevice] = useState(null);
    const [printerSession, setPrinterSession] = useState(null);
    const [savedPrinterName, setSavedPrinterName] = useState(() => {
        return localStorage.getItem("savoryops_bt_printer_name") || "";
    });
    const [printerName, setPrinterName] = useState(() => {
        return localStorage.getItem("savoryops_bt_printer_name") || "";
    });
    const [isConnecting, setIsConnecting] = useState(false);
    const [printerMessage, setPrinterMessage] = useState("");
    const printerSessionRef = useRef(null);

    // Keep ref in sync with state
    useEffect(() => {
        printerSessionRef.current = printerSession;
    }, [printerSession]);

    // Auto-reconnect to a saved printer
    const attemptReconnect = useCallback(async () => {
        const shouldAutoConnect =
            localStorage.getItem("savoryops_bt_printer_autoconnect") === "true";
        const savedName = localStorage.getItem("savoryops_bt_printer_name");
        const savedId = localStorage.getItem("savoryops_bt_printer_id");

        if (!shouldAutoConnect || !isBluetoothSupported()) {
            setIsConnecting(false);
            return null;
        }

        try {
            const prevDevices = await getPreviousBluetoothDevices();
            if (!prevDevices || prevDevices.length === 0) {
                setIsConnecting(false);
                return null;
            }

            const matched =
                prevDevices.find((d) => d.id === savedId) ||
                prevDevices.find((d) => d.name === savedName) ||
                prevDevices[0];

            if (!matched) {
                setIsConnecting(false);
                return null;
            }

            setIsConnecting(true);
            setPrinterMessage(
                `${translations.connecting} ${matched.name || savedName}...`
            );

            await new Promise((r) => setTimeout(r, 400));

            const session = await connectBluetoothPrinter(matched);

            setBluetoothDevice(session.device);
            setPrinterSession(session);
            printerSessionRef.current = session;
            setPrinterName(session.name);
            setSavedPrinterName(session.name);
            setIsConnecting(false);

            const modeDesc =
                session.printerType === "CAT_PRINTER"
                    ? " (Mini Thermal)"
                    : " (ESC/POS)";
            setPrinterMessage(
                `${translations.printerconnected}: ${session.name}${modeDesc}`
            );

            session.device.addEventListener("gattserverdisconnected", () => {
                setPrinterSession(null);
                printerSessionRef.current = null;
                setPrinterMessage(
                    translations.bluetoothprinterdisconnected
                );
                setTimeout(() => setPrinterMessage(""), 3500);
            });

            setTimeout(() => setPrinterMessage(""), 3500);
            return session;
        } catch (err) {
            console.warn("Auto-reconnect attempt failed:", err);
            setIsConnecting(false);
            if (savedName) {
                setPrinterMessage(
                    translations.printersavedclicktoconnect
                );
            }
            return null;
        }
    }, [translations.bluetoothprinterdisconnected, translations.connecting, translations.printerconnected, translations.printersavedclicktoconnect]);

    // Initial mount auto-reconnect + user tap fallback
    useEffect(() => {
        let isMounted = true;
        const initConnect = async () => {
            if (localStorage.getItem("savoryops_bt_printer_autoconnect") === "true") {
                const session = await attemptReconnect();
                if (!session && isMounted) {
                    const onUserTap = async () => {
                        window.removeEventListener("pointerdown", onUserTap);
                        if (!printerSessionRef.current?.txCharacteristic) {
                            await attemptReconnect();
                        }
                    };
                    window.addEventListener("pointerdown", onUserTap, { once: true });
                }
            }
        };

        void initConnect();

        return () => {
            isMounted = false;
        };
    }, [attemptReconnect]);

    // Connect button handler
    const handleConnectPrinter = async (preferSaved = false) => {
        if (!isBluetoothSupported()) {
            setPrinterMessage(
                translations.bluetoothnotsupported
            );
            return;
        }

        setIsConnecting(true);
        setPrinterMessage("");

        try {
            let targetDevice = null;
            if (preferSaved) {
                const prevDevices = await getPreviousBluetoothDevices();
                const savedId = localStorage.getItem("savoryops_bt_printer_id");
                const sName = localStorage.getItem("savoryops_bt_printer_name");
                targetDevice =
                    prevDevices.find((d) => d.id === savedId) ||
                    prevDevices.find((d) => d.name === sName) ||
                    prevDevices[0];
            }

            const session = await connectBluetoothPrinter(targetDevice);
            setBluetoothDevice(session.device);
            setPrinterSession(session);
            printerSessionRef.current = session;
            setPrinterName(session.name);
            setSavedPrinterName(session.name);
            setIsConnecting(false);

            localStorage.setItem("savoryops_bt_printer_autoconnect", "true");
            if (session.device?.id) {
                localStorage.setItem("savoryops_bt_printer_id", session.device.id);
            }
            if (session.name) {
                localStorage.setItem("savoryops_bt_printer_name", session.name);
            }

            const modeDesc =
                session.printerType === "CAT_PRINTER"
                    ? " (Mini Thermal)"
                    : " (ESC/POS)";
            setPrinterMessage(
                `${translations.printerconnected}: ${session.name}${modeDesc}`
            );

            session.device.addEventListener("gattserverdisconnected", () => {
                setPrinterSession(null);
                printerSessionRef.current = null;
                setPrinterMessage(
                    translations.bluetoothprinterdisconnected
                );
                setTimeout(() => setPrinterMessage(""), 3500);
            });

            setTimeout(() => setPrinterMessage(""), 4000);
            return session;
        } catch (err) {
            console.error("Bluetooth connection error:", err);
            setIsConnecting(false);
            if (err.name !== "NotFoundError") {
                setPrinterMessage(
                    err.message || translations.failedtoconnectbluetoothprinter
                );
            }
            return null;
        }
    };

    // Disconnect button handler
    const handleDisconnectPrinter = () => {
        localStorage.removeItem("savoryops_bt_printer_autoconnect");
        localStorage.removeItem("savoryops_bt_printer_id");
        localStorage.removeItem("savoryops_bt_printer_name");
        setSavedPrinterName("");

        if (bluetoothDevice) {
            disconnectBluetoothPrinter(bluetoothDevice);
        }
        setBluetoothDevice(null);
        setPrinterSession(null);
        printerSessionRef.current = null;
        setPrinterName("");
        setIsConnecting(false);
        setPrinterMessage(translations.printerdisconnected);
        setTimeout(() => setPrinterMessage(""), 3000);
    };

    // Test print handler
    const handleTestPrint = async (customBranchTitle) => {
        let session = printerSessionRef.current;
        if (!session?.txCharacteristic) {
            session = await attemptReconnect();
        }
        if (!session?.txCharacteristic) {
            setPrinterMessage(translations.printerisnotconnected);
            return;
        }
        try {
            setPrinterMessage(translations.printingtestslip);
            await printTestSlip(session, customBranchTitle || defaultBranchTitle);
            setPrinterMessage(translations.testprintsent);
            setTimeout(() => setPrinterMessage(""), 3500);
        } catch (err) {
            console.error("Test print error:", err);
            setPrinterMessage(
                `${translations.testprintfailed}: ${err.message}`
            );
        }
    };

    return {
        bluetoothDevice,
        printerSession,
        printerSessionRef,
        savedPrinterName,
        printerName,
        isConnecting,
        printerMessage,
        attemptReconnect,
        handleConnectPrinter,
        handleDisconnectPrinter,
        handleTestPrint,
    };
};
