import ExportButton from '../Custom/ExportButton';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "react-router-dom";
import AllOrder from '../../Components/Home/Order/AllOrder';
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from '../../Middleware/Auth';
import CheckToken from '../../utils/CheckToken';
import HandleUnauthorized from '../../utils/HandleUnauthorized';
import { exportTableData } from '../../utils/exportTableData';
import formatCurrency from '../../utils/FormatCurrency';
import { resolveDiscountBreakdown } from '../../utils/orderDiscountBreakdown';
import AlertMessage from '../../Pages/Custom/AlertMessage';
import WarningModal from '../../Pages/Custom/WarningModal';
import SearchInput from '../Custom/SearchInput';
import "../../Scss/Home/Order/order.scss";
import { useBranchFiscal } from '../../Context/BranchFiscalContext';
import usePermissions from '../../Hooks/usePermissions';

const Order = () => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const location = useLocation();
    const { selectedBranch, selectedFiscalYear, setSelectedBranch, setSelectedFiscalYear } = useBranchFiscal();
    const [alertMessage, setAlertMessage] = useState("");
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [searchValue, setSearchValue] = useState("");
    const [exportLoading, setExportLoading] = useState(false);
    const { logoutUser, ownerId } = useAuth();
    const { canExport } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);
    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Order) document.title = translations.Order + " | " + softwareName;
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

    const statusTranslations = {
        Pending: translations.pending,
        Preparing: translations.preparing,
        "Driver Assigned": translations.driverassigned,
        "On the Way": translations.ontheway,
        "Delivered": translations.delivered,
        Completed: translations.completed,
        Cancelled: translations.cancelled,
        Paid: translations.paid,
        UnPaid: translations.unpaid,
        Refunded: translations.refunded,
        Void: translations.void,
    };
    const orderTypeTranslations = {
        Delivery: translations.delivery,
        Pickup: translations.pickup,
        Takeaway: translations.takeaway,
        'Dine-in': translations.dinein,
        'Quick Order': translations.quickorder,
    };

    const handleExport = async (format) => {
        if (!selectedBranch || !selectedFiscalYear) {
            setWarningMessage(translations.pleaseSelectBranchAndFiscalYear);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;
        setExportLoading(true);
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/GetAllOrderStatusDetails/${ownerId}/${selectedFiscalYear}/${selectedBranch}?all=true`, {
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
            const orders = Array.isArray(result?.orders) ? result.orders : [];

            exportTableData({
                format,
                title: translations.Order,
                headers: [
                    translations.orderno,
                    translations.orderdate,
                    translations.customername,
                    translations.employeename,
                    translations.discount,
                    translations.totalprice,
                    translations.ordertype,
                    translations.orderstatus,
                    translations.paymentstatus,
                ],
                rows: orders.map((order) => {
                    const fmtMoney = (amt) => formatCurrency(
                        amt,
                        order.decimal ?? 2,
                        order.thousandseparator ?? ',',
                        order.decimalseparator ?? '.',
                        order.currencysymbol ?? order.currencySymbol ?? '',
                        order.currencyposition ?? order.currencyPosition
                    );
                    const totalDisc = resolveDiscountBreakdown(order).totalDiscount;
                    return [
                        order.orderno != null ? `#${order.orderno}` : "",
                        order.orderDateFormatted || "",
                        order.customername || "",
                        order.employeename || "-",
                        totalDisc > 0 ? `- ${fmtMoney(totalDisc)}` : fmtMoney(0),
                        fmtMoney(order.totalprice),
                        orderTypeTranslations[order.ordertype] || order.ordertype || "-",
                        statusTranslations[order.orderstatus] || order.orderstatus || "-",
                        statusTranslations[order.paymentstatus] || order.paymentstatus || "-",
                    ];
                }),
            });
        } catch {
            setWarningMessage(translations.servererror);
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <div className="Order-container">
            <div className="order-container">
                <h6 className="order-headingname">{translations.Order}</h6>
                <div className="order-form-container">
                    {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
                    {warningMessage && <WarningModal message={warningMessage} onClose={() => setWarningMessage("")} />}
                    {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
                    <div className="order-header">
                        <SearchInput
                            placeholder={translations.searchPlaceholder}
                            value={searchValue}
                            onChange={(e) => setSearchValue(e.target.value)}
                        />
                        {canExport('order') && <ExportButton onExport={handleExport} disabled={exportLoading} />}
                    </div>
                    <AllOrder searchValue={searchValue} selectedFiscalYear={selectedFiscalYear} selectedBranch={selectedBranch} />
                </div>
            </div>
        </div>
    );
};

export default Order;