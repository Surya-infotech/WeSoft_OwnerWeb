import PointOfSaleIcon from "@mui/icons-material/PointOfSale";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import TvIcon from "@mui/icons-material/Tv";
import Dropdown from "../../Dropdown/Dropdown";

const PosStationShiftBar = ({
  translations,
  posStations,
  selectedBranch,
  activeShift,
  activeShiftMetrics,
  isPublic,
  propStationId,
  routeStationId,
  posStationDropdownOptions,
  currentPosStation,
  selectedPosStationId,
  handleSwitchStation,
  setShiftManagerInitialMode,
  setShiftManagerModalOpen,
  formatPrice,
  posHrmsEnabled,
  setTimeClockModalOpen,
  handleOpenCustomerDisplay,
}) => (
  <div className={`pos-station-shift-bar ${activeShift ? "shift-active" : "shift-inactive"}`}>
    {posStations.length > 0 && (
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
          <span className="shift-status-pill closed">
            <span className="status-dot" />
            {translations.registerclosed}
          </span>
        )}
      </div>
    )}

    <div className="shift-bar-actions">
      {posStations.length > 0 && (activeShift ? (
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
      ))}

      {selectedBranch && posHrmsEnabled && (
        <button
          type="button"
          onClick={() => setTimeClockModalOpen(true)}
          className="btn-shift-action btn-time-clock"
          title={translations.timeclock}
        >
          <AccessTimeIcon fontSize="small" />
          <span>{translations.timeclock}</span>
        </button>
      )}

      {posStations.length > 0 && (
        <button
          type="button"
          onClick={handleOpenCustomerDisplay}
          className="btn-shift-action btn-customer-display"
          title={translations.launchcustomerdisplay}
          aria-label={translations.customerdisplay || translations.launchcustomerdisplay}
        >
          <TvIcon fontSize="small" />
        </button>
      )}
    </div>
  </div>
);

export default PosStationShiftBar;
