import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import CloseIcon from "@mui/icons-material/Close";
import { IconButton, Dialog, DialogTitle, DialogContent, DialogActions } from "@mui/material";
import CustomSwitch from "../../../../Pages/Custom/CustomSwitch";
import Dropdown from "../../../Dropdown/Dropdown";
import DeleteModal from "../../../../Pages/Custom/DeleteModal";
import { ALL_DAYS, DAY_SHORT, parseYmdToDate, formatDateToYmd } from "./branchSettingsUtils";

const BranchChargeModals = ({
  translations,
  saving,
  pickerDateFormat,
  isChargeModalOpen,
  setIsChargeModalOpen,
  chargeForm,
  setChargeForm,
  handleSaveCharge,
  handleToggleChargeDay,
  handleToggleAllDays,
  handleOpenDeleteCharge,
  isDeleteChargeModalOpen,
  setIsDeleteChargeModalOpen,
  chargeToDelete,
  handleConfirmDeleteCharge,
  isSpecialModalOpen,
  setIsSpecialModalOpen,
  specialForm,
  setSpecialForm,
  handleSaveSpecial,
  handleOpenDeleteSpecial,
  isDeleteSpecialModalOpen,
  setIsDeleteSpecialModalOpen,
  specialToDelete,
  handleConfirmDeleteSpecial,
}) => (
  <>
    {/* Add / Edit Regular Charge Modal Dialog */}
    {isChargeModalOpen && (
      <Dialog className="branch-charge-modal" open={isChargeModalOpen} onClose={() => setIsChargeModalOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <span className="dialog-title-text">
            {chargeForm.isEdit
              ? translations.editadditionalcharge
              : translations.addadditionalcharge}
          </span>
          <IconButton size="small" onClick={() => setIsChargeModalOpen(false)}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <div className="form-row">
            <div className="form-group w-100">
              <label htmlFor="chargename">
                {translations.chargename} <span className="required-asterisk">*</span>
              </label>
              <input
                type="text"
                id="chargename"
                name="chargename"
                autoComplete="off"
                className="form-control"
                placeholder={translations.servicechargeexample}
                value={chargeForm.chargename}
                onChange={(e) => setChargeForm((prev) => ({ ...prev, chargename: e.target.value }))}
                onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group w-100">
              <div className="days-header">
                <label>
                  {translations.applicabledays} <span className="required-asterisk">*</span>
                </label>
                <button
                  type="button"
                  className="btn btn-link"
                  onClick={handleToggleAllDays}
                >
                  {(chargeForm.applicableDays || []).length === ALL_DAYS.length ? "Deselect All" : "Select All"}
                </button>
              </div>
              <div className="days-buttons">
                {ALL_DAYS.map((day) => {
                  const isSelected = (chargeForm.applicableDays || []).includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => handleToggleChargeDay(day)}
                      className={`day-btn ${isSelected ? "is-selected" : ""}`}
                    >
                      {DAY_SHORT[day]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group w-50">
              <Dropdown
                label={<>{translations.chargetype} <span className="required-asterisk">*</span></>}
                options={[
                  { label: translations.percentage, value: "percentage" },
                  { label: translations.fixed, value: "fixed" },
                ]}
                selectedValue={chargeForm.chargetype}
                onValueChange={(val) => setChargeForm((prev) => ({ ...prev, chargetype: val }))}
                labelKey="label"
                valueKey="value"
                showSearch={false}
              />
            </div>

            <div className="form-group w-50">
              <label htmlFor="chargevalue">
                {translations.chargeprice} <span className="required-asterisk">*</span>
              </label>
              <input
                type="number"
                id="chargevalue"
                name="chargevalue"
                step="0.01"
                min="0"
                autoComplete="off"
                className="form-control"
                placeholder="0.00"
                value={chargeForm.chargevalue}
                onChange={(e) => setChargeForm((prev) => ({ ...prev, chargevalue: e.target.value }))}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group w-50">
              <Dropdown
                label={<>{translations.applicationtiming} <span className="required-asterisk">*</span></>}
                options={[
                  { label: translations.beforetax, value: "before_tax" },
                  { label: translations.aftertax, value: "after_tax" },
                ]}
                selectedValue={chargeForm.applicationtiming}
                onValueChange={(val) => setChargeForm((prev) => ({ ...prev, applicationtiming: val }))}
                labelKey="label"
                valueKey="value"
                showSearch={false}
              />
            </div>

            <div className="form-group w-50 flex-column">
              <label>{translations.status}</label>
              <div className="switch-container">
                <CustomSwitch
                  checked={chargeForm.status}
                  onChange={(e) => setChargeForm((prev) => ({ ...prev, status: e.target.checked }))}
                />
              </div>
            </div>
          </div>
        </DialogContent>
        <DialogActions>
          <div>
            {chargeForm.isEdit && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  setIsChargeModalOpen(false);
                  handleOpenDeleteCharge(chargeForm);
                }}
              >
                {translations.delete}
              </button>
            )}
          </div>
          <div>
            <button
              type="button"
              className="btn btn-secondary btn-cancel"
              onClick={() => setIsChargeModalOpen(false)}
            >
              {translations.cancel}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSaveCharge}
            >
              {translations.save}
            </button>
          </div>
        </DialogActions>
      </Dialog>
    )}

    {/* Delete Regular Charge Confirmation Modal */}
    {isDeleteChargeModalOpen && chargeToDelete && (
      <DeleteModal
        open={isDeleteChargeModalOpen}
        onClose={() => setIsDeleteChargeModalOpen(false)}
        onDelete={handleConfirmDeleteCharge}
        name={chargeToDelete.chargename}
        message="additional charge"
        headingname={translations.deleteadditionalcharge}
        isLoading={saving}
      />
    )}

    {/* Add / Edit Special Day / Holiday Charge Modal Dialog */}
    {isSpecialModalOpen && (
      <Dialog className="branch-charge-modal" open={isSpecialModalOpen} onClose={() => setIsSpecialModalOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <span className="dialog-title-text">
            {specialForm.isEdit
              ? translations.editspecialdaycharge
              : translations.addspecialdaycharge}
          </span>
          <IconButton size="small" onClick={() => setIsSpecialModalOpen(false)}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <div className="form-row">
            <div className="form-group w-100">
              <label htmlFor="eventname">
                {translations.eventname} <span className="required-asterisk">*</span>
              </label>
              <input
                type="text"
                id="eventname"
                name="eventname"
                autoComplete="off"
                className="form-control"
                placeholder={translations.eventnameexample}
                value={specialForm.eventname}
                onChange={(e) => setSpecialForm((prev) => ({ ...prev, eventname: e.target.value }))}
                onInput={(e) => (e.target.value = e.target.value.replace(/^\s+/, ""))}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group w-50">
              <label htmlFor="startDate">
                {translations.startdate} <span className="required-asterisk">*</span>
              </label>
              <DatePicker
                id="startDate"
                selected={parseYmdToDate(specialForm.startDate)}
                onChange={(d) => {
                  const val = formatDateToYmd(d);
                  setSpecialForm((prev) => ({ ...prev, startDate: val, endDate: prev.endDate || val }));
                }}
                dateFormat={pickerDateFormat}
                placeholderText={translations.selectdate}
                className="form-control"
                autoComplete="off"
                popperPlacement="bottom-start"
                portalId="react-datepicker-portal"
              />
            </div>

            <div className="form-group w-50">
              <label htmlFor="endDate">
                {translations.enddate}
              </label>
              <DatePicker
                id="endDate"
                selected={parseYmdToDate(specialForm.endDate)}
                onChange={(d) => setSpecialForm((prev) => ({ ...prev, endDate: formatDateToYmd(d) }))}
                dateFormat={pickerDateFormat}
                placeholderText={translations.selectdate}
                className="form-control"
                autoComplete="off"
                popperPlacement="bottom-start"
                portalId="react-datepicker-portal"
                isClearable
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group w-50">
              <Dropdown
                label={<>{translations.chargetype} <span className="required-asterisk">*</span></>}
                options={[
                  { label: translations.percentage, value: "percentage" },
                  { label: translations.fixed, value: "fixed" },
                ]}
                selectedValue={specialForm.chargetype}
                onValueChange={(val) => setSpecialForm((prev) => ({ ...prev, chargetype: val }))}
                labelKey="label"
                valueKey="value"
                showSearch={false}
              />
            </div>

            <div className="form-group w-50">
              <label htmlFor="specialchargevalue">
                {translations.chargeprice} <span className="required-asterisk">*</span>
              </label>
              <input
                type="number"
                id="specialchargevalue"
                name="specialchargevalue"
                step="0.01"
                min="0"
                autoComplete="off"
                className="form-control"
                placeholder="0.00"
                value={specialForm.chargevalue}
                onChange={(e) => setSpecialForm((prev) => ({ ...prev, chargevalue: e.target.value }))}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group w-50">
              <Dropdown
                label={<>{translations.applicationtiming} <span className="required-asterisk">*</span></>}
                options={[
                  { label: translations.beforetax, value: "before_tax" },
                  { label: translations.aftertax, value: "after_tax" },
                ]}
                selectedValue={specialForm.applicationtiming}
                onValueChange={(val) => setSpecialForm((prev) => ({ ...prev, applicationtiming: val }))}
                labelKey="label"
                valueKey="value"
                showSearch={false}
              />
            </div>

            <div className="form-group w-50 flex-column">
              <label>{translations.status}</label>
              <div className="switch-container">
                <CustomSwitch
                  checked={specialForm.status}
                  onChange={(e) => setSpecialForm((prev) => ({ ...prev, status: e.target.checked }))}
                />
              </div>
            </div>
          </div>
        </DialogContent>
        <DialogActions>
          <div>
            {specialForm.isEdit && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  setIsSpecialModalOpen(false);
                  handleOpenDeleteSpecial(specialForm);
                }}
              >
                {translations.delete}
              </button>
            )}
          </div>
          <div>
            <button
              type="button"
              className="btn btn-secondary btn-cancel"
              onClick={() => setIsSpecialModalOpen(false)}
            >
              {translations.cancel}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSaveSpecial}
            >
              {translations.save}
            </button>
          </div>
        </DialogActions>
      </Dialog>
    )}

    {/* Delete Special Day Charge Confirmation Modal */}
    {isDeleteSpecialModalOpen && specialToDelete && (
      <DeleteModal
        open={isDeleteSpecialModalOpen}
        onClose={() => setIsDeleteSpecialModalOpen(false)}
        onDelete={handleConfirmDeleteSpecial}
        name={specialToDelete.eventname}
        message="special day charge"
        headingname={translations.deletespecialdaycharge}
        isLoading={saving}
      />
    )}
  </>
);

export default BranchChargeModals;
