import SearchInput from "../../../Pages/Custom/SearchInput";
import StorefrontIcon from "@mui/icons-material/Storefront";
import PointOfSaleIcon from "@mui/icons-material/PointOfSale";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import VolumeOffIcon from "@mui/icons-material/VolumeOff";
import VolumeUpIcon from "@mui/icons-material/VolumeUp";
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isValidPhoneNumber } from "react-phone-number-input";
import { useNavigate } from "react-router-dom";
import PosShiftManagerModal from "./PosShiftManagerModal";
import PosTimeClockModal from "./PosTimeClockModal";
import PosMenuGrid from "./PosMenuGrid";
import PosCartSidebar from "./PosCartSidebar";
import PosSplitPaymentModal from "./PosSplitPaymentModal";
import PosBarcodeScannerModal from "./PosBarcodeScannerModal";
import PosAssignBarcodeModal from "./PosAssignBarcodeModal";
import PosWeightModal from "./PosWeightModal";
import PosPrinterToolbar from "./PosPrinterToolbar";
import PosStationShiftBar from "./PosStationShiftBar";
import { PosDietIcon, PosDealCard, PosItemCard } from "./PosCatalogCards";
import PosAddonModal from "./PosAddonModal";
import PosCouponModal from "./PosCouponModal";
import PosMembershipModal from "./PosMembershipModal";
import PayByQrLinkModal from "../Order/PayByQrLinkModal";
import "react-phone-number-input/style.css";
import { useLanguage } from "../../../Context/useLanguage";
import ToastContext from "../../../Context/ToastContext";
import { useAuth } from "../../../Middleware/Auth";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import usePermissions from "../../../Hooks/usePermissions";
import useBarcodeScannerListener from "../../../Hooks/useBarcodeScannerListener";
import useSubscriptionModules from "../../../Hooks/useSubscriptionModules";
import usePosDraftOrders from "../../../Hooks/usePosDraftOrders";
import useHorizontalDragScroll from "../../../Hooks/useHorizontalDragScroll";
import usePosBluetoothPrinter from "../../../Hooks/usePosBluetoothPrinter";
import usePosStationShift from "../../../Hooks/usePosStationShift";
import usePosPromotionsAndLookups from "../../../Hooks/usePosPromotionsAndLookups";
import PosSkeleton from "../../../Pages/Custom/PosSkeleton";
import WarningModal from "../../../Pages/Custom/WarningModal";
import BranchInactiveView from "../../Public/BranchInactiveView";
import "../../../Scss/Home/POS/pos.scss";
import "../../../Scss/Public/public-kot-display.scss";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import formatCurrency from "../../../utils/FormatCurrency";
import {
  buildBarcodeIndexMap,
  extractGiftCardQrToken,
  getScannerSoundMuted,
  lookupBarcodeFromIndex,
  normalizeBarcodeCode,
  playScanFeedbackSound,
  resolveScannedGiftCardItem,
  setScannerSoundMuted,
  verifyPosGiftCardQrBalance,
} from "../../../utils/barcodeUtils";
import {
  formatScaleWeightValue,
  isWeightedOrderItem,
} from "../../../utils/scaleBarcodeParser";
import { broadcastCustomerDisplayState } from "../../../utils/customerDisplaySync";
import {
  printOrderReceipt,
  DEFAULT_ORDER_PRINT_SETTINGS,
} from "../../../utils/bluetoothPrinter";
import {
  lineKey,
  getAddonsForItem,
  getItemDietKind,
  lineTotal,
  normalizeSpecialRequest,
  cartLinesMatchForMerge,
  getPOSCardPrice,
  orderTypeTabLabel,
  isDeliveryOrderTypeName,
  isDineInOrderTypeName,
  buildPosOrderTypeTabs,
  POS_PAYMENT_METHODS,
  isDealScheduleAvailable,
  buildQuickOrderPayload,
  buildPosReceiptPrintArgs,
  buildPosCfdTotals,
} from "./posOrderHelpers";

