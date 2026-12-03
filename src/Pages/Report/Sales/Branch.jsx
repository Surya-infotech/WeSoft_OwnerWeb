import ExportButton from '../../Custom/ExportButton';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetBranchReport from '../../../Components/Report/Sales/GetBranchreport';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportExportAmountOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { exportTableData } from '../../../utils/exportTableData';
import "../../../Scss/Report/BranchReport/branchreport.scss";
import AlertMessage from '../../Custom/AlertMessage';
import WarningModal from '../../Custom/WarningModal';
import SearchInput from '../../Custom/SearchInput';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import usePermissions from '../../../Hooks/usePermissions';
import ReportDateFilter from '../../../Components/Report/ReportDateFilter';

const BranchReport = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedFiscalYear, setSelectedFiscalYear } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);
    const [dateFilter, setDateFilter] = useState({ fromDate: null, toDate: null });
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.BranchWiseReport) document.title = translations.BranchWiseReport + " | " + softwareName;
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
            let fiscalYearToSet = undefined;
            if (location.state.selectedFiscalYearId) {
                fiscalYearToSet = location.state.selectedFiscalYearId;
                newState.selectedFiscalYearId = undefined;
            }
            if (fiscalYearToSet !== undefined) setSelectedFiscalYear(fiscalYearToSet);
            if (fiscalYearToSet !== undefined) navigate(location.pathname, { replace: true, state: newState });
        }
    }, [location, navigate, setSelectedFiscalYear]);

    const formatAmount = (amount, branch) =>
        formatCurrencyFromDetails(amount, branch, reportExportAmountOptions);

    const handleExport = async (format) => {
        if (!selectedFiscalYear) {
            setWarningMessage(translations.selectfiscalyear);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            let url = `${adminPanelBackendPath}/Owner/Report/GetBranchReport/${ownerId}/${selectedFiscalYear}`;
            const params = new URLSearchParams({ all: "true" });
            if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
            if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
            if (params.toString()) url += `?${params.toString()}`;

            const response = await fetch(url, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) {
                setExportLoading(false);
                return;
            }
            if (!response.ok) {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
                setExportLoading(false);
                return;
            }
            const summary = result?.branchRevenueSummary || {};
            const currencyDetails = result?.currencyDetails || {};
            const rows = Object.keys(summary).map((branchName) => ({
                branchname: branchName,
                ...currencyDetails,
                ...summary[branchName],
            }));

            exportTableData({
                format,
                title: translations.BranchWiseReport,
                headers: [
                    translations.branch,
                    translations.Business,
                    translations.totalorders,
                    translations.orderamount,
                    translations.membershipdiscount ,
                    translations.coupondiscount ,
                    translations.discount,
                    translations.totaltax,
                    translations.totalamount,
                    translations.totalexpense,
                    translations.netbalance,
                ],
                rows: rows.map((branch) => [
                    branch.branchname || "",
                    branch.businessname || "",
                    String(branch.totalOrderCount ?? ""),
                    formatAmount(branch.totalSubtotalAmount, branch),
                    formatAmount(branch.totalMembershipDiscount || 0, branch),
                    formatAmount(branch.totalCouponDiscount || 0, branch),
                    formatAmount(branch.totalDiscount || 0, branch),
                    formatAmount(branch.totalTax, branch),
                    formatAmount(branch.totalAmount, branch),
                    formatAmount(branch.totalExpense || 0, branch),
                    formatAmount(branch.netBalance ?? branch.totalAmount, branch),
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (<>
        <div className="BranchReport-container">
            <div className="Branchreport-container">
                <h6 className="Branchreport-headingname">{translations.BranchWiseReport}</h6>
                <div className="Branchreport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
                    <div className="Branchreport-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />
                            <ReportDateFilter onDateChange={(df) => setDateFilter(df)} />
                        </div>
                        {canExport('branchWiseReport') && <ExportButton onExport={handleExport} disabled={exportLoading} />}
                    </div>
                    <GetBranchReport
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        dateFilter={dateFilter}
                        setDateFilter={setDateFilter}
                    />
                </div>
            </div>
        </div>
    </>);
};

export default BranchReport;