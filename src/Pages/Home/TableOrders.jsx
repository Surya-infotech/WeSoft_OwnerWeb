import { useEffect, useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import RefreshIcon from '@mui/icons-material/Refresh';
import Tooltip from '@mui/material/Tooltip';
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import { useLanguage } from '../../Context/useLanguage';
import { useBluetoothPrinter } from '../../Hooks/useBluetoothPrinter';
import usePermissions from '../../Hooks/usePermissions';
import BluetoothPrinterBar from '../../Components/Common/BluetoothPrinterBar';
import SearchInput from '../Custom/SearchInput';
import Dropdown from '../../Components/Dropdown/Dropdown';
import AlertMessage from '../Custom/AlertMessage';
import WarningModal from '../Custom/WarningModal';
import TableOrdersList from '../../Components/Home/TableOrders/TableOrdersList';
import '../../Scss/Home/TableOrders/tableorders.scss';

const TableOrders = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { translations } = useLanguage();
    const { canView, loading: permsLoading } = usePermissions();
    const {
        selectedBranch,
        setSelectedBranch,
        branches,
    } = useBranchFiscal();

    const activeBranch = (branches || []).find(b => String(b.branchid) === String(selectedBranch) || String(b._id) === String(selectedBranch));
    const btPrinter = useBluetoothPrinter(activeBranch?.branchname || "SavoryOps");

    const [alertMessage, setAlertMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    const [searchValue, setSearchValue] = useState('');
    const [selectedStatus, setSelectedStatus] = useState('all');
    const [selectedArea, setSelectedArea] = useState('all');
    const [areas, setAreas] = useState([]);
    const [refreshKey, setRefreshKey] = useState(0);

    const areaOptions = useMemo(() => {
        const list = [
            { label: translations.allareas, value: "all" },
        ];
        (areas || []).forEach(a => {
            const name = typeof a === 'object' ? a.areaname : a;
            if (name && !list.some(it => it.value === name)) {
                list.push({
                    label: name,
                    value: name,
                });
            }
        });
        return list;
    }, [areas, translations]);

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (!permsLoading && !canView('tableOrders')) {
            navigate('/Home/Dashboard');
        }
    }, [canView, permsLoading, navigate]);

    useEffect(() => {
        if (translations.tableorders) document.title = translations.tableorders + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        if (location.state?.message) {
            setAlertMessage(location.state.message);
            navigate(location.pathname, { replace: true, state: { ...location.state, message: undefined } });
        }
        if (location.state?.warning) {
            setWarningMessage(location.state.warning);
            navigate(location.pathname, { replace: true, state: { ...location.state, warning: undefined } });
        }
        if (location.state?.selectedBranchId && setSelectedBranch) {
            setSelectedBranch(location.state.selectedBranchId);
        }
    }, [location.state, navigate, setSelectedBranch]);

    useEffect(() => {
        setSelectedArea('all');
    }, [selectedBranch]);

    const handleRefresh = () => {
        setRefreshKey(prev => prev + 1);
        setAlertMessage(translations.datarefreshed);
    };

    if (!permsLoading && !canView('tableOrders')) {
        return null;
    }

    return (
        <div className="TableOrders-container">
            <div className="tableorders-container">
                <h6 className="tableorders-headingname">
                    {translations.tableorders}
                </h6>

                <div className="tableorders-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}

                    {/* Bluetooth Printer Bar */}
                    <div className="tableorders-printer-bar-wrapper">
                        <BluetoothPrinterBar
                            printerSession={btPrinter.printerSession}
                            savedPrinterName={btPrinter.savedPrinterName}
                            printerName={btPrinter.printerName}
                            isConnecting={btPrinter.isConnecting}
                            printerMessage={btPrinter.printerMessage}
                            onConnect={btPrinter.handleConnectPrinter}
                            onDisconnect={btPrinter.handleDisconnectPrinter}
                            onTestPrint={btPrinter.handleTestPrint}
                            branchTitle={activeBranch?.branchname || "SavoryOps"}
                        />
                    </div>

                    {/* Top Filters & Controls Header */}
                    <div className="tableorders-header">
                        <div className="search-filter-wrapper">
                            <SearchInput
                                placeholder={translations.searchPlaceholder}
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                            />

                            <div className="report-filter-bar">
                                <div className="filter-dropdown-wrapper">
                                    <Dropdown
                                        options={areaOptions}
                                        selectedValue={selectedArea}
                                        onValueChange={(val) => setSelectedArea(val || "all")}
                                        labelKey="label"
                                        valueKey="value"
                                        placeholder={translations.allareas}
                                        showSearch={areaOptions.length > 5}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="header-actions-wrapper">
                            {/* Status Filter Toggle */}
                            <div className="view-toggle-group">
                                <button
                                    type="button"
                                    className={`toggle-btn ${selectedStatus === 'all' ? 'active' : ''}`}
                                    onClick={() => setSelectedStatus('all')}
                                >
                                    {translations.all}
                                </button>
                                <button
                                    type="button"
                                    className={`toggle-btn ${selectedStatus === 'occupied' ? 'active' : ''}`}
                                    onClick={() => setSelectedStatus('occupied')}
                                >
                                    {translations.occupied}
                                </button>
                                <button
                                    type="button"
                                    className={`toggle-btn ${selectedStatus === 'available' ? 'active' : ''}`}
                                    onClick={() => setSelectedStatus('available')}
                                >
                                    {translations.available}
                                </button>
                            </div>

                            {/* Refresh Button */}
                            <Tooltip title={translations.refreshdata} arrow>
                                <button
                                    type="button"
                                    className="refresh-btn"
                                    onClick={handleRefresh}
                                    aria-label={translations.refreshdata}
                                >
                                    <RefreshIcon fontSize="small" />
                                </button>
                            </Tooltip>
                        </div>
                    </div>

                    {/* Table Orders List Component */}
                    <TableOrdersList
                        key={refreshKey}
                        searchValue={searchValue}
                        selectedBranch={selectedBranch}
                        selectedArea={selectedArea}
                        selectedStatus={selectedStatus}
                        btPrinter={btPrinter}
                        activeBranch={activeBranch}
                        onAreasLoaded={setAreas}
                    />
                </div>
            </div>
        </div>
    );
};

export default TableOrders;
