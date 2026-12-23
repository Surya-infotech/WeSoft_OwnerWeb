import { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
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
import AlertMessage from '../../Custom/AlertMessage';
import WarningModal from '../../Custom/WarningModal';
import GetSupplierSpendDetail from '../../../Components/Report/Sales/GetSupplierSpendDetail';
import usePermissions from '../../../Hooks/usePermissions';
import '../../../Scss/Report/SupplierSpendDetail/supplierspenddetail.scss';

const SupplierSpendDetail = () => {
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;
    const navigate = useNavigate();
    const location = useLocation();
    const { id: paramSupplierId } = useParams();
    const [searchParams] = useSearchParams();
    const querySupplierId = searchParams.get('supplierId');
    const rawSupplierId = paramSupplierId || querySupplierId || '';
    const effectiveSupplierId = useMemo(() => {
        try {
            return decodeURIComponent(rawSupplierId);
        } catch {
            return rawSupplierId;
        }
    }, [rawSupplierId]);

    const { translations } = useLanguage();
    const { canExport } = usePermissions();
    const { ownerId, token, logoutUser } = useAuth();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [supplierInfo, setSupplierInfo] = useState(null);
    const [searchValue, setSearchValue] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [exportLoading, setExportLoading] = useState(false);
    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    useEffect(() => {
        const titleName = supplierInfo?.suppliername || translations.purchasehistory;
        document.title = `${titleName} | ${softwareName}`;
    }, [supplierInfo, translations, softwareName]);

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

    const handleSupplierLoaded = useCallback((info) => {
        if (info) {
            setSupplierInfo((prev) => {
                if (prev && String(prev._id) === String(info._id) && prev.suppliername === info.suppliername) {
                    return prev;
                }
                return info;
            });
            if (info._id && paramSupplierId && String(paramSupplierId) !== String(info._id)) {
                window.history.replaceState(null, '', `/Report/SupplierSpendDetail/${info._id}`);
            }
        }
    }, [paramSupplierId]);

    const statusOptions = useMemo(() => [
        { value: 'all', label: translations.allstatuses },
        { value: 'Paid', label: translations.paid },
        { value: 'Pending', label: translations.pending },
        { value: 'Partial', label: translations.partial }
    ], [translations]);

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear || !effectiveSupplierId) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            setShowWarning(true);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setExportLoading(true);
            const params = new URLSearchParams({ all: 'true' });
            const url = `${adminPanelBackendPath}/Owner/Report/GetSupplierSpendDetailReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}/${encodeURIComponent(effectiveSupplierId)}?${params.toString()}`;
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'x-user': 'admin'
                }
            });

            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;

            if (!response.ok) {
                setWarningMessage(result.message || translations.servererror);
                setShowWarning(true);
                return;
            }

            const curDetails = result.currencyDetails || {};
            let list = Array.isArray(result.purchases) ? result.purchases : [];

            if (statusFilter && statusFilter !== 'all') {
                list = list.filter(p => (p.paymentstatus || 'Pending').toLowerCase() === statusFilter.toLowerCase());
            }
            if (searchValue && searchValue.trim()) {
                const q = searchValue.toLowerCase().trim();
                list = list.filter(p =>
                    String(p.invoicenumber || '').toLowerCase().includes(q) ||
                    String(p.paymentstatus || '').toLowerCase().includes(q) ||
                    String(p.totalamount || '').includes(q)
                );
            }

            const title = `${result.supplierInfo?.suppliername || 'Supplier'}_Purchase_Details`;

            exportTableData({
                format,
                title,
                headers: [
                    translations.invoiceno,
                    translations.purchasedate,
                    translations.items,
                    translations.totalamount,
                    translations.paidamount,
                    translations.balancedue,
                    translations.status
                ],
                rows: list.map(p => {
                    const total = Number(p.totalamount) || 0;
                    const paid = Number(p.paidamount) || (p.paymentstatus === 'Paid' ? total : 0);
                    const due = Math.max(0, total - paid);
                    return [
                        p.invoicenumber || '—',
                        p.purchasedate || '—',
                        p.items ? p.items.length : 0,
                        formatCurrencyFromDetails(total, p || curDetails, reportTableCurrencyOptions),
                        formatCurrencyFromDetails(paid, p || curDetails, reportTableCurrencyOptions),
                        formatCurrencyFromDetails(due, p || curDetails, reportTableCurrencyOptions),
                        p.paymentstatus || 'Pending'
                    ];
                })
            });
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="Purchase-container SupplierSpendDetail-container Payables-container Finance-container">
            {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage('')} />}
            {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage('')} />}
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

            <div className="purchase-container payables-container">
                {/* Header Top with Back Button */}
                <div className="purchase-header-top">
                    <h6 className="purchase-headingname">
                        {supplierInfo?.suppliername || translations.purchasehistory}
                    </h6>
                    <button
                        type="button"
                        className="purchase-back"
                        onClick={() => navigate('/Report/SupplierSpendReport')}
                    >
                        <ArrowBackIcon className="purchase-back-icon" aria-hidden />
                        {translations.back}
                    </button>
                </div>

                <div className="purchase-form-container payables-form-container">
                    {/* Top Action Header */}
                    <div className="payables-header finance-header item-header no-print">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />

                            <div className="report-filter-bar no-print">
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={statusOptions}
                                        selectedValue={statusFilter}
                                        onValueChange={(val) => setStatusFilter(val)}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allstatuses}
                                        showSearch={false}
                                    />
                                </div>
                            </div>
                        </div>

                        {canExport('supplierSpendReport') && (
                            <ExportButton onExport={handleExport} disabled={exportLoading} />
                        )}
                    </div>

                    <GetSupplierSpendDetail
                        supplierId={effectiveSupplierId}
                        selectedFiscalYear={selectedFiscalYear}
                        selectedBranch={selectedBranch}
                        searchValue={searchValue}
                        statusFilter={statusFilter}
                        onSupplierLoaded={handleSupplierLoaded}
                    />
                </div>
            </div>
        </div>
    );
};

export default SupplierSpendDetail;