const PosOrder = ({
  selectedBranch,
  parentLoading = false,
  ownerId: propOwnerId,
  printerSlotId = null,
  isPublic = false,
  onBranchLoaded = null,
  onBranchInactive = null,
  stationId: propStationId = null,
  prefillReservation = null,
  onPrefillConsumed = null,
}) => {
  const { translations } = useLanguage();
  const toastCtx = useContext(ToastContext);
  const navigate = useNavigate();
  const { logoutUser, ownerId: authOwnerId } = useAuth();
  const { canEdit } = usePermissions();
  const { hasHrmsAccess, hasGiftCardsAccess, hasCashbackAccess, hasAiAccess } = useSubscriptionModules();
  const ownerId = propOwnerId || authOwnerId;
  const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
  const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
  const queryToken = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("token") : "";
  const token = localStorage.getItem(tokenName) || queryToken || "";

  const [posPayload, setPosPayload] = useState(null);
  const [loading, setLoading] = useState(false);
  const [warningMessage, setWarningMessage] = useState("");
  const [isBranchInactive, setIsBranchInactive] = useState(false);
  const [inactiveBranchName, setInactiveBranchName] = useState("");
  const [selectedCatIdx, setSelectedCatIdx] = useState(0);
  const [selectedMenuIdx, setSelectedMenuIdx] = useState(0);
  const [selectedDealFilter, setSelectedDealFilter] = useState("all");
  const [searchValue, setSearchValue] = useState("");
  const [selectedTables, setSelectedTables] = useState([]);
  const [orderTableError, setOrderTableError] = useState("");
  const [tablesList, setTablesList] = useState([]);

  const {
    cartLines,
    setCartLines,
    removeCartLine,
    adjustLineQty,
    updateLineSpecialRequest,
  } = usePosDraftOrders({ ownerId, selectedBranch });

  const [addonModalItem, setAddonModalItem] = useState(null);
  const [addonModalLineKey, setAddonModalLineKey] = useState(null);
  const [addonModalPackQty, setAddonModalPackQty] = useState(1);
  const [addonModalWeightMeta, setAddonModalWeightMeta] = useState(null);
  const [weightModalState, setWeightModalState] = useState(null);
  const [pickedAddonIds, setPickedAddonIds] = useState(() => new Set());
  const [scannerSoundMuted, setScannerSoundMutedState] = useState(() => getScannerSoundMuted());
  const [cameraScannerOpen, setCameraScannerOpen] = useState(false);
  const [assignBarcodeCode, setAssignBarcodeCode] = useState("");
  const [assignBarcodeModalOpen, setAssignBarcodeModalOpen] = useState(false);
  const [highlightedCartItemId, setHighlightedCartItemId] = useState(null);
  const highlightTimeoutRef = useRef(null);
  const [selectedOrderTypeId, setSelectedOrderTypeId] = useState("quick");
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [shouldPrintOnOrder, setShouldPrintOnOrder] = useState(false);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState(POS_PAYMENT_METHODS[1]?.id ?? "cash");
  const [posGatewayConfig, setPosGatewayConfig] = useState({ onlineEnabled: false, gateways: [] });
  const [selectedOnlineMode, setSelectedOnlineMode] = useState("counter");
  const [posQrSession, setPosQrSession] = useState(null);
  const [posQrLinkData, setPosQrLinkData] = useState(null);
  const qrPaymentCompletedRef = useRef(false);

  const [orderPhoneNumber, setOrderPhoneNumber] = useState("");
  const [orderPhoneError, setOrderPhoneError] = useState("");
  const [orderDeliveryAddress, setOrderDeliveryAddress] = useState("");
  const [orderDeliveryAddressError, setOrderDeliveryAddressError] = useState("");
  const [showPriceBreakdown, setShowPriceBreakdown] = useState(false);
  const [aiUpsellSuggestions, setAiUpsellSuggestions] = useState([]);

  const aiCartItemIdsKey = useMemo(
    () =>
      Array.from(
        new Set(
          cartLines
            .filter((l) => !l.isDeal && l.itemid)
            .map((l) => Number(l.itemid))
            .filter((n) => Number.isFinite(n) && n > 0)
        )
      )
        .sort((a, b) => a - b)
        .join(","),
    [cartLines]
  );

  useEffect(() => {
    const aiEnabled = Boolean(!isPublic && (posPayload?.modules?.aiassistant === true || hasAiAccess));
    if (!aiEnabled || !ownerId || !selectedBranch || !token || !aiCartItemIdsKey) {
      setAiUpsellSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${adminPanelBackendPath}/Owner/AI/PosUpsells/${ownerId}/${selectedBranch}?itemIds=${encodeURIComponent(aiCartItemIdsKey)}&limit=5`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
              "x-user": "admin",
            },
          }
        );
        if (!res.ok) {
          if (!cancelled) setAiUpsellSuggestions([]);
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (!cancelled) {
          setAiUpsellSuggestions(Array.isArray(data?.suggestions) ? data.suggestions : []);
        }
      } catch {
        if (!cancelled) setAiUpsellSuggestions([]);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [adminPanelBackendPath, aiCartItemIdsKey, hasAiAccess, isPublic, ownerId, posPayload?.modules?.aiassistant, selectedBranch, token]);

  const {
    routeStationId,
    posStations,
    selectedPosStationId,
    currentPosStation,
    posStationDropdownOptions,
    activeStationSyncId,
    activeShift,
    setActiveShift,
    activeShiftMetrics,
    fetchActiveShift,
    handleSwitchStation,
    shiftManagerModalOpen,
    setShiftManagerModalOpen,
    shiftManagerInitialMode,
    setShiftManagerInitialMode,
    timeClockModalOpen,
    setTimeClockModalOpen,
  } = usePosStationShift({
    ownerId,
    selectedBranch,
    isPublic,
    token,
    adminPanelBackendPath,
    propStationId,
  });

  const posHrmsEnabled =
    posPayload?.modules?.hrms !== undefined
      ? Boolean(posPayload.modules.hrms)
      : !isPublic && hasHrmsAccess;

  const {
    ref: menuStripRef,
    setRef: setMenuStripRef,
    isDraggingRef: isDraggingMenuRef,
    handleClickCapture: handleMenuClickCapture,
  } = useHorizontalDragScroll();

  const {
    ref: dealsStripRef,
    setRef: setDealsStripRef,
    isDraggingRef: isDraggingDealsRef,
    handleClickCapture: handleDealsClickCapture,
  } = useHorizontalDragScroll();

  useEffect(() => {
    if (menuStripRef.current) {
      const activeBtn = menuStripRef.current.querySelector(".pos-menu-chip.is-active");
      if (activeBtn) {
        activeBtn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
      }
    }
  }, [selectedMenuIdx, menuStripRef]);

  useEffect(() => {
    if (dealsStripRef.current) {
      const activeBtn = dealsStripRef.current.querySelector(".pos-deals-filter-chip.is-active");
      if (activeBtn) {
        activeBtn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
      }
    }
  }, [selectedDealFilter, dealsStripRef]);

  const renderDietIcon = useCallback(
    (item, fallbackItem = null) => (
      <PosDietIcon item={item} fallbackItem={fallbackItem} translations={translations} />
    ),
    [translations],
  );

  const {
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
  } = usePosBluetoothPrinter({ translations, posPayload });

  const [headerSlotEl, setHeaderSlotEl] = useState(() => {
    if (typeof document !== "undefined" && printerSlotId) {
      return document.getElementById(printerSlotId);
    }
    return null;
  });

  useLayoutEffect(() => {
    if (printerSlotId) {
      const el = document.getElementById(printerSlotId);
      if (el) {
        setHeaderSlotEl(el);
      } else {
        const timer = setTimeout(() => {
          const retryEl = document.getElementById(printerSlotId);
          if (retryEl) setHeaderSlotEl(retryEl);
        }, 50);
        return () => clearTimeout(timer);
      }
    } else {
      setHeaderSlotEl(null);
    }
  }, [printerSlotId]);

  const { branches } = useBranchFiscal();
  const activeBranch = useMemo(() => {
    if (!branches || branches.length === 0) {
      if (posPayload?.branchDetails || posPayload?.branchname) {
        return {
          _id: posPayload._id || posPayload.branch_id || selectedBranch,
          branchid: posPayload.branchid || selectedBranch,
          branchname: posPayload.branchDetails?.branchname || posPayload.branchname || "",
          businessname: posPayload.branchDetails?.businessname || posPayload.businessname || "",
          imageUrl: posPayload.branchDetails?.imageUrl || posPayload.imageUrl || "",
          address: posPayload.branchDetails?.address || posPayload.address || "",
          phone: posPayload.branchDetails?.phone || posPayload.phone || "",
          currency: posPayload.currency || "",
          currencysymbol: posPayload.currencysymbol || "",
        };
      }
      return null;
    }
    return (
      branches.find(
        (b) => b.branchid === selectedBranch || b._id === selectedBranch,
      ) || null
    );
  }, [branches, selectedBranch, posPayload]);

  const handleOpenCustomerDisplay = useCallback(() => {
    const stationIdentifier = currentPosStation?._id || activeStationSyncId;
    if (!stationIdentifier) {
      setWarningMessage(translations.pleaseselectstation);
      return;
    }
    const targetBranch = activeBranch?._id || selectedBranch || activeBranch?.branchid;
    const url = `${window.location.origin}/Public/CustomerDisplay/${ownerId}/${targetBranch}/${stationIdentifier}`;
    window.open(url, "CustomerDisplayWindow", "width=1200,height=800,menubar=no,toolbar=no,location=no,status=no");
  }, [currentPosStation, activeStationSyncId, ownerId, selectedBranch, activeBranch, translations]);

  useEffect(() => {
    const name = activeBranch?.branchname || posPayload?.branchname || posPayload?.branchDetails?.branchname || "";
    if (name && typeof onBranchLoaded === "function") {
      onBranchLoaded(name);
    }
  }, [activeBranch?.branchname, posPayload, onBranchLoaded]);

  const orderPrintSettingsRef = useRef(DEFAULT_ORDER_PRINT_SETTINGS);
  const [posBusinessLogo, setPosBusinessLogo] = useState("");

  useEffect(() => {
    if (activeBranch?.businessimageUrl || activeBranch?.businessImageUrl) {
      setPosBusinessLogo(activeBranch.businessimageUrl || activeBranch.businessImageUrl);
      return;
    }

    if (posPayload?.branchSetting?.orderPrintSetting) {
      orderPrintSettingsRef.current = {
        ...DEFAULT_ORDER_PRINT_SETTINGS,
        ...posPayload.branchSetting.orderPrintSetting,
      };
    }
    const publicLogo =
      posPayload?.branchDetails?.imageUrl ||
      posPayload?.imageUrl ||
      posPayload?.branchDetails?.businessimageUrl ||
      posPayload?.businessimageUrl;
    if (publicLogo && !posBusinessLogo) {
      setPosBusinessLogo(publicLogo);
    }

    if (!isPublic && token && ownerId) {
      fetch(`${adminPanelBackendPath}/Owner/Main/GetBusinesses/${ownerId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
      })
        .then((res) => res.json())
        .then((businesses) => {
          if (Array.isArray(businesses) && businesses.length > 0) {
            const targetId = activeBranch?.businessid;
            const targetName = activeBranch?.businessname;
            let matched = null;
            if (targetId) {
              matched = businesses.find(
                (b) => String(b.businessid) === String(targetId) || String(b._id) === String(targetId),
              );
            }
            if (!matched && targetName) {
              matched = businesses.find(
                (b) => String(b.businessname || "").trim().toLowerCase() === String(targetName).trim().toLowerCase(),
              );
            }
            if (!matched && businesses.length === 1) {
              matched = businesses[0];
            }
            if (matched?.imageUrl) {
              setPosBusinessLogo(matched.imageUrl);
              if (activeBranch) {
                activeBranch.businessimageUrl = matched.imageUrl;
                activeBranch.businessImageUrl = matched.imageUrl;
              }
            }
          }
        })
        .catch(() => { });
    }
  }, [activeBranch, selectedBranch, token, ownerId, adminPanelBackendPath]);

  useEffect(() => {
    const branchid = activeBranch?._id;
    if ((isPublic || (token && branchid)) && ownerId && branchid) {
      const headers = isPublic
        ? { "Content-Type": "application/json" }
        : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" };
      fetch(
        `${adminPanelBackendPath}/Owner/Main/PublicPosGetBranchSetting/${ownerId}/${branchid}`,
        { method: "GET", headers },
      )
        .then((res) => res.json())
        .then((data) => {
          if (data?.branchSetting?.orderPrintSetting) {
            orderPrintSettingsRef.current = {
              ...DEFAULT_ORDER_PRINT_SETTINGS,
              ...data.branchSetting.orderPrintSetting,
            };
          }
        })
        .catch((err) => {
          console.warn("Could not fetch branch order print setting:", err);
        });
    }
  }, [activeBranch, selectedBranch, ownerId, adminPanelBackendPath, token]);

  const canFetch = Boolean(ownerId && selectedBranch);

  const formattedItemCategories = useMemo(() => {
    const rawCategories = posPayload?.formattedItemCategories ?? [];
    return rawCategories
      .map((category) => {
        const validMenuGroups = (category.menuGroups ?? []).filter(
          (group) => group?.menuDetails && Boolean(group.menuDetails.menuname || group.menuDetails.name),
        );
        return { ...category, menuGroups: validMenuGroups };
      })
      .filter((category) => (category.menuGroups ?? []).length > 0);
  }, [posPayload]);

  const dealsBundles = useMemo(
    () => (Array.isArray(posPayload?.dealsBundles) ? posPayload.dealsBundles : []),
    [posPayload],
  );

  const branchStatus = posPayload?.branchStatus || null;
  const isBranchClosed = Boolean(branchStatus && !branchStatus.isOpen);
  const afterHours = posPayload?.branchSetting?.afterHoursOrdering || posPayload?.afterHoursOrdering;
  const isAfterHours = Boolean(afterHours?.status);
  const allowedAfterHoursTypes = useMemo(
    () => (afterHours?.allowedOrderTypes || []).map((t) => String(t).toLowerCase()),
    [afterHours],
  );

  const filteredDeals = useMemo(() => {
    if (selectedDealFilter === "all") return dealsBundles;
    return dealsBundles.filter((d) => (d.bundletype || "Combo") === selectedDealFilter);
  }, [dealsBundles, selectedDealFilter]);

  const orderTypeTabs = useMemo(() => buildPosOrderTypeTabs(posPayload), [posPayload]);

  const isDeliveryOrderType = useMemo(() => {
    if (selectedOrderTypeId === "quick") return false;
    const tab = orderTypeTabs.find((t) => t.id === selectedOrderTypeId);
    return isDeliveryOrderTypeName(tab?.ordertypename);
  }, [selectedOrderTypeId, orderTypeTabs]);

  const isDineInOrderType = useMemo(() => {
    if (selectedOrderTypeId === "quick") return false;
    const tab = orderTypeTabs.find((t) => t.id === selectedOrderTypeId);
    return isDineInOrderTypeName(tab?.ordertypename);
  }, [selectedOrderTypeId, orderTypeTabs]);

  const isUnlimitedDealAllowed = useMemo(
    () => selectedOrderTypeId === "quick" || isDineInOrderType,
    [selectedOrderTypeId, isDineInOrderType],
  );

  const currentTab = useMemo(
    () => orderTypeTabs.find((t) => t.id === selectedOrderTypeId),
    [orderTypeTabs, selectedOrderTypeId],
  );

  const isCurrentTabBlocked = useMemo(() => {
    if (!isBranchClosed) return false;
    if (!isAfterHours) return true;
    const tabName = String(currentTab?.ordertypename || "").toLowerCase();
    return !allowedAfterHoursTypes.includes(tabName);
  }, [isBranchClosed, isAfterHours, allowedAfterHoursTypes, currentTab]);

  const fetchBranchTables = useCallback(async () => {
    if (!ownerId || !selectedBranch) return;
    if (!isPublic && !token) return;
    try {
      const tablesUrl = isPublic
        ? `${adminPanelBackendPath}/Owner/Home/PublicPosGetTables/${ownerId}/${selectedBranch}`
        : `${adminPanelBackendPath}/Owner/ManageTable/GetTable/${ownerId}/${selectedBranch}`;
      const tablesHeaders = isPublic
        ? { "Content-Type": "application/json" }
        : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" };

      const res = await fetch(tablesUrl, { headers: tablesHeaders });
      if (res.ok) {
        const data = await res.json();
        const tables = Array.isArray(data?.tables) ? data.tables : [];
        setTablesList(tables.filter((t) => t.status === true || t.status === "true" || t.status === undefined));
      }
    } catch (err) {
      console.error("Error fetching tables for POS:", err);
    }
  }, [isPublic, token, adminPanelBackendPath, ownerId, selectedBranch]);

  useEffect(() => {
    if (Array.isArray(posPayload?.tables) && posPayload.tables.length > 0) {
      setTablesList((prev) => (prev.length === 0 ? posPayload.tables : prev));
    }
  }, [posPayload?.tables]);

  useEffect(() => {
    fetchBranchTables();
  }, [fetchBranchTables]);

  useEffect(() => {
    if (isDineInOrderType) {
      fetchBranchTables();
    }
  }, [isDineInOrderType, fetchBranchTables]);

  useEffect(() => {
    setSelectedTables([]);
    setOrderTableError("");
  }, [selectedBranch, selectedOrderTypeId]);

  const pendingPrefillTablesRef = useRef(null);
  const appliedPrefillKeyRef = useRef(null);

  useEffect(() => {
    setSelectedTables((prev) =>
      prev.filter((st) => {
        const found = (tablesList || []).find(
          (t) => String(t.tableid ?? t._id) === String(st.tableid ?? st.value),
        );
        return found
          ? (String(found.availiblity ?? "").toLowerCase() !== "occupied" || (Boolean(found.seatedReservation) && !found.hasActiveOrder))
          : true;
      }),
    );
  }, [tablesList]);

  const tableDropdownOptions = useMemo(() => {
    return (tablesList || []).map((t) => {
      const tableno = String(t.tableno ?? "");
      const areaname = String(t.areaname ?? "").trim();
      const rawOccupied = String(t.availiblity ?? "").toLowerCase() === "occupied";
      const seatedRes = t.seatedReservation || null;
      const isBlockedOccupied = rawOccupied && (!seatedRes || Boolean(t.hasActiveOrder));
      const warning = t.upcomingReservationWarning || null;
      const seatedTag = seatedRes && !t.hasActiveOrder
        ? ` - [${translations.seated}: Res #${seatedRes.reservationid}${seatedRes.customername ? ` · ${seatedRes.customername}` : ""}]`
        : "";
      const warningTag = !isBlockedOccupied && !seatedRes && warning
        ? ` - [Res #${warning.reservationid} @ ${warning.reservationtime}${warning.minutesUntil > 0 ? ` in ${warning.minutesUntil}m` : " (Grace)"}]`
        : "";
      const label = `${tableno}${areaname ? ` (${areaname})` : ""}${isBlockedOccupied ? ` - [${translations.occupied}]` : seatedTag}${warningTag}`;
      return {
        value: String(t.tableid ?? t._id),
        label,
        tableid: t.tableid ?? t._id,
        tableno: t.tableno,
        areaid: t.areaid,
        areaname: t.areaname,
        capacity: t.capacity,
        availiblity: t.availiblity,
        seatedReservation: seatedRes,
        upcomingReservationWarning: warning,
        disabled: isBlockedOccupied,
        isOccupied: isBlockedOccupied,
      };
    });
  }, [tablesList, translations]);

  useEffect(() => {
    if (!prefillReservation) return;
    const prefillKey = `${prefillReservation.reservationid}_${prefillReservation.branchid}`;
    if (appliedPrefillKeyRef.current === prefillKey) return;
    const dineInTab = orderTypeTabs.find((t) => isDineInOrderTypeName(t?.ordertypename));
    if (!dineInTab) return;

    appliedPrefillKeyRef.current = prefillKey;
    pendingPrefillTablesRef.current = Array.isArray(prefillReservation.tableIds)
      ? prefillReservation.tableIds.map(Number).filter(Boolean)
      : [];
    setSelectedOrderTypeId(dineInTab.id);
    if (prefillReservation.phone && !orderPhoneNumber) {
      setOrderPhoneNumber(String(prefillReservation.phone));
    }
  }, [prefillReservation, orderTypeTabs, orderPhoneNumber]);

  useEffect(() => {
    const ids = pendingPrefillTablesRef.current;
    if (!isDineInOrderType || !Array.isArray(ids) || ids.length === 0 || tableDropdownOptions.length === 0) {
      return;
    }
    const matched = tableDropdownOptions.filter((opt) => !opt.disabled && ids.includes(Number(opt.tableid)));
    if (matched.length > 0) {
      setSelectedTables(matched);
      pendingPrefillTablesRef.current = null;
      onPrefillConsumed?.();
    }
  }, [isDineInOrderType, tableDropdownOptions, onPrefillConsumed]);

  const selectedSeatedParties = useMemo(() => {
    const seen = new Map();
    for (const st of selectedTables || []) {
      const sr = st?.seatedReservation;
      if (sr && !seen.has(sr.reservationid)) {
        seen.set(sr.reservationid, sr);
      }
    }
    return Array.from(seen.values());
  }, [selectedTables]);

  const selectedTableWarnings = useMemo(
    () => (selectedTables || []).filter((st) => st?.upcomingReservationWarning),
    [selectedTables],
  );

  const availablePaymentMethods = useMemo(
    () => (isDeliveryOrderType ? POS_PAYMENT_METHODS.filter((m) => m.id !== "cash") : POS_PAYMENT_METHODS),
    [isDeliveryOrderType],
  );

  useEffect(() => {
    if (isDeliveryOrderType && selectedPaymentMethodId === "cash") {
      setSelectedPaymentMethodId("online");
    }
  }, [isDeliveryOrderType, selectedPaymentMethodId]);

  const gatewayBranchLookupId = posPayload?.branchid || activeBranch?.branchid || selectedBranch;

  useEffect(() => {
    if (!canFetch || !gatewayBranchLookupId || !adminPanelBackendPath) {
      setPosGatewayConfig({ onlineEnabled: false, gateways: [] });
      setSelectedOnlineMode("counter");
      return;
    }

    let cancelled = false;
    const loadActiveGateways = async () => {
      try {
        const gatewayEndpoint = ownerId
          ? `${adminPanelBackendPath}/Owner/Home/PublicPosGetActivePaymentGateways/${encodeURIComponent(ownerId)}/${encodeURIComponent(gatewayBranchLookupId)}`
          : `${adminPanelBackendPath}/Owner/Home/PublicPosGetActivePaymentGateways/${encodeURIComponent(gatewayBranchLookupId)}`;
        const res = await fetch(gatewayEndpoint, {
          headers: { "Content-Type": "application/json", "x-user": "admin" },
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        const gateways = Array.isArray(data?.gateways) ? data.gateways : [];
        const onlineEnabled = Boolean(data?.onlineEnabled) && gateways.length > 0;
        setPosGatewayConfig({ onlineEnabled, gateways });
        setSelectedOnlineMode(onlineEnabled ? gateways[0].id : "counter");
      } catch {
        if (!cancelled) {
          setPosGatewayConfig({ onlineEnabled: false, gateways: [] });
          setSelectedOnlineMode("counter");
        }
      }
    };

    loadActiveGateways();
    return () => {
      cancelled = true;
    };
  }, [canFetch, ownerId, gatewayBranchLookupId, adminPanelBackendPath]);

  useEffect(() => {
    if (orderTypeTabs.length === 0) return;
    setSelectedOrderTypeId((prev) => {
      const allowedTabs = orderTypeTabs.filter((t) => {
        if (!isBranchClosed) return true;
        if (!isAfterHours) return false;
        return allowedAfterHoursTypes.includes(String(t.ordertypename || "").toLowerCase());
      });

      if (allowedTabs.some((t) => t.id === prev)) return prev;
      if (allowedTabs.length > 0) return allowedTabs[0].id;
      return orderTypeTabs.some((t) => t.id === prev) ? prev : orderTypeTabs[0].id;
    });
  }, [orderTypeTabs, isBranchClosed, isAfterHours, allowedAfterHoursTypes]);

  useEffect(() => {
    if (!canFetch) {
      setPosPayload(null);
      return;
    }
    if (!isPublic && !CheckToken(token, logoutUser, navigate)) return;

    const loadItems = async () => {
      setLoading(true);
      setWarningMessage("");
      try {
        const itemDetailsUrl = isPublic
          ? `${adminPanelBackendPath}/Owner/Home/PublicPosGetItemDetails/${ownerId}/${selectedBranch}`
          : `${adminPanelBackendPath}/Owner/Home/GetItemDetails/${ownerId}/${selectedBranch}`;
        const itemDetailsHeaders = isPublic
          ? { "Content-Type": "application/json" }
          : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" };

        const response = await fetch(itemDetailsUrl, { method: "GET", headers: itemDetailsHeaders });
        const data = await response.json();

        if (response.status === 403 || data?.branchInactive) {
          setIsBranchInactive(true);
          const bName = data?.branchname || "";
          if (bName && typeof onBranchLoaded === "function") onBranchLoaded(bName);
          if (typeof onBranchInactive === "function") onBranchInactive(data);
          setInactiveBranchName(bName);
          setPosPayload(null);
          return;
        }

        setIsBranchInactive(false);
        setInactiveBranchName("");

        if (!isPublic && HandleUnauthorized(data, logoutUser, navigate)) {
          setPosPayload(null);
          return;
        }
        if (response.ok) {
          setPosPayload(data && typeof data === "object" ? data : null);
          setSelectedCatIdx(0);
          setSelectedMenuIdx(0);
          const bName = data?.branchname || data?.branchDetails?.branchname || "";
          if (bName && typeof onBranchLoaded === "function") onBranchLoaded(bName);
        } else {
          const errorMessages = {
            "Owner not found": translations.ownernotfound,
            "Server error": translations.servererror,
          };
          setWarningMessage(errorMessages[data.message] || translations.servererror);
          setPosPayload(null);
        }
      } catch {
        setWarningMessage(translations.servererror);
        setPosPayload(null);
      } finally {
        setLoading(false);
      }
    };

    loadItems();
  }, [canFetch, isPublic, adminPanelBackendPath, ownerId, selectedBranch, token, logoutUser, navigate, translations]);

  useEffect(() => {
    const n = formattedItemCategories.length;
    setSelectedCatIdx((idx) => {
      if (idx === "deals") return "deals";
      return Math.min(idx, Math.max(0, n - 1));
    });
  }, [formattedItemCategories.length]);

  const menuGroups = selectedCatIdx === "deals" ? [] : (formattedItemCategories[selectedCatIdx]?.menuGroups ?? []);
  const menuGroupCount = menuGroups.length;

  useEffect(() => {
    setSelectedMenuIdx((idx) => Math.min(idx, Math.max(0, menuGroupCount - 1)));
  }, [selectedCatIdx, menuGroupCount]);

  const visibleItems = menuGroups[selectedMenuIdx]?.itemDetails ?? [];

  const allCatalogItems = useMemo(() => {
    const itemMap = new Map();
    (formattedItemCategories ?? []).forEach((cat) => {
      (cat.menuGroups ?? []).forEach((group) => {
        (group.itemDetails ?? []).forEach((item) => {
          if (item && item.itemid != null && !itemMap.has(String(item.itemid))) {
            itemMap.set(String(item.itemid), {
              ...item,
              categoryName: cat.itemcategoryname || item.itemcategoryname || "",
              menuName: group.menuDetails?.menuname || item.menuname || "",
            });
          }
        });
      });
    });
    return Array.from(itemMap.values());
  }, [formattedItemCategories]);

  const searchMatchingItems = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    if (!q) return [];
    return allCatalogItems.filter((item) => {
      const name = String(item.itemname || "").toLowerCase();
      const desc = String(item.description || "").toLowerCase();
      const cat = String(item.categoryName || item.itemcategoryname || "").toLowerCase();
      const menu = String(item.menuName || item.menuname || "").toLowerCase();
      const diet = String(item.itemtype || item.foodtype || "").toLowerCase();
      const sku = String(item.sku || "").toLowerCase();
      const barcode = String(item.barcode || "").toLowerCase();
      const secMatch = Array.isArray(item.secondaryBarcodes) && item.secondaryBarcodes.some(
        (s) => String(s?.code || "").toLowerCase().includes(q),
      );
      return name.includes(q) || desc.includes(q) || cat.includes(q) || menu.includes(q) || diet.includes(q) || sku.includes(q) || barcode.includes(q) || secMatch;
    });
  }, [allCatalogItems, searchValue]);

  const barcodeIndexMap = useMemo(
    () => buildBarcodeIndexMap(allCatalogItems, posPayload?.scaleBarcodeConfig),
    [allCatalogItems, posPayload?.scaleBarcodeConfig],
  );

  const searchMatchingDeals = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    if (!q) return [];
    return dealsBundles.filter((deal) => {
      const name = String(deal.dealsbundlesname || deal.bundlename || deal.dealname || deal.name || "").toLowerCase();
      const desc = String(deal.description || "").toLowerCase();
      const type = String(deal.bundletype || "").toLowerCase();
      const itemsMatch = Array.isArray(deal.items) && deal.items.some(
        (it) => String(it.itemname || "").toLowerCase().includes(q),
      );
      return name.includes(q) || desc.includes(q) || type.includes(q) || itemsMatch;
    });
  }, [dealsBundles, searchValue]);

  const handleSelectCategory = (index) => {
    setSearchValue("");
    setSelectedCatIdx(index);
    setSelectedMenuIdx(0);
  };

  const formatPrice = useCallback(
    (amount) => {
      if (posPayload == null || amount === undefined || amount === null) return "";
      const dec = posPayload.decimal ?? 2;
      const thousand = posPayload.thousandseparator ?? ",";
      const decimalSep = posPayload.decimalseparator ?? ".";
      const symbol = posPayload.currencysymbol ?? "";
      const position = posPayload.currencyposition;
      return formatCurrency(amount, dec, thousand, decimalSep, symbol, position);
    },
    [posPayload],
  );

  const findItemById = useCallback(
    (itemid) => {
      if (itemid == null) return null;
      for (const cat of formattedItemCategories) {
        for (const g of cat.menuGroups ?? []) {
          const found = (g.itemDetails ?? []).find((it) => String(it.itemid) === String(itemid));
          if (found) return found;
        }
      }
      return null;
    },
    [formattedItemCategories],
  );

  useEffect(() => {
    if (!posPayload || cartLines.length === 0) return;
    setCartLines((prev) =>
      prev.map((line) => {
        if (line.isDeal) {
          const deal = dealsBundles.find((d) => String(d.dealsbundlesid) === String(line.dealsbundlesid));
          if (!deal) return line;
          const newPrice = getPOSCardPrice(deal, posPayload, selectedOrderTypeId);
          return line.price === newPrice ? line : { ...line, price: newPrice };
        }
        const item = findItemById(line.itemid);
        if (!item) return line;
        const newPrice = getPOSCardPrice(item, posPayload, selectedOrderTypeId);
        return line.price === newPrice ? line : { ...line, price: newPrice };
      }),
    );
  }, [selectedOrderTypeId, posPayload, findItemById, dealsBundles]);

  const pushDealCartLine = useCallback(
    (deal, addonsList = [], specialRequest = "") => {
      if (!deal || !isDealScheduleAvailable(deal)) return;
      if (String(deal.bundletype || "").toLowerCase() === "unlimited" && !isUnlimitedDealAllowed) {
        setWarningMessage(translations.unlimiteddealorderrestriction);
        return;
      }
      const newAddons = addonsList ?? [];
      const newSpecial = normalizeSpecialRequest(specialRequest);
      const displayPrice = getPOSCardPrice(deal, posPayload, selectedOrderTypeId);
      const dealLineItemId = `deal_${deal.dealsbundlesid}`;

      setCartLines((prev) => {
        const mergeIdx = prev.findIndex((l) =>
          cartLinesMatchForMerge(l, dealLineItemId, newAddons, newSpecial, true, deal.dealsbundlesid),
        );
        if (mergeIdx >= 0) {
          return prev.map((l, i) =>
            i === mergeIdx ? { ...l, quantity: Math.max(1, Number(l.quantity) || 1) + 1 } : l,
          );
        }

        return [
          ...prev,
          {
            key: lineKey(),
            itemid: dealLineItemId,
            itemname: deal.dealsbundlesname,
            itemtype: deal.itemtype || "Veg",
            dietKind: getItemDietKind(deal) || (String(deal.itemtype).toLowerCase().includes("non") ? "nonveg" : "veg"),
            isVeg: String(deal.itemtype || "").toLowerCase() === "veg",
            isveg: String(deal.itemtype || "").toLowerCase() === "veg",
            isNonVeg: String(deal.itemtype || "").toLowerCase().includes("non"),
            isnonveg: String(deal.itemtype || "").toLowerCase().includes("non"),
            price: displayPrice,
            taxes: deal.taxes || [],
            imageUrl: deal.imageUrl,
            addons: newAddons,
            quantity: 1,
            specialRequest: newSpecial,
            isDeal: true,
            dealsbundlesid: deal.dealsbundlesid,
            bundletype: deal.bundletype || "Combo",
            bundleItems: Array.isArray(deal.items)
              ? deal.items.map((it) => ({
                ...it,
                itemid: it.itemid,
                itemname: it.itemname || it.name || "",
                quantity: it.quantity ?? it.qty ?? 1,
                qty: it.quantity ?? it.qty ?? 1,
                isunlimited: Boolean(it.isunlimited ?? it.isUnlimited),
              }))
              : [],
          },
        ];
      });
    },
    [posPayload, selectedOrderTypeId, isUnlimitedDealAllowed, translations],
  );

  const pushCartLine = useCallback(
    (item, addonsList = [], specialRequest = "", quantityDelta = 1, weightMeta = null) => {
      const newAddons = addonsList ?? [];
      const newSpecial = normalizeSpecialRequest(specialRequest);
      const isWeightItem = isWeightedOrderItem(item);
      const rawDelta = Number(quantityDelta);
      const safeDelta = isWeightItem
        ? (Number.isFinite(rawDelta) && rawDelta > 0 ? rawDelta : 1)
        : Math.max(1, parseInt(quantityDelta, 10) || 1);

      setCartLines((prev) => {
        const mergeIdx = prev.findIndex((l) =>
          cartLinesMatchForMerge(l, item.itemid, newAddons, newSpecial, false, null, isWeightItem),
        );
        if (mergeIdx >= 0) {
          return prev.map((l, i) =>
            i === mergeIdx ? { ...l, quantity: Math.max(1, Number(l.quantity) || 1) + safeDelta } : l,
          );
        }

        return [
          ...prev,
          {
            key: lineKey(),
            itemid: item.itemid,
            itemname: item.itemname,
            menuid: item.menuid ?? item.menuId ?? null,
            itemtype: item.itemtype ?? item.itemType ?? item.foodtype ?? item.foodType ?? item.type,
            foodtype: item.foodtype ?? item.foodType,
            dietKind: item.dietKind ?? getItemDietKind(item),
            isVeg: item.isVeg,
            isveg: item.isveg,
            isNonVeg: item.isNonVeg,
            isnonveg: item.isnonveg,
            price: item.price,
            pricingMode: isWeightItem ? "weight" : "fixed",
            weightUnit: item.weightUnit || "kg",
            scannedBarcode: weightMeta?.scannedBarcode || "",
            scaleEmbeddedPrice:
              isWeightItem &&
                weightMeta?.scaleEmbeddedPrice != null &&
                Number.isFinite(Number(weightMeta.scaleEmbeddedPrice))
                ? Number(weightMeta.scaleEmbeddedPrice)
                : null,
            taxes: item.taxes || [],
            imageUrl: item.imageUrl,
            addons: newAddons,
            quantity: safeDelta,
            specialRequest: newSpecial,
          },
        ];
      });
    },
    [],
  );

  useEffect(() => () => {
    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
    }
  }, []);

  const triggerScanHighlight = useCallback((itemid) => {
    if (itemid == null) return;
    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
    }
    setHighlightedCartItemId(String(itemid));
    highlightTimeoutRef.current = setTimeout(() => {
      setHighlightedCartItemId(null);
    }, 1200);
  }, []);

  const cartSubtotal = useMemo(
    () => cartLines.reduce((sum, line) => sum + lineTotal(line), 0),
    [cartLines],
  );

  const cartItemCount = useMemo(
    () =>
      cartLines.reduce(
        (sum, l) => sum + (isWeightedOrderItem(l) ? 1 : Math.max(1, Number(l.quantity) || 1)),
        0,
      ),
    [cartLines],
  );

  const currentOrderTypeLabel = useMemo(() => {
    if (selectedOrderTypeId === "quick") return "Quick Order";
    const matched = (posPayload?.orderTypeDetails || []).find(
      (ot) => String(ot.ordertypeid) === String(selectedOrderTypeId),
    );
    return String(matched?.ordertypename || "").trim();
  }, [posPayload, selectedOrderTypeId]);

  const isCouponEnabled = Boolean(
    posPayload?.couponEnabled === true || posPayload?.modules?.coupon === true,
  );
  const isMembershipEnabled = Boolean(
    posPayload?.membershipEnabled === true || posPayload?.modules?.membership === true,
  );
  const isGiftCardsEnabled =
    posPayload?.giftCardsEnabled !== undefined
      ? Boolean(posPayload.giftCardsEnabled)
      : (posPayload?.modules?.giftcards !== undefined
        ? Boolean(posPayload.modules.giftcards)
        : (!isPublic && hasGiftCardsAccess));
  const isCashbackEnabled =
    posPayload?.modules?.cashback !== undefined
      ? Boolean(posPayload.modules.cashback)
      : (!isPublic && hasCashbackAccess);

  const {
    posGuestSummary,
    setPosGuestSummary,
    guestSummaryLoading,
    couponCodeInput,
    setCouponCodeInput,
    appliedCoupon,
    availableCoupons,
    couponError,
    setCouponError,
    couponValidating,
    couponDrawerOpen,
    memberCodeInput,
    setMemberCodeInput,
    appliedMembership,
    setAppliedMembership,
    memberLookupError,
    setMemberLookupError,
    memberValidating,
    membershipRemovedByUser,
    setMembershipRemovedByUser,
    memberDrawerOpen,
    setMemberDrawerOpen,
    loyaltyLookup,
    appliedGiftCards,
    setAppliedGiftCards,
    walletLookup,
    openMemberModal,
    closeMemberModal,
    handleApplyMembershipInput,
    eligibleCoupons,
    ineligibleCoupons,
    estimateCouponSaving,
    handleApplyCoupon,
    handleRemoveCoupon,
    openCouponModal,
    closeCouponModal,
    billingTaxComputation,
    posDepositSummary,
    posGrossDueAfterDeposit,
    posGiftCardPaid,
    posRemainingDue,
    resetPromotionsOnBranchChange,
    clearCartPromotions,
  } = usePosPromotionsAndLookups({
    ownerId,
    selectedBranch,
    isPublic,
    token,
    adminPanelBackendPath,
    posPayload,
    cartLines,
    cartSubtotal,
    selectedOrderTypeId,
    currentOrderTypeLabel,
    orderPhoneNumber,
    formatPrice,
    translations,
    logoutUser,
    navigate,
    isCouponEnabled,
    isMembershipEnabled,
    isCashbackEnabled,
    selectedSeatedParties,
  });

  useEffect(() => {
    setSelectedCatIdx(0);
    setSelectedMenuIdx(0);
    setSelectedDealFilter("all");
    setCartLines([]);
    setSearchValue("");
    resetPromotionsOnBranchChange();
    setOrderPhoneNumber("");
  }, [selectedBranch]);

  // Real-time synchronization to Customer Facing Display (CFD)
  useEffect(() => {
    if (!activeStationSyncId) return;

    const tabForCfd = orderTypeTabs.find((t) => t.id === selectedOrderTypeId);
    const orderTypeName = tabForCfd
      ? (orderTypeTabLabel(tabForCfd, translations) || tabForCfd.ordertypename)
      : translations.quickorder;

    const isPaymentScreen = paymentModalOpen || Boolean(posQrSession);
    const currentState = isPaymentScreen
      ? "PAYMENT"
      : cartLines.length > 0
        ? "CART_ACTIVE"
        : "IDLE";

    const activeGatewayDef = posQrSession
      ? posGatewayConfig.gateways.find((g) => g.id === (posQrLinkData?.provider || posQrSession.provider))
      : posGatewayConfig.gateways.find((g) => g.id === selectedOnlineMode);

    broadcastCustomerDisplayState({
      ownerId,
      branchId: selectedBranch,
      stationId: activeStationSyncId,
      state: currentState,
      orderType: orderTypeName,
      cartLines: cartLines.map((l) => ({
        cartLineKey: l.cartLineKey || l.key,
        itemname: l.itemname || l.name,
        itemprice: l.itemprice,
        price: l.price,
        quantity: l.quantity,
        addons: l.addons,
        specialRequest: l.specialRequest,
        isDeal: l.isDeal,
        bundleItems: l.bundleItems,
        bundletype: l.bundletype,
        itemtype: l.itemtype,
        isVeg: l.isVeg,
        isveg: l.isveg,
      })),
      totals: buildPosCfdTotals(billingTaxComputation, posGiftCardPaid, posRemainingDue),
      paymentInfo: posQrSession
        ? {
          method: "online",
          provider: posQrLinkData?.provider || posQrSession.provider || "",
          providerLabel: activeGatewayDef?.name || translations[posQrLinkData?.provider || posQrSession.provider] || "",
          transactionRef: posQrLinkData?.transactionRef || "",
          paymentUrl: posQrLinkData?.paymentUrl || "",
          qrCodeDataUrl: posQrLinkData?.qrCodeDataUrl || "",
          orderNo: posQrSession.orderNo || "",
          tenderedAmount: Number(posRemainingDue || 0),
          changeDue: 0,
          isProcessing: true,
        }
        : paymentModalOpen
          ? {
            method: posRemainingDue <= 0 && posGiftCardPaid > 0 ? "giftcard" : selectedPaymentMethodId,
            ...(selectedPaymentMethodId === "online" && selectedOnlineMode !== "counter" && posRemainingDue > 0
              ? {
                provider: selectedOnlineMode,
                providerLabel: activeGatewayDef?.name || translations[selectedOnlineMode] || "",
              }
              : {}),
            tenderedAmount: Number(posRemainingDue || 0),
            changeDue: 0,
            isProcessing: orderSubmitting,
          }
          : null,
      backendUrl: adminPanelBackendPath,
    });
  }, [
    activeStationSyncId,
    cartLines,
    billingTaxComputation,
    paymentModalOpen,
    posQrSession,
    posQrLinkData,
    posGatewayConfig.gateways,
    selectedPaymentMethodId,
    selectedOnlineMode,
    orderSubmitting,
    selectedOrderTypeId,
    orderTypeTabs,
    ownerId,
    selectedBranch,
    adminPanelBackendPath,
    translations,
    posDepositSummary,
    posGiftCardPaid,
    posRemainingDue,
  ]);

  const handleQuickAdd = (item) => {
    const displayPrice = getPOSCardPrice(item, posPayload, selectedOrderTypeId);
    if (isWeightedOrderItem(item)) {
      if (item.allowManualWeightEntry === false) {
        playScanFeedbackSound("error", scannerSoundMuted);
        toastCtx?.showToast?.(translations.manualweightdisabledscanbarcode, { severity: "warning" });
        return;
      }
      setWeightModalState({ item, unitPrice: displayPrice, initialWeight: "", editLineKey: null });
      return;
    }
    pushCartLine({ ...item, price: displayPrice }, []);
  };

  const handleQuickAddDeal = (deal) => {
    if (!isDealScheduleAvailable(deal)) return;
    pushDealCartLine(deal, []);
  };

  const handleAddonClick = (item) => {
    if (isWeightedOrderItem(item)) {
      handleQuickAdd(item);
      return;
    }
    const addons = getAddonsForItem(item);
    if (addons.length === 0) {
      setWarningMessage(translations.addonnotfound);
      return;
    }
    setAddonModalLineKey(null);
    setAddonModalPackQty(1);
    setAddonModalItem(item);
    setPickedAddonIds(new Set());
  };

  const toggleScannerSoundMuted = useCallback(() => {
    setScannerSoundMutedState((prev) => {
      const next = !prev;
      setScannerSoundMuted(next);
      return next;
    });
  }, []);

  const applyScannedItem = useCallback(
    (matchedEntry) => {
      const item = matchedEntry?.item;
      if (!item) return null;
      const displayPrice = getPOSCardPrice(item, posPayload, selectedOrderTypeId);
      const addons = getAddonsForItem(item);

      if (matchedEntry?.matchedBy === "scale_barcode" && matchedEntry?.scaleData) {
        const scaleData = matchedEntry.scaleData;
        const unit = item.weightUnit || "kg";
        let resolvedWeight = 1;
        let embeddedPrice = null;

        if (scaleData.mode === "weight_embedded" && scaleData.parsedWeight > 0) {
          resolvedWeight = scaleData.parsedWeight;
        } else if (scaleData.mode === "price_embedded" && scaleData.parsedPrice > 0) {
          embeddedPrice = scaleData.useExactEmbeddedPrice !== false ? scaleData.parsedPrice : null;
          resolvedWeight = displayPrice > 0
            ? (parseFloat((scaleData.parsedPrice / displayPrice).toFixed(3)) || 0.001)
            : 1;
        }

        const weightMeta = {
          scannedBarcode: scaleData.code || "",
          scaleEmbeddedPrice: embeddedPrice,
          weight: resolvedWeight,
        };
        const weightSuffix = ` (${formatScaleWeightValue(resolvedWeight, unit)})`;

        if (addons.length > 0) {
          playScanFeedbackSound("addon", scannerSoundMuted);
          setAddonModalLineKey(null);
          setAddonModalPackQty(1);
          setAddonModalWeightMeta(weightMeta);
          setAddonModalItem(item);
          setPickedAddonIds(new Set());
          return {
            status: "addon",
            message: `${item.itemname}${weightSuffix} — ${translations.addonselect}`,
          };
        }

        pushCartLine({ ...item, price: displayPrice, pricingMode: "weight" }, [], "", resolvedWeight, weightMeta);
        triggerScanHighlight(item.itemid);
        playScanFeedbackSound("success", scannerSoundMuted);
        const addedText = `${translations.added}: ${item.itemname}${weightSuffix}`;
        toastCtx?.showSuccess?.(addedText, { autoHideDuration: 1800 });
        return { status: "added", message: addedText };
      }

      if (isWeightedOrderItem(item)) {
        if (item.allowManualWeightEntry === false) {
          playScanFeedbackSound("error", scannerSoundMuted);
          const msg = translations.manualweightdisabledscanbarcode;
          toastCtx?.showToast?.(msg, { severity: "warning" });
          return { status: "error", message: msg };
        }
        playScanFeedbackSound("addon", scannerSoundMuted);
        setWeightModalState({ item, unitPrice: displayPrice, initialWeight: "", editLineKey: null });
        return { status: "weight_required", message: `${item.itemname} — ${translations.enterweightfortare}` };
      }

      const packQty = Math.max(1, Number(matchedEntry?.packQty) || 1);
      const qtySuffix = packQty > 1 ? ` (×${packQty})` : "";

      if (addons.length > 0) {
        playScanFeedbackSound("addon", scannerSoundMuted);
        setAddonModalLineKey(null);
        setAddonModalPackQty(packQty);
        setAddonModalWeightMeta(null);
        setAddonModalItem(item);
        setPickedAddonIds(new Set());
        return { status: "addon", message: `${item.itemname}${qtySuffix} — ${translations.addonselect}` };
      }

      pushCartLine({ ...item, price: displayPrice }, [], "", packQty);
      triggerScanHighlight(item.itemid);
      playScanFeedbackSound("success", scannerSoundMuted);
      const addedText = `${translations.added}: ${item.itemname}${qtySuffix}`;
      toastCtx?.showSuccess?.(addedText, { autoHideDuration: 1800 });
      return { status: "added", message: addedText };
    },
    [posPayload, pushCartLine, scannerSoundMuted, selectedOrderTypeId, toastCtx, translations.added, translations.addonselect, translations.enterweightfortare, translations.manualweightdisabledscanbarcode, triggerScanHighlight],
  );

  const handleBarcodeScan = useCallback(
    async (rawCode) => {
      const cleanCode = normalizeBarcodeCode(rawCode);
      if (!cleanCode || !posPayload) return null;

      if (normalizeBarcodeCode(searchValue) === cleanCode) {
        setSearchValue("");
      }

      const scannedGcQr = extractGiftCardQrToken(cleanCode);
      if (scannedGcQr) {
        if (!isGiftCardsEnabled) {
          playScanFeedbackSound("error", scannerSoundMuted);
          const msg = translations.servererror;
          toastCtx?.showToast?.(msg, { severity: "error" });
          return { status: "error", message: msg };
        }
        try {
          const checkRes = await verifyPosGiftCardQrBalance({
            backendUrl: adminPanelBackendPath,
            ownerId,
            branchId: selectedBranch,
            isPublic,
            token,
            qrToken: scannedGcQr,
          });
          if (!checkRes.ok || !checkRes.giftCard) {
            playScanFeedbackSound("error", scannerSoundMuted);
            const msg = checkRes.message || translations.gcentercoderequired;
            toastCtx?.showToast?.(msg, { severity: "error" });
            return { status: "error", message: msg };
          }
          const resolved = resolveScannedGiftCardItem({
            giftCard: checkRes.giftCard,
            qrToken: checkRes.qrToken,
            grossDue: posGrossDueAfterDeposit,
            appliedGiftCards,
          });
          if (resolved.errorKey) {
            const msg = translations[resolved.errorKey];
            playScanFeedbackSound("error", scannerSoundMuted);
            toastCtx?.showToast?.(msg, {
              severity: resolved.errorKey === "gcalreadyapplied" ? "warning" : "error",
            });
            return { status: "error", message: msg };
          }
          setAppliedGiftCards((prev) => [...prev, resolved.entry]);
          playScanFeedbackSound("success", scannerSoundMuted);
          const okMsg = `${checkRes.giftCard.maskedCode} (${formatPrice(checkRes.giftCard.currentBalance)})`;
          toastCtx?.showToast?.(`${translations.giftcards}: ${okMsg}`, { severity: "success" });
          return { status: "added", message: okMsg };
        } catch {
          playScanFeedbackSound("error", scannerSoundMuted);
          toastCtx?.showToast?.(translations.servererror, { severity: "error" });
          return { status: "error", message: translations.servererror };
        }
      }

      let matched = lookupBarcodeFromIndex(barcodeIndexMap, cleanCode);

      if (!matched && !isPublic && token && ownerId && selectedBranch && adminPanelBackendPath) {
        try {
          const res = await fetch(
            `${adminPanelBackendPath}/Owner/Menu/LookupBarcode/${encodeURIComponent(ownerId)}/${encodeURIComponent(selectedBranch)}/${encodeURIComponent(cleanCode)}`,
            {
              method: "GET",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
                "x-user": "admin",
              },
            },
          );
          if (res.ok) {
            const data = await res.json();
            if (data?.found && data?.item) {
              matched = {
                item: data.item,
                matchedBy: data.matchedBy || "barcode",
                matchedCode: data.matchedCode || cleanCode,
                packQty: Math.max(1, Number(data.packQty) || 1),
                label: data.label || "",
                scaleData: data.scaleData || null,
              };
            }
          }
        } catch {
          /* ignore network lookup fallback failure; report unmapped below */
        }
      }

      if (matched) {
        return applyScannedItem(matched);
      }

      playScanFeedbackSound("error", scannerSoundMuted);
      const notFoundMsg = (translations.barcodenotmapped || "").replace("{code}", cleanCode);

      const canQuickAssign = !isPublic && Boolean(token) && canEdit("item");
      toastCtx?.showToast?.(notFoundMsg, {
        severity: "error",
        autoHideDuration: canQuickAssign ? 6500 : 4000,
        action: canQuickAssign ? (
          <button
            type="button"
            className="pos-toast-assign-btn"
            onClick={() => {
              toastCtx?.hideToast?.();
              setAssignBarcodeCode(cleanCode);
              setAssignBarcodeModalOpen(true);
            }}
          >
            {translations.assigntoexistingitem}
          </button>
        ) : undefined,
      });

      return { status: "not_found", message: notFoundMsg };
    },
    [
      adminPanelBackendPath,
      appliedGiftCards,
      applyScannedItem,
      barcodeIndexMap,
      canEdit,
      formatPrice,
      isGiftCardsEnabled,
      isPublic,
      ownerId,
      posGrossDueAfterDeposit,
      posPayload,
      scannerSoundMuted,
      searchValue,
      selectedBranch,
      toastCtx,
      token,
      translations.assigntoexistingitem,
      translations.barcodenotmapped,
      translations.gcalreadyapplied,
      translations.gcentercoderequired,
      translations.gczerobalance,
      translations.giftcards,
      translations.servererror,
    ],
  );

  const handleBarcodeAssigned = useCallback(
    ({ updatedItem, code, mode, packQty, label }) => {
      if (!updatedItem) return;
      const targetItemId = updatedItem.itemid;

      setPosPayload((prev) => {
        if (!prev || !Array.isArray(prev.formattedItemCategories)) return prev;
        return {
          ...prev,
          formattedItemCategories: prev.formattedItemCategories.map((cat) => ({
            ...cat,
            menuGroups: (cat.menuGroups || []).map((group) => ({
              ...group,
              itemDetails: (group.itemDetails || []).map((it) => {
                if (String(it.itemid) !== String(targetItemId)) return it;
                return {
                  ...it,
                  sku: updatedItem.sku ?? it.sku ?? "",
                  barcode: updatedItem.barcode ?? it.barcode ?? "",
                  secondaryBarcodes: Array.isArray(updatedItem.secondaryBarcodes)
                    ? updatedItem.secondaryBarcodes
                    : it.secondaryBarcodes || [],
                };
              }),
            })),
          })),
        };
      });

      const branchItem = allCatalogItems.find((it) => String(it.itemid) === String(targetItemId));
      toastCtx?.showSuccess?.(`${translations.barcodeassigned}: ${updatedItem.itemname}`);

      if (branchItem) {
        const mergedBranchItem = {
          ...branchItem,
          sku: updatedItem.sku ?? branchItem.sku ?? "",
          barcode: updatedItem.barcode ?? branchItem.barcode ?? "",
          secondaryBarcodes: Array.isArray(updatedItem.secondaryBarcodes)
            ? updatedItem.secondaryBarcodes
            : branchItem.secondaryBarcodes || [],
        };
        applyScannedItem({
          item: mergedBranchItem,
          matchedBy: mode === "secondary" ? "secondary_barcode" : "barcode",
          matchedCode: code,
          packQty: mode === "secondary" ? Math.max(1, Number(packQty) || 1) : 1,
          label: label || "",
        });
      }
    },
    [allCatalogItems, applyScannedItem, toastCtx, translations.barcodeassigned],
  );

  const isScannerListenerEnabled =
    Boolean(posPayload) &&
    !isBranchInactive &&
    !loading &&
    !parentLoading &&
    !addonModalItem &&
    !paymentModalOpen &&
    !couponDrawerOpen &&
    !memberDrawerOpen &&
    !posQrSession &&
    !shiftManagerModalOpen &&
    !timeClockModalOpen &&
    !cameraScannerOpen &&
    !assignBarcodeModalOpen &&
    !weightModalState &&
    !warningMessage;

  useBarcodeScannerListener({
    onScan: (code) => handleBarcodeScan(code),
    enabled: isScannerListenerEnabled,
  });

  const handleDealAddonClick = (deal) => {
    if (!isDealScheduleAvailable(deal)) return;
    if (String(deal.bundletype || "").toLowerCase() === "unlimited" && !isUnlimitedDealAllowed) {
      setWarningMessage(translations.unlimiteddealorderrestriction);
      return;
    }
    const addons = getAddonsForItem(deal);
    if (addons.length === 0) {
      pushDealCartLine(deal);
      return;
    }
    setAddonModalLineKey(null);
    setAddonModalItem({
      ...deal,
      isDeal: true,
      itemid: `deal_${deal.dealsbundlesid}`,
      itemname: deal.dealsbundlesname,
    });
    setPickedAddonIds(new Set());
  };

  const openEditAddonsForLine = (line) => {
    if (line.isDeal) {
      const deal = dealsBundles.find((d) => String(d.dealsbundlesid) === String(line.dealsbundlesid));
      const addons = deal ? getAddonsForItem(deal) : [];
      if (!deal || addons.length === 0) {
        setWarningMessage(translations.addonnotfound);
        return;
      }
      setAddonModalItem({
        ...deal,
        isDeal: true,
        itemid: `deal_${deal.dealsbundlesid}`,
        itemname: deal.dealsbundlesname,
      });
      setAddonModalLineKey(line.key);
      setPickedAddonIds(new Set((line.addons ?? []).map((a) => a.id)));
      return;
    }
    const item = findItemById(line.itemid);
    const addons = item ? getAddonsForItem(item) : [];
    if (!item || addons.length === 0) {
      setWarningMessage(translations.addonnotfound);
      return;
    }
    setAddonModalItem(item);
    setAddonModalLineKey(line.key);
    setPickedAddonIds(new Set((line.addons ?? []).map((a) => a.id)));
  };

  const togglePickedAddon = (id) => {
    setPickedAddonIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirmAddons = () => {
    if (!addonModalItem) return;
    const all = getAddonsForItem(addonModalItem);
    const selected = all.filter((a) => pickedAddonIds.has(a.id));
    const displayPrice = getPOSCardPrice(addonModalItem, posPayload, selectedOrderTypeId);
    if (addonModalItem.isDeal) {
      if (addonModalLineKey) {
        setCartLines((prev) =>
          prev.map((l) => (l.key === addonModalLineKey ? { ...l, price: displayPrice, addons: selected } : l)),
        );
      } else {
        pushDealCartLine({ ...addonModalItem, price: displayPrice }, selected);
      }
    } else if (addonModalLineKey) {
      setCartLines((prev) =>
        prev.map((l) => (l.key === addonModalLineKey ? { ...l, price: displayPrice, addons: selected } : l)),
      );
    } else if (addonModalWeightMeta) {
      pushCartLine(
        { ...addonModalItem, price: displayPrice, pricingMode: "weight" },
        selected,
        "",
        addonModalWeightMeta.weight,
        addonModalWeightMeta,
      );
    } else {
      pushCartLine({ ...addonModalItem, price: displayPrice }, selected, "", addonModalPackQty);
    }
    setAddonModalItem(null);
    setAddonModalLineKey(null);
    setAddonModalPackQty(1);
    setAddonModalWeightMeta(null);
    setPickedAddonIds(new Set());
  };

  const closeAddonModal = () => {
    setAddonModalItem(null);
    setAddonModalLineKey(null);
    setAddonModalPackQty(1);
    setAddonModalWeightMeta(null);
    setPickedAddonIds(new Set());
  };

  const validateBeforeSubmit = useCallback(() => {
    if (cartLines.length === 0 || orderSubmitting) return false;
    if (!isPublic && !CheckToken(token, logoutUser, navigate)) return false;
    if (!ownerId || !selectedBranch) {
      setWarningMessage(translations.branchselect);
      return false;
    }
    if (!posPayload) {
      setWarningMessage(translations.nodatafound);
      return false;
    }
    if (isCurrentTabBlocked) {
      setWarningMessage(`${currentTab?.ordertypename || translations.thisordertype} ${translations.notavailableafterhours}`);
      return false;
    }
    if (!isUnlimitedDealAllowed) {
      const hasUnlimitedDeal = cartLines.some(
        (l) => l.isDeal && String(l.bundletype || "").toLowerCase() === "unlimited",
      );
      if (hasUnlimitedDeal) {
        setWarningMessage(translations.unlimiteddealorderrestrictioncart || translations.unlimiteddealorderrestriction);
        return false;
      }
    }
    return true;
  }, [cartLines, orderSubmitting, isPublic, token, logoutUser, navigate, ownerId, selectedBranch, posPayload, translations, isUnlimitedDealAllowed, isCurrentTabBlocked, currentTab]);

  const buildQuickOrderBody = useCallback(
    () =>
      buildQuickOrderPayload({
        cartLines,
        cartSubtotal,
        posPayload,
        translations,
        selectedOrderTypeId,
        orderTypeTabs,
        findItemById,
        billingTaxComputation,
        appliedMembership,
        membershipRemovedByUser,
        appliedGiftCards,
      }),
    [cartLines, cartSubtotal, posPayload, translations, selectedOrderTypeId, orderTypeTabs, findItemById, billingTaxComputation, appliedMembership, membershipRemovedByUser, appliedGiftCards],
  );

  const resetPosOrderForm = useCallback(() => {
    setPaymentModalOpen(false);
    setOrderPhoneNumber("");
    setOrderPhoneError("");
    setPosGuestSummary(null);
    setOrderDeliveryAddress("");
    setOrderDeliveryAddressError("");
    setSelectedTables([]);
    setOrderTableError("");
    setCartLines([]);
    clearCartPromotions();
  }, [clearCartPromotions, setPosGuestSummary]);

  const broadcastOrderCompletedToDisplay = useCallback(
    ({ orderTypeName, billingSnapshot, methodId, createdOrder, paymentConfirmed = false }) => {
      broadcastCustomerDisplayState({
        ownerId,
        branchId: selectedBranch,
        stationId: activeStationSyncId,
        state: "ORDER_SUCCESS",
        orderType: orderTypeName,
        cartLines: [],
        totals: {
          overallDiscount: billingSnapshot?.discountAmount || 0,
          couponCode: billingSnapshot?.coupon?.couponcode || "",
          couponDiscountType: billingSnapshot?.coupon?.discounttype || "",
          couponDiscountValue: Number(billingSnapshot?.coupon?.discountvalue || 0),
          membershipDiscount: billingSnapshot?.membershipDiscountAmount || 0,
          membershipAllowanceSavings: Number(billingSnapshot?.membership?.allowanceSavings || 0),
          membershipPlanDiscount: Number(
            billingSnapshot?.membership?.orderDiscount ?? billingSnapshot?.membership?.discountamount ?? 0,
          ),
          membershipCode: billingSnapshot?.membership?.memberCode || "",
          membershipBadgeText: billingSnapshot?.membership?.badgeText || "",
          membershipPlanName: billingSnapshot?.membership?.planname || "",
          loyaltyDiscount: createdOrder?.loyaltyPointsDiscount ?? billingSnapshot?.loyaltyPointsDiscount ?? 0,
          loyaltyPointsRedeemed: createdOrder?.loyalty?.pointsRedeemed ?? 0,
          loyaltyEstimatedEarnPoints: createdOrder?.loyalty?.pointsEarned ?? billingSnapshot?.estimatedEarnPoints ?? 0,
          grandTotal: billingSnapshot?.grandTotal || 0,
        },
        paymentInfo: { method: methodId, paymentConfirmed },
        orderSuccess: {
          orderNo: createdOrder?.orderNo || createdOrder?.orderno || "",
          tokenNo: createdOrder?.tokenNo || createdOrder?.tokenno || "",
          paymentConfirmed,
          completedAt: new Date().toISOString(),
        },
        backendUrl: adminPanelBackendPath,
      });

      setTimeout(() => {
        broadcastCustomerDisplayState({
          ownerId,
          branchId: selectedBranch,
          stationId: activeStationSyncId,
          state: "IDLE",
          cartLines: [],
          totals: { grandTotal: 0 },
          paymentInfo: null,
          orderSuccess: null,
          backendUrl: adminPanelBackendPath,
        });
      }, 9000);
    },
    [ownerId, selectedBranch, activeStationSyncId, adminPanelBackendPath],
  );

  const printCompletedOrderReceipt = useCallback(
    async ({ createdOrder, body, cartSnapshot, billingSnapshot, effectiveTables, phoneNumber, paymentMethod }) => {
      try {
        const { branchInfo, receiptOrderData } = buildPosReceiptPrintArgs({
          createdOrder,
          body,
          cartSnapshot,
          billingSnapshot,
          effectiveTables,
          phoneNumber,
          paymentMethod,
          activeBranch,
          posPayload,
          posBusinessLogo,
          orderPrintSetting: orderPrintSettingsRef.current,
          orderTypeTabs,
          selectedOrderTypeId,
          isDineInOrderType,
        });

        let session = printerSessionRef.current;
        if (!session?.txCharacteristic && savedPrinterName) {
          session = await attemptReconnect();
        }
        await printOrderReceipt(
          receiptOrderData,
          branchInfo,
          orderPrintSettingsRef.current,
          session || printerSessionRef.current,
        );
      } catch (printErr) {
        console.error("Print receipt error:", printErr);
      }
    },
    [activeBranch, posPayload, posBusinessLogo, orderTypeTabs, selectedOrderTypeId, isDineInOrderType, savedPrinterName, attemptReconnect],
  );

  const submitOrderToApi = useCallback(
    async (
      { paymentMethod, phoneNumber, deliveryAddress, tables, deferOnlinePayment = false, gatewayProvider = "auto" },
      { closePaymentModalOnSuccess = false, shouldPrint = false } = {},
    ) => {
      if (posStations.length > 0 && !activeShift) {
        setShiftManagerInitialMode("OPEN");
        setShiftManagerModalOpen(true);
        setWarningMessage(translations.openregistershiftbeforeorder);
        return;
      }

      if (!validateBeforeSubmit()) return;

      const base = buildQuickOrderBody();
      const trimmedAddress = String(deliveryAddress ?? "").trim();
      const effectiveTables = tables !== undefined ? tables : selectedTables;

      const body = {
        ...base,
        paymentMethod: paymentMethod ?? "",
        phoneNumber: phoneNumber ?? "",
        ...(deferOnlinePayment ? { deferOnlinePayment: true } : {}),
        ...(currentPosStation ? {
          posstationid: currentPosStation.posstationid ? Number(currentPosStation.posstationid) : undefined,
          posstationname: currentPosStation.posstationname || undefined,
        } : {}),
        ...(activeShift?.registershiftid != null
          ? { registershiftid: activeShift.registershiftid }
          : (activeShift?._id ? { registershiftid: activeShift._id } : {})),
        ...(activeShift?.openedByEmployeeName ? { employeename: activeShift.openedByEmployeeName } : {}),
        ...(activeShift?.openedByEmployeeId ? { employeeid: activeShift.openedByEmployeeId } : {}),
        ...(trimmedAddress ? { address: trimmedAddress } : {}),
        ...(isDineInOrderType && effectiveTables.length > 0
          ? {
            tables: effectiveTables.map((t) => ({
              tableid: t.tableid ?? t.value,
              tableno: t.tableno ?? t.label,
              areaid: t.areaid,
              areaname: t.areaname,
            })),
          }
          : {}),
      };

      setOrderSubmitting(true);
      setWarningMessage("");
      try {
        const orderUrl = isPublic
          ? `${adminPanelBackendPath}/Owner/Home/PublicPosAddOrder/${ownerId}/${selectedBranch}`
          : `${adminPanelBackendPath}/Owner/Home/PosAddOrder/${ownerId}/${selectedBranch}`;
        const orderHeaders = isPublic
          ? { "Content-Type": "application/json" }
          : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" };

        const response = await fetch(orderUrl, { method: "POST", headers: orderHeaders, body: JSON.stringify(body) });
        const data = await response.json();

        if (!isPublic && HandleUnauthorized(data, logoutUser, navigate)) return;

        if (response.ok && response.status === 201) {
          if (effectiveTables.length > 0) {
            const occupiedIds = new Set(effectiveTables.map((t) => String(t.tableid ?? t.value)));
            setTablesList((prev) =>
              prev.map((tbl) =>
                occupiedIds.has(String(tbl.tableid ?? tbl._id)) ? { ...tbl, availiblity: "Occupied" } : tbl,
              ),
            );
          }
          if (typeof fetchBranchTables === "function") fetchBranchTables();

          const currentSuccessTab = orderTypeTabs.find((t) => t.id === selectedOrderTypeId);
          const successOrderTypeName = currentSuccessTab
            ? (orderTypeTabLabel(currentSuccessTab, translations) || currentSuccessTab.ordertypename)
            : translations.quickorder;

          const createdOrder = data?.order || data?.data || {};
          const cartSnapshot = [...cartLines];
          const billingSnapshot = { ...billingTaxComputation };

          if (deferOnlinePayment && createdOrder?._id && !(createdOrder.balanceDue != null && Number(createdOrder.balanceDue) <= 0)) {
            setPaymentModalOpen(false);
            setOrderSubmitting(false);
            qrPaymentCompletedRef.current = false;
            setPosQrLinkData(null);
            setPosQrSession({
              orderId: String(createdOrder._id),
              orderNo: createdOrder.orderNo || createdOrder.orderno || "",
              formattedAmount: formatPrice(
                createdOrder.balanceDue != null
                  ? createdOrder.balanceDue
                  : Math.max(0, Number(billingSnapshot.grandTotal || 0) - Number(createdOrder.reservationDepositApplied || 0)),
              ),
              provider: gatewayProvider || "auto",
              shouldPrint,
              body,
              createdOrder,
              paymentMethod,
              phoneNumber,
              effectiveTables,
              orderTypeName: successOrderTypeName,
              cartSnapshot,
              billingSnapshot,
              collectedByName: activeShift?.openedByEmployeeName || data?.recordedBy || "POS",
            });
            return;
          }

          if (closePaymentModalOnSuccess) {
            resetPosOrderForm();
          } else {
            setCartLines([]);
            clearCartPromotions();
          }
          setOrderSubmitting(false);

          if (selectedPosStationId) fetchActiveShift(selectedPosStationId);

          broadcastOrderCompletedToDisplay({
            orderTypeName: successOrderTypeName,
            billingSnapshot,
            methodId: selectedPaymentMethodId,
            createdOrder,
            paymentConfirmed: false,
          });

          navigate(".", {
            replace: true,
            state: {
              message: data?.depositExcessRefundPrompt
                ? `${translations.ordercreatedsuccessfully} · ${translations.depositexceedsbillby} ${formatPrice(data.depositExcessRefundPrompt.excessAmount)} (${translations.refunddifferencedue}).`
                : translations.ordercreatedsuccessfully,
            },
          });
          if (data?.depositExcessRefundPrompt) {
            setWarningMessage(
              `${translations.depositexcesswarningprefix}${data.depositExcessRefundPrompt.reservationNo} ${translations.exceededthisbillby} ${formatPrice(data.depositExcessRefundPrompt.excessAmount)}. ${translations.depositexcesswarningfooter}`,
            );
          }

          if (shouldPrint) {
            await printCompletedOrderReceipt({
              createdOrder,
              body,
              cartSnapshot,
              billingSnapshot,
              effectiveTables,
              phoneNumber,
              paymentMethod,
            });
          }
        } else {
          const errorMap = {
            "Owner not found": translations.ownernotfound,
            "Database not found for this owner": translations.posdatabasenotfound,
            "Branch not found": translations.branchnotfound,
            "Order must include at least one item.": translations.posorderneeditems,
            "No active fiscal year found for the current date.": translations.posnoactivefiscalyear,
            "Delivery address is required.": translations.posdeliveryaddressrequired,
            "Server error": translations.servererror,
          };
          setWarningMessage(errorMap[data.message] || data.message || translations.servererror);
        }
      } catch {
        setWarningMessage(translations.servererror);
      } finally {
        setOrderSubmitting(false);
      }
    },
    [
      validateBeforeSubmit,
      posStations.length,
      activeShift,
      buildQuickOrderBody,
      selectedTables,
      currentPosStation,
      isDineInOrderType,
      isPublic,
      adminPanelBackendPath,
      ownerId,
      selectedBranch,
      token,
      logoutUser,
      navigate,
      fetchBranchTables,
      orderTypeTabs,
      selectedOrderTypeId,
      translations,
      cartLines,
      billingTaxComputation,
      formatPrice,
      resetPosOrderForm,
      clearCartPromotions,
      selectedPosStationId,
      fetchActiveShift,
      broadcastOrderCompletedToDisplay,
      selectedPaymentMethodId,
      printCompletedOrderReceipt,
    ],
  );

  const handleOrderPhoneChange = useCallback(
    (value) => {
      setOrderPhoneNumber(value || "");
      if (!value || value.trim() === "") {
        setOrderPhoneError("");
        return;
      }
      try {
        const isValid = isValidPhoneNumber(value);
        if (isValid) setOrderPhoneError("");
        else if (value.length >= 10) setOrderPhoneError(translations.invalidphonenumber);
        else setOrderPhoneError("");
      } catch {
        if (value.length >= 10) setOrderPhoneError(translations.invalidphonenumber);
        else setOrderPhoneError("");
      }
    },
    [translations],
  );

  const openPaymentModal = useCallback(
    (shouldPrint = false) => {
      if (posStations.length > 0 && !activeShift) {
        setShiftManagerInitialMode("OPEN");
        setShiftManagerModalOpen(true);
        setWarningMessage(translations.openregistershiftbeforeorder);
        return;
      }
      if (!validateBeforeSubmit()) return;
      if (isDineInOrderType && typeof fetchBranchTables === "function") {
        fetchBranchTables();
      }
      setShouldPrintOnOrder(Boolean(shouldPrint));
      setSelectedPaymentMethodId(isDeliveryOrderType ? "online" : "cash");
      setSelectedOnlineMode(
        posGatewayConfig.onlineEnabled && posGatewayConfig.gateways.length > 0
          ? posGatewayConfig.gateways[0].id
          : "counter",
      );
      setOrderPhoneError("");
      setOrderDeliveryAddress("");
      setOrderDeliveryAddressError("");
      setOrderTableError("");
      setPaymentModalOpen(true);
    },
    [validateBeforeSubmit, isDeliveryOrderType, isDineInOrderType, fetchBranchTables, posStations.length, activeShift, posGatewayConfig.onlineEnabled, posGatewayConfig.gateways],
  );

  const closePaymentModal = useCallback(() => {
    if (orderSubmitting) return;
    setPaymentModalOpen(false);
  }, [orderSubmitting]);

  const isGatewayQrSelected =
    selectedPaymentMethodId === "online" &&
    posGatewayConfig.onlineEnabled &&
    posGatewayConfig.gateways.length > 0 &&
    selectedOnlineMode !== "counter";

  const handlePosQrLinkGenerated = useCallback((linkRes) => {
    setPosQrLinkData(linkRes);
  }, []);

  const handlePosQrPaymentSuccess = useCallback(async () => {
    const activeSession = posQrSession;
    if (!activeSession || qrPaymentCompletedRef.current) return;
    qrPaymentCompletedRef.current = true;

    resetPosOrderForm();
    if (selectedPosStationId) fetchActiveShift(selectedPosStationId);
    if (typeof fetchBranchTables === "function") fetchBranchTables();

    broadcastOrderCompletedToDisplay({
      orderTypeName: activeSession.orderTypeName,
      billingSnapshot: activeSession.billingSnapshot,
      methodId: "online",
      createdOrder: activeSession.createdOrder,
      paymentConfirmed: true,
    });

    navigate(".", { replace: true, state: { message: translations.ordercreatedsuccessfully } });

    if (activeSession.shouldPrint) {
      await printCompletedOrderReceipt({
        createdOrder: activeSession.createdOrder,
        body: activeSession.body,
        cartSnapshot: activeSession.cartSnapshot,
        billingSnapshot: activeSession.billingSnapshot,
        effectiveTables: activeSession.effectiveTables,
        phoneNumber: activeSession.phoneNumber,
        paymentMethod: activeSession.paymentMethod,
      });
    }

    setTimeout(() => {
      setPosQrSession(null);
      setPosQrLinkData(null);
    }, 900);
  }, [posQrSession, resetPosOrderForm, selectedPosStationId, fetchActiveShift, fetchBranchTables, broadcastOrderCompletedToDisplay, navigate, translations.ordercreatedsuccessfully, printCompletedOrderReceipt]);

  const handleClosePosQrModal = useCallback(() => {
    if (qrPaymentCompletedRef.current) {
      setPosQrSession(null);
      setPosQrLinkData(null);
      return;
    }

    resetPosOrderForm();
    if (selectedPosStationId) fetchActiveShift(selectedPosStationId);
    if (typeof fetchBranchTables === "function") fetchBranchTables();
    setPosQrSession(null);
    setPosQrLinkData(null);

    if (activeStationSyncId) {
      broadcastCustomerDisplayState({
        ownerId,
        branchId: selectedBranch,
        stationId: activeStationSyncId,
        state: "IDLE",
        cartLines: [],
        totals: { grandTotal: 0 },
        paymentInfo: null,
        orderSuccess: null,
        backendUrl: adminPanelBackendPath,
      });
    }

    navigate(".", { replace: true, state: { message: translations.ordercreatedsuccessfully } });
  }, [resetPosOrderForm, selectedPosStationId, fetchActiveShift, fetchBranchTables, activeStationSyncId, ownerId, selectedBranch, adminPanelBackendPath, navigate, translations.ordercreatedsuccessfully]);

  const handleCreateOrder = useCallback(() => {
    const methodDef = availablePaymentMethods.find((m) => m.id === selectedPaymentMethodId);
    if (!methodDef) {
      setWarningMessage(translations.paymentmethodisrequired);
      return;
    }

    const phone = orderPhoneNumber?.trim() ?? "";
    const requiresPhone = selectedOrderTypeId !== "quick";

    if (requiresPhone) {
      if (!phone) {
        setOrderPhoneError(translations.posphonenumberrequired);
        return;
      }
      let isPhoneValid = false;
      try {
        isPhoneValid = isValidPhoneNumber(phone);
      } catch {
        isPhoneValid = false;
      }
      if (!isPhoneValid) {
        setOrderPhoneError(translations.invalidphonenumber);
        return;
      }
    }
    setOrderPhoneError("");

    const deliveryAddress = orderDeliveryAddress.trim();
    if (isDeliveryOrderType && !deliveryAddress) {
      setOrderDeliveryAddressError(translations.posdeliveryaddressrequired);
      return;
    }
    setOrderDeliveryAddressError("");

    if (isDineInOrderType && (!selectedTables || selectedTables.length === 0)) {
      setOrderTableError(translations.pleaseselecttable);
      return;
    }
    const hasOccupiedTable = (selectedTables || []).some(
      (st) => !st?.seatedReservation && (String(st.availiblity ?? "").toLowerCase() === "occupied" || st.disabled || st.isOccupied),
    );
    if (isDineInOrderType && hasOccupiedTable) {
      setOrderTableError(translations.cannotselectoccupiedtable);
      return;
    }
    setOrderTableError("");

    const isZeroBalanceDepositCover = Boolean(posDepositSummary && Number(posDepositSummary.balanceDue) <= 0);
    const isZeroBalanceSplitCover = posRemainingDue <= 0;
    const shouldDeferOnline = isGatewayQrSelected && !isZeroBalanceDepositCover && !isZeroBalanceSplitCover;

    const paymentMethod = shouldDeferOnline
      ? "Online"
      : (methodDef.id === "online" ? "Online" : (translations[methodDef.translationKey] ?? methodDef.id));

    submitOrderToApi(
      {
        paymentMethod,
        phoneNumber: phone,
        deliveryAddress: isDeliveryOrderType ? deliveryAddress : "",
        tables: selectedTables,
        deferOnlinePayment: shouldDeferOnline,
        gatewayProvider: shouldDeferOnline ? selectedOnlineMode : "auto",
      },
      { closePaymentModalOnSuccess: true, shouldPrint: shouldPrintOnOrder },
    );
  }, [
    selectedPaymentMethodId,
    isGatewayQrSelected,
    posDepositSummary,
    selectedOnlineMode,
    selectedOrderTypeId,
    orderPhoneNumber,
    orderDeliveryAddress,
    isDeliveryOrderType,
    isDineInOrderType,
    selectedTables,
    availablePaymentMethods,
    submitOrderToApi,
    translations,
    shouldPrintOnOrder,
    posRemainingDue,
  ]);

  const showAddOrder = orderTypeTabs.length > 0;
  const billingActionDisabled = cartLines.length === 0 || orderSubmitting || isCurrentTabBlocked;
  const addonOptions = addonModalItem ? getAddonsForItem(addonModalItem) : [];

  const renderDealCard = (deal) => (
    <PosDealCard
      key={deal.dealsbundlesid}
      deal={deal}
      isUnlimitedDealAllowed={isUnlimitedDealAllowed}
      posPayload={posPayload}
      selectedOrderTypeId={selectedOrderTypeId}
      translations={translations}
      formatPrice={formatPrice}
      onQuickAddDeal={handleQuickAddDeal}
      onDealAddonClick={handleDealAddonClick}
    />
  );

  const renderItemCard = (item) => (
    <PosItemCard
      key={item.itemid}
      item={item}
      searchValue={searchValue}
      posPayload={posPayload}
      selectedOrderTypeId={selectedOrderTypeId}
      translations={translations}
      formatPrice={formatPrice}
      onQuickAdd={handleQuickAdd}
      onAddonClick={handleAddonClick}
    />
  );

  const billingPanel = (
    <PosCartSidebar
      translations={translations}
      cartItemCount={cartItemCount}
      orderTypeTabs={orderTypeTabs}
      orderTypeTabLabel={orderTypeTabLabel}
      selectedOrderTypeId={selectedOrderTypeId}
      isBranchClosed={isBranchClosed}
      isAfterHours={isAfterHours}
      allowedAfterHoursTypes={allowedAfterHoursTypes}
      setWarningMessage={setWarningMessage}
      isDineInOrderTypeName={isDineInOrderTypeName}
      cartLines={cartLines}
      setSelectedOrderTypeId={setSelectedOrderTypeId}
      findItemById={findItemById}
      dealsBundles={dealsBundles}
      getAddonsForItem={getAddonsForItem}
      highlightedCartItemId={highlightedCartItemId}
      renderDietIcon={renderDietIcon}
      formatPrice={formatPrice}
      lineTotal={lineTotal}
      removeCartLine={removeCartLine}
      setWeightModalState={setWeightModalState}
      adjustLineQty={adjustLineQty}
      openEditAddonsForLine={openEditAddonsForLine}
      updateLineSpecialRequest={updateLineSpecialRequest}
      isMembershipEnabled={isMembershipEnabled}
      appliedMembership={appliedMembership}
      membershipRemovedByUser={membershipRemovedByUser}
      openMemberModal={openMemberModal}
      billingTaxComputation={billingTaxComputation}
      setMembershipRemovedByUser={setMembershipRemovedByUser}
      setAppliedMembership={setAppliedMembership}
      setMemberCodeInput={setMemberCodeInput}
      setMemberLookupError={setMemberLookupError}
      isCouponEnabled={isCouponEnabled}
      appliedCoupon={appliedCoupon}
      openCouponModal={openCouponModal}
      handleRemoveCoupon={handleRemoveCoupon}
      eligibleCoupons={eligibleCoupons}
      availableCoupons={availableCoupons}
      couponError={couponError}
      couponDrawerOpen={couponDrawerOpen}
      showPriceBreakdown={showPriceBreakdown}
      setShowPriceBreakdown={setShowPriceBreakdown}
      posDepositSummary={posDepositSummary}
      showAddOrder={showAddOrder}
      billingActionDisabled={billingActionDisabled}
      openPaymentModal={openPaymentModal}
      isCurrentTabBlocked={isCurrentTabBlocked}
      currentTab={currentTab}
      aiUpsellSuggestions={aiUpsellSuggestions}
      onAddUpsellSuggestion={(sug) => {
        const catalogMatch = findItemById(sug.itemid) || sug.catalogItem || sug;
        if (catalogMatch) {
          handleQuickAdd(catalogMatch);
        }
      }}
    />
  );

  const printerToolbarNode = (
    <PosPrinterToolbar
      translations={translations}
      printerSession={printerSession}
      isConnecting={isConnecting}
      printerName={printerName}
      savedPrinterName={savedPrinterName}
      printerMessage={printerMessage}
      handleConnectPrinter={handleConnectPrinter}
      handleDisconnectPrinter={handleDisconnectPrinter}
      handleTestPrint={handleTestPrint}
    />
  );

  if (isBranchInactive) {
    return (
      <BranchInactiveView
        branchName={inactiveBranchName}
        type="POS"
        onRetry={() => {
          setIsBranchInactive(false);
          setInactiveBranchName("");
        }}
      />
    );
  }

  return (
    <div className="pos-order-root" aria-label={translations.posrootaria}>
      {warningMessage && (
        <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />
      )}

      {/* POS Top Header with Search Bar & Scanner Controls */}
      <div className="pos-header">
        <SearchInput
          placeholder={translations.searchpositemsplaceholder}
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              const q = normalizeBarcodeCode(searchValue);
              if (q && lookupBarcodeFromIndex(barcodeIndexMap, q)) {
                e.preventDefault();
                handleBarcodeScan(q);
              }
            }
          }}
        />
        <div className="pos-header-scanner-controls">
          <span className="pos-scanner-status-chip" title={translations.scannerreadyhint}>
            <span className="pos-scanner-status-dot" />
            <span>{translations.scannerready}</span>
          </span>
          <button
            type="button"
            className={`pos-scanner-control-btn${scannerSoundMuted ? " is-muted" : ""}`}
            onClick={toggleScannerSoundMuted}
            title={scannerSoundMuted ? translations.unmutescanbeep : translations.mutescanbeep}
            aria-label={scannerSoundMuted ? translations.unmutescanbeep : translations.mutescanbeep}
          >
            {scannerSoundMuted ? <VolumeOffIcon fontSize="small" /> : <VolumeUpIcon fontSize="small" />}
          </button>
          <button
            type="button"
            className="pos-scanner-control-btn pos-scanner-control-btn--camera"
            onClick={() => setCameraScannerOpen(true)}
            title={translations.camerascan}
            aria-label={translations.camerascan}
          >
            <QrCodeScannerIcon fontSize="small" />
            <span>{translations.camerascan}</span>
          </button>
        </div>
      </div>

      {/* Bluetooth Thermal Printer Toolbar */}
      {printerSlotId ? (
        headerSlotEl ? createPortal(<div className="public-pos-header-printer-container">{printerToolbarNode}</div>, headerSlotEl) : null
      ) : (
        <div className="pos-printer-bar-container">{printerToolbarNode}</div>
      )}

      {/* POS Station & Shift Toolbar */}
      {(posStations.length > 0 || selectedBranch) && (
        <PosStationShiftBar
          translations={translations}
          posStations={posStations}
          selectedBranch={selectedBranch}
          activeShift={activeShift}
          activeShiftMetrics={activeShiftMetrics}
          isPublic={isPublic}
          propStationId={propStationId}
          routeStationId={routeStationId}
          posStationDropdownOptions={posStationDropdownOptions}
          currentPosStation={currentPosStation}
          selectedPosStationId={selectedPosStationId}
          handleSwitchStation={handleSwitchStation}
          setShiftManagerInitialMode={setShiftManagerInitialMode}
          setShiftManagerModalOpen={setShiftManagerModalOpen}
          formatPrice={formatPrice}
          posHrmsEnabled={posHrmsEnabled}
          setTimeClockModalOpen={setTimeClockModalOpen}
          handleOpenCustomerDisplay={handleOpenCustomerDisplay}
        />
      )}

      {(loading || parentLoading) ? (
        <div className="pos-items-loading pos-items-loading--full">
          <PosSkeleton />
        </div>
      ) : (
        <div className="pos-catalog">
          {!canFetch ? (
            <div className="pos-empty-state">
              <div className="pos-empty-icon"><StorefrontIcon /></div>
              <h3 className="pos-empty-title">{translations.branchselect}</h3>
              <p className="pos-empty-subtitle">{translations.selectBranchToLoadCatalog}</p>
            </div>
          ) : formattedItemCategories.length === 0 && dealsBundles.length === 0 ? (
            <div className="pos-empty-state">
              <div className="pos-empty-icon"><PointOfSaleIcon /></div>
              <h3 className="pos-empty-title">{translations.nodatafound}</h3>
              <p className="pos-empty-subtitle">{translations.noCatalogItemsFound}</p>
            </div>
          ) : (
            <div className="pos-workspace">
              <div className="pos-workspace-left">
                {branchStatus && !branchStatus.isOpen ? (
                  <div className="pos-branch-status-banner">
                    <AccessTimeIcon className="pos-branch-status-icon" />
                    <div className="pos-branch-status-content">
                      <span className="pos-branch-status-title">{translations.branchoperatinghours}:</span>
                      <span className="pos-branch-status-msg">
                        {branchStatus.message || translations.branchiscurrentlyclosed}
                      </span>
                      {branchStatus.branchLocalTime ? (
                        <span className="pos-branch-status-time">
                          ({translations.localtime}: {branchStatus.branchLocalTime}, {branchStatus.branchLocalDay})
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                <PosMenuGrid
                  translations={translations}
                  dealsBundles={dealsBundles}
                  formattedItemCategories={formattedItemCategories}
                  searchValue={searchValue}
                  setSearchValue={setSearchValue}
                  selectedCatIdx={selectedCatIdx}
                  handleSelectCategory={handleSelectCategory}
                  searchMatchingDeals={searchMatchingDeals}
                  searchMatchingItems={searchMatchingItems}
                  renderDealCard={renderDealCard}
                  renderItemCard={renderItemCard}
                  setDealsStripRef={setDealsStripRef}
                  handleDealsClickCapture={handleDealsClickCapture}
                  isDraggingDealsRef={isDraggingDealsRef}
                  selectedDealFilter={selectedDealFilter}
                  setSelectedDealFilter={setSelectedDealFilter}
                  filteredDeals={filteredDeals}
                  setMenuStripRef={setMenuStripRef}
                  handleMenuClickCapture={handleMenuClickCapture}
                  menuGroups={menuGroups}
                  selectedMenuIdx={selectedMenuIdx}
                  isDraggingMenuRef={isDraggingMenuRef}
                  setSelectedMenuIdx={setSelectedMenuIdx}
                  visibleItems={visibleItems}
                />
              </div>

              <aside className="pos-workspace-right" aria-label={translations.poscartandbilling}>
                {billingPanel}
              </aside>
            </div>
          )}
        </div>
      )}

      {paymentModalOpen && (
        <PosSplitPaymentModal
          translations={translations}
          shouldPrintOnOrder={shouldPrintOnOrder}
          closePaymentModal={closePaymentModal}
          selectedOrderTypeId={selectedOrderTypeId}
          orderPhoneError={orderPhoneError}
          orderPhoneNumber={orderPhoneNumber}
          handleOrderPhoneChange={handleOrderPhoneChange}
          orderSubmitting={orderSubmitting}
          guestSummaryLoading={guestSummaryLoading}
          posGuestSummary={posGuestSummary}
          formatPrice={formatPrice}
          loyaltyLookup={loyaltyLookup}
          isDeliveryOrderType={isDeliveryOrderType}
          orderDeliveryAddressError={orderDeliveryAddressError}
          orderDeliveryAddress={orderDeliveryAddress}
          setOrderDeliveryAddress={setOrderDeliveryAddress}
          setOrderDeliveryAddressError={setOrderDeliveryAddressError}
          isDineInOrderType={isDineInOrderType}
          orderTableError={orderTableError}
          tableDropdownOptions={tableDropdownOptions}
          selectedTables={selectedTables}
          setSelectedTables={setSelectedTables}
          setOrderTableError={setOrderTableError}
          selectedSeatedParties={selectedSeatedParties}
          selectedTableWarnings={selectedTableWarnings}
          isGiftCardsEnabled={isGiftCardsEnabled}
          isCashbackEnabled={isCashbackEnabled}
          ownerId={ownerId}
          selectedBranch={selectedBranch}
          isPublic={isPublic}
          token={token}
          backendUrl={adminPanelBackendPath}
          posGrossDueAfterDeposit={posGrossDueAfterDeposit}
          appliedGiftCards={appliedGiftCards}
          setAppliedGiftCards={setAppliedGiftCards}
          walletLookup={walletLookup}
          posRemainingDue={posRemainingDue}
          posGiftCardPaid={posGiftCardPaid}
          availablePaymentMethods={availablePaymentMethods}
          selectedPaymentMethodId={selectedPaymentMethodId}
          setSelectedPaymentMethodId={setSelectedPaymentMethodId}
          posGatewayConfig={posGatewayConfig}
          selectedOnlineMode={selectedOnlineMode}
          setSelectedOnlineMode={setSelectedOnlineMode}
          handleCreateOrder={handleCreateOrder}
          isGatewayQrSelected={isGatewayQrSelected}
        />
      )}

      {addonModalItem && (
        <PosAddonModal
          addonModalItem={addonModalItem}
          addonOptions={addonOptions}
          pickedAddonIds={pickedAddonIds}
          addonModalLineKey={addonModalLineKey}
          translations={translations}
          renderDietIcon={renderDietIcon}
          formatPrice={formatPrice}
          togglePickedAddon={togglePickedAddon}
          closeAddonModal={closeAddonModal}
          handleConfirmAddons={handleConfirmAddons}
        />
      )}

      {isCouponEnabled && couponDrawerOpen && (
        <PosCouponModal
          translations={translations}
          cartSubtotal={cartSubtotal}
          formatPrice={formatPrice}
          couponCodeInput={couponCodeInput}
          setCouponCodeInput={setCouponCodeInput}
          couponError={couponError}
          setCouponError={setCouponError}
          couponValidating={couponValidating}
          appliedCoupon={appliedCoupon}
          availableCoupons={availableCoupons}
          eligibleCoupons={eligibleCoupons}
          ineligibleCoupons={ineligibleCoupons}
          estimateCouponSaving={estimateCouponSaving}
          handleApplyCoupon={handleApplyCoupon}
          handleRemoveCoupon={handleRemoveCoupon}
          closeCouponModal={closeCouponModal}
        />
      )}

      {isMembershipEnabled && memberDrawerOpen && (
        <PosMembershipModal
          translations={translations}
          cartSubtotal={cartSubtotal}
          formatPrice={formatPrice}
          memberCodeInput={memberCodeInput}
          setMemberCodeInput={setMemberCodeInput}
          memberLookupError={memberLookupError}
          setMemberLookupError={setMemberLookupError}
          memberValidating={memberValidating}
          appliedMembership={appliedMembership}
          appliedCoupon={appliedCoupon}
          billingTaxComputation={billingTaxComputation}
          handleApplyMembershipInput={handleApplyMembershipInput}
          onRemoveMembership={() => {
            setMembershipRemovedByUser(true);
            setAppliedMembership(null);
            setMemberCodeInput("");
            setMemberLookupError("");
            setMemberDrawerOpen(false);
          }}
          closeMemberModal={closeMemberModal}
        />
      )}

      {posQrSession && (
        <PayByQrLinkModal
          open={Boolean(posQrSession)}
          onClose={handleClosePosQrModal}
          ownerId={ownerId}
          orderId={posQrSession.orderId}
          orderNo={posQrSession.orderNo}
          formattedAmount={posQrSession.formattedAmount}
          token={token}
          backendUrl={adminPanelBackendPath}
          channel="pos"
          isPublic={isPublic}
          branchId={selectedBranch}
          initialProvider={posQrSession.provider || "auto"}
          collectedByName={posQrSession.collectedByName || ""}
          onLinkGenerated={handlePosQrLinkGenerated}
          onPaymentSuccess={handlePosQrPaymentSuccess}
        />
      )}

      {shiftManagerModalOpen && (
        <PosShiftManagerModal
          open={shiftManagerModalOpen}
          onClose={() => setShiftManagerModalOpen(false)}
          initialMode={shiftManagerInitialMode}
          station={currentPosStation}
          activeShift={activeShift}
          ownerId={ownerId}
          branchId={selectedBranch}
          isPublic={isPublic}
          currencySymbol={posPayload?.currencysymbol || activeBranch?.currencysymbol || "$"}
          currencyDetails={posPayload || activeBranch}
          onShiftUpdated={(updatedShift) => {
            setActiveShift(updatedShift);
            if (selectedPosStationId) {
              fetchActiveShift(selectedPosStationId);
            }
          }}
        />
      )}

      {posHrmsEnabled && timeClockModalOpen && (
        <PosTimeClockModal
          open={timeClockModalOpen}
          onClose={() => setTimeClockModalOpen(false)}
          ownerId={ownerId}
          branchId={selectedBranch}
        />
      )}

      <PosBarcodeScannerModal
        open={cameraScannerOpen}
        onClose={() => setCameraScannerOpen(false)}
        onBarcodeDetected={(code) => handleBarcodeScan(code)}
      />

      <PosWeightModal
        open={Boolean(weightModalState)}
        item={weightModalState?.item}
        unitPrice={weightModalState?.unitPrice}
        initialWeight={weightModalState?.initialWeight}
        editLineKey={weightModalState?.editLineKey}
        formatPrice={formatPrice}
        translations={translations}
        onClose={() => setWeightModalState(null)}
        onConfirm={(netWeight, editLineKey) => {
          const targetItem = weightModalState?.item;
          const unitPrice = weightModalState?.unitPrice;
          setWeightModalState(null);
          if (!targetItem) return;
          if (editLineKey) {
            setCartLines((prev) =>
              prev.map((l) =>
                l.key === editLineKey ? { ...l, quantity: netWeight, scaleEmbeddedPrice: null } : l,
              ),
            );
            return;
          }
          const addons = getAddonsForItem(targetItem);
          if (addons.length > 0) {
            setAddonModalLineKey(null);
            setAddonModalPackQty(1);
            setAddonModalWeightMeta({ weight: netWeight, scannedBarcode: "", scaleEmbeddedPrice: null });
            setAddonModalItem(targetItem);
            setPickedAddonIds(new Set());
            return;
          }
          pushCartLine(
            { ...targetItem, price: unitPrice, pricingMode: "weight" },
            [],
            "",
            netWeight,
            { scannedBarcode: "", scaleEmbeddedPrice: null },
          );
          triggerScanHighlight(targetItem.itemid);
        }}
      />

      {!isPublic && (
        <PosAssignBarcodeModal
          open={assignBarcodeModalOpen}
          initialCode={assignBarcodeCode}
          ownerId={ownerId}
          token={token}
          backendUrl={adminPanelBackendPath}
          onClose={() => {
            setAssignBarcodeModalOpen(false);
            setAssignBarcodeCode("");
          }}
          onAssigned={handleBarcodeAssigned}
        />
      )}
    </div>
  );
};

export default PosOrder;