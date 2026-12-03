import { useEffect, useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { calculateLowStockDeficits } from '../../../utils/reportAgingUtils';
import { exportTableData } from '../../../utils/exportTableData';
import SearchInput from '../../Custom/SearchInput';
import ExportButton from '../../Custom/ExportButton';
import Dropdown from '../../../Components/Dropdown/Dropdown';
import usePermissions from '../../../Hooks/usePermissions';
import AlertMessage from '../../Custom/AlertMessage';
import WarningModal from '../../Custom/WarningModal';
import GetLowStockReport from '../../../Components/Report/Inventory/GetLowStockReport';
import '../../../Scss/Report/LowStockReport/lowstockreport.scss';

const LowStockReport = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { ownerId, token, logoutUser } = useAuth();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const { canExport } = usePermissions();
    const backendUrl = import.meta.env.VITE_BACKEND_URL;

    const [rawStock, setRawStock] = useState([]);
    const [searchValue, setSearchValue] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [urgencyFilter, setUrgencyFilter] = useState('alerts');
    const [exportLoading, setExportLoading] = useState(false);

    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.lowstockreport) document.title = translations.lowstockreport + " | " + softwareName;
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

    // Categories derived from loaded stock data
    const categoryOptions = useMemo(() => {
        const set = new Set();
        rawStock.forEach(i => {
            const cat = i.category || i.categoryname;
            if (cat) set.add(cat);
        });
        return [
            { value: 'all', label: translations.allcategories },
            ...Array.from(set).sort().map(c => ({ value: c, label: c }))
        ];
    }, [rawStock, translations]);

    const urgencyOptions = useMemo(() => [
        { value: 'alerts', label: translations.allalerts },
        { value: 'out', label: translations.criticaloutofstockfilter },
        { value: 'low', label: translations.warninglowstock },
        { value: 'all', label: translations.allinventoryingredients }
    ], [translations]);

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const url = `${backendUrl}/Owner/Report/GetLowStockReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}?all=true`;
            const res = await fetch(url, {
                headers: { Authorization: `Bearer ${token}`, "x-user": "admin" }
            });
            const data = await res.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            const list = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
            const analyzed = calculateLowStockDeficits(list);

            let items = [...analyzed.allItems];
            if (urgencyFilter === 'alerts') {
                items = items.filter(i => i.isOutOfStock || i.isLowStock);
            } else if (urgencyFilter === 'out') {
                items = items.filter(i => i.isOutOfStock);
            } else if (urgencyFilter === 'low') {
                items = items.filter(i => i.isLowStock);
            }

            if (categoryFilter && categoryFilter !== 'all') {
                items = items.filter(i => (i.category || i.categoryname) === categoryFilter);
            }

            if (searchValue.trim()) {
                const q = searchValue.toLowerCase().trim();
                items = items.filter(i =>
                    (i.ingredientname || i.itemname || '').toLowerCase().includes(q) ||
                    (i.ingredientcode || '').toLowerCase().includes(q) ||
                    (i.suppliername || '').toLowerCase().includes(q)
                );
            }

            exportTableData({
                format,
                title: translations.lowstockreport,
                filename: 'Low_Stock_Report',
                headers: [
                    translations.ingredientname,
                    translations.code,
                    translations.category,
                    translations.currentstock,
                    translations.minalertlevel,
                    translations.unit,
                    translations.deficitreorderqty,
                    translations.unitcost,
                    translations.estreordercost,
                    translations.status,
                    translations.supplier
                ],
                rows: items.map(i => [
                    i.ingredientname || i.itemname,
                    i.ingredientcode || '—',
                    i.category || i.categoryname || '—',
                    i.currentStock,
                    i.minAlert,
                    i.baseunit || i.purchaseunit || i.unit || '—',
                    i.deficitQty,
                    Number(i.unitCost || 0).toFixed(2),
                    Number(i.estReorderCost || 0).toFixed(2),
                    i.urgency,
                    i.suppliername || '—'
                ])
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="LowStockReport-container Payables-container Finance-container Item-container">
            {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
            {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            <div className="lowstockreport-container payables-container finance-container item-container">
                <h6 className="lowstockreport-headingname payables-headingname finance-headingname item-headingname">
                    {translations.lowstockreport}
                </h6>

                <div className="lowstockreport-form-container payables-form-container finance-form-container item-form-container">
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
                                        options={urgencyOptions}
                                        selectedValue={urgencyFilter}
                                        onValueChange={(val) => setUrgencyFilter(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.filterurgency}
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

                        {canExport('lowStockReport') && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>

                    <GetLowStockReport
                        searchValue={searchValue}
                        selectedBranch={selectedBranch}
                        selectedFiscalYear={selectedFiscalYear}
                        categoryFilter={categoryFilter}
                        urgencyFilter={urgencyFilter}
                        onDataLoaded={setRawStock}
                    />
                </div>
            </div>
        </div>
    );
};

export default LowStockReport;