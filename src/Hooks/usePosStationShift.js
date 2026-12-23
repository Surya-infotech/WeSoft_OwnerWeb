import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";

/** Manages POS Station selection and active register shift state. */
const usePosStationShift = ({
  ownerId,
  selectedBranch,
  isPublic,
  token,
  adminPanelBackendPath,
  propStationId,
}) => {
  const { stationId: routeStationId, posStationId: routePosStationId } = useParams();
  const [searchParams] = useSearchParams();
  const urlPosStationId = propStationId || routeStationId || routePosStationId || searchParams.get("posStationId") || "";

  const [posStations, setPosStations] = useState([]);
  const [selectedPosStationId, setSelectedPosStationId] = useState(urlPosStationId || "");
  const [activeShift, setActiveShift] = useState(null);
  const [activeShiftMetrics, setActiveShiftMetrics] = useState(null);
  const [shiftManagerModalOpen, setShiftManagerModalOpen] = useState(false);
  const [shiftManagerInitialMode, setShiftManagerInitialMode] = useState("SUMMARY");
  const [timeClockModalOpen, setTimeClockModalOpen] = useState(false);

  const currentPosStation = useMemo(() => {
    if (!posStations.length) return null;
    return (
      posStations.find(
        (s) => String(s.posstationid) === String(selectedPosStationId) || String(s._id) === String(selectedPosStationId),
      ) || posStations[0]
    );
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

  const handleSwitchStation = useCallback((newStationId) => {
    setSelectedPosStationId(String(newStationId));
    fetchActiveShift(newStationId);
  }, [fetchActiveShift]);

  return {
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
  };
};

export default usePosStationShift;
