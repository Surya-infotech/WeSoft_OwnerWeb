import ExportButton from '../../Custom/ExportButton';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GetTaxwiseReport from '../../../Components/Report/Sales/GetTaxwisereport';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import {
    buildMonthlyTaxPdfHeaders,
    buildMonthlyTaxPdfRows,
    resolveTaxReportCountLabels,
    buildTaxColumns,
} from '../../../utils/taxReportHelpers';
import { exportTableData } from '../../../utils/exportTableData';
import '../../../Scss/Report/TaxWise/taxwise.scss';
import AlertMessage from '../../Custom/AlertMessage';
import WarningModal from '../../Custom/WarningModal';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import usePermissions from '../../../Hooks/usePermissions';

const Taxwise = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [exportLoading, setExportLoading] = useState(false);
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.TaxWiseReport) document.title = translations.TaxWiseReport + " | " + softwareName;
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
            const newState = { ...location.state };
            let branchToSet;
            let fiscalYearToSet;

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

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Report/GetTaxReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?all=true`,
                {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                },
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
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setExportLoading(false);
                return;
            }
            const currencyDetails = result?.currencyDetails || {};
            const rawTaxWise = Array.isArray(result?.taxWiseSummary) ? result.taxWiseSummary : [];
            const rawMonthly = Array.isArray(result?.monthlyTaxSummary) ? result.monthlyTaxSummary : [];
            const taxColumns = buildTaxColumns(rawTaxWise, rawMonthly);
            const countLabels = resolveTaxReportCountLabels(rawTaxWise, rawMonthly, translations);

            exportTableData({
                format,
                title: translations.monthlytaxsummary,
                headers: buildMonthlyTaxPdfHeaders(taxColumns, translations, countLabels.pdfMonthlyHeader),
                rows: buildMonthlyTaxPdfRows(rawMonthly, taxColumns, currencyDetails, translations),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <>
            <div className="TaxWise-container">
                <div className="taxwise-container">
                    <h6 className="taxwise-headingname">{translations.TaxWiseReport}</h6>
                    <div className="taxwise-form-container">
                        {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                        {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
                        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
                        <div className="taxwise-header">
                            {canExport('taxWiseReport') && <ExportButton onExport={handleExport} disabled={exportLoading} />}
                        </div>
                        <GetTaxwiseReport selectedFiscalYear={selectedFiscalYear} selectedBranch={selectedBranch} />
                    </div>
                </div>
            </div>
        </>);
};

export default Taxwise;