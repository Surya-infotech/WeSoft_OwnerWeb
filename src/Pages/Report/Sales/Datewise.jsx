import ExportButton from '../../Custom/ExportButton';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import GetDatewiseReport from '../../../Components/Report/Sales/GetDatewisereport';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import CheckToken from '../../../utils/CheckToken';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { exportTableData } from '../../../utils/exportTableData';
import "../../../Scss/Report/DateReport/datewisereport.scss";
import AlertMessage from '../../Custom/AlertMessage';
import WarningModal from '../../Custom/WarningModal';
import SearchInput from '../../Custom/SearchInput';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import usePermissions from '../../../Hooks/usePermissions';
import ReportDateFilter from '../../../Components/Report/ReportDateFilter';

const DatewiseReport = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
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
        if (translations.DateWiseReport) document.title = translations.DateWiseReport + " | " + softwareName;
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
            if (branchToSet !== undefined || fiscalYearToSet !== undefined) navigate(location.pathname, { replace: true, state: newState });
        }
    }, [location, navigate, setSelectedBranch, setSelectedFiscalYear]);

    const formatAmount = (amount, item) =>
        formatCurrencyFromDetails(amount, item, reportTableCurrencyOptions);

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            let url = `${adminPanelBackendPath}/Owner/Report/GetDatewiseReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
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
            const currencyDetails = result?.currencyDetails || {};
            const reports = Array.isArray(result?.dateWiseReports)
                ? result.dateWiseReports
                : Object.keys(result?.dateWiseSummary || {}).map((dateKey) => ({
                    date: dateKey,
                    ...(result?.dateWiseSummary[dateKey] || {}),
                }));
            const rows = reports.map((item) => ({ ...currencyDetails, ...item }));

            exportTableData({
                format,
                title: translations.DateWiseReport,
                headers: [
                    translations.date,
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
                rows: rows.map((item) => [
                    item.date || "",
                    item.totalOrders != null ? item.totalOrders : 0,
                    formatAmount(item.totalSubtotalAmount ?? item.totalSubtotal, item),
                    formatAmount(item.totalMembershipDiscount || 0, item),
                    formatAmount(item.totalCouponDiscount || 0, item),
                    formatAmount(item.totalDiscount || 0, item),
                    formatAmount(item.totalTax, item),
                    formatAmount(item.totalAmount, item),
                    formatAmount(item.totalExpense || 0, item),
                    formatAmount(item.netBalance ?? item.totalAmount, item),
                ]),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (<>
        <div className="DatewiseReport-container">
            <div className="Datewisereport-container">
                <h6 className="Datewisereport-headingname">{translations.DateWiseReport}</h6>
                <div className="Datewisereport-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
                    <div className="Datewisereport-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />
                            <ReportDateFilter onDateChange={(df) => setDateFilter(df)} />
                        </div>
                        {canExport('dateWiseReport') && <ExportButton onExport={handleExport} disabled={exportLoading} />}
                    </div>
                    <GetDatewiseReport
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        dateFilter={dateFilter}
                        setDateFilter={setDateFilter}
                    />
                </div>
            </div>
        </div>
    </>);
};

export default DatewiseReport;