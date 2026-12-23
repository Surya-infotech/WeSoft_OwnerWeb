import MyLocationIcon from "@mui/icons-material/MyLocation";
import CustomSwitch from "../../../../Pages/Custom/CustomSwitch";
import { DEFAULT_LABOR_SETTINGS, LABOR_NUMERIC_FIELDS } from "./branchSettingsUtils";

const BranchLaborSettingsPanel = ({
  translations,
  branchSetting,
  setBranchSetting,
  switchesDisabled,
  saving,
  canEdit,
  handleLaborNumberChange,
  handleLaborNumberBlur,
  handleFillCurrentGps,
}) => (
  <div className="setting-section-card">
    <h4>{translations.workforceandlaborrules}</h4>
    <div className="grid-3-col gap-12 margin-top-10">
      {LABOR_NUMERIC_FIELDS.map((field) => (
        <div key={field.key} className="res-rule-field">
          <label className="setting-label">
            {translations[field.labelKey]}
          </label>
          <input
            type="number"
            min={field.min}
            max={field.max}
            placeholder={translations[field.placeholderKey]}
            className="res-rule-input"
            value={branchSetting.laborSettings?.[field.key] ?? field.defaultValue}
            onChange={handleLaborNumberChange(field.key)}
            onBlur={handleLaborNumberBlur(field)}
            disabled={switchesDisabled || saving || !canEdit("branch")}
          />
        </div>
      ))}

      <div className="setting-item compact">
        <span className="setting-label">
          {translations.requirescheduletoclockin}
        </span>
        <CustomSwitch
          checked={branchSetting.laborSettings?.requireScheduleToClockIn ?? false}
          onChange={(e) =>
            setBranchSetting((prev) => ({
              ...prev,
              laborSettings: {
                ...(prev.laborSettings || DEFAULT_LABOR_SETTINGS),
                requireScheduleToClockIn: e.target.checked,
              },
            }))
          }
          disabled={switchesDisabled || saving || !canEdit("branch")}
        />
      </div>

      <div className="setting-item compact">
        <span className="setting-label">
          {translations.enablegpsgeofence}
        </span>
        <CustomSwitch
          checked={branchSetting.laborSettings?.enableGpsGeofence ?? false}
          onChange={(e) =>
            setBranchSetting((prev) => ({
              ...prev,
              laborSettings: {
                ...(prev.laborSettings || DEFAULT_LABOR_SETTINGS),
                enableGpsGeofence: e.target.checked,
              },
            }))
          }
          disabled={switchesDisabled || saving || !canEdit("branch")}
        />
      </div>
    </div>

    {branchSetting.laborSettings?.enableGpsGeofence && (
      <div className="grid-2-col gap-12 margin-top-10">
        <div className="res-rule-field">
          <label className="setting-label">{translations.branchlatitude}</label>
          <input
            type="number"
            step="0.000001"
            min="-90"
            max="90"
            className="res-rule-input"
            placeholder={translations.latplaceholder}
            value={branchSetting.laborSettings?.branchLat ?? ""}
            onChange={(e) =>
              setBranchSetting((prev) => ({
                ...prev,
                laborSettings: {
                  ...(prev.laborSettings || DEFAULT_LABOR_SETTINGS),
                  branchLat: e.target.value,
                },
              }))
            }
            disabled={switchesDisabled || saving || !canEdit("branch")}
          />
        </div>
        <div className="res-rule-field">
          <label className="setting-label">{translations.branchlongitude}</label>
          <input
            type="number"
            step="0.000001"
            min="-180"
            max="180"
            className="res-rule-input"
            placeholder={translations.lngplaceholder}
            value={branchSetting.laborSettings?.branchLng ?? ""}
            onChange={(e) =>
              setBranchSetting((prev) => ({
                ...prev,
                laborSettings: {
                  ...(prev.laborSettings || DEFAULT_LABOR_SETTINGS),
                  branchLng: e.target.value,
                },
              }))
            }
            disabled={switchesDisabled || saving || !canEdit("branch")}
          />
        </div>
        <div className="res-rule-field">
          <label className="setting-label">{translations.geofenceradiusmeters}</label>
          <input
            type="number"
            min="25"
            max="5000"
            placeholder={translations.geofenceradiusplaceholder}
            className="res-rule-input"
            value={branchSetting.laborSettings?.radiusMeters ?? 150}
            onChange={handleLaborNumberChange("radiusMeters")}
            onBlur={handleLaborNumberBlur({
              key: "radiusMeters",
              min: 25,
              max: 5000,
              defaultValue: DEFAULT_LABOR_SETTINGS.radiusMeters,
            })}
            disabled={switchesDisabled || saving || !canEdit("branch")}
          />
        </div>
        {canEdit("branch") && (
          <div className="setting-item compact">
            <span className="setting-label">{translations.usecurrentlocation}</span>
            <button
              type="button"
              className="btn btn-outline-primary btn-sm labor-gps-btn"
              onClick={handleFillCurrentGps}
              disabled={switchesDisabled || saving}
            >
              <MyLocationIcon fontSize="small" />
              <span>{translations.usecurrentlocation}</span>
            </button>
          </div>
        )}
      </div>
    )}
  </div>
);

export default BranchLaborSettingsPanel;
