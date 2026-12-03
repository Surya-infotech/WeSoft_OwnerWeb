import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import Tooltip from '@mui/material/Tooltip';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import '../../../Scss/Home/Order/allorder.scss';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import formatCurrency from '../../../utils/FormatCurrency';
import useDebounce from '../../../Hooks/useDebounce';

const AllOrder = ({searchValue = "", selectedFiscalYear, selectedBranch}) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [orders, setOrders] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState("orderno");
    const [sortDirection, setSortDirection] = useState("desc");
    const [loading, setLoading] = useState(true);

    const debouncedSearch = useDebounce(searchValue, 350);

    // Reset pagination to page 1 whenever search, branch, fiscal year, or page size changes
    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, selectedFiscalYear, selectedBranch, pageSize]);

    const fetchOrders = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        if (!selectedFiscalYear || !selectedBranch) {
            setOrders([]);
            setTotalRecords(0);
            setTotalPages(1);
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            const queryParams = new URLSearchParams();
            queryParams.set("page", currentPage);
            queryParams.set("limit", pageSize);
            if (sortColumn) queryParams.set("sortBy", sortColumn);
            if (sortDirection) queryParams.set("order", sortDirection);
            if (debouncedSearch?.trim()) queryParams.set("search", debouncedSearch.trim());

            const response = await fetch(`${adminPanelBackendPath}/Owner/Home/GetAllOrderStatusDetails/${ownerId}/${selectedFiscalYear}/${selectedBranch}?${queryParams.toString()}`, {
                method: 'GET',
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });

            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                if (result && typeof result.totalRecords === "number") {
                    setOrders(Array.isArray(result.orders) ? result.orders : []);
                    setTotalRecords(result.totalRecords);
                    setTotalPages(result.totalPages || 1);
                } else if (Array.isArray(result.orders)) {
                    setOrders(result.orders);
                    setTotalRecords(result.orders.length);
                    setTotalPages(Math.ceil(result.orders.length / pageSize) || 1);
                } else {
                    setOrders([]);
                    setTotalRecords(0);
                    setTotalPages(1);
                }
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || result.message);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [navigate, selectedFiscalYear, selectedBranch, ownerId, token, logoutUser, adminPanelBackendPath, translations, currentPage, pageSize, sortColumn, sortDirection, debouncedSearch]);

    useEffect(() => {
        fetchOrders();
    }, [fetchOrders]);

    const sortOrders = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const statusTranslations = {
        'Pending': translations.pending,
        'Preparing': translations.preparing,
        'Driver Assigned': translations.driverassigned,
        'On the Way': translations.ontheway,
        'Delivered': translations.delivered,
        'Completed': translations.completed,
        'Cancelled': translations.cancelled,
        'Paid': translations.paid,
        'UnPaid': translations.unpaid,
        'Refunded': translations.refunded,
        'Void': translations.void
    };

    const orderTypeTranslations = {
        'Delivery': translations.delivery,
        'Pickup': translations.pickup,
        'Takeaway': translations.takeaway,
        'Dine-in': translations.dinein,
        'Quick Order': translations.quickorder,
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const visibleOrders = orders;
    const handleOrderClick = (id) => navigate(`/Home/OrderDetail/${id}`);

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={8} rows={8} />
            ) : (
                <table className="ordertable">
                    <thead>
                        <tr>
                            <th onClick={() => sortOrders('orderno')}>{translations.orderno} {renderSortIcon('orderno')}</th>
                            <th onClick={() => sortOrders('orderDateFormatted')}>{translations.orderdate} {renderSortIcon('orderDateFormatted')}</th>
                            <th onClick={() => sortOrders('customername')}>{translations.Customer} {renderSortIcon('customername')}</th>
                            <th onClick={() => sortOrders('employeename')}>{translations.Employee} {renderSortIcon('employeename')}</th>
                            <th onClick={() => sortOrders('totalprice')}>{translations.totalprice} {renderSortIcon('totalprice')}</th>
                            <th onClick={() => sortOrders('ordertype')}>{translations.ordertype} {renderSortIcon('ordertype')}</th>
                            <th onClick={() => sortOrders('orderstatus')}>{translations.orderstatus} {renderSortIcon('orderstatus')}</th>
                            <th onClick={() => sortOrders('paymentstatus')}>{translations.paymentstatus} {renderSortIcon('paymentstatus')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleOrders.length > 0 ? (
                            visibleOrders.map((order, index) => (
                                <tr key={index}>
                                    <td onClick={() => handleOrderClick(order._id)} className="tdclick">
                                        <Tooltip title={translations.vieworderdetails} arrow>
                                            <span>#{order.orderno}</span>
                                        </Tooltip>
                                    </td>
                                    <td>{order.orderDateFormatted}</td>
                                    <td>{order.customername  || '-'}</td>
                                    <td>{order.employeename ? order.employeename : '-'}</td>
                                    <td>
                                        {(() => {
                                            const memObj = order.membership || null;
                                            const explicitMem = Number(order.membershipDiscountAmount || 0) || 0;
                                            const memDisc = explicitMem > 0
                                                ? explicitMem
                                                : ((Number(memObj?.discountamount || 0) + Number(memObj?.allowanceSavings || 0)) || 0);
                                            const cpDisc = Number(order.discountAmount ?? order.coupon?.discountamount ?? 0) || 0;
                                            const fmtMoney = (amt) => formatCurrency(
                                                amt,
                                                order.decimal ?? 2,
                                                order.thousandseparator ?? ',',
                                                order.decimalseparator ?? '.',
                                                order.currencysymbol ?? order.currencySymbol ?? '',
                                                order.currencyposition ?? order.currencyPosition
                                            );
                                            const hasBreakdown = memDisc > 0 || cpDisc > 0;
                                            const breakdownTooltip = hasBreakdown
                                                ? [
                                                    `${translations.subtotal}: ${fmtMoney(order.subtotalprice || 0)}`,
                                                    memDisc > 0 ? `${translations.membershipdiscount }${memObj?.memberCode ? ` (${memObj.memberCode})` : ""}: - ${fmtMoney(memDisc)}` : null,
                                                    cpDisc > 0 ? `${translations.discount}: - ${fmtMoney(cpDisc)}` : null,
                                                    `${translations.totalprice}: ${fmtMoney(order.totalprice)}`,
                                                  ].filter(Boolean).join(" | ")
                                                : "";
                                            return (
                                                <Tooltip title={breakdownTooltip} arrow disableHoverListener={!hasBreakdown}>
                                                    <div>
                                                        <div>{fmtMoney(order.totalprice)}</div>
                                                        {memDisc > 0 && (
                                                            <div style={{ fontSize: '0.7rem', color: '#0d9488', fontWeight: 600 }}>
                                                                {memObj?.badgeText || "VIP"} · -{fmtMoney(memDisc)}
                                                            </div>
                                                        )}
                                                        {cpDisc > 0 && (
                                                            <div style={{ fontSize: '0.68rem', color: '#059669' }}>
                                                                {order.coupon?.couponcode || translations.coupon} · -{fmtMoney(cpDisc)}
                                                            </div>
                                                        )}
                                                    </div>
                                                </Tooltip>
                                            );
                                        })()}
                                    </td>
                                    <td>
                                        {order.ordertype ? (
                                            <span className={`status ${order.ordertype.replace(/\s+/g, '-').toLowerCase()}`}>
                                                {orderTypeTranslations[order.ordertype]}
                                            </span>
                                        ) : '-'}
                                    </td>
                                    <td>
                                        <span className={`status ${order.orderstatus.replace(/\s+/g, '-').toLowerCase()}`}>
                                            {statusTranslations[order.orderstatus] || order.orderstatus}
                                        </span>
                                    </td>
                                    <td>
                                        {(() => {
                                            const pStatus = order.orderstatus === "Cancelled"
                                                ? (order.paymentstatus === "Refunded" || order.paymentstatus === "Paid" ? "Refunded" : (order.paymentstatus === "Void" ? "Void" : (order.paymentstatus || "Void")))
                                                : order.paymentstatus;
                                            return (
                                                <span className={`status ${pStatus ? pStatus.replace(/\s+/g, '-').toLowerCase() : ''}`}>
                                                    {statusTranslations[pStatus] || pStatus}
                                                </span>
                                            );
                                        })()}
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="8">{translations.noordersfound}</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            )}
        </div>
        <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={(page) => setCurrentPage(page)}
            pageSizeOptions={[10, 15, 20, 50]}
            selectedPageSize={pageSize}
            onPageSizeChange={(size) => setPageSize(size)}
            totalRecords={totalRecords}
        />
    </>);
};

export default AllOrder;