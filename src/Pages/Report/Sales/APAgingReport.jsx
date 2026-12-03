import { useEffect, useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GetAPAgingreport from '../../../Components/Report/Sales/GetAPAgingreport';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import { useLanguage } from '../../../Context/useLanguage';
import usePermissions from '../../../Hooks/usePermissions';
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../Custom/AlertMessage';
import ExportButton from '../../Custom/ExportButton';
import SearchInput from '../../Custom/SearchInput';
import WarningModal from '../../Custom/WarningModal';
import Dropdown from '../../../Components/Dropdown/Dropdown';
import CheckToken from '../../../utils/CheckToken';
import { exportTableData } from '../../../utils/exportTableData';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import '../../../Scss/Report/APAgingReport/apagingreport.scss';

const APAgingReport = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [supplierFilter, setSupplierFilter] = useState('all');
    const [riskFilter, setRiskFilter] = useState('all');
    const [suppliers, setSuppliers] = useState([]);
    const [exportLoading, setExportLoading] = useState(false);
    const { logoutUser, ownerId } = useAuth();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.apagingreport) document.title = translations.apagingreport + " | " + softwareName;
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

    const supplierOptions = useMemo(
        () => [
            { value: 'all', label: translations.allsuppliers },
            ...suppliers.map((s) => ({
                value: String(s.supplierid || s._id),
                label: s.suppliername,
            })),
        ],
        [suppliers, translations]
    );

    const riskOptions = useMemo(
        () => [
            { value: 'all', label: translations.allagingperiods },
            { value: 'current', label: translations.currentaging },
            { value: 'overdue', label: translations.overdue30aging },
            { value: 'critical', label: translations.overdue90aging },
        ],
        [translations]
    );

    const formatAmount = (amount, currencyDetails) =>
        formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);

    const handleExport = async (format) => {
        if (!selectedFiscalYear || !selectedBranch) {
            setWarningMessage(translations.branchselect);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setExportLoading(true);
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Report/GetAPAgingReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?all=true`,
                {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                }
            );

            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (response.ok) {
                const currencyDetails = result?.currencyDetails || {};
                let data = result?.suppliersList || [];

                if (supplierFilter && supplierFilter !== 'all') {
                    data = data.filter(
                        (s) => String(s.supplierid) === String(supplierFilter) || String(s._id) === String(supplierFilter)
                    );
                }

                if (riskFilter === 'current') {
                    data = data.filter((s) => s.current > 0 && s.overdue30 === 0 && s.overdue60 === 0 && s.overdue90 === 0);
                } else if (riskFilter === 'overdue') {
                    data = data.filter((s) => s.overdue30 + s.overdue60 + s.overdue90 > 0);
                } else if (riskFilter === 'critical') {
                    data = data.filter((s) => s.overdue90 > 0);
                }

                if (searchValue && searchValue.trim()) {
                    const q = searchValue.toLowerCase().trim();
                    data = data.filter((s) => (s.suppliername || '').toLowerCase().includes(q));
                }

                if (data.length === 0) {
                    setWarningMessage(translations.norecordsfound);
                    setShowWarning(true);
                    return;
                }

                exportTableData({
                    format,
                    title: translations.apagingreport,
                    headers: [
                        translations.supplier,
                        translations.invoices,
                        translations.currentaging,
                        translations.overdue30aging,
                        translations.overdue60aging,
                        translations.overdue90aging,
                        translations.totaldue,
                    ],
                    rows: data.map((s) => [
                        s.suppliername,
                        s.invoiceCount,
                        formatAmount(s.current, currencyDetails),
                        formatAmount(s.overdue30, currencyDetails),
                        formatAmount(s.overdue60, currencyDetails),
                        formatAmount(s.overdue90, currencyDetails),
                        formatAmount(s.totalDue, currencyDetails),
                    ]),
                });
            } else {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Server error': translations.servererror,
                };
                setWarningMessage(errorMessages[result.message] || result.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="APAgingReport-container Payables-container Finance-container Item-container">
            <div className="apagingreport-container payables-container finance-container item-container">
                <h6 className="apagingreport-headingname payables-headingname finance-headingname item-headingname">
                    {translations.apagingreport}
                </h6>

                <div className="apagingreport-form-container payables-form-container finance-form-container item-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

                    {/* Top Action Header */}
                    <div className="payables-header finance-header item-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />

                            <div className="report-filter-bar">
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={supplierOptions}
                                        selectedValue={supplierFilter}
                                        onValueChange={(val) => setSupplierFilter(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allsuppliers}
                                        showSearch={supplierOptions.length > 5}
                                    />
                                </div>

                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={riskOptions}
                                        selectedValue={riskFilter}
                                        onValueChange={(val) => setRiskFilter(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allagingperiods}
                                        showSearch={false}
                                    />
                                </div>
                            </div>
                        </div>

                        {canExport('apAgingReport') && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>

                    <GetAPAgingreport
                        searchValue={searchValue}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        supplierFilter={supplierFilter}
                        riskFilter={riskFilter}
                        onSuppliersLoaded={setSuppliers}
                    />
                </div>
            </div>
        </div>
    );
};

export default APAgingReport;