import { useEffect, useState, useMemo, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { exportTableData } from '../../../utils/exportTableData';
import { formatCurrencyFromDetails, reportTableCurrencyOptions } from '../../../utils/FormatCurrency';
import SearchInput from '../../Custom/SearchInput';
import ExportButton from '../../Custom/ExportButton';
import Dropdown from '../../../Components/Dropdown/Dropdown';
import usePermissions from '../../../Hooks/usePermissions';
import AlertMessage from '../../Custom/AlertMessage';
import WarningModal from '../../Custom/WarningModal';
import GetFoodCostVarianceReport from '../../../Components/Report/Menu/GetFoodCostVarianceReport';
import '../../../Scss/Report/FoodCostVarianceReport/foodcostvariancereport.scss';

const FoodCostVarianceReport = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { ownerId, logoutUser } = useAuth();
    const { selectedBranch, setSelectedBranch } = useBranchFiscal();
    const { canExport } = usePermissions();
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [searchValue, setSearchValue] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [healthFilter, setHealthFilter] = useState('all');
    const [categories, setCategories] = useState([]);
    const [exportLoading, setExportLoading] = useState(false);

    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.foodcostreport) document.title = translations.foodcostreport + " | " + softwareName;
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

            if (location.state.selectedBranchId) {
                branchToSet = location.state.selectedBranchId;
                newState.selectedBranchId = undefined;
            }

            if (branchToSet !== undefined) setSelectedBranch(branchToSet);
            if (branchToSet !== undefined) {
                navigate(location.pathname, { replace: true, state: newState });
            }
        }
    }, [location, navigate, setSelectedBranch]);

    const formatAmount = (amount, currencyDetails) =>
        formatCurrencyFromDetails(amount, currencyDetails, reportTableCurrencyOptions);

    const handleCategoriesLoaded = useCallback((catList) => {
        setCategories(catList);
    }, []);

    const categoryOptions = useMemo(() => [
        { value: 'all', label: translations.allcategories },
        ...categories.map(c => ({ value: c, label: c }))
    ], [categories, translations]);

    const healthOptions = useMemo(() => [
        { value: 'all', label: translations.allhealthstatuses },
        { value: 'Profitable', label: translations.profitablefoodcost },
        { value: 'Moderate', label: translations.moderatefoodcost },
        { value: 'High Cost', label: translations.highcostfoodcost },
        { value: 'Critical', label: translations.criticalfoodcost },
        { value: 'No Recipe', label: translations.missingrecipebom }
    ], [translations]);

    const handleExport = async (format) => {
        if (!selectedBranch) {
            setWarningMessage(translations.branchselect);
            setShowWarning(true);
            return;
        }

        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);

        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Report/GetFoodCostVarianceReport/${ownerId}/${selectedBranch}`,
                {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin'
                    }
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
            let summary = result?.foodCostSummary || [];

            if (healthFilter && healthFilter !== 'all') {
                summary = summary.filter(i => i.health === healthFilter);
            }
            if (categoryFilter && categoryFilter !== 'all') {
                summary = summary.filter(i => i.category === categoryFilter);
            }
            if (searchValue && searchValue.trim()) {
                const q = searchValue.toLowerCase().trim();
                summary = summary.filter(i =>
                    (i.itemName || '').toLowerCase().includes(q) ||
                    (i.category || '').toLowerCase().includes(q)
                );
            }

            if (summary.length === 0) {
                setWarningMessage(translations.norecordfound);
                setShowWarning(true);
                return;
            }

            exportTableData({
                format,
                title: translations.foodcostreport,
                filename: 'Food_Cost_Report',
                headers: [
                    translations.menuitem,
                    translations.category,
                    translations.sellingprice,
                    `${translations.recipecost} (${translations.recipebom})`,
                    translations.foodcostpercent,
                    translations.grossmargin,
                    `${translations.grossmargin} %`,
                    translations.status
                ],
                rows: summary.map(i => [
                    i.itemName,
                    i.category,
                    formatAmount(i.price, currencyDetails),
                    formatAmount(i.recipeCost, currencyDetails),
                    `${Number(i.foodCostPercent).toFixed(1)}%`,
                    formatAmount(i.grossMarginAmount, currencyDetails),
                    `${Number(i.grossMarginPercent).toFixed(1)}%`,
                    i.health
                ])
            });
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="FoodCostReport-container Payables-container Finance-container Item-container">
            {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
            {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            <div className="foodcostreport-container payables-container finance-container item-container">
                <h6 className="foodcostreport-headingname payables-headingname finance-headingname item-headingname">
                    {translations.foodcostreport}
                </h6>

                <div className="foodcostreport-form-container payables-form-container finance-form-container item-form-container">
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
                                        options={healthOptions}
                                        selectedValue={healthFilter}
                                        onValueChange={(val) => setHealthFilter(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allmarginstatuses}
                                        showSearch={false}
                                    />
                                </div>

                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={categoryOptions}
                                        selectedValue={categoryFilter}
                                        onValueChange={(val) => setCategoryFilter(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allcategories}
                                        showSearch={categoryOptions.length > 5}
                                    />
                                </div>
                            </div>
                        </div>

                        {canExport('foodCostVarianceReport') && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>

                    <GetFoodCostVarianceReport
                        searchValue={searchValue}
                        selectedBranch={selectedBranch}
                        categoryFilter={categoryFilter}
                        healthFilter={healthFilter}
                        onCategoriesLoaded={handleCategoriesLoaded}
                    />
                </div>
            </div>
        </div>
    );
};

export default FoodCostVarianceReport;