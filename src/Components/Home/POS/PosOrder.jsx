import AddIcon from "@mui/icons-material/Add";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import RemoveIcon from "@mui/icons-material/Remove";
import TuneIcon from "@mui/icons-material/Tune";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import SearchInput from "../../../Pages/Custom/SearchInput";
import Dropdown from "../../Dropdown/Dropdown";
import MultiDropdown from "../../Dropdown/MultiDropdown";
import StorefrontIcon from "@mui/icons-material/Storefront";
import PointOfSaleIcon from "@mui/icons-material/PointOfSale";
import CardMembershipIcon from "@mui/icons-material/CardMembership";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import PrintIcon from "@mui/icons-material/Print";
import BluetoothIcon from "@mui/icons-material/Bluetooth";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import PauseCircleOutlineIcon from "@mui/icons-material/PauseCircleOutline";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import TvIcon from "@mui/icons-material/Tv";
import CircularProgress from "@mui/material/CircularProgress";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import PosShiftManagerModal from "./PosShiftManagerModal";
import PayByQrLinkModal from "../Order/PayByQrLinkModal";
import "react-phone-number-input/style.css";
import { useLanguage } from "../../../Context/useLanguage";
import { useAuth } from "../../../Middleware/Auth";
import { useBranchFiscal } from "../../../Context/BranchFiscalContext";
import PosSkeleton from "../../../Pages/Custom/PosSkeleton";
import WarningModal from "../../../Pages/Custom/WarningModal";
import BranchInactiveView from "../../Public/BranchInactiveView";
import "../../../Scss/Home/POS/pos.scss";
import "../../../Scss/Public/public-kot-display.scss";
import CheckToken from "../../../utils/CheckToken";
import HandleUnauthorized from "../../../utils/HandleUnauthorized";
import formatCurrency from "../../../utils/FormatCurrency";
import { formatDealItemsSummary } from "../../../utils/dealItemFormatter";
import { broadcastCustomerDisplayState } from "../../../utils/customerDisplaySync";
import {
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  getPreviousBluetoothDevices,
  isBluetoothSupported,
  printTestSlip,
  printOrderReceipt,
  DEFAULT_ORDER_PRINT_SETTINGS,
  formatFullBranchAddress,
} from "../../../utils/bluetoothPrinter";

const lineKey = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

/** Add-ons from item document (see OwnerPanel/Home/pos-controller get_itemcategory → item.addons). */
const getAddonsForItem = (item) => {
  const raw = item?.addons;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((a) => ({
      id: a.addonid ?? a._id,
      name: a.addonname ?? "",
      price: Number(a.price) || 0,
    }))
    .filter((a) => a.id != null && a.name !== "");
};

/** Maps itemtype (e.g. Veg / Non-Veg) to veg | nonveg | null */
const getItemDietKind = (item) => {
  if (!item) return null;
  if (item.isVeg === true || item.isveg === true) return "veg";
  if (item.isVeg === false || item.isveg === false) return "nonveg";
  if (item.isNonVeg === true || item.isnonveg === true) return "nonveg";

  const raw = item?.itemtype ?? item?.itemType ?? item?.foodtype ?? item?.foodType ?? item?.type ?? item?.dietKind ?? item?.diet ?? "";
  const s = String(raw).trim().toLowerCase();
  const compact = s.replace(/-/g, "").replace(/\s+/g, "");
  if (compact === "nonveg" || compact === "nonvegetarian") return "nonveg";
  if (s === "vegetarian" || compact === "vegetarian" || compact === "veg") return "veg";
  return null;
};

const lineUnitTotal = (line) => {
  const base = Number(line?.price) || 0;
  const addonSum = (line?.addons ?? []).reduce(
    (s, a) => s + (Number(a?.price) || 0),
    0,
  );
  return base + addonSum;
};

const lineTotal = (line) => {
  const unit = lineUnitTotal(line);
  const q = Math.max(1, Number(line?.quantity) || 1);
  return unit * q;
};

const normalizeSpecialRequest = (value) => String(value ?? "").trim();

/** Stable key for comparing addon sets on cart lines (order-independent). */
const cartLineAddonSignature = (addons) =>
  (addons ?? [])
    .map((a) => String(a.id ?? a.addonid ?? ""))
    .filter(Boolean)
    .sort()
    .join("|");

const cartLinesMatchForMerge = (line, itemid, addonsList, specialRequest, isDeal = false, dealsbundlesid = null) => {
  if (isDeal || line.isDeal) {
    return (
      Boolean(line.isDeal) === Boolean(isDeal) &&
      String(line.dealsbundlesid) === String(dealsbundlesid) &&
      cartLineAddonSignature(line.addons) === cartLineAddonSignature(addonsList) &&
      normalizeSpecialRequest(line.specialRequest) === normalizeSpecialRequest(specialRequest)
    );
  }
  return (
    String(line.itemid) === String(itemid) &&
    cartLineAddonSignature(line.addons) === cartLineAddonSignature(addonsList) &&
    normalizeSpecialRequest(line.specialRequest) ===
    normalizeSpecialRequest(specialRequest)
  );
};

