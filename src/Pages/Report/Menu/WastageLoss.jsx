import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GetWastageLossreport from '../../../Components/Report/Menu/GetWastageLossreport';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import { useLanguage } from '../../../Context/useLanguage';
import usePermissions from '../../../Hooks/usePermissions';
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../Custom/AlertMessage';
import ExportButton from '../../Custom/ExportButton';
import SearchInput from '../../Custom/SearchInput';
import WarningModal from '../../Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import { exportTableData } from '../../../utils/exportTableData';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/Report/WastageLossReport/wastagelossreport.scss';

const WastageLoss = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [exportLoading, setExportLoading] = useState(false);
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.WastageReport) document.title = translations.WastageReport + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state && location.state.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true, state: { ...location.state, message: undefined } });
        }
        if (location.state && location.state.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true, state: { ...location.state, warning: undefined } });
        }

        if (location.state) {
            let newState = { ...location.state };
            let branchToSet = undefined;
            let fiscalYearToSet = undefined;

            if (location.state.selectedBranchId) {
                branchToSet = location.state.selectedBranchId;
                newState.selectedBranchId = undefined;
            }
            if (location.state.selectedFiscalYearId) {
                fiscalYearToSet = location.state.selectedFiscalYearId;
                newState.selectedFiscalYearId = undefined;
            }

            if (branchToSet !== undefined) setSelectedBranch(branchToSet);
            if (fiscalYearToSet !== undefined) setSelectedFiscalYear(fiscalYearToSet);
            if (branchToSet !== undefined || fiscalYearToSet !== undefined) {
                navigate(location.pathname, { replace: true, state: newState });
            }
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);

    const formatAmount = (amount, currencyDetails) =>
        formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);

    const getAdjustmentTypeLabel = (type) => {
        switch (type) {
            case "WASTAGE":
                return `${translations.wastage} (-)`;
            case "EXPIRED":
                return `${translations.expired} (-)`;
            case "DAMAGE":
            case "DAMAGED":
                return `${translations.damaged} (-)`;
            case "COUNT_CORRECTION_ADD": {
                const text = translations.countcorrectionadd;
                return text.includes("(+)") ? text : `${text} (+)`;
            }
            case "COUNT_CORRECTION_SUB": {
                const text = translations.countcorrectionsub;
                return text.includes("(-)") ? text : `${text} (-)`;
            }
            default:
                return type || "-";
        }
    };

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            setShowWarning(true);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Report/GetWastageReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?all=true`,
                {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                }
            );
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }
            if (!response.ok) {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Server error': translations.servererror,
                };
                setWarningMessage(errorMessages[result.message] || result.message || translations.servererror);
                setShowWarning(true);
                setExportLoading(false);
                return;
            }

            const currencyDetails = result?.currencyDetails || {};
            const summary = result?.wastageSummary || [];

            if (summary.length === 0) {
                setWarningMessage(translations.norecordfound);
                setShowWarning(true);
                return;
            }

            exportTableData({
                format,
                title: translations.WastageReport,
                headers: [
                    translations.date,
                    translations.ingredient,
                    translations.category,
                    translations.adjustmenttype,
                    translations.wastedqty,
                    translations.unitcost,
                    translations.monetaryloss,
                    translations.lossreason,
                    translations.adjustedby,
                ],
                rows: summary.map((row) => [
                    row.date,
                    row.ingredientname,
                    row.category,
                    getAdjustmentTypeLabel(row.adjustmenttype),
                    `${row.quantity} ${row.baseunit}`,
                    formatAmount(row.unitCost, currencyDetails),
                    formatAmount(row.monetaryLoss, currencyDetails),
                    row.reason,
                    row.adjustedby,
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="WastageLossReport-container">
            <div className="WastageLossreport-container">
                <h6 className="WastageLossreport-headingname">
                    {translations.WastageReport}
                </h6>
                <div className="WastageLossreport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
                    <div className="WastageLossreport-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {canExport('wastageReport') && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>
                    <GetWastageLossreport
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                    />
                </div>
            </div>
        </div>
    );
};

export default WastageLoss;
