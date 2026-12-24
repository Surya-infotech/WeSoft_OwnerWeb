import { useCallback, useEffect, useRef, useState } from "react";
import {
  clearBluetoothPrinterState,
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  getPreviousBluetoothDevices,
  getSavedBluetoothPrinterState,
  isBluetoothSupported,
  printTestSlip,
  saveBluetoothPrinterState,
} from "../utils/bluetoothPrinter";

/** Manages Bluetooth thermal printer connection, auto-reconnect, and test printing. */
const usePosBluetoothPrinter = ({ translations, posPayload }) => {
  const [bluetoothDevice, setBluetoothDevice] = useState(null);
  const [printerSession, setPrinterSession] = useState(null);
  const [savedPrinterName, setSavedPrinterName] = useState(() => {
    return getSavedBluetoothPrinterState().name;
  });
  const [printerName, setPrinterName] = useState(() => {
    return getSavedBluetoothPrinterState().name;
  });
  const [isConnecting, setIsConnecting] = useState(() => {
    return getSavedBluetoothPrinterState().autoConnect;
  });
  const [printerMessage, setPrinterMessage] = useState("");
  const printerSessionRef = useRef(null);

  useEffect(() => {
    printerSessionRef.current = printerSession;
  }, [printerSession]);

  const attemptReconnect = useCallback(async () => {
    const {
      autoConnect: shouldAutoConnect,
      name: savedName,
      id: savedId,
    } = getSavedBluetoothPrinterState();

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
      setPrinterMessage(`${translations.connecting} ${matched.name || savedName}...`);

      await new Promise((r) => setTimeout(r, 500));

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
        `${translations.printerconnected}: ${session.name}${modeDesc}`,
      );

      session.device.addEventListener("gattserverdisconnected", () => {
        setPrinterSession(null);
        printerSessionRef.current = null;
        setPrinterMessage(translations.bluetoothprinterdisconnected);
        setTimeout(() => setPrinterMessage(""), 3500);
      });

      setTimeout(() => setPrinterMessage(""), 3500);
      return session;
    } catch (err) {
      console.warn("Auto-reconnect attempt:", err);
      setIsConnecting(false);
      if (savedName) {
        setPrinterMessage(translations.printersavedclicktoconnect);
      }
      return null;
    }
  }, [translations]);

  useEffect(() => {
    let isMounted = true;
    const initConnect = async () => {
      if (getSavedBluetoothPrinterState().autoConnect) {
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

  const handleConnectPrinter = async (preferSaved = false) => {
    if (!isBluetoothSupported()) {
      setPrinterMessage(translations.bluetoothnotsupported);
      return;
    }

    setIsConnecting(true);
    setPrinterMessage("");

    try {
      let targetDevice = null;
      if (preferSaved) {
        const prevDevices = await getPreviousBluetoothDevices();
        const { id: savedId, name: sName } = getSavedBluetoothPrinterState();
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

      saveBluetoothPrinterState(session);

      const modeDesc =
        session.printerType === "CAT_PRINTER"
          ? " (Mini Thermal)"
          : " (ESC/POS)";
      setPrinterMessage(
        `${translations.printerconnected}: ${session.name}${modeDesc}`,
      );

      session.device.addEventListener("gattserverdisconnected", () => {
        setPrinterSession(null);
        printerSessionRef.current = null;
        setPrinterMessage(translations.bluetoothprinterdisconnected);
        setTimeout(() => setPrinterMessage(""), 3500);
      });

      setTimeout(() => setPrinterMessage(""), 4000);
    } catch (err) {
      console.error("Bluetooth connection error:", err);
      setIsConnecting(false);
      if (err.name !== "NotFoundError") {
        setPrinterMessage(
          err.message || translations.failedtoconnectbluetoothprinter,
        );
      }
    }
  };

  const handleDisconnectPrinter = () => {
    clearBluetoothPrinterState();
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

  const handleTestPrint = async () => {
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
      const branchTitle =
        posPayload?.branchDetails?.branchname ||
        posPayload?.branchname ||
        "WeSoft";
      await printTestSlip(session, branchTitle);
      setPrinterMessage(translations.testprintsent);
      setTimeout(() => setPrinterMessage(""), 3500);
    } catch (err) {
      console.error("Test print error:", err);
      setPrinterMessage(`${translations.testprintfailed}: ${err.message}`);
    }
  };

  return {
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

export default usePosBluetoothPrinter;