/** Resolves priority active charges: Special Day Charges take priority over regular Additional Charges */
const resolveActiveCharges = (posPayload) => {
  if (!posPayload) return [];
  const now = new Date();
  const todayDayName = now.toLocaleDateString("en-US", { weekday: "long" });

  const getYmd = (d) => {
    if (!d) return "";
    if (typeof d === "string") {
      const s = d.trim().slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    }
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return "";
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const day = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const todayYmd = `${y}-${m}-${d}`;

  // Priority 1: Special Day Charges (includes full end date)
  const activeSpecialDay = (posPayload?.specialDayCharges || []).filter((c) => {
    if (!c.status) return false;
    const startYmd = getYmd(c.startDate);
    const endYmd = getYmd(c.endDate) || startYmd;
    if (!startYmd) return false;
    return todayYmd >= startYmd && todayYmd <= endYmd;
  });

  if (activeSpecialDay.length > 0) {
    return activeSpecialDay;
  }

  // Priority 2: Regular Additional Charges matching today's day of week
  return (posPayload?.additionalCharges || []).filter(
    (c) => c.status && Array.isArray(c.applicableDays) && c.applicableDays.includes(todayDayName),
  );
};

/** Computes POS Card Display Price dynamically according to inclusiveTaxIncreasesPrice setting */
const getPOSCardPrice = (item, posPayload, selectedOrderTypeId) => {
  const rawPrice = Number(item?.price) || 0;
  if (!posPayload?.inclusiveTaxIncreasesPrice) {
    return rawPrice;
  }

  const branchTaxes = Array.isArray(posPayload?.branchTaxes) ? posPayload.branchTaxes : [];
  const itemTaxes = Array.isArray(item?.taxes) ? item.taxes : [];
  let orderTypeTaxes = [];
  if (selectedOrderTypeId && selectedOrderTypeId !== "quick") {
    const ot = (posPayload?.orderTypeDetails || []).find(
      (t) => String(t.ordertypeid) === String(selectedOrderTypeId),
    );
    if (ot && Array.isArray(ot.taxes)) {
      orderTypeTaxes = ot.taxes;
    }
  }

  const mode = posPayload?.taxApplicationMode || "apply_all";
  const orderTypeTaxOverridesBranch = Boolean(posPayload?.orderTypeTaxOverridesBranch);
  const itemTaxOverridesBranch = Boolean(posPayload?.itemTaxOverridesBranch);
  const itemTaxOverridesOrderType = Boolean(posPayload?.itemTaxOverridesOrderType);

  let applicable = [];
  if (mode === "branch_level") {
    applicable = branchTaxes;
  } else if (mode === "ordertype_level") {
    applicable = orderTypeTaxes.length > 0 ? orderTypeTaxes : branchTaxes;
  } else if (mode === "item_level") {
    applicable = itemTaxes;
  } else {
    let finalBranch = [...branchTaxes];
    let finalOrderType = [...orderTypeTaxes];
    let finalItem = [...itemTaxes];

    if (itemTaxOverridesBranch && finalItem.length > 0) finalBranch = [];
    if (itemTaxOverridesOrderType && finalItem.length > 0) finalOrderType = [];
    if (orderTypeTaxOverridesBranch && finalOrderType.length > 0) finalBranch = [];

    applicable = [...finalBranch, ...finalOrderType, ...finalItem];
  }

  const combinedTaxes = Array.from(
    new Map(applicable.map((t) => [t.taxid ?? t.taxname, t])).values(),
  );

  const incPercent = combinedTaxes
    .filter(
      (t) =>
        String(t.taxcomputation ?? "exclusive").toLowerCase() === "inclusive" &&
        String(t.taxtype ?? "percentage").toLowerCase() === "percentage",
    )
    .reduce((sum, t) => sum + (Number(t.price) || 0) / 100, 0);

  const incFixed = combinedTaxes
    .filter(
      (t) =>
        String(t.taxcomputation ?? "exclusive").toLowerCase() === "inclusive" &&
        String(t.taxtype ?? "percentage").toLowerCase() === "fixed",
    )
    .reduce((sum, t) => sum + (Number(t.price) || 0), 0);

  const displayPrice = rawPrice * (1 + incPercent) + incFixed;
  return Number(displayPrice.toFixed(2));
};

/** Labels from GetItemDetails `orderTypeDetails[].ordertypename` mapped to i18n when available. */
const orderTypeTabLabel = (tab, translations) => {
  if (tab.kind === "quick") {
    return translations.quickorder;
  }
  const name = String(tab.ordertypename ?? "").trim();
  const compact = name.toLowerCase().replace(/[\s_-]+/g, "");
  if (compact === "takeaway" && translations.takeaway) return translations.takeaway;
  if ((compact === "dinein" || compact === "dine-in") && translations.dinein)
    return translations.dinein;
  if (compact === "pickup" && translations.pickup) return translations.pickup;
  if (compact === "delivery" && translations.delivery) return translations.delivery;
  return name || tab.id;
};

const isDeliveryOrderTypeName = (ordertypename) =>
  String(ordertypename ?? "")
    .toLowerCase()
    .replace(/[\s_-]+/g, "") === "delivery";

const isDineInOrderTypeName = (ordertypename) =>
  String(ordertypename ?? "")
    .toLowerCase()
    .replace(/[\s_-]+/g, "") === "dinein";

/** Tabs: Quick Order only when `pos` is true; then each `orderTypeDetails` row by id. */
const buildPosOrderTypeTabs = (posPayload) => {
  const tabs = [];
  if (posPayload && posPayload.pos === true) {
    tabs.push({
      id: "quick",
      kind: "quick",
      ordertypename: "Quick Order",
    });
  }
  const details = Array.isArray(posPayload?.orderTypeDetails)
    ? posPayload.orderTypeDetails
    : [];
  for (const ot of details) {
    const id =
      ot?.ordertypeid != null && ot.ordertypeid !== ""
        ? String(ot.ordertypeid)
        : null;
    if (!id) continue;
    tabs.push({
      id,
      kind: "api",
      ordertypeid: ot.ordertypeid,
      ordertypename: String(ot.ordertypename ?? "").trim() || id,
    });
  }
  return tabs;
};

const POS_PAYMENT_METHODS = [
  { id: "online", translationKey: "pospaymentonline" },
  { id: "cash", translationKey: "pospaymentcash" },
];

const PosOrder = ({ selectedBranch, parentLoading = false, ownerId: propOwnerId, printerSlotId = null, isPublic = false, onBranchLoaded = null, onBranchInactive = null, stationId: propStationId = null, prefillReservation = null, onPrefillConsumed = null }) => {
  const { translations } = useLanguage();
  const navigate = useNavigate();
  const { logoutUser, ownerId: authOwnerId } = useAuth();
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

  const [cartLines, setCartLines] = useState([]);
  const [addonModalItem, setAddonModalItem] = useState(null);
  /** When set, addon modal updates this cart line instead of adding a new one */
  const [addonModalLineKey, setAddonModalLineKey] = useState(null);
  const [pickedAddonIds, setPickedAddonIds] = useState(() => new Set());
  const [selectedOrderTypeId, setSelectedOrderTypeId] = useState("quick");
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [shouldPrintOnOrder, setShouldPrintOnOrder] = useState(false);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState(
    POS_PAYMENT_METHODS[1]?.id ?? "cash",
  );
  const [posGatewayConfig, setPosGatewayConfig] = useState({
    onlineEnabled: false,
    gateways: [],
  });
  const [selectedOnlineMode, setSelectedOnlineMode] = useState("counter");
  const [posQrSession, setPosQrSession] = useState(null);
  const [posQrLinkData, setPosQrLinkData] = useState(null);
  const qrPaymentCompletedRef = useRef(false);
  const [orderPhoneNumber, setOrderPhoneNumber] = useState("");
  const [orderPhoneError, setOrderPhoneError] = useState("");
  const [orderDeliveryAddress, setOrderDeliveryAddress] = useState("");
  const [orderDeliveryAddressError, setOrderDeliveryAddressError] = useState("");
  const [showPriceBreakdown, setShowPriceBreakdown] = useState(false);

  // Coupon States (POS & Public POS)
  const [couponCodeInput, setCouponCodeInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [couponError, setCouponError] = useState("");
  const [couponValidating, setCouponValidating] = useState(false);
  const [couponDrawerOpen, setCouponDrawerOpen] = useState(false);

  // Membership States (POS & Public POS)
  const [memberCodeInput, setMemberCodeInput] = useState("");
  const [appliedMembership, setAppliedMembership] = useState(null);
  const [memberLookupError, setMemberLookupError] = useState("");
  const [memberValidating, setMemberValidating] = useState(false);
  const [membershipRemovedByUser, setMembershipRemovedByUser] = useState(false);
  const [memberDrawerOpen, setMemberDrawerOpen] = useState(false);

  // POS Station & Shift Register States
  const { stationId: routeStationId, posStationId: routePosStationId } = useParams();
  const [searchParams] = useSearchParams();
  const urlPosStationId = propStationId || routeStationId || routePosStationId || searchParams.get("posStationId") || "";
  const [posStations, setPosStations] = useState([]);
  const [selectedPosStationId, setSelectedPosStationId] = useState(urlPosStationId || "");
  const [activeShift, setActiveShift] = useState(null);
  const [activeShiftMetrics, setActiveShiftMetrics] = useState(null);
  const [shiftManagerModalOpen, setShiftManagerModalOpen] = useState(false);
  const [shiftManagerInitialMode, setShiftManagerInitialMode] = useState("SUMMARY");

  const currentPosStation = useMemo(() => {
    if (!posStations.length) return null;
    return posStations.find((s) => String(s.posstationid) === String(selectedPosStationId) || String(s._id) === String(selectedPosStationId)) || posStations[0];
  }, [posStations, selectedPosStationId]);

  const posStationDropdownOptions = useMemo(() => {
    return (posStations || []).map((st) => ({
      label: `${st.posstationname}${st.stationcode ? ` [${st.stationcode}]` : ""}`,
      value: String(st.posstationid ?? st._id),
    }));
  }, [posStations]);

  const activeStationSyncId = useMemo(() => {
    return currentPosStation?._id || currentPosStation?.posstationid || selectedPosStationId || propStationId || "";
  }, [currentPosStation, selectedPosStationId, propStationId]);

  // Reusable horizontal drag-to-scroll hook for scrollable button strips (menus, deals)
  const useHorizontalDragScroll = () => {
    const ref = useRef(null);
    const isDraggingRef = useRef(false);

    const setRef = useCallback((node) => {
      if (ref.current && ref.current._cleanupDragScroll) {
        ref.current._cleanupDragScroll();
      }
      ref.current = node;
      if (node) {
        let isDown = false;
        let startX = 0;
        let startScrollLeft = 0;
        let hasMoved = false;

        const onMouseDown = (e) => {
          if (e.button !== 0) return; // Only left-click
          isDown = true;
          hasMoved = false;
          isDraggingRef.current = false;
          startX = e.clientX;
          startScrollLeft = node.scrollLeft;
        };

        const onMouseMove = (e) => {
          if (!isDown) return;
          const diffX = e.clientX - startX;
          if (!hasMoved && Math.abs(diffX) > 4) {
            hasMoved = true;
            isDraggingRef.current = true;
            node.classList.add("is-dragging");
          }
          if (hasMoved) {
            e.preventDefault();
            node.scrollLeft = startScrollLeft - diffX;
          }
        };

        const onMouseUp = () => {
          if (!isDown) return;
          isDown = false;
          if (hasMoved) {
            setTimeout(() => {
              isDraggingRef.current = false;
              node.classList.remove("is-dragging");
            }, 50);
          } else {
            isDraggingRef.current = false;
            node.classList.remove("is-dragging");
          }
        };

        const onWheel = (e) => {
          if (e.deltaY !== 0 && e.deltaX === 0) {
            if (node.scrollWidth > node.clientWidth) {
              e.preventDefault();
              node.scrollLeft += e.deltaY;
            }
          }
        };

        node.addEventListener("mousedown", onMouseDown);
        window.addEventListener("mousemove", onMouseMove);
        window.addEventListener("mouseup", onMouseUp);
        node.addEventListener("wheel", onWheel, { passive: false });

        node._cleanupDragScroll = () => {
          node.removeEventListener("mousedown", onMouseDown);
          window.removeEventListener("mousemove", onMouseMove);
          window.removeEventListener("mouseup", onMouseUp);
          node.removeEventListener("wheel", onWheel);
        };
      }
    }, []);

    const handleClickCapture = useCallback((e) => {
      if (isDraggingRef.current) {
        e.stopPropagation();
        e.preventDefault();
      }
    }, []);

    return { ref, setRef, isDraggingRef, handleClickCapture };
  };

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
  }, [selectedMenuIdx]);

  useEffect(() => {
    if (dealsStripRef.current) {
      const activeBtn = dealsStripRef.current.querySelector(".pos-deals-filter-chip.is-active");
      if (activeBtn) {
        activeBtn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
      }
    }
  }, [selectedDealFilter]);

  const renderDietIcon = (item, fallbackItem = null) => {
    const dietKind =
      getItemDietKind(item) || (fallbackItem ? getItemDietKind(fallbackItem) : null);
    if (!dietKind) return null;

    const isVeg = dietKind === "veg";

    return (
      <span
        className={`item-diet-icon item-diet-icon--${dietKind}`}
        aria-label={isVeg ? translations.veg : translations.nonveg}
        title={isVeg ? translations.veg : translations.nonveg}
      >
        {isVeg ? (
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="diet-svg"
          >
            <rect x="1" y="1" width="14" height="14" rx="3" stroke="#2e7d32" strokeWidth="1.6" fill="#ffffff" />
            <circle cx="8" cy="8" r="3.75" fill="#2e7d32" />
          </svg>
        ) : (
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="diet-svg"
          >
            <rect x="1" y="1" width="14" height="14" rx="3" stroke="#c62828" strokeWidth="1.6" fill="#ffffff" />
            <circle cx="8" cy="8" r="3.75" fill="#c62828" />
          </svg>
        )}
      </span>
    );
  };

  // Bluetooth Printer State - Persisted across page refreshes (same as PublicKotDisplay)
  const [bluetoothDevice, setBluetoothDevice] = useState(null);
  const [printerSession, setPrinterSession] = useState(null);
  const [savedPrinterName, setSavedPrinterName] = useState(() => {
    return localStorage.getItem("savoryops_bt_printer_name") || "";
  });
  const [printerName, setPrinterName] = useState(() => {
    return localStorage.getItem("savoryops_bt_printer_name") || "";
  });
  const [isConnecting, setIsConnecting] = useState(() => {
    return localStorage.getItem("savoryops_bt_printer_autoconnect") === "true";
  });
  const [printerMessage, setPrinterMessage] = useState("");

  const printerSessionRef = useRef(null);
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

  useEffect(() => {
    printerSessionRef.current = printerSession;
  }, [printerSession]);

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
    const stationIdentifier = activeStationSyncId;
    if (!stationIdentifier) {
      setWarningMessage(translations.pleaseselectstation);
      return;
    }
    const targetBranch = selectedBranch || activeBranch?.branchid || activeBranch?._id;
    const url = `${window.location.origin}/Public/CustomerDisplay/${ownerId}/${targetBranch}/${stationIdentifier}`;
    window.open(url, "CustomerDisplayWindow", "width=1200,height=800,menubar=no,toolbar=no,location=no,status=no");
  }, [activeStationSyncId, ownerId, selectedBranch, activeBranch, translations]);

  useEffect(() => {
    const name = activeBranch?.branchname || posPayload?.branchname || posPayload?.branchDetails?.branchname || "";
    if (name && typeof onBranchLoaded === "function") {
      onBranchLoaded(name);
    }
  }, [activeBranch?.branchname, posPayload, onBranchLoaded]);

  const orderPrintSettingsRef = useRef(DEFAULT_ORDER_PRINT_SETTINGS);
  const [posBusinessLogo, setPosBusinessLogo] = useState("");

  // Discover and maintain the Business logo from Business table
  useEffect(() => {
    if (activeBranch?.businessimageUrl || activeBranch?.businessImageUrl) {
      setPosBusinessLogo(activeBranch.businessimageUrl || activeBranch.businessImageUrl);
      return;
    }

    // In public mode or when posPayload carries logo/print settings, sync directly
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
                (b) => String(b.businessid) === String(targetId) || String(b._id) === String(targetId)
              );
            }
            if (!matched && targetName) {
              matched = businesses.find(
                (b) => String(b.businessname || "").trim().toLowerCase() === String(targetName).trim().toLowerCase()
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
        : {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "x-user": "admin",
        };
      fetch(
        `${adminPanelBackendPath}/Owner/Main/PublicPosGetBranchSetting/${ownerId}/${branchid}`,
        {
          method: "GET",
          headers,
        },
      )
        .then((res) => res.json())
        .then((data) => {
          if (data?.branchSetting?.orderPrintSetting) {
            const setting = {
              ...DEFAULT_ORDER_PRINT_SETTINGS,
              ...data.branchSetting.orderPrintSetting,
            };
            orderPrintSettingsRef.current = setting;
          }
        })
        .catch((err) => {
          console.warn("Could not fetch branch order print setting:", err);
        });
    }

  }, [activeBranch, selectedBranch, ownerId, adminPanelBackendPath, token]);

  // Load POS Stations & Register Shifts for the selected branch
  const fetchPosStations = useCallback(async () => {
    if (!ownerId || !selectedBranch) return;
    try {
      const prefix = isPublic ? "PublicGetPosStations" : "GetPosStations";
      const headers = isPublic
        ? { "Content-Type": "application/json" }
        : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" };
      const stationSuffix = isPublic && urlPosStationId ? `/${urlPosStationId}` : "";
      const res = await fetch(`${adminPanelBackendPath}/Owner/Main/${prefix}/${ownerId}/${selectedBranch}${stationSuffix}`, { headers });
      const data = await res.json();
      if (res.ok && Array.isArray(data.stations)) {
        setPosStations(data.stations);
        if (data.stations.length > 0) {
          const matched = urlPosStationId
            ? data.stations.find((s) => String(s.posstationid) === String(urlPosStationId) || String(s._id) === String(urlPosStationId))
            : (data.stations.find((s) => s.isdefault) || data.stations[0]);
          if (matched) {
            setSelectedPosStationId(String(matched._id || matched.posstationid));
          }
        }
      }
    } catch (err) {
      console.warn("Could not load POS stations:", err);
    }
  }, [ownerId, selectedBranch, isPublic, adminPanelBackendPath, token, urlPosStationId]);

  const fetchActiveShift = useCallback(async (stationId) => {
    if (!ownerId || !selectedBranch || !stationId) return;
    try {
      const prefix = isPublic ? "PublicGetActiveShift" : "GetActiveShift";
      const headers = isPublic
        ? { "Content-Type": "application/json" }
        : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" };
      const res = await fetch(`${adminPanelBackendPath}/Owner/Home/${prefix}/${ownerId}/${selectedBranch}/${stationId}`, { headers });
      const data = await res.json();
      if (res.ok) {
        setActiveShift(data.hasActiveShift ? data.shift : null);
        setActiveShiftMetrics(data.hasActiveShift ? data.metrics : null);
      }
    } catch (err) {
      console.warn("Could not load active shift:", err);
    }
  }, [ownerId, selectedBranch, isPublic, adminPanelBackendPath, token]);

  useEffect(() => {
    fetchPosStations();
  }, [fetchPosStations]);

  useEffect(() => {
    if (selectedPosStationId) {
      fetchActiveShift(selectedPosStationId);
    }
  }, [selectedPosStationId, fetchActiveShift]);

  const handleSwitchStation = (newStationId) => {
    setSelectedPosStationId(String(newStationId));
    fetchActiveShift(newStationId);
  };

  /**
   * Auto-reconnect to a saved printer on page reload
   */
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
  }, [translations.printerconnected]);

  // Auto-reconnect on refresh + fallback to first user tap
  useEffect(() => {
    let isMounted = true;
    const initConnect = async () => {
      if (
        localStorage.getItem("savoryops_bt_printer_autoconnect") === "true"
      ) {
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
      setPrinterMessage(
        translations.bluetoothnotsupported,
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
        "SavoryOps";
      await printTestSlip(session, branchTitle);
      setPrinterMessage(translations.testprintsent);
      setTimeout(() => setPrinterMessage(""), 3500);
    } catch (err) {
      console.error("Test print error:", err);
      setPrinterMessage(`${translations.testprintfailed}: ${err.message}`);
    }
  };

  const canFetch = Boolean(ownerId && selectedBranch);

  const formattedItemCategories = useMemo(() => {
    const rawCategories = posPayload?.formattedItemCategories ?? [];
    return rawCategories
      .map((category) => {
        const validMenuGroups = (category.menuGroups ?? []).filter(
          (group) => group?.menuDetails && Boolean(group.menuDetails.menuname || group.menuDetails.name)
        );
        return {
          ...category,
          menuGroups: validMenuGroups,
        };
      })
      .filter((category) => (category.menuGroups ?? []).length > 0);
  }, [posPayload]);

  const dealsBundles = useMemo(() => {
    return Array.isArray(posPayload?.dealsBundles) ? posPayload.dealsBundles : [];
  }, [posPayload]);

  const branchStatus = posPayload?.branchStatus || null;
  const isBranchClosed = Boolean(branchStatus && !branchStatus.isOpen);
  const afterHours = posPayload?.branchSetting?.afterHoursOrdering || posPayload?.afterHoursOrdering;
  const isAfterHours = Boolean(afterHours?.status);
  const allowedAfterHoursTypes = useMemo(() => {
    return (afterHours?.allowedOrderTypes || []).map((t) => String(t).toLowerCase());
  }, [afterHours]);

  const filteredDeals = useMemo(() => {
    if (selectedDealFilter === "all") return dealsBundles;
    return dealsBundles.filter((d) => (d.bundletype || "Combo") === selectedDealFilter);
  }, [dealsBundles, selectedDealFilter]);

  const orderTypeTabs = useMemo(
    () => buildPosOrderTypeTabs(posPayload),
    [posPayload],
  );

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

  const isUnlimitedDealAllowed = useMemo(() => {
    return selectedOrderTypeId === "quick" || isDineInOrderType;
  }, [selectedOrderTypeId, isDineInOrderType]);

  const currentTab = useMemo(() => {
    return orderTypeTabs.find((t) => t.id === selectedOrderTypeId);
  }, [orderTypeTabs, selectedOrderTypeId]);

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
        : {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "x-user": "admin",
        };

      const res = await fetch(tablesUrl, { headers: tablesHeaders });
      if (res.ok) {
        const data = await res.json();
        const tables = Array.isArray(data?.tables) ? data.tables : [];
        setTablesList(
          tables.filter(
            (t) => t.status === true || t.status === "true" || t.status === undefined,
          ),
        );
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
          (t) => String(t.tableid ?? t._id) === String(st.tableid ?? st.value)
        );
        return found
          ? (String(found.availiblity ?? "").toLowerCase() !== "occupied" || (Boolean(found.seatedReservation) && !found.hasActiveOrder))
          : true;
      })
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
        ? ` - [${translations.seated }: Res #${seatedRes.reservationid}${seatedRes.customername ? ` · ${seatedRes.customername}` : ""}]`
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
    const matched = tableDropdownOptions.filter(
      (opt) => !opt.disabled && ids.includes(Number(opt.tableid))
    );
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
    () =>
      isDeliveryOrderType
        ? POS_PAYMENT_METHODS.filter((m) => m.id !== "cash")
        : POS_PAYMENT_METHODS,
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
          headers: {
            "Content-Type": "application/json",
            "x-user": "admin",
          },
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

      if (allowedTabs.some((t) => t.id === prev)) {
        return prev;
      }
      if (allowedTabs.length > 0) {
        return allowedTabs[0].id;
      }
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
          : {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "x-user": "admin",
          };

        const response = await fetch(itemDetailsUrl, {
          method: "GET",
          headers: itemDetailsHeaders,
        });
        const data = await response.json();

        if (response.status === 403 || data?.branchInactive) {
          setIsBranchInactive(true);
          const bName = data?.branchname || "";
          if (bName && typeof onBranchLoaded === "function") {
            onBranchLoaded(bName);
          }
          if (typeof onBranchInactive === "function") {
            onBranchInactive(data);
          }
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
          if (bName && typeof onBranchLoaded === "function") {
            onBranchLoaded(bName);
          }
        } else {
          const errorMessages = {
            "Owner not found": translations.ownernotfound,
            "Server error": translations.servererror,
          };
          setWarningMessage(
            errorMessages[data.message] || translations.servererror,
          );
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
  }, [
    canFetch,
    isPublic,
    adminPanelBackendPath,
    ownerId,
    selectedBranch,
    token,
    logoutUser,
    navigate,
    translations,
  ]);

  useEffect(() => {
    setSelectedCatIdx(0);
    setSelectedMenuIdx(0);
    setSelectedDealFilter("all");
    setCartLines([]);
    setSearchValue("");
    setAppliedCoupon(null);
    setCouponCodeInput("");
    setCouponError("");
    setCouponDrawerOpen(false);
    setAvailableCoupons([]);
    setAppliedMembership(null);
    setMemberCodeInput("");
    setMemberLookupError("");
    setMembershipRemovedByUser(false);
    setMemberDrawerOpen(false);
  }, [selectedBranch]);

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
      return name.includes(q) || desc.includes(q) || cat.includes(q) || menu.includes(q) || diet.includes(q);
    });
  }, [allCatalogItems, searchValue]);

  const searchMatchingDeals = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    if (!q) return [];
    return dealsBundles.filter((deal) => {
      const name = String(deal.dealsbundlesname || deal.bundlename || deal.dealname || deal.name || "").toLowerCase();
      const desc = String(deal.description || "").toLowerCase();
      const type = String(deal.bundletype || "").toLowerCase();
      const itemsMatch = Array.isArray(deal.items) && deal.items.some(
        (it) => String(it.itemname || "").toLowerCase().includes(q)
      );
      return name.includes(q) || desc.includes(q) || type.includes(q) || itemsMatch;
    });
  }, [dealsBundles, searchValue]);

  const isDealScheduleAvailable = (deal) => {
    if (!deal) return false;
    if (deal.isAvailable) return true;
    const badge = String(deal.availabilityBadge || "").trim().toLowerCase();
    return badge === "available" || badge === "available today" || badge === "limited offer";
  };

  const renderDealCard = (deal) => {
    const addonsAvailable = (deal.addons && deal.addons.length > 0);
    const isUnlimited = String(deal.bundletype || "").toLowerCase() === "unlimited";
    const isOrderTypeAllowed = !isUnlimited || isUnlimitedDealAllowed;
    const isAvail = isDealScheduleAvailable(deal) && isOrderTypeAllowed;
    return (
      <article
        key={deal.dealsbundlesid}
        className={`pos-deal-card ${!isAvail ? "is-unavailable" : ""}`}
      >
        <div className={`pos-deal-card-image-wrap ${deal.imageUrl ? "" : "pos-deal-card-image-placeholder"}`}>
          <div className="pos-deal-card-top-badges">
            {renderDietIcon(deal)}
            <span className={`pos-deal-type-badge pos-deal-type-badge--${String(deal.bundletype || "combo").toLowerCase()}`}>
              {deal.bundletype || "Combo"}
            </span>
          </div>
          {deal.imageUrl ? (
            <img
              src={deal.imageUrl}
              alt={deal.dealsbundlesname}
              className="pos-deal-card-image"
            />
          ) : null}
          <div className="pos-deal-card-badge-row">
            <span className={`pos-deal-status-badge pos-deal-status-badge--${isUnlimited && !isUnlimitedDealAllowed ? "danger" : (deal.statusColor || (isAvail ? "success" : "danger"))}`}>
              {isUnlimited && !isUnlimitedDealAllowed
                ? translations.dineinquickonly
                : (deal.availabilityBadge || (isAvail ? "Available" : "Unavailable"))}
            </span>
          </div>
        </div>
        <div className="pos-deal-card-body">
          <div className="pos-deal-card-title-row">
            <span className="pos-deal-card-name" title={deal.dealsbundlesname}>
              {deal.dealsbundlesname}
            </span>
            {deal.sessionBadge ? (
              <span className="pos-deal-session-tag">
                <AccessTimeIcon className="pos-deal-session-icon" />
                {deal.sessionBadge}
              </span>
            ) : null}
          </div>

          {Array.isArray(deal.items) && deal.items.length > 0 ? (
            <div
              className="pos-deal-included-summary"
              title={formatDealItemsSummary(deal.items, deal.bundletype)}
            >
              <span className="pos-deal-included-label">{translations.includes}:</span>
              <span className="pos-deal-included-text">
                {formatDealItemsSummary(deal.items, deal.bundletype)}
              </span>
            </div>
          ) : null}

          <div className="pos-deal-card-footer">
            <span className="pos-deal-card-price">
              {formatPrice(getPOSCardPrice(deal, posPayload, selectedOrderTypeId))}
            </span>
            <div className="pos-item-card-actions">
              <button
                type="button"
                className="pos-item-action-btn pos-item-action-btn-primary"
                onClick={() => handleQuickAddDeal(deal)}
                disabled={!isAvail}
                aria-label={`Add ${deal.dealsbundlesname}`}
                title={
                  isUnlimited && !isUnlimitedDealAllowed
                    ? translations.dineinquickonly
                    : (!isAvail ? (deal.availabilityBadge || "Unavailable") : translations.additem)
                }
              >
                <AddShoppingCartIcon
                  className="pos-item-action-icon"
                  aria-hidden
                />
              </button>
              {addonsAvailable ? (
                <button
                  type="button"
                  className="pos-item-action-btn pos-item-action-btn-secondary"
                  onClick={() => handleDealAddonClick(deal)}
                  disabled={!isAvail}
                  aria-label={translations.customizedealaddons}
                  title={
                    isUnlimited && !isUnlimitedDealAllowed
                      ? translations.dineinquickonly
                      : translations.addonselect
                  }
                >
                  <TuneIcon
                    className="pos-item-action-icon"
                    aria-hidden
                  />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </article>
    );
  };

  const renderItemCard = (item) => {
    const addonsAvailable = getAddonsForItem(item).length > 0;
    const dietKind = getItemDietKind(item);
    return (
      <article
        key={item.itemid}
        className="pos-item-card"
      >
        <div
          className={`pos-item-card-image-wrap ${item.imageUrl ? "" : "pos-item-card-image-placeholder"}`}
        >
          {dietKind ? (
            <span
              className={`pos-item-diet-dot pos-item-diet-dot--${dietKind}`}
              title={
                dietKind === "veg"
                  ? translations.veg
                  : translations.nonveg
              }
              aria-label={
                dietKind === "veg"
                  ? translations.veg
                  : translations.nonveg
              }
              role="img"
            />
          ) : null}
          {item.imageUrl ? (
            <img
              src={item.imageUrl}
              alt=""
              className="pos-item-card-image"
            />
          ) : null}
        </div>
        <div className="pos-item-card-body">
          {searchValue.trim() && item.categoryName ? (
            <span className="pos-item-card-category-tag">
              {item.categoryName}
            </span>
          ) : null}
          <span className="pos-item-card-name">
            {item.itemname}
          </span>
          <span className="pos-item-card-price">
            {formatPrice(getPOSCardPrice(item, posPayload, selectedOrderTypeId))}
          </span>
          <div className="pos-item-card-actions">
            <button
              type="button"
              className="pos-item-action-btn pos-item-action-btn-primary"
              onClick={() => handleQuickAdd(item)}
              aria-label={translations.additem}
              title={translations.additem}
            >
              <AddShoppingCartIcon
                className="pos-item-action-icon"
                aria-hidden
              />
            </button>
            {addonsAvailable ? (
              <button
                type="button"
                className="pos-item-action-btn pos-item-action-btn-secondary"
                onClick={() => handleAddonClick(item)}
                aria-label={
                  translations.addonselect ||
                  translations.AddOns
                }
                title={
                  translations.addonselect ||
                  translations.AddOns
                }
              >
                <TuneIcon
                  className="pos-item-action-icon"
                  aria-hidden
                />
              </button>
            ) : null}
          </div>
        </div>
      </article>
    );
  };


  const handleSelectCategory = (index) => {
    setSearchValue("");
    setSelectedCatIdx(index);
    setSelectedMenuIdx(0);
  };

  const formatPrice = useCallback(
    (amount) => {
      if (posPayload == null || amount === undefined || amount === null)
        return "";
      const dec = posPayload.decimal ?? 2;
      const thousand = posPayload.thousandseparator ?? ",";
      const decimalSep = posPayload.decimalseparator ?? ".";
      const symbol = posPayload.currencysymbol ?? "";
      const position = posPayload.currencyposition;
      return formatCurrency(
        amount,
        dec,
        thousand,
        decimalSep,
        symbol,
        position,
      );
    },
    [posPayload],
  );

  const findItemById = useCallback(
    (itemid) => {
      if (itemid == null) return null;
      for (const cat of formattedItemCategories) {
        const groups = cat.menuGroups ?? [];
        for (const g of groups) {
          const items = g.itemDetails ?? [];
          const found = items.find(
            (it) => String(it.itemid) === String(itemid),
          );
          if (found) return found;
        }
      }
    },
    [formattedItemCategories],
  );

  useEffect(() => {
    if (!posPayload || cartLines.length === 0) return;
    setCartLines((prev) =>
      prev.map((line) => {
        if (line.isDeal) {
          const deal = dealsBundles.find(
            (d) => String(d.dealsbundlesid) === String(line.dealsbundlesid)
          );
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
          cartLinesMatchForMerge(l, dealLineItemId, newAddons, newSpecial, true, deal.dealsbundlesid)
        );
        if (mergeIdx >= 0) {
          return prev.map((l, i) =>
            i === mergeIdx
              ? {
                ...l,
                quantity: Math.max(1, Number(l.quantity) || 1) + 1,
              }
              : l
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
    [posPayload, selectedOrderTypeId, isUnlimitedDealAllowed, translations]
  );

  const pushCartLine = useCallback(
    (item, addonsList = [], specialRequest = "") => {
      const newAddons = addonsList ?? [];
      const newSpecial = normalizeSpecialRequest(specialRequest);

      setCartLines((prev) => {
        const mergeIdx = prev.findIndex((l) =>
          cartLinesMatchForMerge(l, item.itemid, newAddons, newSpecial),
        );
        if (mergeIdx >= 0) {
          return prev.map((l, i) =>
            i === mergeIdx
              ? {
                ...l,
                quantity: Math.max(1, Number(l.quantity) || 1) + 1,
              }
              : l,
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
            taxes: item.taxes || [],
            imageUrl: item.imageUrl,
            addons: newAddons,
            quantity: 1,
            specialRequest: newSpecial,
          },
        ];
      });
    },
    [],
  );

  const removeCartLine = useCallback((key) => {
    setCartLines((prev) => prev.filter((l) => l.key !== key));
  }, []);

  const adjustLineQty = useCallback((key, delta) => {
    setCartLines((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        const cur = Math.max(1, Number(l.quantity) || 1);
        const next = Math.max(1, cur + delta);
        return { ...l, quantity: next };
      }),
    );
  }, []);

  const updateLineSpecialRequest = useCallback((key, value) => {
    setCartLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, specialRequest: value } : l)),
    );
  }, []);

  const cartSubtotal = useMemo(
    () => cartLines.reduce((sum, line) => sum + lineTotal(line), 0),
    [cartLines],
  );

  const cartItemCount = useMemo(
    () =>
      cartLines.reduce(
        (sum, l) => sum + Math.max(1, Number(l.quantity) || 1),
        0,
      ),
    [cartLines],
  );

  const currentOrderTypeLabel = useMemo(() => {
    if (selectedOrderTypeId === "quick") return "Quick Order";
    const matched = (posPayload?.orderTypeDetails || []).find(
      (ot) => String(ot.ordertypeid) === String(selectedOrderTypeId)
    );
    return String(matched?.ordertypename || "").trim();
  }, [posPayload, selectedOrderTypeId]);

  const isCouponEnabled = Boolean(
    posPayload?.couponEnabled === true || posPayload?.modules?.coupon === true
  );
  const isMembershipEnabled = Boolean(
    posPayload?.membershipEnabled === true || posPayload?.modules?.membership === true
  );

  useEffect(() => {
    if (cartLines.length === 0) {
      if (appliedCoupon) setAppliedCoupon(null);
      if (couponError) setCouponError("");
      setCouponDrawerOpen(false);
      if (appliedMembership) setAppliedMembership(null);
      if (memberLookupError) setMemberLookupError("");
      if (membershipRemovedByUser) setMembershipRemovedByUser(false);
      setMemberDrawerOpen(false);
    }
  }, [cartLines.length]);

  const validatePosMembership = useCallback(
    async ({ codeOverride = null, phoneOverride = null, silent = false } = {}) => {
      if (!isMembershipEnabled || !ownerId || !selectedBranch || cartLines.length === 0) {
        return;
      }
      const code = String(codeOverride ?? appliedMembership?.membership?.memberCode ?? memberCodeInput ?? "").trim().toUpperCase();
      const phone = String(phoneOverride ?? orderPhoneNumber ?? "").trim();
      const phoneDigits = phone.replace(/\D/g, "");
      if (!code && phoneDigits.length < 6) {
        if (!silent) setMemberLookupError(translations.entermembercode );
        return;
      }

      if (!silent) {
        setMemberValidating(true);
        setMemberLookupError("");
      }
      try {
        const url = isPublic
          ? `${adminPanelBackendPath}/Owner/Home/PublicPosValidateMembership/${ownerId}/${selectedBranch}`
          : `${adminPanelBackendPath}/Owner/Home/PosValidateMembership/${ownerId}/${selectedBranch}`;
        const res = await fetch(url, {
          method: "POST",
          headers: isPublic
            ? { "Content-Type": "application/json" }
            : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
          body: JSON.stringify({
            memberCode: code,
            phone,
            ordertype: currentOrderTypeLabel,
            channel: "pos",
            subtotalprice: cartSubtotal,
            items: cartLines.map((l) => ({
              itemid: Number(l.itemid ?? l.itemId),
              itemname: l.itemname || l.name || "",
              price: Number(l.itemprice ?? l.price ?? 0),
              qty: Number(l.quantity) || 1,
            })),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.valid && data?.membership) {
          setAppliedMembership({
            membership: data.membership,
            membershipDiscountAmount: Number(data.membershipDiscountAmount || 0),
            freeDeliveryApplied: Boolean(data.freeDeliveryApplied),
            freeDeliverySaved: Number(data.freeDeliverySaved || 0),
            allowanceSavings: Number(data.allowanceSavings || 0),
            allowCouponStacking: Boolean(data.allowCouponStacking),
            totalSavings: Number(data.totalSavings || data.membershipDiscountAmount || 0),
          });
          setMembershipRemovedByUser(false);
          setMemberLookupError("");
          if (data.membership.memberCode) {
            setMemberCodeInput(data.membership.memberCode);
          }
          if (!silent) {
            setMemberDrawerOpen(false);
          }
        } else {
          if (!silent) {
            setMemberLookupError(data?.message || translations.membernotfound );
          } else if (appliedMembership) {
            setAppliedMembership(null);
          }
        }
      } catch {
        if (!silent) setMemberLookupError(translations.servererror);
      } finally {
        if (!silent) setMemberValidating(false);
      }
    },
    [
      isMembershipEnabled,
      ownerId,
      selectedBranch,
      cartLines,
      appliedMembership,
      memberCodeInput,
      orderPhoneNumber,
      isPublic,
      adminPanelBackendPath,
      token,
      currentOrderTypeLabel,
      cartSubtotal,
      translations,
    ]
  );

  const openMemberModal = useCallback(() => {
    setMemberLookupError("");
    setMemberDrawerOpen(true);
  }, []);

  const closeMemberModal = useCallback(() => {
    setMemberDrawerOpen(false);
    setMemberLookupError("");
  }, []);

  const handleApplyMembershipInput = useCallback(() => {
    const raw = String(memberCodeInput || "").trim();
    if (!raw) {
      setMemberLookupError(translations.entermembercode );
      return;
    }
    const digitsOnly = raw.replace(/\D/g, "");
    const hasLetters = /[a-zA-Z]/.test(raw);
    if (!hasLetters && digitsOnly.length >= 6) {
      validatePosMembership({ codeOverride: "", phoneOverride: raw });
    } else {
      validatePosMembership({ codeOverride: raw });
    }
  }, [memberCodeInput, translations, validatePosMembership]);

  // Re-validate membership cleanly when phone changes or cart items change while member is attached
  useEffect(() => {
    if (!isMembershipEnabled || membershipRemovedByUser || cartLines.length === 0) return;
    const phoneDigits = String(orderPhoneNumber || "").replace(/\D/g, "");
    const activeCode = appliedMembership?.membership?.memberCode || "";
    if (!activeCode && phoneDigits.length < 6) return;

    const timer = setTimeout(() => {
      validatePosMembership({ codeOverride: activeCode, phoneOverride: orderPhoneNumber, silent: true });
    }, 350);
    return () => clearTimeout(timer);
  }, [isMembershipEnabled, membershipRemovedByUser, cartLines.length, cartSubtotal, currentOrderTypeLabel, orderPhoneNumber, appliedMembership?.membership?.memberCode]);

  useEffect(() => {
    if (!appliedCoupon) return;
    const matchedAvail = availableCoupons.find(
      (c) => String(c.couponcode || "").toUpperCase() === String(appliedCoupon.couponcode || "").toUpperCase()
    );
    const minReq = Number(appliedCoupon.minorderamount || matchedAvail?.minorderamount || 0);
    if (minReq > 0 && cartSubtotal < minReq) {
      setAppliedCoupon(null);
      setCouponCodeInput("");
      setCouponError(`Minimum order amount of ${formatPrice(minReq)} is required for this coupon.`);
      return;
    }
    const allowedOrderTypes =
      Array.isArray(appliedCoupon.ordertypes) && appliedCoupon.ordertypes.length > 0
        ? appliedCoupon.ordertypes
        : (Array.isArray(matchedAvail?.ordertypes) ? matchedAvail.ordertypes : []);
    if (allowedOrderTypes.length > 0 && currentOrderTypeLabel) {
      const norm = (v) => String(v || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
      const ok = allowedOrderTypes.some((ot) => norm(ot) === norm(currentOrderTypeLabel));
      if (!ok) {
        setAppliedCoupon(null);
        setCouponCodeInput("");
        setCouponError(translations.couponordertypeinvalid);
        return;
      }
    }
    if (matchedAvail && matchedAvail.isEligible === false) {
      setAppliedCoupon(null);
      setCouponCodeInput("");
      setCouponError(matchedAvail.ineligibleReason || translations.couponminordernotmet);
    }
  }, [cartSubtotal, currentOrderTypeLabel, appliedCoupon, availableCoupons, formatPrice, translations]);

  useEffect(() => {
    if (!isCouponEnabled || !ownerId || !selectedBranch || cartLines.length === 0) {
      setAvailableCoupons([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          ordertype: currentOrderTypeLabel || "",
          subtotalprice: String(cartSubtotal),
          phone: orderPhoneNumber || "",
          channel: "pos",
        });
        const url = isPublic
          ? `${adminPanelBackendPath}/Owner/Home/PublicPosGetAvailableCoupons/${ownerId}/${selectedBranch}?${params.toString()}`
          : `${adminPanelBackendPath}/Owner/Home/PosGetAvailableCoupons/${ownerId}/${selectedBranch}?${params.toString()}`;
        const headers = isPublic
          ? { "Content-Type": "application/json" }
          : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" };

        const res = await fetch(url, { method: "GET", headers });
        const data = await res.json();
        if (!cancelled && res.ok) {
          setAvailableCoupons(Array.isArray(data?.coupons) ? data.coupons : []);
        }
      } catch {
        /* ignore background coupon list error */
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isCouponEnabled, isPublic, adminPanelBackendPath, ownerId, selectedBranch, token, cartLines.length, cartSubtotal, currentOrderTypeLabel, orderPhoneNumber]);

  const estimateCouponSaving = useCallback(
    (coupon) => {
      if (!coupon || cartSubtotal <= 0) return 0;
      const dType = String(coupon.discounttype || "").toLowerCase();
      const dVal = Number(coupon.discountvalue) || 0;
      if (!dType || dVal <= 0) return 0;
      let raw = dType === "percentage" ? (cartSubtotal * dVal) / 100 : dVal;
      const cap = dType === "percentage" ? (Number(coupon.maxdiscountamount) || 0) : 0;
      if (cap > 0) raw = Math.min(raw, cap);
      return Number(Math.min(cartSubtotal, Math.max(0, raw)).toFixed(2));
    },
    [cartSubtotal],
  );

  const { eligibleCoupons, ineligibleCoupons } = useMemo(() => {
    const eligible = [];
    const ineligible = [];
    for (const c of availableCoupons) {
      if (c?.isEligible) {
        eligible.push(c);
      } else {
        ineligible.push(c);
      }
    }
    eligible.sort((a, b) => estimateCouponSaving(b) - estimateCouponSaving(a));
    ineligible.sort((a, b) => {
      const aMin = Number(a.minorderamount) || 0;
      const bMin = Number(b.minorderamount) || 0;
      const aGap = aMin > cartSubtotal ? aMin - cartSubtotal : Number.POSITIVE_INFINITY;
      const bGap = bMin > cartSubtotal ? bMin - cartSubtotal : Number.POSITIVE_INFINITY;
      return aGap - bGap;
    });
    return { eligibleCoupons: eligible, ineligibleCoupons: ineligible };
  }, [availableCoupons, cartSubtotal, estimateCouponSaving]);

  const billingTaxComputation = useMemo(() => {
    if (!cartLines || cartLines.length === 0) {
      return {
        rows: [],
        subtotal: 0,
        discountAmount: 0,
        discount: 0,
        netSubtotal: 0,
        coupon: null,
        beforeTaxCharges: [],
        afterTaxCharges: [],
        totalTax: 0,
        roundoff: { status: false, roundedAmount: 0, roundtype: null },
        grandTotal: 0,
      };
    }

    const parsedDec = Number(posPayload?.decimal);
    const dec = Number.isFinite(parsedDec) ? Math.max(0, parsedDec) : 2;
    const roundToDec = (val) => parseFloat((Number(val) || 0).toFixed(dec));

    const mode = posPayload?.taxApplicationMode || "apply_all";
    const orderTypeTaxOverridesBranch = Boolean(posPayload?.orderTypeTaxOverridesBranch);
    const itemTaxOverridesBranch = Boolean(posPayload?.itemTaxOverridesBranch);
    const itemTaxOverridesOrderType = Boolean(posPayload?.itemTaxOverridesOrderType);

    const branchTaxes = Array.isArray(posPayload?.branchTaxes) ? posPayload.branchTaxes : [];
    let orderTypeTaxes = [];
    if (selectedOrderTypeId && selectedOrderTypeId !== "quick") {
      const ot = (posPayload?.orderTypeDetails || []).find(
        (t) => String(t.ordertypeid) === String(selectedOrderTypeId),
      );
      if (ot && Array.isArray(ot.taxes)) {
        orderTypeTaxes = ot.taxes;
      }
    }

    // STAGE 1: Cart Subtotal & Pre-Tax Membership + Coupon Discounts
    const sub = roundToDec(cartSubtotal);
    const activeMemberObj = appliedMembership && !membershipRemovedByUser && sub > 0 ? appliedMembership : null;
    const rawMemberDiscount = activeMemberObj
      ? roundToDec(Math.min(sub, Math.max(0, Number(activeMemberObj.membershipDiscountAmount || 0))))
      : 0;

    const computeCouponVal = (couponObj, baseSub) => {
      if (!couponObj || baseSub <= 0) return 0;
      const dType = String(couponObj.discounttype || "").toLowerCase();
      const dVal = Number(couponObj.discountvalue) || 0;
      let rawDisc = 0;
      if (dType === "percentage") {
        rawDisc = (baseSub * dVal) / 100;
        const cap = Number(couponObj.maxdiscountamount) || 0;
        if (cap > 0) rawDisc = Math.min(rawDisc, cap);
      } else {
        rawDisc = dVal;
      }
      return roundToDec(Math.min(baseSub, Math.max(0, rawDisc)));
    };

    const allowStacking = Boolean(activeMemberObj?.allowCouponStacking);
    const membershipDiscountAmount = activeMemberObj ? rawMemberDiscount : 0;
    const remainingAfterMembership = roundToDec(Math.max(0, sub - membershipDiscountAmount));
    const couponBlockedByMembership = Boolean(membershipDiscountAmount > 0 && !allowStacking);
    const couponCoveredByZeroRemaining = Boolean(
      activeMemberObj && membershipDiscountAmount > 0 && sub > 0 && remainingAfterMembership <= 0
    );
    const useCoupon = Boolean(
      appliedCoupon &&
      sub > 0 &&
      !couponBlockedByMembership &&
      remainingAfterMembership > 0
    );

    const effectiveMembership = activeMemberObj
      ? {
        ...activeMemberObj.membership,
        allowanceSavings: Number(activeMemberObj.allowanceSavings ?? activeMemberObj.membership?.allowanceSavings ?? 0),
        orderDiscount: Number(activeMemberObj.orderDiscount ?? activeMemberObj.membership?.discountamount ?? 0),
        freeDeliveryApplied: Boolean(activeMemberObj.freeDeliveryApplied),
        freeDeliverySaved: Number(activeMemberObj.freeDeliverySaved || 0),
      }
      : null;

    let discountAmount = 0;
    let couponSnapshot = null;
    if (useCoupon && remainingAfterMembership > 0) {
      discountAmount = computeCouponVal(appliedCoupon, remainingAfterMembership);
      couponSnapshot = {
        ...appliedCoupon,
        discountamount: discountAmount,
      };
    }

    const waiveDelivery = Boolean(
      effectiveMembership?.freeDeliveryApplied &&
      String(currentOrderTypeLabel || "").toLowerCase().includes("delivery") &&
      sub > 0
    );

    const netSubtotal = roundToDec(Math.max(0, sub - membershipDiscountAmount - discountAmount));
    const discountFactor = sub > 0 ? netSubtotal / sub : 1;

    // STAGE 2: Priority Charges & BEFORE TAX Charges
    const activeCharges = resolveActiveCharges(posPayload);
    let totalBeforeTaxChargeAmount = 0;
    const beforeTaxCharges = activeCharges
      .filter((c) => c.applicationtiming === "before_tax")
      .map((c) => {
        const name = c.chargename || c.eventname || "";
        const val = Number(c.chargevalue) || 0;
        const chargetype = String(c.chargetype || "percentage").toLowerCase() === "fixed" ? "fixed" : "percentage";
        let amount = roundToDec(chargetype === "percentage" ? (netSubtotal * val) / 100 : val);
        if (waiveDelivery && /delivery/i.test(name)) {
          amount = 0;
        }
        totalBeforeTaxChargeAmount = roundToDec(totalBeforeTaxChargeAmount + amount);
        return {
          id: c.chargeid || c.specialdayid || name,
          name,
          chargetype,
          applicationtiming: "before_tax",
          val,
          amount,
        };
      });

    // STAGE 3: Calculate Exclusive Taxes
    let totalExclusiveTax = 0;
    const taxSummaryMap = new Map();

    const addTaxBreakdown = (tax, baseAmount, level, itemQty = 1) => {
      if (!tax || !tax.taxname) return;
      const taxcomputation = String(tax.taxcomputation ?? "exclusive").toLowerCase();
      if (taxcomputation === "inclusive") return;

      const taxid = tax.taxid ?? tax.taxname;
      const taxname = tax.taxname;
      const taxtype = String(tax.taxtype ?? "percentage").toLowerCase() === "fixed" ? "fixed" : "percentage";
      const rate = Number(tax.price) || 0;
      const isPct = taxtype === "percentage";

      const amount = roundToDec(isPct ? (baseAmount * rate) / 100 : (rate * itemQty));
      totalExclusiveTax = roundToDec(totalExclusiveTax + amount);

      if (taxSummaryMap.has(taxid)) {
        const existingTax = taxSummaryMap.get(taxid);
        existingTax.amount = roundToDec(existingTax.amount + amount);
      } else {
        taxSummaryMap.set(taxid, {
          taxid,
          taxname,
          taxtype,
          taxcomputation,
          taxLevel: level || tax.taxLevel || "branch",
          rate,
          amount,
          isPct,
          isInc: false,
        });
      }
    };

    for (const line of cartLines) {
      const itemTaxes = Array.isArray(line.taxes) ? line.taxes : [];
      const lineSub = roundToDec(lineTotal(line));

      let applicableTaxes = [];
      if (mode === "branch_level") {
        applicableTaxes = branchTaxes.map((t) => ({ ...t, taxLevel: "branch" }));
      } else if (mode === "ordertype_level") {
        const src = orderTypeTaxes.length > 0 ? orderTypeTaxes : branchTaxes;
        const lvl = orderTypeTaxes.length > 0 ? "ordertype" : "branch";
        applicableTaxes = src.map((t) => ({ ...t, taxLevel: lvl }));
      } else if (mode === "item_level") {
        applicableTaxes = itemTaxes.map((t) => ({ ...t, taxLevel: "item" }));
      } else {
        let finalBranch = branchTaxes.map((t) => ({ ...t, taxLevel: "branch" }));
        let finalOrderType = orderTypeTaxes.map((t) => ({ ...t, taxLevel: "ordertype" }));
        let finalItem = itemTaxes.map((t) => ({ ...t, taxLevel: "item" }));

        if (itemTaxOverridesBranch && finalItem.length > 0) finalBranch = [];
        if (itemTaxOverridesOrderType && finalItem.length > 0) finalOrderType = [];
        if (orderTypeTaxOverridesBranch && finalOrderType.length > 0) finalBranch = [];

        applicableTaxes = [...finalBranch, ...finalOrderType, ...finalItem];
      }

      const dedupedTaxes = Array.from(
        new Map(applicableTaxes.map((t) => [t.taxid ?? t.taxname, t])).values(),
      );

      const lineRatio = sub > 0 ? lineSub / sub : 0;
      const discountedLineSub = lineSub * discountFactor;
      const lineTaxableBase = discountedLineSub + lineRatio * totalBeforeTaxChargeAmount;
      const lineQty = Math.max(1, Number(line.quantity) || 1);

      dedupedTaxes.forEach((tax) => {
        addTaxBreakdown(tax, lineTaxableBase, tax.taxLevel, lineQty);
      });
    }

    // STAGE 4: Calculate AFTER TAX Charges
    const afterTaxBase = netSubtotal + totalBeforeTaxChargeAmount + totalExclusiveTax;
    let totalAfterTaxChargeAmount = 0;
    const afterTaxCharges = activeCharges
      .filter((c) => c.applicationtiming === "after_tax")
      .map((c) => {
        const name = c.chargename || c.eventname || "";
        const val = Number(c.chargevalue) || 0;
        const chargetype = String(c.chargetype || "percentage").toLowerCase() === "fixed" ? "fixed" : "percentage";
        let amount = roundToDec(chargetype === "percentage" ? (afterTaxBase * val) / 100 : val);
        if (waiveDelivery && /delivery/i.test(name)) {
          amount = 0;
        }
        totalAfterTaxChargeAmount = roundToDec(totalAfterTaxChargeAmount + amount);
        return {
          id: c.chargeid || c.specialdayid || name,
          name,
          chargetype,
          applicationtiming: "after_tax",
          val,
          amount,
        };
      });

    // STAGE 5: Round Off & Grand Total
    const rawGrand = roundToDec(netSubtotal + totalBeforeTaxChargeAmount + totalExclusiveTax + totalAfterTaxChargeAmount);
    let grandTotal = rawGrand;
    let roundoffObj = { status: false, roundedAmount: 0, roundtype: null, displayLabel: null };

    if (posPayload?.roundoff?.status) {
      const rawRoundType = String(
        posPayload.roundoff.roundoffType ||
        posPayload.roundoff.roundofftype ||
        posPayload.roundoff.roundtype ||
        "nearest"
      ).toLowerCase();

      let rType = "nearest";
      let displayLabel = "nearest";

      if (rawRoundType.includes("up")) {
        rType = "up";
        displayLabel = "round up";
        grandTotal = Math.ceil(rawGrand);
      } else if (rawRoundType.includes("down")) {
        rType = "down";
        displayLabel = "round down";
        grandTotal = Math.floor(rawGrand);
      } else if (rawRoundType.includes("05") || rawRoundType.includes("0.05") || rawRoundType.includes("5 cent")) {
        rType = "nearest_05";
        displayLabel = "nearest 0.05";
        grandTotal = Math.ceil(rawGrand / 0.05) * 0.05;
      } else if (rawRoundType.includes("10") || rawRoundType.includes("0.10") || rawRoundType.includes("10 cent")) {
        rType = "nearest_10";
        displayLabel = "nearest 0.10";
        grandTotal = Math.ceil(rawGrand / 0.10) * 0.10;
      } else {
        rType = "nearest";
        displayLabel = "nearest";
        grandTotal = Math.round(rawGrand);
      }

      grandTotal = roundToDec(Math.round(grandTotal * 100) / 100);
      roundoffObj = {
        status: true,
        roundtype: rType,
        roundoffType: rawRoundType,
        displayLabel,
        roundedAmount: roundToDec(grandTotal - rawGrand),
      };
    }

    const rows = Array.from(taxSummaryMap.values());
    const totalTax = totalExclusiveTax;

    return {
      rows,
      subtotal: sub,
      discountAmount,
      discount: discountAmount,
      membershipDiscountAmount,
      remainingAfterMembership,
      couponBlockedByMembership,
      couponCoveredByZeroRemaining,
      membership: effectiveMembership,
      netSubtotal,
      coupon: couponSnapshot,
      beforeTaxCharges,
      afterTaxCharges,
      totalTax,
      roundoff: roundoffObj,
      grandTotal,
    };
  }, [cartLines, cartSubtotal, posPayload, selectedOrderTypeId, appliedCoupon, appliedMembership, membershipRemovedByUser, currentOrderTypeLabel]);

  const handleApplyCoupon = useCallback(async (codeOverride = null) => {
    if (billingTaxComputation.couponBlockedByMembership) {
      setCouponError(
        translations.couponblockedbymembership 
      );
      return;
    }
    if (billingTaxComputation.couponCoveredByZeroRemaining) {
      setCouponError(
        translations.couponnotneededzerototal 
      );
      return;
    }
    const codeToTry = String(codeOverride ?? couponCodeInput ?? "").trim().toUpperCase();
    if (!codeToTry) {
      setCouponError(translations.entercouponcode);
      return;
    }
    if (!ownerId || !selectedBranch) return;
    setCouponValidating(true);
    setCouponError("");
    try {
      const url = isPublic
        ? `${adminPanelBackendPath}/Owner/Home/PublicPosValidateCoupon/${ownerId}/${selectedBranch}`
        : `${adminPanelBackendPath}/Owner/Home/PosValidateCoupon/${ownerId}/${selectedBranch}`;
      const headers = isPublic
        ? { "Content-Type": "application/json" }
        : { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" };

      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          couponcode: codeToTry,
          ordertype: currentOrderTypeLabel || "",
          subtotalprice: cartSubtotal,
          phone: orderPhoneNumber || "",
          channel: "pos",
        }),
      });
      const data = await res.json();
      if (!isPublic && HandleUnauthorized(data, logoutUser, navigate)) return;
      if (res.ok && data?.valid && data?.coupon) {
        const matchedAvail = availableCoupons.find((c) => c.couponcode === data.coupon.couponcode);
        setAppliedCoupon({
          ...data.coupon,
          minorderamount: Number(data.coupon.minorderamount ?? matchedAvail?.minorderamount ?? 0),
          ordertypes:
            Array.isArray(data.coupon.ordertypes) && data.coupon.ordertypes.length > 0
              ? data.coupon.ordertypes
              : (matchedAvail?.ordertypes ?? []),
        });
        setCouponCodeInput(data.coupon.couponcode || codeToTry);
        setCouponDrawerOpen(false);
        setCouponError("");
      } else {
        setCouponError(data?.message || translations.invalidcouponcode);
      }
    } catch {
      setCouponError(translations.servererror);
    } finally {
      setCouponValidating(false);
    }
  }, [couponCodeInput, ownerId, selectedBranch, isPublic, adminPanelBackendPath, token, currentOrderTypeLabel, cartSubtotal, orderPhoneNumber, logoutUser, navigate, availableCoupons, translations, billingTaxComputation.couponBlockedByMembership, billingTaxComputation.couponCoveredByZeroRemaining]);

  const handleRemoveCoupon = useCallback(() => {
    setAppliedCoupon(null);
    setCouponCodeInput("");
    setCouponError("");
  }, []);

  const openCouponModal = useCallback(() => {
    if (billingTaxComputation.couponBlockedByMembership || billingTaxComputation.couponCoveredByZeroRemaining) {
      return;
    }
    setCouponError("");
    if (!appliedCoupon) {
      setCouponCodeInput("");
    }
    setCouponDrawerOpen(true);
  }, [appliedCoupon, billingTaxComputation.couponBlockedByMembership, billingTaxComputation.couponCoveredByZeroRemaining]);

  const closeCouponModal = useCallback(() => {
    setCouponDrawerOpen(false);
    setCouponError("");
  }, []);

  // Real-time synchronization to Customer Facing Display (CFD)
  useEffect(() => {
    if (!activeStationSyncId) return;

    const currentTab = orderTypeTabs.find((t) => t.id === selectedOrderTypeId);
    const orderTypeName = currentTab
      ? (orderTypeTabLabel(currentTab, translations) || currentTab.ordertypename)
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
      totals: {
        subtotal: billingTaxComputation.subtotal || 0,
        overallDiscount: billingTaxComputation.discountAmount || 0,
        couponCode: billingTaxComputation.coupon?.couponcode || "",
        couponDiscountType: billingTaxComputation.coupon?.discounttype || "",
        couponDiscountValue: Number(billingTaxComputation.coupon?.discountvalue || 0),
        membershipDiscount: billingTaxComputation.membershipDiscountAmount || 0,
        membershipAllowanceSavings: Number(billingTaxComputation.membership?.allowanceSavings || 0),
        membershipPlanDiscount: Number(
          billingTaxComputation.membership?.orderDiscount ??
          billingTaxComputation.membership?.discountamount ??
          0
        ),
        membershipFreeDeliveryApplied: Boolean(billingTaxComputation.membership?.freeDeliveryApplied),
        membershipCode: billingTaxComputation.membership?.memberCode || "",
        membershipBadgeText: billingTaxComputation.membership?.badgeText || "",
        membershipPlanName: billingTaxComputation.membership?.planname || "",
        afterMembership:
          billingTaxComputation.remainingAfterMembership ??
          Math.max(0, (billingTaxComputation.subtotal || 0) - (billingTaxComputation.membershipDiscountAmount || 0)),
        netSubtotal:
          billingTaxComputation.netSubtotal ??
          Math.max(
            0,
            (billingTaxComputation.subtotal || 0) -
            (billingTaxComputation.membershipDiscountAmount || 0) -
            (billingTaxComputation.discountAmount || 0)
          ),
        beforeTaxCharges: (billingTaxComputation.beforeTaxCharges || []).map((c) => ({
          id: String(c.id || c.name),
          name: c.name,
          chargetype: c.chargetype,
          val: c.val,
          amount: c.amount || 0,
        })),
        taxBreakdown: (billingTaxComputation.rows || []).map((r) => ({
          taxid: String(r.taxid ?? r.taxname),
          taxname: r.taxname || r.name,
          taxrate: r.rate ?? r.taxrate,
          taxamount: r.taxAmount ?? r.amount ?? 0,
          isPct: r.isPct !== false,
        })),
        taxesTotal: billingTaxComputation.totalTax || 0,
        afterTaxCharges: (billingTaxComputation.afterTaxCharges || []).map((c) => ({
          id: String(c.id || c.name),
          name: c.name,
          chargetype: c.chargetype,
          val: c.val,
          amount: c.amount || 0,
        })),
        serviceCharges: (billingTaxComputation.beforeTaxCharges || [])
          .concat(billingTaxComputation.afterTaxCharges || [])
          .reduce((acc, c) => acc + (c.amount || 0), 0),
        roundoff: billingTaxComputation.roundoff || null,
        roundedAmount: billingTaxComputation.roundoff?.roundedAmount || 0,
        grandTotal: billingTaxComputation.grandTotal || 0,
      },
      paymentInfo: posQrSession
        ? {
          method: "online",
          provider: posQrLinkData?.provider || posQrSession.provider || "",
          providerLabel: activeGatewayDef?.name || translations[posQrLinkData?.provider || posQrSession.provider] || "",
          transactionRef: posQrLinkData?.transactionRef || "",
          paymentUrl: posQrLinkData?.paymentUrl || "",
          qrCodeDataUrl: posQrLinkData?.qrCodeDataUrl || "",
          orderNo: posQrSession.orderNo || "",
          tenderedAmount: billingTaxComputation.grandTotal || 0,
          changeDue: 0,
          isProcessing: true,
        }
        : paymentModalOpen
          ? {
            method: selectedPaymentMethodId,
            ...(selectedPaymentMethodId === "online" && selectedOnlineMode !== "counter"
              ? {
                provider: selectedOnlineMode,
                providerLabel: activeGatewayDef?.name || translations[selectedOnlineMode] || "",
              }
              : {}),
            tenderedAmount: billingTaxComputation.grandTotal || 0,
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
  ]);

  const handleQuickAdd = (item) => {
    const displayPrice = getPOSCardPrice(item, posPayload, selectedOrderTypeId);
    pushCartLine({ ...item, price: displayPrice }, []);
  };

  const handleQuickAddDeal = (deal) => {
    if (!isDealScheduleAvailable(deal)) return;
    pushDealCartLine(deal, []);
  };

  const handleAddonClick = (item) => {
    const addons = getAddonsForItem(item);
    if (addons.length === 0) {
      setWarningMessage(translations.addonnotfound);
      return;
    }
    setAddonModalLineKey(null);
    setAddonModalItem(item);
    setPickedAddonIds(new Set());
  };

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
      const deal = dealsBundles.find(
        (d) => String(d.dealsbundlesid) === String(line.dealsbundlesid)
      );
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
          prev.map((l) =>
            l.key === addonModalLineKey ? { ...l, price: displayPrice, addons: selected } : l,
          ),
        );
      } else {
        pushDealCartLine({ ...addonModalItem, price: displayPrice }, selected);
      }
    } else {
      if (addonModalLineKey) {
        setCartLines((prev) =>
          prev.map((l) =>
            l.key === addonModalLineKey ? { ...l, price: displayPrice, addons: selected } : l,
          ),
        );
      } else {
        pushCartLine({ ...addonModalItem, price: displayPrice }, selected);
      }
    }
    setAddonModalItem(null);
    setAddonModalLineKey(null);
    setPickedAddonIds(new Set());
  };

  const closeAddonModal = () => {
    setAddonModalItem(null);
    setAddonModalLineKey(null);
    setPickedAddonIds(new Set());
  };

  const validateBeforeSubmit = useCallback(() => {
    if (cartLines.length === 0 || orderSubmitting) return false;
    if (!CheckToken(token, logoutUser, navigate)) return false;
    if (!ownerId || !selectedBranch) {
      setWarningMessage(translations.branchselect);
      return false;
    }
    if (!posPayload) {
      setWarningMessage(translations.nodatafound);
      return false;
    }
    if (isCurrentTabBlocked) {
      setWarningMessage(
        `${currentTab?.ordertypename || "This order type"} is not available after branch operating hours.`
      );
      return false;
    }
    if (!isUnlimitedDealAllowed) {
      const hasUnlimitedDeal = cartLines.some(
        (l) => l.isDeal && String(l.bundletype || "").toLowerCase() === "unlimited"
      );
      if (hasUnlimitedDeal) {
        setWarningMessage(
          translations.unlimiteddealorderrestrictioncart ||
          translations.unlimiteddealorderrestriction
        );
        return false;
      }
    }
    return true;
  }, [
    cartLines,
    orderSubmitting,
    token,
    logoutUser,
    navigate,
    ownerId,
    selectedBranch,
    posPayload,
    translations,
    isUnlimitedDealAllowed,
    isCurrentTabBlocked,
    currentTab,
  ]);

  const buildQuickOrderBody = useCallback(() => {
    let ordertype;
    if (selectedOrderTypeId === "quick") {
      ordertype = translations.quickorder;
    } else {
      const tab = orderTypeTabs.find((t) => t.id === selectedOrderTypeId);
      ordertype =
        tab?.kind === "api" && tab.ordertypename
          ? tab.ordertypename
          : selectedOrderTypeId;
    }

    const mode = posPayload?.taxApplicationMode || "apply_all";
    const orderTypeTaxOverridesBranch = Boolean(posPayload?.orderTypeTaxOverridesBranch);
    const itemTaxOverridesBranch = Boolean(posPayload?.itemTaxOverridesBranch);
    const itemTaxOverridesOrderType = Boolean(posPayload?.itemTaxOverridesOrderType);

    const branchTaxes = Array.isArray(posPayload?.branchTaxes) ? posPayload.branchTaxes : [];
    let orderTypeTaxes = [];
    if (selectedOrderTypeId && selectedOrderTypeId !== "quick") {
      const ot = (posPayload?.orderTypeDetails || []).find(
        (t) => String(t.ordertypeid) === String(selectedOrderTypeId),
      );
      if (ot && Array.isArray(ot.taxes)) {
        orderTypeTaxes = ot.taxes;
      }
    }

    const totalBeforeTaxChargeAmount = (billingTaxComputation.beforeTaxCharges || []).reduce(
      (sum, c) => sum + (Number(c.amount) || 0),
      0,
    );

    const items = cartLines.map((line) => {
      let catalog = null;
      let itemtype = "";
      if (line.isDeal) {
        itemtype = line.itemtype || "Veg";
      } else {
        catalog = findItemById(line.itemid);
        itemtype = catalog?.itemtype ?? "";
      }
      const addons = (line.addons ?? []).map((a) => ({
        selected: true,
        addonid: a.id,
        addonname: a.name ?? "",
        price: Number(a.price) || 0,
      }));

      const itemTaxesRaw = Array.isArray(line.taxes) ? line.taxes : [];
      const lineSub = lineTotal(line);

      let applicableTaxes = [];
      if (mode === "branch_level") {
        applicableTaxes = branchTaxes.map((t) => ({ ...t, taxLevel: "branch" }));
      } else if (mode === "ordertype_level") {
        const src = orderTypeTaxes.length > 0 ? orderTypeTaxes : branchTaxes;
        const lvl = orderTypeTaxes.length > 0 ? "ordertype" : "branch";
        applicableTaxes = src.map((t) => ({ ...t, taxLevel: lvl }));
      } else if (mode === "item_level") {
        applicableTaxes = itemTaxesRaw.map((t) => ({ ...t, taxLevel: "item" }));
      } else {
        let finalBranch = branchTaxes.map((t) => ({ ...t, taxLevel: "branch" }));
        let finalOrderType = orderTypeTaxes.map((t) => ({ ...t, taxLevel: "ordertype" }));
        let finalItem = itemTaxesRaw.map((t) => ({ ...t, taxLevel: "item" }));

        if (itemTaxOverridesBranch && finalItem.length > 0) finalBranch = [];
        if (itemTaxOverridesOrderType && finalItem.length > 0) finalOrderType = [];
        if (orderTypeTaxOverridesBranch && finalOrderType.length > 0) finalBranch = [];

        applicableTaxes = [...finalBranch, ...finalOrderType, ...finalItem];
      }

      const dedupedTaxes = Array.from(
        new Map(applicableTaxes.map((t) => [t.taxid ?? t.taxname, t])).values(),
      );

      const lineRatio = cartSubtotal > 0 ? lineSub / cartSubtotal : 0;
      const lineTaxableBase = lineSub + lineRatio * totalBeforeTaxChargeAmount;

      const lineQty = Math.max(1, Number(line.quantity) || 1);
      const appliedTaxes = dedupedTaxes.map((t) => {
        const taxtype = String(t.taxtype ?? "percentage").toLowerCase() === "fixed" ? "fixed" : "percentage";
        const taxcomputation = String(t.taxcomputation ?? "exclusive").toLowerCase();
        const rate = Number(t.price) || 0;
        const isPct = taxtype === "percentage";
        const calculatedAmount = taxcomputation === "inclusive"
          ? 0
          : (isPct ? (lineTaxableBase * rate) / 100 : (rate * lineQty));

        return {
          taxid: t.taxid ?? t.taxname,
          taxname: t.taxname,
          taxtype,
          taxcomputation,
          taxLevel: t.taxLevel || "branch",
          price: rate,
          calculatedAmount: Number(calculatedAmount.toFixed(2)),
        };
      });

      const catalogTaxes = (line.taxes ?? []).map((t) => ({
        taxid: t.taxid,
        taxname: t.taxname,
        taxtype: t.taxtype || "percentage",
        taxcomputation: t.taxcomputation || "exclusive",
        price: Number(t.price) || 0,
      }));

      return {
        itemid: line.isDeal ? line.dealsbundlesid : line.itemid,
        name: line.itemname,
        menuid: line.menuid ?? catalog?.menuid ?? null,
        price: Number(line.price) || 0,
        quantity: Math.max(1, Number(line.quantity) || 1),
        itemtype,
        specialInstructions: String(line.specialRequest ?? "").trim(),
        addons,
        taxes: catalogTaxes,
        appliedTaxes,
        isDeal: Boolean(line.isDeal),
        dealsbundlesid: line.dealsbundlesid ? Number(line.dealsbundlesid) : null,
        bundletype: line.bundletype || null,
        bundleItems: Array.isArray(line.bundleItems)
          ? line.bundleItems.map((bi) => ({
            itemid: bi.itemid,
            itemname: bi.itemname || bi.name || "",
            quantity: bi.quantity ?? bi.qty ?? 1,
            qty: bi.quantity ?? bi.qty ?? 1,
            isunlimited: Boolean(bi.isunlimited ?? bi.isUnlimited),
          }))
          : [],
      };
    });

    const taxes = billingTaxComputation.rows.map((t) => ({
      taxid: t.taxid,
      taxname: t.taxname,
      taxtype: t.taxtype,
      taxcomputation: t.taxcomputation,
      taxLevel: t.taxLevel || "branch",
      price: t.rate,
      calculatedAmount: t.amount,
    }));

    const branchTaxesApplied = taxes.filter((t) => t.taxLevel === "branch");
    const orderTypeTaxesApplied = taxes.filter((t) => t.taxLevel === "ordertype");
    const itemTaxesApplied = taxes.filter((t) => t.taxLevel === "item");

    const additionalCharges = (billingTaxComputation.beforeTaxCharges || [])
      .concat(billingTaxComputation.afterTaxCharges || [])
      .map((c) => ({
        chargeid: c.id,
        name: c.name,
        amount: c.amount,
        chargetype: c.chargetype,
        chargevalue: c.val,
        applicationtiming: c.applicationtiming,
      }));

    return {
      subtotal: billingTaxComputation.subtotal,
      couponcode: billingTaxComputation.coupon?.couponcode || "",
      discountAmount: billingTaxComputation.discountAmount || 0,
      coupon: billingTaxComputation.coupon || null,
      memberCode: appliedMembership?.membership?.memberCode || "",
      membershipId: appliedMembership?.membership?.membershipid ?? null,
      removeMembership: membershipRemovedByUser,
      membershipDiscountAmount: billingTaxComputation.membershipDiscountAmount || 0,
      membership: billingTaxComputation.membership || null,
      taxes,
      branchTaxes: branchTaxesApplied,
      orderTypeTaxes: orderTypeTaxesApplied,
      itemTaxes: itemTaxesApplied,
      additionalCharges,
      roundoff: billingTaxComputation.roundoff,
      roundoffAmount: billingTaxComputation.roundoff?.roundedAmount ?? 0,
      grandTotal: billingTaxComputation.grandTotal,
      currency: posPayload?.currency ?? "",
      currencySymbol: posPayload?.currencysymbol ?? "",
      inclusiveTaxIncreasesPrice: Boolean(posPayload?.inclusiveTaxIncreasesPrice),
      taxApplicationMode: posPayload?.taxApplicationMode || "apply_all",
      itemTaxOverridesBranch: Boolean(posPayload?.itemTaxOverridesBranch),
      itemTaxOverridesOrderType: Boolean(posPayload?.itemTaxOverridesOrderType),
      orderTypeTaxOverridesBranch: Boolean(posPayload?.orderTypeTaxOverridesBranch),
      items,
      ordertype,
    };
  }, [
    cartLines,
    cartSubtotal,
    posPayload,
    translations,
    selectedOrderTypeId,
    orderTypeTabs,
    findItemById,
    billingTaxComputation,
    appliedCoupon,
    appliedMembership,
    membershipRemovedByUser,
  ]);

  const resetPosOrderForm = useCallback(() => {
    setPaymentModalOpen(false);
    setOrderPhoneNumber("");
    setOrderPhoneError("");
    setOrderDeliveryAddress("");
    setOrderDeliveryAddressError("");
    setSelectedTables([]);
    setOrderTableError("");
    setCartLines([]);
    setAppliedCoupon(null);
    setCouponCodeInput("");
    setCouponError("");
    setCouponDrawerOpen(false);
    setAppliedMembership(null);
    setMemberCodeInput("");
    setMemberLookupError("");
    setMembershipRemovedByUser(false);
    setMemberDrawerOpen(false);
  }, []);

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
            billingSnapshot?.membership?.orderDiscount ??
            billingSnapshot?.membership?.discountamount ??
            0
          ),
          membershipCode: billingSnapshot?.membership?.memberCode || "",
          membershipBadgeText: billingSnapshot?.membership?.badgeText || "",
          membershipPlanName: billingSnapshot?.membership?.planname || "",
          grandTotal: billingSnapshot?.grandTotal || 0,
        },
        paymentInfo: {
          method: methodId,
          paymentConfirmed,
        },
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
        const branchInfo = {
          businessname:
            activeBranch?.businessname ||
            posPayload?.businessname ||
            posPayload?.branchDetails?.businessname ||
            "",
          branchname:
            activeBranch?.branchname ||
            posPayload?.branchDetails?.branchname ||
            posPayload?.branchname ||
            "SavoryOps",
          address:
            formatFullBranchAddress(activeBranch) ||
            formatFullBranchAddress(posPayload?.branchDetails) ||
            formatFullBranchAddress(posPayload) ||
            activeBranch?.address ||
            posPayload?.branchDetails?.address ||
            posPayload?.branchaddress ||
            "",
          phone:
            activeBranch?.phone ||
            posPayload?.branchDetails?.phone ||
            posPayload?.branchphone || "",
          businessLogo:
            posBusinessLogo ||
            activeBranch?.businessimageUrl ||
            activeBranch?.businessImageUrl ||
            orderPrintSettingsRef.current?.businessLogo ||
            posPayload?.businessImageUrl ||
            activeBranch?.imageUrl ||
            "",
          currencySymbol:
            posPayload?.currencysymbol ||
            activeBranch?.currencysymbol ||
            activeBranch?.currencySymbol ||
            orderPrintSettingsRef.current?.currencySymbol ||
            "₹",
          currencysymbol:
            posPayload?.currencysymbol ||
            activeBranch?.currencysymbol ||
            activeBranch?.currencySymbol ||
            orderPrintSettingsRef.current?.currencySymbol ||
            "₹",
          currency:
            posPayload?.currency ||
            activeBranch?.currency ||
            "",
          decimal:
            activeBranch?.decimal ??
            activeBranch?.Decimal ??
            posPayload?.decimal ??
            2,
          thousandseparator:
            activeBranch?.thousandseparator ??
            activeBranch?.thousandSeparator ??
            posPayload?.thousandseparator ??
            ",",
          decimalseparator:
            activeBranch?.decimalseparator ??
            activeBranch?.decimalSeparator ??
            posPayload?.decimalseparator ??
            ".",
          currencyposition:
            activeBranch?.currencyposition ??
            activeBranch?.currencyPosition ??
            posPayload?.currencyposition ??
            "left",
        };

        const receiptOrderData = {
          ...body,
          ...createdOrder,
          currencySymbol:
            posPayload?.currencysymbol ||
            activeBranch?.currencysymbol ||
            activeBranch?.currencySymbol ||
            createdOrder.currencysymbol ||
            createdOrder.currencySymbol ||
            orderPrintSettingsRef.current?.currencySymbol ||
            "₹",
          currencysymbol:
            posPayload?.currencysymbol ||
            activeBranch?.currencysymbol ||
            activeBranch?.currencySymbol ||
            createdOrder.currencysymbol ||
            createdOrder.currencySymbol ||
            orderPrintSettingsRef.current?.currencySymbol ||
            "₹",
          currency:
            posPayload?.currency ||
            activeBranch?.currency ||
            createdOrder.currency ||
            "",
          decimal:
            createdOrder.decimal ??
            activeBranch?.decimal ??
            activeBranch?.Decimal ??
            posPayload?.decimal ??
            2,
          thousandseparator:
            createdOrder.thousandseparator ??
            createdOrder.thousandSeparator ??
            activeBranch?.thousandseparator ??
            activeBranch?.thousandSeparator ??
            posPayload?.thousandseparator ??
            ",",
          decimalseparator:
            createdOrder.decimalseparator ??
            createdOrder.decimalSeparator ??
            activeBranch?.decimalseparator ??
            activeBranch?.decimalSeparator ??
            posPayload?.decimalseparator ??
            ".",
          currencyposition:
            createdOrder.currencyposition ??
            createdOrder.currencyPosition ??
            activeBranch?.currencyposition ??
            activeBranch?.currencyPosition ??
            posPayload?.currencyposition ??
            "left",
          orderNo:
            createdOrder.orderNo ||
            createdOrder.orderno ||
            body.orderNo ||
            "104",
          invoiceNo:
            createdOrder.invoiceNo ||
            createdOrder.invoiceno ||
            "",
          kotNo:
            createdOrder.kotNo ||
            (createdOrder.kots?.length
              ? createdOrder.kots.map((k) => `#${k.kotNo}`).join(", ")
              : ""),
          customername:
            createdOrder.customername ||
            body.customername ||
            "",
          customerphone:
            phoneNumber ||
            createdOrder.customerphone ||
            body.phoneNumber ||
            "",
          employeename:
            createdOrder.employeename ||
            posPayload?.employeename ||
            "",
          cashierName:
            createdOrder.cashierName ||
            posPayload?.cashierName ||
            "",
          paymentMethod,
          ordertype:
            orderTypeTabs.find((t) => t.id === selectedOrderTypeId)
              ?.ordertypename ||
            body.ordertype ||
            "",
          items: (cartSnapshot || []).map((line) => ({
            name: line.itemname,
            quantity: line.quantity,
            price: line.price,
            addons: (line.addons || []).map((a) => ({
              name: a.name,
              price: a.price,
            })),
            specialInstructions: line.specialRequest,
          })),
          subtotal: billingSnapshot.subtotal,
          taxes: billingSnapshot.rows || [],
          additionalCharges: (
            billingSnapshot.beforeTaxCharges || []
          ).concat(billingSnapshot.afterTaxCharges || []),
          discountAmount: createdOrder.discountAmount ?? billingSnapshot.discountAmount ?? 0,
          coupon: createdOrder.coupon ?? billingSnapshot.coupon ?? null,
          discount: billingSnapshot.discountAmount ?? 0,
          roundoff: billingSnapshot.roundoff,
          grandTotal: billingSnapshot.grandTotal,
          createdAt: createdOrder.createdAt || new Date().toISOString(),
          areatabledetails: createdOrder.areatabledetails?.length
            ? createdOrder.areatabledetails
            : (isDineInOrderType && effectiveTables.length > 0
              ? [
                {
                  areaname: effectiveTables[0]?.areaname || "",
                  tables: effectiveTables.map((t) => ({
                    tableid: t.tableid ?? t.value,
                    tableno: t.tableno ?? t.label,
                  })),
                },
              ]
              : []),
          tableNo: (createdOrder.areatabledetails?.flatMap((a) => (a.tables || []).map((t) => t.tableno)) || effectiveTables.map((t) => t.tableno ?? t.label)).filter(Boolean).join(", "),
          tableno: (createdOrder.areatabledetails?.flatMap((a) => (a.tables || []).map((t) => t.tableno)) || effectiveTables.map((t) => t.tableno ?? t.label)).filter(Boolean).join(", "),
        };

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
        setWarningMessage("Please open a register shift with starting cash float before placing orders.");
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
          : {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "x-user": "admin",
          };

        const response = await fetch(orderUrl, {
          method: "POST",
          headers: orderHeaders,
          body: JSON.stringify(body),
        });
        const data = await response.json();

        if (!isPublic && HandleUnauthorized(data, logoutUser, navigate)) {
          return;
        }

        if (response.ok && response.status === 201) {
          if (effectiveTables.length > 0) {
            const occupiedIds = new Set(
              effectiveTables.map((t) => String(t.tableid ?? t.value)),
            );
            setTablesList((prev) =>
              prev.map((tbl) =>
                occupiedIds.has(String(tbl.tableid ?? tbl._id))
                  ? { ...tbl, availiblity: "Occupied" }
                  : tbl,
              ),
            );
          }
          if (typeof fetchBranchTables === "function") {
            fetchBranchTables();
          }

          const currentSuccessTab = orderTypeTabs.find((t) => t.id === selectedOrderTypeId);
          const successOrderTypeName = currentSuccessTab
            ? (orderTypeTabLabel(currentSuccessTab, translations) || currentSuccessTab.ordertypename)
            : translations.quickorder;

          const createdOrder = data?.order || data?.data || {};
          const cartSnapshot = [...cartLines];
          const billingSnapshot = { ...billingTaxComputation };

          if (deferOnlinePayment && createdOrder?._id) {
            setPaymentModalOpen(false);
            setOrderSubmitting(false);
            qrPaymentCompletedRef.current = false;
            setPosQrLinkData(null);
            setPosQrSession({
              orderId: String(createdOrder._id),
              orderNo: createdOrder.orderNo || createdOrder.orderno || "",
              formattedAmount: formatPrice(billingSnapshot.grandTotal || 0),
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

          // Instant Cash / Counter completion
          if (closePaymentModalOnSuccess) {
            resetPosOrderForm();
          } else {
            setCartLines([]);
            setAppliedCoupon(null);
            setCouponCodeInput("");
            setCouponError("");
            setCouponDrawerOpen(false);
            setAppliedMembership(null);
            setMemberCodeInput("");
            setMemberLookupError("");
            setMembershipRemovedByUser(false);
            setMemberDrawerOpen(false);
          }
          setOrderSubmitting(false);

          if (selectedPosStationId) {
            fetchActiveShift(selectedPosStationId);
          }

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
              message: translations.ordercreatedsuccessfully,
            },
          });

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
            "Order must include at least one item.":
              translations.posorderneeditems,
            "No active fiscal year found for the current date.":
              translations.posnoactivefiscalyear,
            "Delivery address is required.":
              translations.posdeliveryaddressrequired,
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
        if (isValid) {
          setOrderPhoneError("");
        } else if (value.length >= 10) {
          setOrderPhoneError(translations.invalidphonenumber);
        } else {
          setOrderPhoneError("");
        }
      } catch {
        if (value.length >= 10) {
          setOrderPhoneError(translations.invalidphonenumber);
        } else {
          setOrderPhoneError("");
        }
      }
    },
    [translations],
  );

  const openPaymentModal = useCallback(
    (shouldPrint = false) => {
      if (posStations.length > 0 && !activeShift) {
        setShiftManagerInitialMode("OPEN");
        setShiftManagerModalOpen(true);
        setWarningMessage("Please open a register shift with starting cash float before taking orders.");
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
      setOrderPhoneNumber("");
      setOrderPhoneError("");
      setOrderDeliveryAddress("");
      setOrderDeliveryAddressError("");
      setOrderTableError("");
      setPaymentModalOpen(true);
    },
    [
      validateBeforeSubmit,
      isDeliveryOrderType,
      isDineInOrderType,
      fetchBranchTables,
      posStations.length,
      activeShift,
      posGatewayConfig.onlineEnabled,
      posGatewayConfig.gateways,
    ],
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
    if (selectedPosStationId) {
      fetchActiveShift(selectedPosStationId);
    }
    if (typeof fetchBranchTables === "function") {
      fetchBranchTables();
    }

    broadcastOrderCompletedToDisplay({
      orderTypeName: activeSession.orderTypeName,
      billingSnapshot: activeSession.billingSnapshot,
      methodId: "online",
      createdOrder: activeSession.createdOrder,
      paymentConfirmed: true,
    });

    navigate(".", {
      replace: true,
      state: {
        message: translations.ordercreatedsuccessfully,
      },
    });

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
  }, [
    posQrSession,
    resetPosOrderForm,
    selectedPosStationId,
    fetchActiveShift,
    fetchBranchTables,
    broadcastOrderCompletedToDisplay,
    navigate,
    translations.ordercreatedsuccessfully,
    printCompletedOrderReceipt,
  ]);

  const handleClosePosQrModal = useCallback(() => {
    if (qrPaymentCompletedRef.current) {
      setPosQrSession(null);
      setPosQrLinkData(null);
      return;
    }

    // Order was already saved as Unpaid when QR was generated; clear cart to prevent duplicate orders
    resetPosOrderForm();
    if (selectedPosStationId) {
      fetchActiveShift(selectedPosStationId);
    }
    if (typeof fetchBranchTables === "function") {
      fetchBranchTables();
    }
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

    navigate(".", {
      replace: true,
      state: {
        message: translations.ordercreatedsuccessfully,
      },
    });
  }, [
    resetPosOrderForm,
    selectedPosStationId,
    fetchActiveShift,
    fetchBranchTables,
    activeStationSyncId,
    ownerId,
    selectedBranch,
    adminPanelBackendPath,
    navigate,
    translations.ordercreatedsuccessfully,
  ]);

  const handleCreateOrder = useCallback(() => {
    const methodDef = availablePaymentMethods.find(
      (m) => m.id === selectedPaymentMethodId,
    );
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
      (st) => !st?.seatedReservation && (String(st.availiblity ?? "").toLowerCase() === "occupied" || st.disabled || st.isOccupied)
    );
    if (isDineInOrderType && hasOccupiedTable) {
      setOrderTableError(translations.cannotselectoccupiedtable);
      return;
    }
    setOrderTableError("");

    const paymentMethod = isGatewayQrSelected
      ? "Online"
      : (methodDef.id === "online" ? "Online" : (translations[methodDef.translationKey] ?? methodDef.id));

    submitOrderToApi(
      {
        paymentMethod,
        phoneNumber: phone,
        deliveryAddress: isDeliveryOrderType ? deliveryAddress : "",
        tables: selectedTables,
        deferOnlinePayment: isGatewayQrSelected,
        gatewayProvider: isGatewayQrSelected ? selectedOnlineMode : "auto",
      },
      { closePaymentModalOnSuccess: true, shouldPrint: shouldPrintOnOrder },
    );
  }, [
    selectedPaymentMethodId,
    isGatewayQrSelected,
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
  ]);

  const showAddOrder = orderTypeTabs.length > 0;
  const billingActionDisabled = cartLines.length === 0 || orderSubmitting || isCurrentTabBlocked;

  const addonOptions = addonModalItem ? getAddonsForItem(addonModalItem) : [];

  const billingPanel = (
    <div className="pos-billing-panel">
      <div className="pos-billing-header">
        <h3 className="pos-billing-title">
          {translations.poscart}
          <span className="pos-billing-count"> ({cartItemCount})</span>
        </h3>
        <div className="pos-billing-order-type">
          <div
            className="pos-order-type-tabs"
            role="tablist"
            aria-label={translations.ordertype}
          >
            {orderTypeTabs.map((ot) => {
              const label = orderTypeTabLabel(ot, translations);
              const isActive = selectedOrderTypeId === ot.id;
              const isBlocked = isBranchClosed && (
                !isAfterHours || !allowedAfterHoursTypes.includes(String(ot.ordertypename || "").toLowerCase())
              );
              return (
                <button
                  key={ot.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`pos-order-type-tab ${isActive ? "is-active" : ""} ${isBlocked ? "is-blocked-tab" : ""}`}
                  title={isBlocked ? `${ot.ordertypename} is blocked outside operating hours` : label}
                  onClick={() => {
                    if (isBlocked) {
                      setWarningMessage(`${ot.ordertypename} is not available after branch operating hours.`);
                      return;
                    }
                    const isTabAllowedForUnlimited = ot.id === "quick" || isDineInOrderTypeName(ot.ordertypename);
                    if (!isTabAllowedForUnlimited) {
                      const hasUnlimitedDeal = cartLines.some(
                        (l) => l.isDeal && String(l.bundletype || "").toLowerCase() === "unlimited"
                      );
                      if (hasUnlimitedDeal) {
                        setWarningMessage(
                          translations.unlimiteddealorderrestrictioncart
                        );
                        return;
                      }
                    }
                    setSelectedOrderTypeId(ot.id);
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="pos-billing-lines">
        {cartLines.length === 0 ? (
          <div className="pos-billing-empty-state">
            <div className="pos-billing-empty-icon">
              <AddShoppingCartIcon />
            </div>
            <p className="pos-billing-empty">{translations.posemptycart}</p>
          </div>
        ) : (
          <ul className="pos-billing-line-list">
            {cartLines.map((line) => {
              const qty = Math.max(1, Number(line.quantity) || 1);
              const catalogItem = line.isDeal ? null : findItemById(line.itemid);
              const canEditAddons = line.isDeal
                ? Boolean(
                  dealsBundles.find((d) => String(d.dealsbundlesid) === String(line.dealsbundlesid))?.addons?.length > 0
                )
                : Boolean(catalogItem && getAddonsForItem(catalogItem).length > 0);
              return (
                <li key={line.key} className="pos-billing-line">
                  <div className="pos-billing-line-row">
                    <div className="pos-billing-line-main">
                      {line.imageUrl ? (
                        <img
                          src={line.imageUrl}
                          alt=""
                          className="pos-billing-line-thumb"
                        />
                      ) : (
                        <span
                          className="pos-billing-line-thumb-fallback"
                          aria-hidden
                        />
                      )}
                      <div className="pos-billing-line-text">
                        <span className="pos-billing-line-name">
                          {renderDietIcon(catalogItem, line)}
                          <span>{line.itemname}</span>
                          {line.isDeal ? (
                            <span className="pos-deal-badge-pill">
                              {line.bundletype || "Combo"}
                            </span>
                          ) : null}
                        </span>
                        {line.isDeal && Array.isArray(line.bundleItems) && line.bundleItems.length > 0 ? (
                          <div className="pos-billing-bundle-summary">
                            {formatDealItemsSummary(line.bundleItems, line.bundletype, translations)}
                          </div>
                        ) : null}
                        {line.addons?.length ? (
                          <ul className="pos-billing-line-addons">
                            {line.addons.map((a) => (
                              <li key={a.id}>
                                + {a.name}{" "}
                                <span className="pos-billing-line-addon-price">
                                  {formatPrice(a.price)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    </div>
                    <div className="pos-billing-line-end">
                      <span className="pos-billing-line-price">
                        {formatPrice(lineTotal(line))}
                      </span>
                      <button
                        type="button"
                        className="pos-billing-line-remove"
                        onClick={() => removeCartLine(line.key)}
                        aria-label={translations.delete}
                        title={translations.delete}
                      >
                        <DeleteOutlineIcon
                          className="pos-billing-line-remove-icon"
                          aria-hidden
                        />
                      </button>
                    </div>
                  </div>

                  <div className="pos-billing-line-controls">
                    <div className="pos-billing-qty">
                      <div className="pos-billing-qty-stepper">
                        <button
                          type="button"
                          className="pos-billing-qty-btn"
                          onClick={() => adjustLineQty(line.key, -1)}
                          disabled={qty <= 1}
                          aria-label={translations.posdecreasequantity}
                        >
                          <RemoveIcon
                            className="pos-billing-qty-icon"
                            aria-hidden
                          />
                        </button>
                        <span className="pos-billing-qty-value">{qty}</span>
                        <button
                          type="button"
                          className="pos-billing-qty-btn"
                          onClick={() => adjustLineQty(line.key, 1)}
                          aria-label={translations.posincreasequantity}
                        >
                          <AddIcon
                            className="pos-billing-qty-icon"
                            aria-hidden
                          />
                        </button>
                      </div>
                    </div>
                    {canEditAddons ? (
                      <button
                        type="button"
                        className="pos-billing-edit-addons"
                        onClick={() => openEditAddonsForLine(line)}
                      >
                        <EditOutlinedIcon
                          className="pos-billing-edit-addons-icon"
                          aria-hidden
                        />
                        <span>{translations.editaddon}</span>
                      </button>
                    ) : null}
                  </div>

                  <label className="pos-billing-special-label">
                    <span className="pos-visually-hidden">
                      {translations.posspecialrequest}
                    </span>
                    <input
                      type="text"
                      className="pos-billing-special-input"
                      placeholder={
                        translations.posspecialrequest ||
                        translations.specialinstructions
                      }
                      value={line.specialRequest ?? ""}
                      onChange={(e) =>
                        updateLineSpecialRequest(line.key, e.target.value)
                      }
                      maxLength={240}
                      autoComplete="off"
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="pos-billing-footer">
        {isMembershipEnabled && cartLines.length > 0 && (
          <div className="pos-coupon-compact-wrap" style={{ marginBottom: 5 }}>
            {appliedMembership?.membership && !membershipRemovedByUser ? (
              <div
                className="pos-coupon-compact-bar is-applied is-single-line"
                style={{
                  borderColor: appliedMembership.membership.badgeColor || "#0d9488",
                  backgroundColor: "color-mix(in srgb, #0d9488 8%, var(--page-color))",
                }}
              >
                <div
                  className="pos-perk-line-left"
                  role="button"
                  tabIndex={0}
                  onClick={openMemberModal}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openMemberModal();
                    }
                  }}
                  title={`${appliedMembership.membership.planname} (${appliedMembership.membership.memberCode})`}
                >
                  <span
                    className="pos-member-compact-vip"
                    style={{
                      backgroundColor: appliedMembership.membership.badgeColor || "#0d9488",
                    }}
                  >
                    <CardMembershipIcon style={{ fontSize: 11 }} />
                    {appliedMembership.membership.badgeText || "VIP"}
                  </span>
                  <span className="code">{appliedMembership.membership.memberCode}</span>
                  {(billingTaxComputation.membershipDiscountAmount > 0 || appliedMembership.freeDeliveryApplied) && (
                    <span className="pos-perk-saved-pill">
                      {billingTaxComputation.membershipDiscountAmount > 0
                        ? `-${formatPrice(billingTaxComputation.membershipDiscountAmount)}`
                        : (translations.freedelivery )}
                    </span>
                  )}
                </div>
                <div className="pos-coupon-applied-actions">
                  <button
                    type="button"
                    className="pos-coupon-change-btn"
                    onClick={openMemberModal}
                  >
                    {translations.changeprinter}
                  </button>
                  <button
                    type="button"
                    className="pos-coupon-remove-btn"
                    aria-label={translations.remove}
                    title={translations.remove}
                    onClick={() => {
                      setMembershipRemovedByUser(true);
                      setAppliedMembership(null);
                      setMemberCodeInput("");
                      setMemberLookupError("");
                    }}
                  >
                    <CloseIcon style={{ fontSize: 14 }} />
                  </button>
                </div>
              </div>
            ) : (
              <div
                className="pos-coupon-compact-bar"
                role="button"
                tabIndex={0}
                onClick={openMemberModal}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openMemberModal();
                  }
                }}
              >
                <span className="pos-coupon-bar-left">
                  <span className="pos-coupon-bar-icon">
                    <CardMembershipIcon fontSize="small" />
                  </span>
                  <span className="pos-coupon-bar-label">
                    {translations.applymembership }
                  </span>
                </span>
                <span className="pos-coupon-bar-right">
                  <span className="pos-coupon-offers-pill has-eligible">
                    {translations.entercode }
                  </span>
                  <ChevronRightIcon className="pos-coupon-bar-arrow" fontSize="small" />
                </span>
              </div>
            )}
          </div>
        )}

        {isCouponEnabled && cartLines.length > 0 && (() => {
          const isCouponBlocked = Boolean(billingTaxComputation.couponBlockedByMembership);
          const isZeroRemaining = Boolean(billingTaxComputation.couponCoveredByZeroRemaining);
          const isCouponDisabled = isCouponBlocked || isZeroRemaining;
          const blockedHint = isZeroRemaining
            ? translations.couponnotneededzerototal 
            : translations.couponblockedbymembership ;

          return (
            <div className="pos-coupon-compact-wrap">
              {appliedCoupon && !isZeroRemaining ? (
                <div className={`pos-coupon-compact-bar is-applied is-single-line ${isCouponBlocked ? "is-paused" : ""}`}>
                  <div
                    className="pos-perk-line-left"
                    role={isCouponBlocked ? undefined : "button"}
                    tabIndex={isCouponBlocked ? undefined : 0}
                    title={isCouponBlocked ? blockedHint : undefined}
                    onClick={!isCouponBlocked ? openCouponModal : undefined}
                    onKeyDown={(e) => {
                      if (!isCouponBlocked && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        openCouponModal();
                      }
                    }}
                  >
                    <span className="pos-coupon-applied-icon">
                      {isCouponBlocked ? (
                        <PauseCircleOutlineIcon style={{ fontSize: 16 }} />
                      ) : (
                        <CheckCircleOutlineIcon style={{ fontSize: 16 }} />
                      )}
                    </span>
                    <span className="code">{appliedCoupon.couponcode}</span>
                    {isCouponBlocked ? (
                      <span className="pos-perk-paused-pill">
                        {translations.paused } · {translations.notstackablewithmembership }
                      </span>
                    ) : (
                      billingTaxComputation.discountAmount > 0 && (
                        <span className="pos-perk-saved-pill">
                          -{formatPrice(billingTaxComputation.discountAmount)}
                        </span>
                      )
                    )}
                  </div>
                  <div className="pos-coupon-applied-actions">
                    {!isCouponBlocked && (
                      <button
                        type="button"
                        className="pos-coupon-change-btn"
                        onClick={openCouponModal}
                      >
                        {translations.changeprinter}
                      </button>
                    )}
                    <button
                      type="button"
                      className="pos-coupon-remove-btn"
                      aria-label={translations.remove}
                      title={translations.remove}
                      onClick={handleRemoveCoupon}
                    >
                      <CloseIcon style={{ fontSize: 14 }} />
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={`pos-coupon-compact-bar ${isCouponDisabled ? "is-disabled" : ""}`}
                  role={isCouponDisabled ? undefined : "button"}
                  tabIndex={isCouponDisabled ? -1 : 0}
                  aria-disabled={isCouponDisabled}
                  title={isCouponDisabled ? blockedHint : undefined}
                  onClick={!isCouponDisabled ? openCouponModal : undefined}
                  onKeyDown={(e) => {
                    if (!isCouponDisabled && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      openCouponModal();
                    }
                  }}
                >
                  <span className="pos-coupon-bar-left">
                    <span className="pos-coupon-bar-icon">
                      {isCouponDisabled ? <LockOutlinedIcon fontSize="small" /> : <LocalOfferIcon fontSize="small" />}
                    </span>
                    <span className="pos-coupon-bar-label">
                      {translations.applycoupon || translations.coupon}
                    </span>
                  </span>
                  <span className="pos-coupon-bar-right">
                    {isCouponDisabled ? (
                      <span className="pos-coupon-offers-pill is-blocked">
                        {isZeroRemaining
                          ? (translations.coveredbymembership )
                          : (translations.couponblockedshort )}
                      </span>
                    ) : (
                      <>
                        <span className={`pos-coupon-offers-pill ${eligibleCoupons.length > 0 ? "has-eligible" : ""}`}>
                          {availableCoupons.length > 0
                            ? `${translations.viewoffers || translations.coupons} (${availableCoupons.length})`
                            : translations.apply}
                        </span>
                        <ChevronRightIcon fontSize="small" className="pos-coupon-bar-arrow" />
                      </>
                    )}
                  </span>
                </div>
              )}
              {couponError && !couponDrawerOpen ? (
                <p className="pos-coupon-inline-error">{couponError}</p>
              ) : null}
            </div>
          );
        })()}

        <div className="pos-billing-totals">
          {showPriceBreakdown && (
            <div
              className="pos-billing-breakdown-popover"
              role="region"
              aria-label={translations.billdetails }
            >
              <div className="pos-billing-breakdown-head">
                <span>{translations.billdetails }</span>
                <button
                  type="button"
                  className="pos-billing-breakdown-close"
                  aria-label={translations.close }
                  onClick={() => setShowPriceBreakdown(false)}
                >
                  <CloseIcon style={{ fontSize: 14 }} />
                </button>
              </div>
              <div className="pos-billing-breakdown-list">
                <div className="pos-billing-row">
                  <span>{translations.subtotal}</span>
                  <span>{formatPrice(cartLines.length === 0 ? 0 : billingTaxComputation.subtotal)}</span>
                </div>

                {cartLines.length > 0 && billingTaxComputation.membershipDiscountAmount > 0 && (() => {
                  const memObj = billingTaxComputation.membership || {};
                  const allowSave = Number(memObj.allowanceSavings || 0);
                  const planSave = Number(memObj.orderDiscount ?? memObj.discountamount ?? 0);
                  return (
                    <>
                      <div className="pos-billing-row pos-billing-row--discount" style={{ color: "#0d9488" }}>
                        <span>
                          {translations.membershipdiscount }
                          {memObj.memberCode ? ` (${memObj.memberCode})` : ""}
                        </span>
                        <span>- {formatPrice(billingTaxComputation.membershipDiscountAmount)}</span>
                      </div>
                      {allowSave > 0 && planSave > 0 && (
                        <div className="pos-billing-row pos-billing-row--subhint">
                          <span>
                            {translations.freeitems } {formatPrice(allowSave)} ·{" "}
                            {translations.plan } {formatPrice(planSave)}
                          </span>
                        </div>
                      )}
                      {billingTaxComputation.discountAmount > 0 && (
                        <div className="pos-billing-row pos-billing-row--intermediate">
                          <span>{translations.aftermembership }</span>
                          <span>{formatPrice(billingTaxComputation.remainingAfterMembership)}</span>
                        </div>
                      )}
                    </>
                  );
                })()}

                {cartLines.length > 0 && billingTaxComputation.discountAmount > 0 && (() => {
                  const cp = billingTaxComputation.coupon;
                  const cpLabel = cp?.couponcode
                    ? String(cp.discounttype || "").toLowerCase() === "percentage" && Number(cp.discountvalue) > 0
                      ? ` (${cp.couponcode} · ${cp.discountvalue}%)`
                      : ` (${cp.couponcode})`
                    : "";
                  return (
                    <div className="pos-billing-row pos-billing-row--discount">
                      <span>
                        {translations.discount}
                        {cpLabel}
                      </span>
                      <span>- {formatPrice(billingTaxComputation.discountAmount)}</span>
                    </div>
                  );
                })()}

                {cartLines.length > 0 &&
                  (billingTaxComputation.membershipDiscountAmount > 0 || billingTaxComputation.discountAmount > 0) && (
                    <div className="pos-billing-row pos-billing-row--intermediate">
                      <span>{translations.netsubtotal }</span>
                      <span>{formatPrice(billingTaxComputation.netSubtotal)}</span>
                    </div>
                  )}

                {cartLines.length > 0 && billingTaxComputation.beforeTaxCharges?.map((c) => (
                  <div key={c.id} className="pos-billing-row pos-billing-row--tax">
                    <span className="pos-billing-tax-name">
                      {c.name}{" "}
                      {c.val != null && c.val !== "" ? (
                        <span className="pos-billing-tax-rate">
                          ({c.chargetype === "percentage" ? `${c.val}%` : formatPrice(c.val)})
                        </span>
                      ) : null}
                    </span>
                    <span>{formatPrice(c.amount)}</span>
                  </div>
                ))}

                {cartLines.length > 0 && billingTaxComputation.rows.length > 0 ? (
                  <div
                    className="pos-billing-tax-block"
                    role="group"
                    aria-label={translations.Taxes}
                  >
                    {billingTaxComputation.rows.map((row) => (
                      <div
                        key={String(row.taxid ?? row.taxname)}
                        className="pos-billing-row pos-billing-row--tax"
                      >
                        <span className="pos-billing-tax-name">
                          {row.taxname}{" "}
                          <span className="pos-billing-tax-rate">
                            ({row.isPct ? `${row.rate}%` : formatPrice(row.rate)})
                          </span>
                        </span>
                        <span>{formatPrice(row.amount)}</span>
                      </div>
                    ))}
                    {billingTaxComputation.rows.length > 1 ? (
                      <div className="pos-billing-row">
                        <span>{translations.totaltax}</span>
                        <span>{formatPrice(billingTaxComputation.totalTax)}</span>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {cartLines.length > 0 && billingTaxComputation.afterTaxCharges?.map((c) => (
                  <div key={c.id} className="pos-billing-row pos-billing-row--tax">
                    <span className="pos-billing-tax-name">
                      {c.name}{" "}
                      {c.val != null && c.val !== "" ? (
                        <span className="pos-billing-tax-rate">
                          ({c.chargetype === "percentage" ? `${c.val}%` : formatPrice(c.val)})
                        </span>
                      ) : null}
                    </span>
                    <span>{formatPrice(c.amount)}</span>
                  </div>
                ))}

                {cartLines.length > 0 && billingTaxComputation.roundoff?.status ? (() => {
                  const roVal = Number(billingTaxComputation.roundoff.roundedAmount || 0);
                  const roSign = roVal > 0 ? "+ " : roVal < 0 ? "- " : "";
                  return (
                    <div className="pos-billing-row pos-billing-row--tax">
                      <span>
                        {translations.roundoff} ({billingTaxComputation.roundoff.displayLabel || billingTaxComputation.roundoff.roundtype})
                      </span>
                      <span>{`${roSign}${formatPrice(Math.abs(roVal))}`}</span>
                    </div>
                  );
                })() : null}
              </div>
            </div>
          )}

          {cartLines.length > 0 && (() => {
            const totalSaved =
              Number(billingTaxComputation.membershipDiscountAmount || 0) +
              Number(billingTaxComputation.discountAmount || 0);
            return (
              <div className="pos-billing-quick-summary">
                <span>
                  {translations.subtotal}: {formatPrice(billingTaxComputation.subtotal)}
                </span>
                {totalSaved > 0 && (
                  <span className="saved-highlight">
                    {translations.saved }: -{formatPrice(totalSaved)}
                  </span>
                )}
              </div>
            );
          })()}

          <div
            className="pos-billing-row pos-billing-row--total pos-billing-row--toggle"
            onClick={() => setShowPriceBreakdown((prev) => !prev)}
            role="button"
            tabIndex={0}
            aria-expanded={showPriceBreakdown}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setShowPriceBreakdown((prev) => !prev);
              }
            }}
          >
            <div className="pos-billing-total-label-wrap">
              <span>{translations.total}</span>
              <span className="pos-billing-details-chip">
                <span>{showPriceBreakdown ? (translations.hide ) : (translations.details )}</span>
                {showPriceBreakdown ? (
                  <KeyboardArrowDownIcon style={{ fontSize: 16 }} />
                ) : (
                  <KeyboardArrowUpIcon style={{ fontSize: 16 }} />
                )}
              </span>
            </div>
            <span>{formatPrice(cartLines.length === 0 ? 0 : billingTaxComputation.grandTotal)}</span>
          </div>
        </div>
      </div>

      {showAddOrder ? (
        <div className="pos-billing-actions">
          <button
            type="button"
            className="pos-billing-btn pos-billing-btn--add-order"
            disabled={billingActionDisabled}
            onClick={() => openPaymentModal(false)}
            title={isCurrentTabBlocked ? `${currentTab?.ordertypename} is blocked after hours` : translations.posaddorder}
          >
            {isCurrentTabBlocked ? translations.blockedafterhours : translations.posaddorder}
          </button>
          <button
            type="button"
            className="pos-billing-btn pos-billing-btn--order-print"
            disabled={billingActionDisabled}
            onClick={() => openPaymentModal(true)}
            title={isCurrentTabBlocked ? `${currentTab?.ordertypename} is blocked after hours` : translations.posorderandprint}
          >
            <PrintIcon className="pos-btn-icon" />
            <span>{isCurrentTabBlocked ? translations.blockedafterhours : translations.posorderandprint}</span>
          </button>
        </div>
      ) : null}
    </div>
  );

  const renderPrinterBar = () => (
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
              onClick={() => handleConnectPrinter(false)}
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
                onClick={() => handleConnectPrinter(true)}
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
                onClick={() => handleConnectPrinter(false)}
                disabled={isConnecting}
                title={translations.changeprinter}
              >
                <span>{translations.changeprinter}</span>
              </button>
              <button
                type="button"
                className="bt-btn bt-btn--disconnect"
                onClick={handleDisconnectPrinter}
              >
                <span>{translations.disconnect}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="bt-btn bt-btn--test"
                onClick={handleTestPrint}
                title={translations.testprint}
              >
                <PrintIcon />
                <span>{translations.testprint}</span>
              </button>
              <button
                type="button"
                className="bt-btn bt-btn--disconnect"
                onClick={handleDisconnectPrinter}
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

  const renderCouponTicket = (c) => {
    const isEligible = Boolean(c?.isEligible);
    const dType = String(c.discounttype || "").toLowerCase();
    const dVal = Number(c.discountvalue) || 0;
    const hasDiscountMeta = dVal > 0 && (dType === "percentage" || dType === "fixed");
    const minAmt = Number(c.minorderamount) || 0;
    const maxCap = dType === "percentage" ? (Number(c.maxdiscountamount) || 0) : 0;
    const estSaving = isEligible ? estimateCouponSaving(c) : 0;
    const isCurrent = isEligible && appliedCoupon?.couponcode === c.couponcode;
    const showProgress = !isEligible && minAmt > 0 && cartSubtotal < minAmt;
    const progressPct = showProgress
      ? Math.min(100, Math.max(4, Math.round((cartSubtotal / minAmt) * 100)))
      : 0;

    return (
      <div
        key={c.couponid || c.couponcode}
        className={`pos-coupon-ticket ${isEligible ? "is-eligible" : "is-locked"} ${isCurrent ? "is-selected" : ""}`}
        onClick={() => {
          if (isEligible && !isCurrent && !couponValidating) {
            handleApplyCoupon(c.couponcode);
          }
        }}
      >
        <div className="pos-coupon-ticket-stub">
          {hasDiscountMeta ? (
            <>
              <span className="stub-value">
                {dType === "percentage" ? `${dVal}%` : formatPrice(dVal)}
              </span>
              <span className="stub-label">{translations.off}</span>
            </>
          ) : (
            <>
              {isEligible ? <LocalOfferIcon fontSize="small" /> : <LockOutlinedIcon fontSize="small" />}
              <span className="stub-label">{translations.coupon}</span>
            </>
          )}
        </div>
        <div className="pos-coupon-ticket-body">
          <div className="ticket-top">
            <div className="ticket-title-group">
              <span className="ticket-code">{c.couponcode}</span>
              {c.couponname && <span className="ticket-name">{c.couponname}</span>}
            </div>
            {isCurrent ? (
              <button
                type="button"
                className="ticket-remove-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemoveCoupon();
                }}
              >
                {translations.remove}
              </button>
            ) : isEligible ? (
              <button
                type="button"
                className="ticket-apply-btn"
                disabled={couponValidating}
                onClick={(e) => {
                  e.stopPropagation();
                  handleApplyCoupon(c.couponcode);
                }}
              >
                {translations.apply}
              </button>
            ) : (
              <span className="ticket-locked-badge" aria-label={c.ineligibleReason || "Locked"}>
                <LockOutlinedIcon fontSize="inherit" />
                {showProgress ? <span>{progressPct}%</span> : null}
              </span>
            )}
          </div>
          {(minAmt > 0 || maxCap > 0 || (isEligible && estSaving > 0)) && (
            <div className="ticket-meta-row">
              {(minAmt > 0 || maxCap > 0) && (
                <div className="ticket-meta">
                  {minAmt > 0 && (
                    <span>{translations.minorder}: {formatPrice(minAmt)}</span>
                  )}
                  {maxCap > 0 && (
                    <span>{translations.max}: {formatPrice(maxCap)}</span>
                  )}
                </div>
              )}
              {isEligible && estSaving > 0 && (
                <div className="ticket-saving">
                  <CheckCircleOutlineIcon fontSize="inherit" />
                  <span>{translations.yousaved}: {formatPrice(estSaving)}</span>
                </div>
              )}
            </div>
          )}
          {!isEligible && c.ineligibleReason && (
            <div className="ticket-locked-footer">
              <div className="ticket-locked-reason">
                <span>{c.ineligibleReason}</span>
              </div>
              {showProgress && (
                <div className="ticket-progress-track" aria-hidden="true">
                  <div
                    className="ticket-progress-fill"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="pos-order-root" aria-label={translations.posrootaria}>
      {warningMessage && (
        <WarningModal
          message={warningMessage}
          onClose={() => setWarningMessage("")}
        />
      )}

      {/* POS Top Header with Search Bar */}
      <div className="pos-header">
        <SearchInput
          placeholder={translations.searchPlaceholder}
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
        />
      </div>

      {/* Bluetooth Thermal Printer Toolbar */}
      {printerSlotId ? (
        headerSlotEl ? (
          createPortal(
            <div className="public-pos-header-printer-container">
              {renderPrinterBar()}
            </div>,
            headerSlotEl,
          )
        ) : null
      ) : (
        <div className="pos-printer-bar-container">
          {renderPrinterBar()}
        </div>
      )}

      {/* POS Station & Shift Toolbar */}
      {posStations.length > 0 && (
        <div
          className={`pos-station-shift-bar ${activeShift ? "shift-active" : "shift-inactive"}`}
        >
          <div className="shift-bar-left">
            {!isPublic && !propStationId && !routeStationId && posStations.length > 0 ? (
              <div className="station-selector-group">
                <PointOfSaleIcon className={`pos-icon ${activeShift ? "active" : "inactive"}`} />
                <Dropdown
                  options={posStationDropdownOptions}
                  selectedValue={String(currentPosStation?.posstationid ?? currentPosStation?._id ?? selectedPosStationId)}
                  onValueChange={(val) => handleSwitchStation(val)}
                  labelKey="label"
                  valueKey="value"
                  placeholder={translations.selectposstation}
                  disabled={posStations.length <= 1}
                  showSearch={posStations.length > 5}
                  wrapperClassName="pos-station-dropdown-wrapper navbar-dropdown-wrapper"
                />
              </div>
            ) : (
              <div className="station-selector-group">
                <PointOfSaleIcon className={`pos-icon ${activeShift ? "active" : "inactive"}`} />
                <strong className="station-name-label">
                  {currentPosStation?.posstationname || translations.posstation} {currentPosStation?.stationcode ? `[${currentPosStation.stationcode}]` : ""}
                </strong>
              </div>
            )}

            {activeShift ? (
              <>
                <span
                  className="operator-badge"
                  title={translations.activeposoperator}
                >
                  <PersonOutlineIcon className="operator-icon" />
                  <span>{activeShift.openedByEmployeeName || translations.shiftoperator}</span>
                </span>

                <span
                  className="shift-status-pill open"
                  title={translations.dailyshiftstatus}
                >
                  <span className="status-dot" />
                  {translations.shift} #{activeShift.shiftNo} {translations.open}
                </span>
              </>
            ) : (
              <span
                className="shift-status-pill closed"
              >
                <span className="status-dot" />
                {translations.registerclosed}
              </span>
            )}
          </div>

          <div className="shift-bar-actions">
            {activeShift ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setShiftManagerInitialMode("MOVEMENT");
                    setShiftManagerModalOpen(true);
                  }}
                  className="btn-shift-action"
                >
                  <AttachMoneyIcon fontSize="small" />
                  <span>{translations.cashinout}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShiftManagerInitialMode("SUMMARY");
                    setShiftManagerModalOpen(true);
                  }}
                  className="btn-shift-action"
                  title={translations.viewdrawerbalancesummary}
                >
                  <ReceiptLongIcon fontSize="small" />
                  <span>
                    {translations.drawerbalance}{activeShiftMetrics?.expectedCash !== undefined ? `: ${formatPrice(activeShiftMetrics.expectedCash)}` : ""}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShiftManagerInitialMode("CLOSE");
                    setShiftManagerModalOpen(true);
                  }}
                  className="btn-end-shift"
                >
                  {translations.endshiftzreport}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShiftManagerInitialMode("OPEN");
                  setShiftManagerModalOpen(true);
                }}
                className="btn-open-shift"
              >
                <PointOfSaleIcon fontSize="small" />
                <span>{translations.openregistershift}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenCustomerDisplay}
              className="btn-shift-action btn-customer-display"
              title={translations.launchcustomerdisplay}
              aria-label={translations.customerdisplay || translations.launchcustomerdisplay}
            >
              <TvIcon fontSize="small" />
            </button>
          </div>
        </div>
      )}

      {(loading || parentLoading) ? (
        <div className="pos-items-loading" style={{ width: '100%' }}>
          <PosSkeleton />
        </div>
      ) : (
        <div className="pos-catalog">
          {!canFetch ? (
            <div className="pos-empty-state">
              <div className="pos-empty-icon">
                <StorefrontIcon />
              </div>
              <h3 className="pos-empty-title">{translations.branchselect}</h3>
              <p className="pos-empty-subtitle">{translations.selectBranchToLoadCatalog}</p>
            </div>
          ) : formattedItemCategories.length === 0 && dealsBundles.length === 0 ? (
            <div className="pos-empty-state">
              <div className="pos-empty-icon">
                <PointOfSaleIcon />
              </div>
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

                <div className="pos-browser-wrap">
                  <div className="pos-browser">
                    <nav
                      className="pos-category-rail"
                      aria-label={translations.positemcategoriesaria}
                    >
                      <ul className="pos-category-rail-list">
                        {dealsBundles.length > 0 ? (
                          <li key="deals_bundles_category_pill">
                            <button
                              type="button"
                              className={`pos-category-pill pos-category-pill--deals ${!searchValue.trim() && selectedCatIdx === "deals" ? "is-active" : ""}`}
                              onClick={() => handleSelectCategory("deals")}
                              aria-current={!searchValue.trim() && selectedCatIdx === "deals" ? "true" : undefined}
                            >
                              <span className="pos-category-pill-deals-icon">
                                <LocalOfferIcon />
                              </span>
                              <span className="pos-category-pill-label">
                                {translations.dealsandbundles}
                              </span>
                            </button>
                          </li>
                        ) : null}
                        {formattedItemCategories.map((category, idx) => {
                          const isActive = !searchValue.trim() && idx === selectedCatIdx;
                          return (
                            <li key={category.itemcategoryid ?? idx}>
                              <button
                                type="button"
                                className={`pos-category-pill ${isActive ? "is-active" : ""}`}
                                onClick={() => handleSelectCategory(idx)}
                                aria-current={isActive ? "true" : undefined}
                              >
                                {category.imageUrl ? (
                                  <img
                                    src={category.imageUrl}
                                    alt=""
                                    className="pos-category-pill-image"
                                  />
                                ) : (
                                  <span
                                    className="pos-category-pill-fallback"
                                    aria-hidden
                                  />
                                )}
                                <span className="pos-category-pill-label">
                                  {category.itemcategoryname}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </nav>

                    <div className="pos-browser-main">
                      {searchValue.trim() ? (
                        <>
                          <div className="pos-search-results-strip">
                            <div className="pos-search-results-info">
                              <SearchIcon className="pos-search-results-icon" />
                              <span className="pos-search-results-text">
                                {translations.searchresults}: <strong>&quot;{searchValue.trim()}&quot;</strong>
                                {" "}({searchMatchingItems.length + searchMatchingDeals.length})
                              </span>
                            </div>
                            <button
                              type="button"
                              className="pos-search-clear-btn"
                              onClick={() => setSearchValue("")}
                              title={translations.clearsearchquery}
                            >
                              <CloseIcon fontSize="small" />
                              <span>{translations.clear}</span>
                            </button>
                          </div>

                          <div className="pos-items-scroll">
                            {searchMatchingDeals.length > 0 && (
                              <div className="pos-search-group">
                                <h6 className="pos-search-group-title">
                                  {translations.dealsandbundles} ({searchMatchingDeals.length})
                                </h6>
                                <div className="pos-deal-cards">
                                  {searchMatchingDeals.map(renderDealCard)}
                                </div>
                              </div>
                            )}

                            {searchMatchingItems.length > 0 && (
                              <div className="pos-search-group">
                                {searchMatchingDeals.length > 0 && (
                                  <h6 className="pos-search-group-title">
                                    {translations.items} ({searchMatchingItems.length})
                                  </h6>
                                )}
                                <div className="pos-item-cards">
                                  {searchMatchingItems.map(renderItemCard)}
                                </div>
                              </div>
                            )}

                            {searchMatchingDeals.length === 0 && searchMatchingItems.length === 0 && (
                              <div className="pos-items-empty-state">
                                <SearchIcon />
                                <p>{translations.nodatafound}</p>
                                <span className="pos-search-empty-hint">
                                  {translations.noMatchingItemsFound}
                                </span>
                              </div>
                            )}
                          </div>
                        </>
                      ) : selectedCatIdx === "deals" ? (
                        <>
                          <div className="pos-deals-filter-strip-wrap" ref={setDealsStripRef} onClickCapture={handleDealsClickCapture}>
                            <div className="pos-deals-filter-strip" role="tablist" aria-label={translations.dealtypes}>
                              <button
                                type="button"
                                role="tab"
                                aria-selected={selectedDealFilter === "all"}
                                className={`pos-deals-filter-chip ${selectedDealFilter === "all" ? "is-active" : ""}`}
                                onClick={() => { if (isDraggingDealsRef.current) return; setSelectedDealFilter("all"); }}
                              >
                                {translations.alldeals}
                              </button>
                              <button
                                type="button"
                                role="tab"
                                aria-selected={selectedDealFilter === "Combo"}
                                className={`pos-deals-filter-chip ${selectedDealFilter === "Combo" ? "is-active" : ""}`}
                                onClick={() => { if (isDraggingDealsRef.current) return; setSelectedDealFilter("Combo"); }}
                              >
                                {translations.combos}
                              </button>
                              <button
                                type="button"
                                role="tab"
                                aria-selected={selectedDealFilter === "Unlimited"}
                                className={`pos-deals-filter-chip ${selectedDealFilter === "Unlimited" ? "is-active" : ""}`}
                                onClick={() => { if (isDraggingDealsRef.current) return; setSelectedDealFilter("Unlimited"); }}
                              >
                                {translations.unlimited}
                              </button>
                            </div>
                          </div>

                          <div className="pos-items-scroll">
                            <div className="pos-deal-cards">
                              {filteredDeals.map(renderDealCard)}
                            </div>
                            {filteredDeals.length === 0 ? (
                              <div className="pos-items-empty-state">
                                <SearchIcon />
                                <p>{translations.nodatafound}</p>
                              </div>
                            ) : null}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="pos-menu-strip-wrap" ref={setMenuStripRef} onClickCapture={handleMenuClickCapture}>
                            <div
                              className="pos-menu-strip"
                              role="tablist"
                              aria-label={translations.Menu}
                            >
                              {menuGroups
                                .filter((group) => group?.menuDetails && (group.menuDetails.menuname || group.menuDetails.name))
                                .map((group, idx) => {
                                  const isActive = idx === selectedMenuIdx;
                                  const md = group.menuDetails;
                                  return (
                                    <button
                                      key={md?.menuid ?? idx}
                                      type="button"
                                      role="tab"
                                      aria-selected={isActive}
                                      className={`pos-menu-chip ${isActive ? "is-active" : ""}`}
                                      onClick={() => {
                                        if (isDraggingMenuRef.current) return;
                                        setSelectedMenuIdx(idx);
                                      }}
                                    >
                                      {md?.imageUrl ? (
                                        <img
                                          src={md.imageUrl}
                                          alt=""
                                          className="pos-menu-chip-image"
                                        />
                                      ) : null}
                                      <span className="pos-menu-chip-label">
                                        {md?.menuname ?? ""}
                                      </span>
                                    </button>
                                  );
                                })}
                            </div>
                          </div>

                          <div className="pos-items-scroll">
                            <div className="pos-item-cards">
                              {visibleItems.map(renderItemCard)}
                            </div>
                            {visibleItems.length === 0 ? (
                              <div className="pos-items-empty-state">
                                <SearchIcon />
                                <p>{translations.nodatafound}</p>
                              </div>
                            ) : null}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <aside
                className="pos-workspace-right"
                aria-label={translations.poscartandbilling}
              >
                {billingPanel}
              </aside>
            </div>
          )}
        </div>
      )}

      {paymentModalOpen && (
        <div
          className="pos-addon-modal-backdrop"
          role="presentation"
          onClick={closePaymentModal}
        >
          <div
            className="pos-addon-modal pos-payment-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pos-payment-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="pos-payment-modal-title" className="pos-addon-modal-title">
              {shouldPrintOnOrder ? translations.posorderandprint : translations.posaddorder}
            </h3>
            {selectedOrderTypeId !== "quick" && (
              <div className="pos-payment-field">
                <label className="pos-payment-field-label" htmlFor="pos-order-phone">
                  {translations.phone}
                </label>
                <div
                  id="pos-order-phone"
                  className={`phone-input-wrapper ${orderPhoneError ? "has-phone-error" : ""}`}
                >
                  <PhoneInput
                    international
                    placeholder={translations.phonenumberplaceholder}
                    value={orderPhoneNumber}
                    onChange={handleOrderPhoneChange}
                    defaultCountry="IN"
                    disabled={orderSubmitting}
                  />
                  {orderPhoneError ? (
                    <div className="pos-field-error-message">{orderPhoneError}</div>
                  ) : null}
                </div>
              </div>
            )}
            {isDeliveryOrderType && (
              <div className="pos-payment-field">
                <label className="pos-payment-field-label" htmlFor="pos-delivery-address">
                  {translations.deliveryaddress}
                </label>
                <textarea
                  id="pos-delivery-address"
                  className={`pos-delivery-address-input ${orderDeliveryAddressError ? "has-field-error" : ""}`}
                  rows={3}
                  placeholder={translations.addressplaceholder}
                  value={orderDeliveryAddress}
                  onChange={(e) => {
                    setOrderDeliveryAddress(e.target.value);
                    if (orderDeliveryAddressError) setOrderDeliveryAddressError("");
                  }}
                  disabled={orderSubmitting}
                />
                {orderDeliveryAddressError ? (
                  <div className="pos-field-error-message">{orderDeliveryAddressError}</div>
                ) : null}
              </div>
            )}
            {isDineInOrderType && (
              <div className="pos-payment-field pos-payment-field-table">
                <label className="pos-payment-field-label">
                  {translations.tableno} <span className="text-danger">*</span>
                </label>
                <div className={`pos-table-dropdown-wrapper ${orderTableError ? "has-field-error" : ""}`}>
                  <MultiDropdown
                    placeholder={translations.selecttableno}
                    options={tableDropdownOptions}
                    selectedValue={selectedTables}
                    onValueChange={(val) => {
                      setSelectedTables(val || []);
                      if (orderTableError) setOrderTableError("");
                    }}
                    labelKey="label"
                    valueKey="value"
                  />
                  {orderTableError ? (
                    <div className="pos-field-error-message">{orderTableError}</div>
                  ) : null}
                  {selectedSeatedParties.length > 0 && (
                    <div className="pos-seated-reservation-banner">
                      {selectedSeatedParties.map((sr) => (
                        <div key={sr.reservationid}>
                          🪑 {translations.seatedparty }: Res #{sr.reservationid}
                          {sr.customername ? ` · ${sr.customername}` : ""}
                          {sr.guest ? ` (${sr.guest} ${translations.guests })` : ""}
                        </div>
                      ))}
                    </div>
                  )}
                  {selectedTableWarnings.length > 0 && (
                    <div className="pos-reservation-warning-banner" role="alert">
                      {selectedTableWarnings.map((st) => {
                        const w = st.upcomingReservationWarning;
                        const timeHint = w.isWithinGrace
                          ? `${w.minutesRemaining}m grace left`
                          : w.minutesUntil > 0
                            ? `in ${w.minutesUntil}m`
                            : "starting now";
                        return (
                          <div key={st.value} className="pos-res-warn-item">
                            ⚠️ {st.tableno}: {translations.upcomingres } #{w.reservationid} @ {w.reservationtime} ({timeHint})
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
            <div className="pos-payment-field">
              <label className="pos-payment-field-label">
                {translations.paymentmethod}
              </label>
              <div
                className="pos-payment-methods"
                role="radiogroup"
                aria-label={translations.paymentmethod}
              >
                {availablePaymentMethods.map((method) => {
                  const label = translations[method.translationKey] ?? method.id;
                  const isActive = selectedPaymentMethodId === method.id;
                  return (
                    <button
                      key={method.id}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      className={`pos-payment-method-btn ${isActive ? "is-active" : ""}`}
                      onClick={() => setSelectedPaymentMethodId(method.id)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              {selectedPaymentMethodId === "online" &&
                posGatewayConfig.onlineEnabled &&
                posGatewayConfig.gateways.length > 0 && (
                  <div className="pos-online-gateway-picker">
                    <span className="pos-online-gateway-label">
                      {translations.paybyqrlink || translations.paymentgateways}
                    </span>
                    <div className="pos-online-gateway-options">
                      {posGatewayConfig.gateways.map((gw) => (
                        <button
                          key={gw.id}
                          type="button"
                          className={`pos-online-gateway-btn ${selectedOnlineMode === gw.id ? "is-active" : ""}`}
                          onClick={() => setSelectedOnlineMode(gw.id)}
                        >
                          {translations[gw.id] || gw.name}
                        </button>
                      ))}
                      <button
                        type="button"
                        className={`pos-online-gateway-btn ${selectedOnlineMode === "counter" ? "is-active" : ""}`}
                        onClick={() => setSelectedOnlineMode("counter")}
                      >
                        {translations.pospaymentcash ? "Counter Terminal" : "Counter Terminal"}
                      </button>
                    </div>
                  </div>
                )}
            </div>
            <div className="pos-addon-modal-actions">
              <button
                type="button"
                className="pos-item-action-btn pos-item-action-btn-secondary"
                onClick={closePaymentModal}
                disabled={orderSubmitting}
              >
                {translations.cancel}
              </button>
              <button
                type="button"
                className="pos-item-action-btn pos-item-action-btn-primary"
                onClick={handleCreateOrder}
                disabled={orderSubmitting}
              >
                {orderSubmitting
                  ? translations.possalesubmitting
                  : isGatewayQrSelected
                    ? (translations.paybyqrlink || translations.poscreateorder)
                    : shouldPrintOnOrder
                      ? translations.posorderandprint
                      : translations.poscreateorder}
              </button>
            </div>
          </div>
        </div>
      )}

      {addonModalItem && (
        <div
          className="pos-addon-modal-backdrop"
          role="presentation"
          onClick={closeAddonModal}
        >
          <div
            className="pos-addon-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pos-addon-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="pos-addon-modal-title" className="pos-addon-modal-title">
              {renderDietIcon(addonModalItem)}
              <span>{addonModalItem.itemname}</span>
            </h3>
            <p className="pos-addon-modal-sub">
              {translations.addonselect}
            </p>
            <ul className="pos-addon-modal-list">
              {addonOptions.map((a) => (
                <li key={a.id}>
                  <label className="pos-addon-option">
                    <input
                      type="checkbox"
                      checked={pickedAddonIds.has(a.id)}
                      onChange={() => togglePickedAddon(a.id)}
                    />
                    <span className="pos-addon-option-name">{a.name}</span>
                    <span className="pos-addon-option-price">
                      {formatPrice(a.price)}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="pos-addon-modal-actions">
              <button
                type="button"
                className="pos-item-action-btn pos-item-action-btn-secondary"
                onClick={closeAddonModal}
              >
                {translations.cancel}
              </button>
              <button
                type="button"
                className="pos-item-action-btn pos-item-action-btn-primary"
                onClick={handleConfirmAddons}
              >
                {addonModalLineKey
                  ? translations.posupdateaddons
                  : translations.additem}
              </button>
            </div>
          </div>
        </div>
      )}
      {isCouponEnabled && couponDrawerOpen && (
        <div
          className="pos-coupon-modal-backdrop"
          role="presentation"
          onClick={closeCouponModal}
        >
          <div
            className="pos-coupon-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pos-coupon-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pos-coupon-modal-head">
              <div className="pos-coupon-modal-title-wrap">
                <span className="pos-coupon-modal-icon">
                  <LocalOfferIcon fontSize="small" />
                </span>
                <div>
                  <h3 id="pos-coupon-modal-title" className="pos-coupon-modal-title">
                    {translations.applycoupon || translations.availablecoupons}
                  </h3>
                  <p className="pos-coupon-modal-subtitle">
                    {translations.subtotal}: <strong>{formatPrice(cartSubtotal)}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="pos-coupon-modal-close"
                aria-label={translations.close}
                onClick={closeCouponModal}
              >
                <CloseIcon fontSize="small" />
              </button>
            </div>

            <div className="pos-coupon-modal-input-section">
              <div className="pos-coupon-modal-input-row">
                <input
                  type="text"
                  className="form-control"
                  value={couponCodeInput}
                  placeholder={translations.entercouponcode}
                  onChange={(e) => {
                    setCouponCodeInput(e.target.value.toUpperCase());
                    if (couponError) setCouponError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApplyCoupon();
                    } else if (e.key === "Escape") {
                      closeCouponModal();
                    }
                  }}
                  autoComplete="off"
                  autoFocus
                />
                <button
                  type="button"
                  className="pos-coupon-modal-apply-btn"
                  disabled={couponValidating}
                  onClick={() => handleApplyCoupon()}
                >
                  {couponValidating ? "..." : translations.apply}
                </button>
              </div>
              {couponError ? <p className="pos-coupon-modal-error">{couponError}</p> : null}
            </div>

            <div className="pos-coupon-modal-body">
              {availableCoupons.length === 0 ? (
                <div className="pos-coupon-empty">
                  <LocalOfferIcon />
                  <p>{translations.nocouponsfound}</p>
                </div>
              ) : (
                <>
                  {eligibleCoupons.length > 0 && (
                    <div className="pos-coupon-section">
                      <div className="pos-coupon-section-head">
                        <span className="dot is-eligible" />
                        <span>{translations.availablecoupons || translations.coupons} ({eligibleCoupons.length})</span>
                      </div>
                      <div className="pos-coupon-ticket-list">
                        {eligibleCoupons.map(renderCouponTicket)}
                      </div>
                    </div>
                  )}

                  {ineligibleCoupons.length > 0 && (
                    <div className="pos-coupon-section">
                      <div className="pos-coupon-section-head">
                        <span className="dot is-locked" />
                        <span>{translations.viewoffers || translations.coupons} ({ineligibleCoupons.length})</span>
                      </div>
                      <div className="pos-coupon-ticket-list">
                        {ineligibleCoupons.map(renderCouponTicket)}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {isMembershipEnabled && memberDrawerOpen && (
        <div
          className="pos-coupon-modal-backdrop"
          role="presentation"
          onClick={closeMemberModal}
        >
          <div
            className="pos-coupon-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pos-member-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pos-coupon-modal-head">
              <div className="pos-coupon-modal-title-wrap">
                <span
                  className="pos-coupon-modal-icon"
                  style={{
                    color: "#0d9488",
                    background: "rgba(13, 148, 136, 0.12)",
                  }}
                >
                  <CardMembershipIcon fontSize="small" />
                </span>
                <div>
                  <h3 id="pos-member-modal-title" className="pos-coupon-modal-title">
                    {translations.applymembership }
                  </h3>
                  <p className="pos-coupon-modal-subtitle">
                    {translations.subtotal}: <strong>{formatPrice(cartSubtotal)}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="pos-coupon-modal-close"
                aria-label={translations.close}
                onClick={closeMemberModal}
              >
                <CloseIcon fontSize="small" />
              </button>
            </div>

            <div className="pos-coupon-modal-input-section">
              <div className="pos-coupon-modal-input-row">
                <input
                  type="text"
                  value={memberCodeInput}
                  placeholder={translations.entermembercode || translations.membercode}
                  onChange={(e) => {
                    setMemberCodeInput(e.target.value.toUpperCase());
                    if (memberLookupError) setMemberLookupError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApplyMembershipInput();
                    } else if (e.key === "Escape") {
                      closeMemberModal();
                    }
                  }}
                  autoComplete="off"
                  autoFocus
                />
                <button
                  type="button"
                  className="pos-coupon-modal-apply-btn"
                  disabled={memberValidating}
                  onClick={handleApplyMembershipInput}
                >
                  {memberValidating ? "..." : translations.apply}
                </button>
              </div>
              {memberLookupError ? <p className="pos-coupon-modal-error">{memberLookupError}</p> : null}
            </div>

            <div className="pos-coupon-modal-body">
              {appliedMembership?.membership ? (
                <div
                  className="pos-member-applied-card"
                  style={{
                    borderColor: appliedMembership.membership.badgeColor || "#0d9488",
                  }}
                >
                  <div className="pos-member-applied-head">
                    <div className="pos-member-applied-info">
                      <div className="pos-member-badges">
                        <span
                          className="pos-member-vip-pill"
                          style={{
                            backgroundColor: appliedMembership.membership.badgeColor || "#0d9488",
                          }}
                        >
                          <CardMembershipIcon style={{ fontSize: 13 }} />
                          {appliedMembership.membership.badgeText || "VIP"}
                        </span>
                        <span className="pos-member-code-pill">
                          {appliedMembership.membership.memberCode}
                        </span>
                      </div>
                      <div className="pos-member-plan-name">
                        {appliedMembership.membership.planname}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="pos-member-remove-btn"
                      onClick={() => {
                        setMembershipRemovedByUser(true);
                        setAppliedMembership(null);
                        setMemberCodeInput("");
                        setMemberLookupError("");
                        setMemberDrawerOpen(false);
                      }}
                    >
                      {translations.remove}
                    </button>
                  </div>
                  <div className="pos-member-applied-footer">
                    <div className="pos-member-saving">
                      <CheckCircleOutlineIcon style={{ fontSize: 16 }} />
                      <span>
                        {translations.yousaved}:{" "}
                        <strong>{formatPrice(billingTaxComputation.membershipDiscountAmount || 0)}</strong>
                      </span>
                    </div>
                    {(appliedMembership.freeDeliveryApplied || appliedMembership.allowCouponStacking) && (
                      <div className="pos-member-benefit-tags">
                        {appliedMembership.freeDeliveryApplied && (
                          <span className="benefit-tag">
                            {translations.freedelivery }
                          </span>
                        )}
                        {appliedMembership.allowCouponStacking && (
                          <span className="benefit-tag">
                            {translations.promocouponsallowed }
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {appliedCoupon && !appliedMembership.allowCouponStacking && billingTaxComputation.membershipDiscountAmount > 0 && (
                    <div className="pos-member-stack-warning">
                      Coupon <strong>{appliedCoupon.couponcode}</strong> is paused because this plan cannot stack with promo coupons. Remove Membership to use the coupon instead.
                    </div>
                  )}
                </div>
              ) : (
                <div className="pos-coupon-empty">
                  <CardMembershipIcon />
                  <p style={{ maxWidth: 320, lineHeight: 1.45 }}>
                    {translations.memberlookuphint }
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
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
    </div>
  );
};

export default PosOrder;