import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import EventIcon from "@mui/icons-material/Event";
import { IconButton, Tooltip } from "@mui/material";
import CustomSwitch from "../../../../Pages/Custom/CustomSwitch";
import Dropdown from "../../../Dropdown/Dropdown";
import MultiDropdown from "../../../Dropdown/MultiDropdown";
import { formatCurrencyFromDetails } from "../../../../utils/FormatCurrency";
import { ALL_DAYS, DAY_SHORT, getOptionWiseExamples } from "./branchSettingsUtils";

const BranchTaxChargesPanel = ({
  translations,
  branchSetting,
  setBranchSetting,
  branchCurrency,
  taxOptions,
  selectedTaxesOption,
  switchesDisabled,
  saving,
  handleTaxSelection,
  handleOpenAddCharge,
  handleOpenEditCharge,
  handleOpenDeleteCharge,
  handleToggleChargeStatus,
  handleOpenAddSpecial,
  handleOpenEditSpecial,
  handleOpenDeleteSpecial,
  handleToggleSpecialStatus,
}) => (
  <>
    {/* Tax Configurations Section */}
    <div className="setting-section-card">
      <h4>{translations.taxesandconfigurations}</h4>
      <div className="flex-col-15">
        <div className="grid-2-col">
          <div>
            <MultiDropdown
              label={translations.branchwidetaxes}
              options={taxOptions}
              selectedValue={selectedTaxesOption}
              onValueChange={handleTaxSelection}
              labelKey="label"
              valueKey="value"
              placeholder={translations.selectbranchwidetaxes}
            />
          </div>
          <div>
            <Dropdown
              label={translations.taxapplicationmode}
              options={[
                { label: translations.applyallbranchordertypeitem, value: "apply_all" },
                { label: translations.customoverridehierarchy, value: "custom_override" },
              ]}
              selectedValue={branchSetting.taxApplicationMode}
              onValueChange={(val) => setBranchSetting((prev) => ({ ...prev, taxApplicationMode: val }))}
              labelKey="label"
              valueKey="value"
            />
          </div>
        </div>
        <div className="setting-item compact margin-top-5">
          <span className="setting-label">
            {translations.inclusivetaxincreasesprice}
          </span>
          <CustomSwitch
            checked={branchSetting.inclusiveTaxIncreasesPrice || false}
            onChange={(e) => setBranchSetting((prev) => ({ ...prev, inclusiveTaxIncreasesPrice: e.target.checked }))}
          />
        </div>
        {branchSetting.taxApplicationMode === "custom_override" && (
          <div className="grid-3-col gap-12 margin-top-10">
            <div className="setting-item compact">
              <span className="setting-label">{translations.itemtaxoverridesbranchtax}</span>
              <CustomSwitch checked={branchSetting.itemTaxOverridesBranch} onChange={(e) => setBranchSetting((prev) => ({ ...prev, itemTaxOverridesBranch: e.target.checked }))} />
            </div>
            <div className="setting-item compact">
              <span className="setting-label">{translations.itemtaxoverridesordertypetax}</span>
              <CustomSwitch checked={branchSetting.itemTaxOverridesOrderType} onChange={(e) => setBranchSetting((prev) => ({ ...prev, itemTaxOverridesOrderType: e.target.checked }))} />
            </div>
            <div className="setting-item compact">
              <span className="setting-label">{translations.ordertypetaxoverridesbranchtax}</span>
              <CustomSwitch checked={branchSetting.orderTypeTaxOverridesBranch} onChange={(e) => setBranchSetting((prev) => ({ ...prev, orderTypeTaxOverridesBranch: e.target.checked }))} />
            </div>
          </div>
        )}
      </div>
    </div>

    {/* Round Off Settings Section */}
    <div className="setting-section-card">
      <div className={`section-header-flex ${branchSetting.roundoff ? "" : "no-border"}`}>
        <div>
          <h4>{translations.roundoffsettings}</h4>
          <span className="section-desc">{translations.roundoffdescription}</span>
        </div>
        <CustomSwitch checked={branchSetting.roundoff} onChange={(e) => setBranchSetting((prev) => ({ ...prev, roundoff: e.target.checked }))} disabled={switchesDisabled || saving} />
      </div>

      {branchSetting.roundoff && (
        <div className="grid-2-col gap-18 align-center margin-top-12">
          <div>
            <Dropdown
              label={translations.roundofftype}
              options={[
                { label: translations.roundoffroundup, value: "round_up" },
                { label: translations.roundoffrounddown, value: "round_down" },
                { label: translations.roundoffnearestinteger, value: "nearest_integer" },
                { label: translations.roundoffnearest05, value: "nearest_05" },
                { label: translations.roundoffnearest10, value: "nearest_10" },
              ]}
              selectedValue={branchSetting.roundoffType || "round_up"}
              onValueChange={(val) => setBranchSetting((prev) => ({ ...prev, roundoffType: val }))}
              labelKey="label"
              valueKey="value"
              showSearch={false}
            />
          </div>
          <div className="roundoff-example-box">
            <span className="example-title">
              💡 {translations.roundoffexample}
            </span>
            <div className="example-tags">
              {getOptionWiseExamples(branchSetting.roundoffType || "round_up").map((item, idx) => (
                <span key={idx} className="example-badge">
                  {formatCurrencyFromDetails(item.raw, branchCurrency)} &rarr; {formatCurrencyFromDetails(item.rounded, branchCurrency)}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>

    {/* Section 1: Regular Additional Charges (Day-wise) */}
    <div className="setting-section-card">
      <div className="section-header-flex">
        <div>
          <h4>{translations.additionalcharges}</h4>
          <span className="section-desc">{translations.additionalchargesdescription}</span>
        </div>
        <button
          type="button"
          className="btn btn-primary section-action-btn"
          onClick={handleOpenAddCharge}
        >
          <AddIcon fontSize="small" />
          {translations.addadditionalcharge}
        </button>
      </div>

      {(branchSetting.additionalCharges || []).length === 0 ? (
        <div className="empty-message">
          {translations.noadditionalcharges}
        </div>
      ) : (
        <div className="charge-cards-grid">
          {(branchSetting.additionalCharges || []).map((chg) => {
            const isAllDays = (chg.applicableDays || []).length === ALL_DAYS.length;
            const daysDisplay = isAllDays
              ? translations.allweekdays
              : (chg.applicableDays || []).map((d) => DAY_SHORT[d] || d).join(", ");

            return (
              <div
                key={chg.chargeid}
                className={`charge-card ${chg.status ? "is-active" : ""}`}
              >
                <div className="charge-card-top">
                  <div>
                    <span className="charge-name">
                      {chg.chargename}
                    </span>
                    <span className="charge-value">
                      {chg.chargetype === "percentage" ? `${chg.chargevalue}%` : formatCurrencyFromDetails(chg.chargevalue, branchCurrency)}
                    </span>
                  </div>
                  <div className="charge-actions">
                    <CustomSwitch
                      checked={chg.status}
                      onChange={() => handleToggleChargeStatus(chg.chargeid, chg.status)}
                    />
                    <Tooltip title={translations.editadditionalcharge} arrow>
                      <IconButton size="small" color="primary" onClick={() => handleOpenEditCharge(chg)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={translations.deleteadditionalcharge} arrow>
                      <IconButton size="small" color="error" onClick={() => handleOpenDeleteCharge(chg)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </div>
                </div>

                <div className="charge-tags">
                  <span className={`timing-tag ${chg.applicationtiming === "before_tax" ? "before-tax" : "after-tax"}`}>
                    {chg.applicationtiming === "before_tax" ? translations.beforetax : translations.aftertax}
                  </span>
                  <span className="days-tag">
                    📅 {daysDisplay}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>

    {/* Section 2: Special Days & Holiday Charges */}
    <div className="setting-section-card">
      <div className="section-header-flex">
        <div>
          <h4>
            <EventIcon fontSize="small" />
            {translations.specialdaycharges}
          </h4>
          <span className="section-desc">{translations.specialdaychargesdescription}</span>
        </div>
        <button
          type="button"
          className="btn btn-primary section-action-btn"
          onClick={handleOpenAddSpecial}
        >
          <AddIcon fontSize="small" />
          {translations.addspecialdaycharge}
        </button>
      </div>

      {(branchSetting.specialDayCharges || []).length === 0 ? (
        <div className="empty-message">
          {translations.nospecialdaycharges}
        </div>
      ) : (
        <div className="charge-cards-grid">
          {(branchSetting.specialDayCharges || []).map((chg) => {
            const dateText = chg.startDate === chg.endDate || !chg.endDate
              ? chg.startDate
              : `${chg.startDate} to ${chg.endDate}`;

            return (
              <div
                key={chg.specialdayid}
                className={`charge-card ${chg.status ? "is-active" : ""}`}
              >
                <div className="charge-card-top">
                  <div>
                    <span className="charge-name">
                      🎉 {chg.eventname}
                    </span>
                    <span className="charge-value special-value">
                      {chg.chargetype === "percentage" ? `${chg.chargevalue}%` : formatCurrencyFromDetails(chg.chargevalue, branchCurrency)}
                    </span>
                  </div>
                  <div className="charge-actions">
                    <CustomSwitch
                      checked={chg.status}
                      onChange={() => handleToggleSpecialStatus(chg.specialdayid, chg.status)}
                    />
                    <Tooltip title={translations.editspecialdaycharge} arrow>
                      <IconButton size="small" color="primary" onClick={() => handleOpenEditSpecial(chg)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={translations.deletespecialdaycharge} arrow>
                      <IconButton size="small" color="error" onClick={() => handleOpenDeleteSpecial(chg)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </div>
                </div>

                <div className="charge-tags">
                  <span className={`timing-tag ${chg.applicationtiming === "before_tax" ? "before-tax" : "after-tax"}`}>
                    {chg.applicationtiming === "before_tax" ? translations.beforetax : translations.aftertax}
                  </span>
                  <span className="date-tag">
                    📅 {dateText}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  </>
);

export default BranchTaxChargesPanel;
