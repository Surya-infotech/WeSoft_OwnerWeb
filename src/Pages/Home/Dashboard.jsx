import {
    AccountBalanceWallet,
    AttachMoney,
    CreditCard,
    EventSeat,
    Paid,
    Person,
    PointOfSale,
    ReceiptLong,
    RoomService,
    ShoppingBag,
    SoupKitchen,
    Speed,
    TableBar,
    TrendingDown,
    TrendingUp,
    WarningAmber,
    Whatshot
} from "@mui/icons-material";
import { Card, CardContent, Tooltip as MuiTooltip, Typography } from "@mui/material";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CloseIcon from "@mui/icons-material/Close";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import Dropdown from "../../Components/Dropdown/Dropdown";
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Label,
    Legend,
    Pie,
    PieChart,
    ResponsiveContainer,
    Sector,
    Tooltip,
    XAxis,
    YAxis
} from "recharts";
import RatingDetailsCard from "../../Components/Home/Dashboard/RatingDetailsCard";
import { useBranchFiscal } from "../../Context/BranchFiscalContext";
import { useLanguage } from '../../Context/useLanguage';
import { useAuth } from "../../Middleware/Auth";
import "../../Scss/Home/Dashboard/dashboard.scss";
import CheckToken from "../../utils/CheckToken";
import { formatCurrencyFromDetails } from "../../utils/FormatCurrency";
import HandleUnauthorized from "../../utils/HandleUnauthorized";
import AlertMessage from "../Custom/AlertMessage";
import WarningModal from "../Custom/WarningModal";

const Dashboard = () => {
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { translations, isRtl } = useLanguage();
    const { selectedBranch, selectedFiscalYear } = useBranchFiscal();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenName = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenName);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [hourlyChartData, setHourlyChartData] = useState([]);
    const [, setHourlyLoading] = useState(false);
    const [financeChartData, setFinanceChartData] = useState([]);
    const [financeSummary, setFinanceSummary] = useState({ totalIncome: 0, totalExpense: 0, netBalance: 0 });
    const [, setFinanceLoading] = useState(false);
    const [dateRangeFilter, setDateRangeFilter] = useState("all");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    const dateRangeOptions = useMemo(() => [
        { label: translations.alltime, value: "all" },
        { label: translations.today, value: "today" },
        { label: translations.last7days, value: "week" },
        { label: translations.last30days, value: "month" },
        { label: translations.custom, value: "custom" }
    ], [translations]);

    // Toggle states
    const [breakdownTab, setBreakdownTab] = useState("ordertypes"); // "ordertypes" | "payments"
    const [pieHoverIndex, setPieHoverIndex] = useState(undefined);
    const [paymentHoverIndex, setPaymentHoverIndex] = useState(undefined);

    const [dashboardData, setDashboardData] = useState({
        branchCount: 0,
        orderCount: 0,
        totalTaxSum: 0,
        totalPriceSum: 0,
        totalSubtotalSum: 0,
        employeeCount: 0,
        seatedTableReservationCount: 0,
        monthlySummary: [],
        notCompletedOrders: [],
        reviewSummary: { totalReviews: 0, fiveStar: 0, fourStar: 0, threeStar: 0, twoStar: 0, oneStar: 0 },
        topSellingItems: [],
        leastSellingItems: [],
        topSellingTables: [],
        orderTypeCounts: [],
        kpiDifferences: {
            taxDifference: 0,
            subtotalDifference: 0,
            revenueDifference: 0,
            orderCountDifference: 0
        },
        avgOrderValue: 0,
        todaySales: 0,
        yesterdaySales: 0,
        tableOccupancy: { totalTables: 0, occupiedTables: 0, occupancyRate: 0 },
        kitchenLoad: { activeKotsCount: 0, avgPrepMinutes: 15 },
        paymentModeBreakdown: [],
        unsettledBills: { totalAmount: 0, count: 0 },
        lowStockIngredients: [],
        dailyWastageCost: 0
    });

    const [currencyDetails, setCurrencyDetails] = useState({});

    const softwareName = import.meta.env.VITE_SOFTWARE_NAME;

    useEffect(() => {
        if (translations.Dashboard) document.title = translations.Dashboard + " | " + softwareName;
    }, [translations, softwareName]);

    useEffect(() => {
        const successMessage = localStorage.getItem('loginSuccessMessage');
        if (successMessage) {
            setAlertMessage(successMessage);
            localStorage.removeItem('loginSuccessMessage');
        }
    }, []);

    const formatCurrency = (amount, details) =>
        formatCurrencyFromDetails(amount, details, { parseMoneyString: true, plainFixed2WhenNoConfig: true });

    const getCurrentDateQuery = () => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    };

    const monthNames = [
        translations.Jan,
        translations.Feb,
        translations.Mar,
        translations.Apr,
        translations.May,
        translations.Jun,
        translations.Jul,
        translations.Aug,
        translations.Sep,
        translations.Oct,
        translations.Nov,
        translations.Dec,
    ];

    useEffect(() => {
        if (!ownerId || selectedBranch === "" || selectedFiscalYear === "") {
            setHourlyLoading(false);
            setFinanceLoading(false);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) {
            setHourlyLoading(false);
            setFinanceLoading(false);
            return;
        }

        const buildDateParams = () => {
            const params = new URLSearchParams();
            const formatLocalDate = (d) => {
                if (!d) return '';
                const y = d.getFullYear();
                const m = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                return `${y}-${m}-${day}`;
            };
            const now = new Date();
            if (dateRangeFilter === "today") {
                const today = formatLocalDate(now);
                params.append("fromDate", today);
                params.append("toDate", today);
            } else if (dateRangeFilter === "week") {
                const d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                params.append("fromDate", formatLocalDate(d));
                params.append("toDate", formatLocalDate(now));
            } else if (dateRangeFilter === "month") {
                const d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                params.append("fromDate", formatLocalDate(d));
                params.append("toDate", formatLocalDate(now));
            } else if (dateRangeFilter === "custom") {
                if (fromDate) params.append("fromDate", fromDate);
                if (toDate) params.append("toDate", toDate);
            }
            return params;
        };

        const fetchDashboardData = async () => {
            try {
                const queryParams = buildDateParams();
                queryParams.append("currentDate", getCurrentDateQuery());

                const response = await fetch(`${adminPanelBackendPath}/Owner/Home/GetDashboard/${ownerId}/${selectedBranch}/${selectedFiscalYear}?${queryParams.toString()}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (response.ok) {
                    setDashboardData(prevData => ({
                        ...prevData,
                        ...data,
                        reviewSummary: data.reviewSummary || prevData.reviewSummary,
                        notCompletedOrders: data.notCompletedOrders || [],
                        orderTypeCounts: data.orderTypeCounts || [],
                        topSellingItems: data.topSellingItems || [],
                        leastSellingItems: data.leastSellingItems || [],
                        topSellingTables: data.topSellingTables || [],
                        paymentModeBreakdown: data.paymentModeBreakdown || [],
                        lowStockIngredients: data.lowStockIngredients || [],
                        tableOccupancy: data.tableOccupancy || { totalTables: 0, occupiedTables: 0, occupancyRate: 0 },
                        kitchenLoad: data.kitchenLoad || { activeKotsCount: 0, avgPrepMinutes: 15 },
                        unsettledBills: data.unsettledBills || { totalAmount: 0, count: 0 },
                    }));
                    setCurrencyDetails(data.currencyDetails);
                } else {
                    console.log("Error fetching dashboard data:", data.message);
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[data.message] || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            }
        };

        const fetchHourlyReportData = async () => {
            try {
                setHourlyLoading(true);
                const hourlyParams = buildDateParams();
                const queryString = hourlyParams.toString();
                const hourlyUrl = `${adminPanelBackendPath}/Owner/Report/GetHourlyReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}${queryString ? `?${queryString}` : ""}`;

                const response = await fetch(hourlyUrl, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;
                if (response.ok) {
                    const hourlySummary = Array.isArray(result?.hourlySummary) ? result.hourlySummary : [];
                    const formatted = hourlySummary.map((s) => {
                        const ampm = s.hour >= 12 ? "PM" : "AM";
                        const formattedH = s.hour % 12 === 0 ? 12 : s.hour % 12;
                        return {
                            time: `${formattedH} ${ampm}`,
                            fullTime: s.timeSlot,
                            revenue: Number((s.totalAmount || 0).toFixed(2)),
                            orders: s.totalOrders || 0,
                        };
                    });
                    setHourlyChartData(formatted);
                }
            } catch (err) {
                console.error("Error fetching hourly data for dashboard:", err);
            } finally {
                setHourlyLoading(false);
            }
        };

        const fetchExpenseAndIncomeData = async () => {
            try {
                setFinanceLoading(true);
                const response = await fetch(`${adminPanelBackendPath}/Owner/Report/GetExpenseAndIncomeReport/${ownerId}/${selectedFiscalYear}/${selectedBranch}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;
                if (response.ok) {
                    const rawMonthly = Array.isArray(result?.monthlySummary) ? result.monthlySummary : [];
                    const computedTotalIncome = rawMonthly.reduce((s, r) => s + (Number(r.totalIncome) || 0), 0);
                    const computedTotalExpense = rawMonthly.reduce((s, r) => s + (Number(r.totalExpense) || 0), 0);
                    const totalIncome = result?.summary?.totalIncome !== undefined ? Number(result.summary.totalIncome) : computedTotalIncome;
                    const totalExpense = result?.summary?.totalExpense !== undefined ? Number(result.summary.totalExpense) : computedTotalExpense;
                    const netBalance = result?.summary?.netBalance !== undefined ? Number(result.summary.netBalance) : (totalIncome - totalExpense);

                    setFinanceSummary({ totalIncome, totalExpense, netBalance });

                    const initialFinanceChartData = monthNames.map((month) => ({
                        month,
                        Income: 0,
                        Expense: 0,
                        NetBalance: 0,
                    }));

                    const monthKeys = [
                        'jan', 'feb', 'mar', 'apr', 'may', 'jun',
                        'jul', 'aug', 'sep', 'oct', 'nov', 'dec'
                    ];

                    rawMonthly.forEach((item) => {
                        let monthIdx = -1;
                        if (typeof item.month === 'number') {
                            monthIdx = item.month - 1;
                        } else if (typeof item._id === 'number') {
                            monthIdx = item._id - 1;
                        } else if (typeof item.month === 'string') {
                            const cleanMonth = item.month.trim().toLowerCase();
                            for (let i = 0; i < monthKeys.length; i++) {
                                if (cleanMonth.includes(monthKeys[i])) {
                                    monthIdx = i;
                                    break;
                                }
                            }
                            if (monthIdx === -1) {
                                const parsedNum = parseInt(item.month, 10);
                                if (!isNaN(parsedNum) && parsedNum >= 1 && parsedNum <= 12) {
                                    monthIdx = parsedNum - 1;
                                }
                            }
                        }

                        if (monthIdx >= 0 && monthIdx < 12) {
                            initialFinanceChartData[monthIdx].Income = Number((item.totalIncome || 0).toFixed(2));
                            initialFinanceChartData[monthIdx].Expense = Number((item.totalExpense || 0).toFixed(2));
                            initialFinanceChartData[monthIdx].NetBalance = Number((item.netBalance || 0).toFixed(2));
                        }
                    });

                    setFinanceChartData(initialFinanceChartData);
                }
            } catch (err) {
                console.error("Error fetching expense and income data:", err);
            } finally {
                setFinanceLoading(false);
            }
        };

        const fetchReviewReportData = async () => {
            try {
                let url = `${adminPanelBackendPath}/Owner/Report/GetReviews/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = buildDateParams();
                if (params.toString()) {
                    url += `?${params.toString()}`;
                }

                const response = await fetch(url, {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;
                if (response.ok) {
                    const reviews = Array.isArray(result?.reviews) ? result.reviews : [];
                    const summary = {
                        totalReviews: reviews.length,
                        fiveStar: 0,
                        fourStar: 0,
                        threeStar: 0,
                        twoStar: 0,
                        oneStar: 0,
                    };
                    reviews.forEach((r) => {
                        const star = Number(r.rating) || 0;
                        if (star === 5) summary.fiveStar++;
                        else if (star === 4) summary.fourStar++;
                        else if (star === 3) summary.threeStar++;
                        else if (star === 2) summary.twoStar++;
                        else if (star === 1) summary.oneStar++;
                    });
                    setDashboardData((prevData) => ({
                        ...prevData,
                        reviewSummary: summary,
                    }));
                }
            } catch (err) {
                console.error("Error fetching review data for dashboard:", err);
            }
        };

        if (selectedFiscalYear) {
            fetchDashboardData();
            fetchHourlyReportData();
            fetchExpenseAndIncomeData();
            fetchReviewReportData();
        }
    }, [ownerId, selectedBranch, selectedFiscalYear, token, logoutUser, navigate, adminPanelBackendPath, translations, dateRangeFilter, fromDate, toDate]);

    // Quick Action Handlers
    const handleNewPosClick = () => navigate('/Home/POS');
    const handleLiveKotClick = () => navigate('/Home/KOT');
    const handleManageTablesClick = () => {
        if (selectedBranch) navigate('/ManageTables/Tables', { state: { selectedBranchId: selectedBranch } });
        else navigate('/ManageTables/Tables');
    };
    const handleAddExpenseClick = () => {
        if (selectedBranch) navigate('/Finance/AddIncomeExpense', { state: { selectedBranchId: selectedBranch, type: 'expense' } });
        else navigate('/Finance/AddIncomeExpense', { state: { type: 'expense' } });
    };
    const handleViewInventoryClick = () => {
        if (selectedBranch) {
            navigate('/Report/StockBalanceReport', { state: { selectedBranchId: selectedBranch, healthFilter: 'lowstock' } });
        } else {
            navigate('/Report/StockBalanceReport', { state: { healthFilter: 'lowstock' } });
        }
    };
    const handleTableOccupancyClick = () => {
        if (selectedBranch && selectedFiscalYear) {
            navigate('/Report/TableUtilizationReport', { state: { selectedBranchId: selectedBranch, selectedFiscalYearId: selectedFiscalYear } });
        } else {
            navigate('/Report/TableUtilizationReport');
        }
    };
    const handleOrderItemClick = (orderId) => navigate(`/Home/OrderDetail/${orderId}`);

    const handleOrderCardClick = () => {
        if (selectedBranch && selectedFiscalYear) navigate('/Home/Order', { state: { selectedBranchId: selectedBranch, selectedFiscalYearId: selectedFiscalYear } });
        else navigate('/Home/Order');
    };

    const handleRevenueReportClick = () => {
        if (selectedBranch && selectedFiscalYear) navigate('/Report/RevenueReport', { state: { selectedBranchId: selectedBranch, selectedFiscalYearId: selectedFiscalYear } });
        else navigate('/Report/RevenueReport');
    };

    const handleDateWiseReportClick = () => {
        if (selectedBranch && selectedFiscalYear) navigate('/Report/DateWiseReport', { state: { selectedBranchId: selectedBranch, selectedFiscalYearId: selectedFiscalYear } });
        else navigate('/Report/DateWiseReport');
    };

    const orderStatusTranslations = {
        Pending: translations.pending,
        Preparing: translations.preparing,
        "Driver Assigned": translations.driverassigned,
        "On the Way": translations.ontheway,
        "Delivered": translations.delivered,
        "Completed": translations.completed,
        "Complete": translations.completed,
        "Cancelled": translations.cancelled,
    };

    const orderTypeTranslations = {
        Delivery: translations.delivery,
        Pickup: translations.pickup,
        Takeaway: translations.takeaway,
        'Dine-in': translations.dinein,
        'Quick Order': translations.quickorder,
    };

    const getOrderStatusClassName = (status) =>
        String(status ?? "").replace(/\s+/g, "-").toLowerCase();

    const getTranslatedStatus = (status) =>
        orderStatusTranslations[status] || status;

    const formatKpiDifference = (value) => {
        if (value === null || value === undefined) return null;
        const num = Number(value);
        if (Number.isNaN(num)) return null;
        const prefix = num > 0 ? "+" : "";
        return `${prefix}${num}%`;
    };

    const getKpiDifferenceClassName = (value) => {
        const num = Number(value);
        if (Number.isNaN(num) || num === 0) return "neutral";
        return num > 0 ? "positive" : "negative";
    };

    const renderKpiDifferenceIcon = (value) => {
        const num = Number(value);
        if (Number.isNaN(num) || num === 0) return null;
        if (num < 0) return <TrendingDown className="card-difference-icon" />;
        return <TrendingUp className="card-difference-icon" />;
    };

    const kpiDifferences = dashboardData.kpiDifferences || {};

    // 8 KPI Cards Grid Data (matching Reports page KPI design)
    const cardData = [
        {
            name: translations.revenue,
            count: formatCurrency(dashboardData.totalPriceSum || 0, currencyDetails),
            difference: kpiDifferences.revenueDifference,
            icon: <AttachMoney className="card-icon" />,
            onClick: handleRevenueReportClick,
            isClickable: true,
            variant: "revenue"
        },
        {
            name: translations.todaysales,
            count: formatCurrency(dashboardData.todaySales || 0, currencyDetails),
            difference: kpiDifferences.revenueDifference,
            icon: <Paid className="card-icon" />,
            onClick: handleDateWiseReportClick,
            isClickable: true,
            variant: "revenue"
        },
        {
            name: translations.Order,
            count: dashboardData.totalOverallOrderCount || 0,
            difference: kpiDifferences.orderCountDifference,
            icon: <ShoppingBag className="card-icon" />,
            onClick: handleOrderCardClick,
            isClickable: true,
            variant: ""
        },
        {
            name: translations.aov,
            count: formatCurrency(dashboardData.avgOrderValue || 0, currencyDetails),
            icon: <TrendingUp className="card-icon" />,
            onClick: handleRevenueReportClick,
            isClickable: true,
            variant: "positive"
        },
        {
            name: translations.tableoccupancy,
            count: `${dashboardData.tableOccupancy?.occupiedTables || 0} / ${dashboardData.tableOccupancy?.totalTables || 0} (${dashboardData.tableOccupancy?.occupancyRate || 0}%)`,
            icon: <EventSeat className="card-icon" />,
            onClick: handleTableOccupancyClick,
            isClickable: true,
            variant: ""
        },
        {
            name: translations.unsettledbills,
            count: formatCurrency(dashboardData.unsettledBills?.totalAmount || 0, currencyDetails),
            subtext: translations.Order ? `${dashboardData.unsettledBills?.count || 0} ${translations.Order}` : "",
            icon: <ReceiptLong className="card-icon" />,
            onClick: handleOrderCardClick,
            isClickable: true,
            variant: ""
        },
        {
            name: translations.kitchenload,
            count: `${dashboardData.kitchenLoad?.activeKotsCount || 0} KOTs${translations.mins ? ` • ~${dashboardData.kitchenLoad?.avgPrepMinutes || 15} ${translations.mins}` : ""}`,
            icon: <Speed className="card-icon" />,
            onClick: handleLiveKotClick,
            isClickable: true,
            variant: ""
        },
        {
            name: translations.lowstockalerts,
            count: `${dashboardData.lowStockIngredients?.length || 0}${translations.items ? ` ${translations.items}` : ""}`,
            icon: <WarningAmber className="card-icon" />,
            onClick: handleViewInventoryClick,
            isClickable: true,
            isAlert: (dashboardData.lowStockIngredients?.length || 0) > 0,
            variant: (dashboardData.lowStockIngredients?.length || 0) > 0 ? "warning" : ""
        },
    ];

    // Monthly Chart Data
    const initialChartData = monthNames.map((month) => ({ month, Revenue: 0, Orders: 0, }));

    dashboardData.monthlySummary.forEach((item) => {
        const monthIndex = item._id - 1;
        if (monthIndex >= 0 && monthIndex < 12) {
            initialChartData[monthIndex].Revenue = item.monthlyRevenue;
            initialChartData[monthIndex].Orders = item.monthlyOrders;
        }
    });

    const chartData = [...initialChartData];

    // Monthly Income & Expenses Chart Data (same structure as Monthly Revenue)
    const initialFinanceData = monthNames.map((month) => ({
        month,
        Income: 0,
        Expense: 0,
        NetBalance: 0,
    }));

    if (Array.isArray(financeChartData) && financeChartData.length > 0) {
        financeChartData.forEach((item, idx) => {
            if (idx >= 0 && idx < 12) {
                initialFinanceData[idx].Income = Number((item.Income || 0).toFixed(2));
                initialFinanceData[idx].Expense = Number((item.Expense || 0).toFixed(2));
                initialFinanceData[idx].NetBalance = Number((item.NetBalance || 0).toFixed(2));
            }
        });
    }

    const financeDisplayData = [...initialFinanceData];

    // Default 24-hour slots for Hourly Sales Trend when data or branch is not found
    const defaultHourlySlots = useMemo(() => {
        return Array.from({ length: 24 }, (_, hour) => {
            const ampm = hour >= 12 ? "PM" : "AM";
            const formattedH = hour % 12 === 0 ? 12 : hour % 12;
            const nextH = (hour + 1) % 12 === 0 ? 12 : (hour + 1) % 12;
            const nextAmpm = (hour + 1) >= 12 && (hour + 1) < 24 ? "PM" : "AM";
            return {
                time: `${formattedH} ${ampm}`,
                fullTime: `${formattedH}:00 ${ampm} - ${nextH}:00 ${nextAmpm}`,
                revenue: 0,
                orders: 0,
            };
        });
    }, []);

    const displayHourlyData = useMemo(() => {
        if (Array.isArray(hourlyChartData) && hourlyChartData.length > 0) {
            return hourlyChartData;
        }
        return defaultHourlySlots;
    }, [hourlyChartData, defaultHourlySlots]);

    // Dynamic Y-axis widths tailored to label length (compact & no truncation)
    const revenueYAxisWidth = useMemo(() => {
        let maxVal = 0;
        (chartData || []).forEach(d => {
            const v = Number(d.Revenue) || 0;
            if (v > maxVal) maxVal = v;
        });
        const sample = formatCurrency(maxVal || 1000, currencyDetails);
        const charLen = String(sample || '').length;
        return Math.max(45, Math.min(105, Math.ceil(charLen * 7) + 6));
    }, [chartData, currencyDetails]);

    const financeYAxisWidth = useMemo(() => {
        let maxVal = 0;
        (financeDisplayData || []).forEach(d => {
            const inc = Number(d.Income) || 0;
            const exp = Number(d.Expense) || 0;
            if (inc > maxVal) maxVal = inc;
            if (exp > maxVal) maxVal = exp;
        });
        const sample = formatCurrency(maxVal || 1000, currencyDetails);
        const charLen = String(sample || '').length;
        return Math.max(45, Math.min(105, Math.ceil(charLen * 7) + 6));
    }, [financeDisplayData, currencyDetails]);

    const hourlyYAxisWidth = useMemo(() => {
        let maxVal = 0;
        (displayHourlyData || []).forEach(d => {
            const v = Number(d.revenue) || 0;
            if (v > maxVal) maxVal = v;
        });
        const sample = formatCurrency(maxVal || 1000, currencyDetails);
        const charLen = String(sample || '').length;
        return Math.max(45, Math.min(105, Math.ceil(charLen * 6.6) + 6));
    }, [displayHourlyData, currencyDetails]);

    // Order Types Pie Data
    const ORDER_TYPE_COLORS = {
        "dine-in": "#10b981",
        "dine in": "#10b981",
        dinein: "#10b981",
        delivery: "#3b82f6",
        takeaway: "#f59e0b",
        "take away": "#f59e0b",
        "take-away": "#f59e0b",
        "quick order": "#8b5cf6",
        quickorder: "#8b5cf6",
        pickup: "#ec4899",
        "pick up": "#ec4899",
        "pick-up": "#ec4899",
    };
    const PIE_FALLBACK_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#f97316", "#6366f1", "#14b8a6"];

    const normalizeOrderTypeKey = (type) =>
        String(type ?? "").trim().toLowerCase().replace(/\s+/g, " ");

    const orderTypeLabelTranslations = {
        "dine-in": translations.dinein,
        "dine in": translations.dinein,
        dinein: translations.dinein,
        delivery: translations.delivery,
        takeaway: translations.takeaway,
        "take away": translations.takeaway,
        "take-away": translations.takeaway,
        "quick order": translations.quickorder,
        quickorder: translations.quickorder,
        pickup: translations.pickup,
        "pick up": translations.pickup,
        "pick-up": translations.pickup,
    };

    const getTranslatedOrderType = (type) =>
        orderTypeLabelTranslations[normalizeOrderTypeKey(type)] || type;

    const orderTypeDetails = (dashboardData.orderTypeCounts || []).map((item) => ({
        name: getTranslatedOrderType(item.ordertype),
        count: Number(item.count) || 0,
        amount: Number(item.amount) || 0,
        rawType: item.ordertype,
    }));

    const orderTypePieData = useMemo(() => {
        const filtered = orderTypeDetails.filter((item) => item.count > 0);
        const usedColors = new Set();
        return filtered.map((item, index) => {
            const key = normalizeOrderTypeKey(item.rawType);
            let color = ORDER_TYPE_COLORS[key];
            if (!color || usedColors.has(color)) {
                color = PIE_FALLBACK_COLORS.find(c => !usedColors.has(c)) || PIE_FALLBACK_COLORS[index % PIE_FALLBACK_COLORS.length];
            }
            usedColors.add(color);
            return {
                name: item.name,
                value: item.count,
                amount: item.amount,
                rawType: item.rawType,
                color,
            };
        });
    }, [orderTypeDetails]);

    const orderTypeTotalCount = (dashboardData.orderTypeCounts || []).reduce(
        (sum, item) => sum + (Number(item.count) || 0),
        0
    );

    // Payment Methods Pie Data
    const PAYMENT_COLORS = {
        Cash: "#10b981",
        Online: "#3b82f6",
        Card: "#8b5cf6",
        UPI: "#f59e0b",
        Default: "#6366f1"
    };

    const paymentPieData = useMemo(() => {
        const filtered = (dashboardData.paymentModeBreakdown || []).filter(p => p.count > 0);
        const usedColors = new Set();
        return filtered.map((p, idx) => {
            let color = PAYMENT_COLORS[p.paymentmethod];
            if (!color || usedColors.has(color)) {
                color = PIE_FALLBACK_COLORS.find(c => !usedColors.has(c)) || PIE_FALLBACK_COLORS[idx % PIE_FALLBACK_COLORS.length];
            }
            usedColors.add(color);
            return {
                name: p.paymentmethod,
                value: p.count,
                amount: p.amount,
                color,
            };
        });
    }, [dashboardData.paymentModeBreakdown]);

    const paymentTotalCount = paymentPieData.reduce((acc, p) => acc + p.value, 0);

    // Peak Hour Computation
    const peakHour = hourlyChartData.length > 0
        ? [...hourlyChartData].sort((a, b) => (b.revenue || 0) - (a.revenue || 0))[0]
        : null;

    const formatPeakHourSlot = (slot) => {
        if (!slot) return "";
        const parts = String(slot).split(" - ");
        if (parts.length === 2) {
            const to12h = (tStr) => {
                const [h, m] = tStr.trim().split(":").map(Number);
                if (isNaN(h)) return tStr;
                const ampm = h >= 12 ? "PM" : "AM";
                const h12 = h % 12 === 0 ? 12 : h % 12;
                return `${h12}:${String(m || 0).padStart(2, "0")} ${ampm}`;
            };
            return `${to12h(parts[0])} - ${to12h(parts[1])}`;
        }
        return slot;
    };

    const renderPieCenterLabel = (count, label) => {
        const CenterLabel = ({ viewBox }) => {
            const { cx, cy } = viewBox || {};
            if (cx == null || cy == null) return null;
            return (
                <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
                    <tspan x={cx} dy="-0.35em" className="pie-center-value">{count}</tspan>
                    <tspan x={cx} dy="1.5em" className="pie-center-label">{label}</tspan>
                </text>
            );
        };
        CenterLabel.displayName = "PieCenterLabel";
        return CenterLabel;
    };

    const renderPieActiveShape = (props) => {
        const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
        return (
            <Sector
                cx={cx}
                cy={cy}
                innerRadius={innerRadius}
                outerRadius={outerRadius + 6}
                startAngle={startAngle}
                endAngle={endAngle}
                fill={fill}
                stroke="none"
            />
        );
    };

    const CustomPieTooltip = ({ active, payload }) => {
        if (active && payload?.length) {
            const { name, value, payload: slice } = payload[0];
            const amount = slice?.amount ?? 0;
            return (
                <div className="custom-tooltip">
                    <p className="tooltip-data">{`${name} : ${value}${translations.Order ? ` ${translations.Order}` : ""}`}</p>
                    <p className="tooltip-data">{`${translations.Amount}${translations.Amount ? " : " : ""}${formatCurrency(amount, currencyDetails)}`}</p>
                </div>
            );
        }
        return null;
    };

    const CustomTooltip = ({ active, payload, label }) => {
        if (active && payload && payload.length) {
            return (
                <div className="custom-tooltip">
                    <p className="label">{`${label}`}</p>
                    {payload.map((entry, index) => (
                        <p key={index} className="tooltip-data">
                            {`${translations[entry.dataKey.toLowerCase()] || entry.name}: ${entry.dataKey === "Revenue" ? formatCurrency(entry.value, currencyDetails) : entry.value}`}
                        </p>
                    ))}
                </div>
            );
        }
        return null;
    };

    const HourlyTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            const data = payload[0].payload;
            return (
                <div className="recharts-tooltip-box">
                    <p className="tooltip-title">
                        {data.fullTime}
                    </p>
                    <p className="tooltip-revenue">
                        {translations.revenue}: {formatCurrency(data.revenue, currencyDetails)}
                    </p>
                    <p className="tooltip-orders">
                        {translations.totalorders}: {data.orders}
                    </p>
                </div>
            );
        }
        return null;
    };

    const FinanceCustomTooltip = ({ active, payload, label }) => {
        if (active && payload && payload.length) {
            const data = payload[0]?.payload || {};
            const income = data.Income || 0;
            const expense = data.Expense || 0;
            const net = data.NetBalance !== undefined ? data.NetBalance : (income - expense);
            return (
                <div className="recharts-tooltip-box min-w-160">
                    <p className="tooltip-title bold">
                        {label}
                    </p>
                    <p className="tooltip-income">
                        {translations.income}: {formatCurrency(income, currencyDetails)}
                    </p>
                    <p className="tooltip-expense">
                        {translations.expense}: {formatCurrency(expense, currencyDetails)}
                    </p>
                    <div className="tooltip-net-divider">
                        <p className={`tooltip-net ${net >= 0 ? 'positive' : 'negative'}`}>
                            {translations.netbalance}: {formatCurrency(net, currencyDetails)}
                        </p>
                    </div>
                </div>
            );
        }
        return null;
    };

    const calculateAverageRating = (reviewSummary) => {
        const totalScore = (
            (reviewSummary.fiveStar * 5) +
            (reviewSummary.fourStar * 4) +
            (reviewSummary.threeStar * 3) +
            (reviewSummary.twoStar * 2) +
            (reviewSummary.oneStar * 1)
        );
        return reviewSummary.totalReviews > 0 ? (totalScore / reviewSummary.totalReviews) : 0;
    };

    return (
        <>
            {alertMessage && <AlertMessage message={alertMessage} onClose={() => setAlertMessage("")} />}
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className={`dashboard-container ${isRtl ? 'rtl-dashboard' : ''}`} dir={isRtl ? 'rtl' : 'ltr'}>

                {/* Top Header Quick Actions Toolbar */}
                <div className="dashboard-action-toolbar">
                    <div className="toolbar-info">
                        <Typography variant="h5" className="toolbar-title">
                            {translations.Dashboard}
                        </Typography>
                    </div>

                    <div className="toolbar-actions-group">
                        <div className="dashboard-filter-bar">
                            <div className="filter-dropdown-wrapper">
                                <Dropdown
                                    options={dateRangeOptions}
                                    selectedValue={dateRangeFilter}
                                    onValueChange={(val) => {
                                        setDateRangeFilter(val);
                                        if (val !== "custom") {
                                            setFromDate("");
                                            setToDate("");
                                        }
                                    }}
                                    labelKey="label"
                                    valueKey="value"
                                    placeholder={translations.alltime}
                                    showSearch={false}
                                />
                            </div>

                            {dateRangeFilter === "custom" && (
                                <div className="filter-date-range">
                                    <div className="filter-date-wrapper">
                                        <DatePicker
                                            selected={fromDate ? new Date(fromDate) : null}
                                            onChange={(date) => {
                                                if (date) {
                                                    const y = date.getFullYear();
                                                    const m = String(date.getMonth() + 1).padStart(2, "0");
                                                    const d = String(date.getDate()).padStart(2, "0");
                                                    setFromDate(`${y}-${m}-${d}`);
                                                } else {
                                                    setFromDate("");
                                                }
                                            }}
                                            dateFormat="yyyy-MM-dd"
                                            className="filter-date-input"
                                            placeholderText={translations.fromdate}
                                            autoComplete="off"
                                        />
                                        {fromDate ? (
                                            <button
                                                type="button"
                                                className="date-clear-btn"
                                                onClick={() => setFromDate("")}
                                                title={translations.clear}
                                            >
                                                <CloseIcon />
                                            </button>
                                        ) : (
                                            <CalendarTodayIcon className="calendar-icon" />
                                        )}
                                    </div>
                                    <div className="filter-date-wrapper">
                                        <DatePicker
                                            selected={toDate ? new Date(toDate) : null}
                                            onChange={(date) => {
                                                if (date) {
                                                    const y = date.getFullYear();
                                                    const m = String(date.getMonth() + 1).padStart(2, "0");
                                                    const d = String(date.getDate()).padStart(2, "0");
                                                    setToDate(`${y}-${m}-${d}`);
                                                } else {
                                                    setToDate("");
                                                }
                                            }}
                                            dateFormat="yyyy-MM-dd"
                                            className="filter-date-input"
                                            placeholderText={translations.todate}
                                            autoComplete="off"
                                        />
                                        {toDate ? (
                                            <button
                                                type="button"
                                                className="date-clear-btn"
                                                onClick={() => setToDate("")}
                                                title={translations.clear}
                                            >
                                                <CloseIcon />
                                            </button>
                                        ) : (
                                            <CalendarTodayIcon className="calendar-icon" />
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="toolbar-buttons">
                            <MuiTooltip title={translations.newposorder} arrow placement="bottom">
                                <button
                                    className="dashboard-action-btn primary-action"
                                    onClick={handleNewPosClick}
                                    aria-label={translations.newposorder}
                                >
                                    <PointOfSale className="action-btn-icon" />
                                </button>
                            </MuiTooltip>
                            <MuiTooltip title={translations.livekot} arrow placement="bottom">
                                <button
                                    className="dashboard-action-btn secondary-action"
                                    onClick={handleLiveKotClick}
                                    aria-label={translations.livekot}
                                >
                                    <SoupKitchen className="action-btn-icon" />
                                </button>
                            </MuiTooltip>
                            <MuiTooltip title={translations.managetables} arrow placement="bottom">
                                <button
                                    className="dashboard-action-btn outline-action"
                                    onClick={handleManageTablesClick}
                                    aria-label={translations.managetables}
                                >
                                    <TableBar className="action-btn-icon" />
                                </button>
                            </MuiTooltip>
                            <MuiTooltip title={translations.addexpense} arrow placement="bottom">
                                <button
                                    className="dashboard-action-btn outline-action"
                                    onClick={handleAddExpenseClick}
                                    aria-label={translations.addexpense}
                                >
                                    <AccountBalanceWallet className="action-btn-icon" />
                                </button>
                            </MuiTooltip>
                        </div>
                    </div>
                </div>

                {/* Row 1: 8 KPI Metric Cards Grid (Reports design parity) */}
                <div className="kpi-summary-cards kpi-8-grid">
                    {cardData.map((card, index) => (
                        <div
                            key={index}
                            className={`kpi-card ${card.variant || ''} ${card.isAlert ? 'warning' : ''} ${card.isClickable ? 'clickable' : 'non-clickable'}`}
                            onClick={card.isClickable ? card.onClick : undefined}
                        >
                            <div className="kpi-info">
                                <span className="kpi-title">{card.name}</span>
                                <span className="kpi-value">{card.count}</span>
                                {card.difference !== undefined && card.difference !== null && formatKpiDifference(card.difference) && (
                                    <div className={`card-difference-wrap ${getKpiDifferenceClassName(card.difference)}`}>
                                        {renderKpiDifferenceIcon(card.difference)}
                                        <span className="card-difference">
                                            {formatKpiDifference(card.difference)}
                                        </span>
                                    </div>
                                )}
                                {card.subtext && (
                                    <span className="card-subtext">
                                        {card.subtext}
                                    </span>
                                )}
                            </div>
                            <div className="kpi-icon-box">{card.icon}</div>
                        </div>
                    ))}
                </div>

                {/* Row 2: Sales Trends & Live Kitchen Operations */}
                <div className="dashboard-row row-1">
                    <div className="chart-container monthly-revenue-chart">
                        <Typography variant="h6" className="section-title">{translations.monthlyrevenue}</Typography>
                        <ResponsiveContainer width="100%" height={350}>
                            <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 4, bottom: 0 }}>
                                <XAxis dataKey="month" className="chart-axis" interval={0} axisLine={false} tickLine={false} />
                                <YAxis className="chart-axis" axisLine={false} tickLine={false} width={revenueYAxisWidth} tickMargin={4} tickFormatter={(value) => formatCurrency(value, currencyDetails)} />
                                <Tooltip content={(props) => <CustomTooltip {...props} translations={translations} currencyDetails={currencyDetails} formatCurrency={formatCurrency} />} />
                                <Legend className="chart-legend" />
                                <Area type="monotone" dataKey="Revenue" stroke="var(--primary-color)" fill="var(--primary-color)" fillOpacity={0.3} strokeWidth={4} name={translations.revenue} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>

                    <div className="not-completed-orders-container">
                        <div className="section-header-flex">
                            <Typography variant="h6" className="section-title">
                                {translations.runningorders}
                            </Typography>
                            {dashboardData.notCompletedOrders?.length > 0 && (
                                <span className="badge-count-pill">
                                    {dashboardData.notCompletedOrders.length}
                                </span>
                            )}
                        </div>
                        {dashboardData.notCompletedOrders && dashboardData.notCompletedOrders.length > 0 ? (
                            <div className="orders-list">
                                {dashboardData.notCompletedOrders.map((order, index) => (
                                    <Card key={index} className="order-item-card" onClick={() => handleOrderItemClick(order._id)} >
                                        <CardContent>
                                            <div className="order-info-row">
                                                <Typography variant="body1">
                                                    <span className="order-no-badge">#{order.orderno}</span>
                                                    {order.ordertype && (
                                                        <span className={`order-type-badge ${order.ordertype.replace(/\s+/g, '-').toLowerCase()}`}>
                                                            {orderTypeTranslations[order.ordertype]}
                                                        </span>
                                                    )}
                                                </Typography>
                                                <Typography variant="body1" className={`order-status-badge ${getOrderStatusClassName(order.orderstatus)}`}>
                                                    {getTranslatedStatus(order.orderstatus)}
                                                </Typography>
                                            </div>
                                            <div className="order-customer-row">
                                                <div className="customer-info-wrap">
                                                    <Person className="order-customer-icon" />
                                                    <span>{order.customername || translations.walkincustomer}</span>
                                                </div>
                                                {order.totalprice > 0 && (
                                                    <span className="order-price-snippet">
                                                        {formatCurrency(order.totalprice, currencyDetails)}
                                                    </span>
                                                )}
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        ) : (
                            <div className="orders-list no-orders-flex-center">
                                <Typography variant="body2" className="no-orders-message">
                                    {translations.norunningordersfound}
                                </Typography>
                            </div>
                        )}
                    </div>
                </div>

                {/* Row: Financial Intelligence (Income vs Expense) */}
                <div className="dashboard-row row-finance">
                    <div className="chart-container finance-chart-container">
                        <div className="finance-chart-header">
                            <Typography variant="h6" className="section-title">
                                {translations.monthlyincomeandexpenses}
                            </Typography>
                            <div className="finance-header-pills">
                                <div className="finance-pill income">
                                    <span className="pill-dot income-dot" />
                                    <span className="pill-label">{translations.totalincome}:</span>
                                    <strong className="pill-value">{formatCurrency(financeSummary.totalIncome || 0, currencyDetails)}</strong>
                                </div>
                                <div className="finance-pill expense">
                                    <span className="pill-dot expense-dot" />
                                    <span className="pill-label">{translations.totalexpense}:</span>
                                    <strong className="pill-value">{formatCurrency(financeSummary.totalExpense || 0, currencyDetails)}</strong>
                                </div>
                                <div className={`finance-pill balance ${(financeSummary.netBalance || 0) >= 0 ? 'positive' : 'negative'}`}>
                                    <span className="pill-label">{translations.netbalance}:</span>
                                    <strong className="pill-value">
                                        {((financeSummary.netBalance || 0) >= 0 ? '+' : '') + formatCurrency(financeSummary.netBalance || 0, currencyDetails)}
                                    </strong>
                                </div>
                                <button className="finance-view-report-btn" onClick={() => navigate('/Report/ExpenseAndIncomeReport')}>
                                    {translations.Report}
                                </button>
                            </div>
                        </div>

                        <ResponsiveContainer width="100%" height={320}>
                            <BarChart data={financeDisplayData} margin={{ top: 20, right: 30, left: 4, bottom: 10 }} barGap={8}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color, #e5e7eb)" opacity={0.6} />
                                <XAxis
                                    dataKey="month"
                                    className="chart-axis"
                                    interval={0}
                                    tick={{ fontSize: 12, fill: 'var(--text-secondary, #64748b)' }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    className="chart-axis"
                                    axisLine={false}
                                    tickLine={false}
                                    width={financeYAxisWidth}
                                    tickMargin={4}
                                    tick={{ fontSize: 12, fill: 'var(--text-secondary, #64748b)' }}
                                    tickFormatter={(val) => formatCurrency(val, currencyDetails)}
                                />
                                <Tooltip content={<FinanceCustomTooltip />} />
                                <Legend className="chart-legend" />
                                <Bar
                                    dataKey="Income"
                                    fill="#10b981"
                                    name={translations.income}
                                    radius={[6, 6, 0, 0]}
                                    maxBarSize={32}
                                    isAnimationActive={false}
                                />
                                <Bar
                                    dataKey="Expense"
                                    fill="#ef4444"
                                    name={translations.expense}
                                    radius={[6, 6, 0, 0]}
                                    maxBarSize={32}
                                    isAnimationActive={false}
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Row 3: Peak Rush & Payment Analytics */}
                <div className="dashboard-row row-3">
                    {/* Peak Rush Hours Chart */}
                    <div className="chart-container hourly-sales-chart">
                        <Typography
                            variant="h6"
                            className="section-title"
                        >
                            {translations.peaktimechart}
                        </Typography>

                        {/* Peak Rush Callout Banner */}
                        {peakHour && peakHour.revenue > 0 && (
                            <div className="peak-hour-callout-banner">
                                <div className="callout-icon-wrap">
                                    <Whatshot className="flame-icon" />
                                </div>
                                <div className="callout-text">
                                    <span className="callout-label">{translations.peakhourscallout}:</span>
                                    <strong className="callout-time">{formatPeakHourSlot(peakHour.fullTime)}</strong>
                                    <span className="callout-stats">
                                        ({formatCurrency(peakHour.revenue, currencyDetails)} • {peakHour.orders}${translations.Order ? ` ${translations.Order}` : ""})
                                    </span>
                                </div>
                            </div>
                        )}

                        <ResponsiveContainer width="100%" height={280}>
                            <BarChart data={displayHourlyData} margin={{ top: 15, right: 20, left: 4, bottom: 20 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color, #e5e7eb)" opacity={0.6} />
                                <XAxis
                                    dataKey="time"
                                    interval={1}
                                    className="chart-axis"
                                    tick={{ fontSize: 11, fill: 'var(--text-secondary, #64748b)' }}
                                    angle={-35}
                                    textAnchor="end"
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    className="chart-axis"
                                    axisLine={false}
                                    tickLine={false}
                                    width={hourlyYAxisWidth}
                                    tickMargin={4}
                                    tick={{ fontSize: 11, fill: 'var(--text-secondary, #64748b)' }}
                                    tickFormatter={(value) => formatCurrency(value, currencyDetails)}
                                />
                                <Tooltip content={<HourlyTooltip />} />
                                <Bar
                                    dataKey="revenue"
                                    fill="var(--primary-color)"
                                    name={translations.revenue}
                                    maxBarSize={28}
                                    radius={[6, 6, 0, 0]}
                                    isAnimationActive={false}
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>

                    {/* Breakdown Analytics: Order Types vs Payment Methods Toggle */}
                    <div className="chart-container order-type-pie-chart">
                        <div className="sales-breakdown-header-flex">
                            <Typography variant="h6" className="section-title">
                                {translations.salesbreakdown}
                            </Typography>
                            <span className="breakdown-total-badge">
                                {breakdownTab === "ordertypes"
                                    ? `${orderTypeTotalCount}${translations.orders ? ` ${translations.orders}` : ""}`
                                    : `${paymentTotalCount}${translations.payments ? ` ${translations.payments}` : ""}`}
                            </span>
                        </div>

                        <div className="chart-tab-center-wrap">
                            <div className="chart-tab-header">
                                <button
                                    type="button"
                                    className={`chart-tab-btn ${breakdownTab === "ordertypes" ? "active" : ""}`}
                                    onClick={() => setBreakdownTab("ordertypes")}
                                    title={translations.ordertypewisecount}
                                >
                                    <RoomService fontSize="small" />
                                    <span>{translations.ordertypes}</span>
                                </button>
                                <button
                                    type="button"
                                    className={`chart-tab-btn ${breakdownTab === "payments" ? "active" : ""}`}
                                    onClick={() => setBreakdownTab("payments")}
                                    title={translations.paymentmethodbreakdown}
                                >
                                    <CreditCard fontSize="small" />
                                    <span>{translations.paymentmethodbreakdown}</span>
                                </button>
                            </div>
                        </div>

                        {breakdownTab === "ordertypes" ? (
                            orderTypePieData.length > 0 ? (
                                <div className="pie-chart-responsive-wrap">
                                    <ResponsiveContainer width="100%" height={290}>
                                        <PieChart>
                                            <Pie
                                                data={orderTypePieData}
                                                dataKey="value"
                                                nameKey="name"
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={76}
                                                outerRadius={108}
                                                paddingAngle={3}
                                                stroke="none"
                                                isAnimationActive={false}
                                                activeIndex={pieHoverIndex}
                                                activeShape={renderPieActiveShape}
                                                onMouseEnter={(_, index) => setPieHoverIndex(index)}
                                                onMouseLeave={() => setPieHoverIndex(undefined)}
                                            >
                                                {orderTypePieData.map((entry, index) => (
                                                    <Cell key={`order-type-${index}`} fill={entry.color} stroke="none" />
                                                ))}
                                                <Label content={renderPieCenterLabel(orderTypeTotalCount, translations.totalorders)} position="center" />
                                            </Pie>
                                            <Tooltip content={<CustomPieTooltip />} cursor={false} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <div className="pie-chart-empty">
                                    <Typography variant="body2" className="no-orders-message">
                                        {translations.nodatafound}
                                    </Typography>
                                </div>
                            )
                        ) : (
                            paymentPieData.length > 0 ? (
                                <div className="pie-chart-responsive-wrap">
                                    <ResponsiveContainer width="100%" height={290}>
                                        <PieChart>
                                            <Pie
                                                data={paymentPieData}
                                                dataKey="value"
                                                nameKey="name"
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={76}
                                                outerRadius={108}
                                                paddingAngle={3}
                                                stroke="none"
                                                isAnimationActive={false}
                                                activeIndex={paymentHoverIndex}
                                                activeShape={renderPieActiveShape}
                                                onMouseEnter={(_, index) => setPaymentHoverIndex(index)}
                                                onMouseLeave={() => setPaymentHoverIndex(undefined)}
                                            >
                                                {paymentPieData.map((entry, index) => (
                                                    <Cell key={`pay-mode-${index}`} fill={entry.color} stroke="none" />
                                                ))}
                                                <Label content={renderPieCenterLabel(paymentTotalCount, translations.paymentmethodbreakdown)} position="center" />
                                            </Pie>
                                            <Tooltip content={<CustomPieTooltip />} cursor={false} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <div className="pie-chart-empty">
                                    <Typography variant="body2" className="no-orders-message">
                                        {translations.nodatafound}
                                    </Typography>
                                </div>
                            )
                        )}
                    </div>
                </div>

                {/* Row 4: Menu Intelligence, Staff & Inventory Alerts */}
                <div className="dashboard-row row-4">
                    {/* Card 1: Top Selling Items */}
                    <div className="not-completed-orders-container top-selling-container">
                        <Typography variant="h6" className="section-title">
                            {translations.topsellingitems}
                        </Typography>
                        {dashboardData.topSellingItems && dashboardData.topSellingItems.length > 0 ? (
                            <div className="tablediv">
                                <table className="topsellingtable" dir={isRtl ? 'rtl' : 'ltr'}>
                                    <thead>
                                        <tr>
                                            <th className="text-start">{translations.item}</th>
                                            <th className="text-center">{translations.qty}</th>
                                            <th className="text-end">{translations.Amount}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dashboardData.topSellingItems.map((item, index) => (
                                            <tr key={index}>
                                                <td className="text-start item-name-col" title={item.itemName}>
                                                    <span className="item-name-text">{item.itemName}</span>
                                                </td>
                                                <td className="text-center">{item.count}</td>
                                                <td className="text-end">{formatCurrency(item.amount, currencyDetails)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="orders-list no-orders-flex-center">
                                <Typography variant="body2" className="no-orders-message">
                                    {translations.nodatafound}
                                </Typography>
                            </div>
                        )}
                    </div>

                    {/* Card 2: Least Selling Items */}
                    <div className="not-completed-orders-container top-selling-container">
                        <Typography variant="h6" className="section-title">
                            {translations.leastsellingitems}
                        </Typography>
                        {dashboardData.leastSellingItems && dashboardData.leastSellingItems.length > 0 ? (
                            <div className="tablediv">
                                <table className="topsellingtable" dir={isRtl ? 'rtl' : 'ltr'}>
                                    <thead>
                                        <tr>
                                            <th className="text-start">{translations.item}</th>
                                            <th className="text-center">{translations.qty}</th>
                                            <th className="text-end">{translations.Amount}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dashboardData.leastSellingItems.map((item, index) => (
                                            <tr key={index}>
                                                <td className="text-start item-name-col" title={item.itemName}>
                                                    <span className="item-name-text">{item.itemName}</span>
                                                </td>
                                                <td className="text-center">{item.count}</td>
                                                <td className="text-end">{formatCurrency(item.amount, currencyDetails)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="orders-list no-orders-flex-center">
                                <Typography variant="body2" className="no-orders-message">
                                    {translations.nodatafound}
                                </Typography>
                            </div>
                        )}
                    </div>
                </div>

                {/* Row 5: Tables Intelligence, Inventory Alerts & Customer Ratings */}
                <div className="dashboard-row row-5">
                    {/* Card 1: Top Performing Tables */}
                    <div className="not-completed-orders-container top-selling-container">
                        <Typography variant="h6" className="section-title">
                            {translations.topsellingtables}
                        </Typography>

                        {dashboardData.topSellingTables && dashboardData.topSellingTables.length > 0 ? (
                            <div className="tablediv">
                                <table className="topsellingtable performing-tables-table" dir={isRtl ? 'rtl' : 'ltr'}>
                                    <thead>
                                        <tr>
                                            <th className="text-start">{translations.table}</th>
                                            <th className="text-center">{translations.orders}</th>
                                            <th className="text-end">{translations.Amount}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dashboardData.topSellingTables.map((table, index) => (
                                            <tr key={index}>
                                                <td className="text-start item-name-col" title={table.tableName}>
                                                    <span className="item-name-text">{table.tableName}</span>
                                                </td>
                                                <td className="text-center">{table.count}</td>
                                                <td className="text-end">{formatCurrency(table.amount, currencyDetails)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="orders-list no-orders-flex-center">
                                <Typography variant="body2" className="no-orders-message">
                                    {translations.nodatafound}
                                </Typography>
                            </div>
                        )}
                    </div>

                    {/* Card 2: Inventory Alerts & Today's Wastage Cost */}
                    <div className="not-completed-orders-container inventory-alert-container">
                        <div className="inventory-header-flex">
                            <Typography variant="h6" className="section-title">
                                {translations.lowstockalerts}
                            </Typography>
                            <button className="view-inv-btn" onClick={handleViewInventoryClick}>
                                {translations.viewinventory}
                            </button>
                        </div>

                        {/* Daily Wastage Callout Box */}
                        <div className="daily-wastage-card">
                            <span className="wastage-label">{translations.dailywastage}</span>
                            <span className="wastage-amount">
                                {formatCurrency(dashboardData.dailyWastageCost || 0, currencyDetails)}
                            </span>
                        </div>

                        {dashboardData.lowStockIngredients && dashboardData.lowStockIngredients.length > 0 ? (
                            <div className="low-stock-list">
                                {dashboardData.lowStockIngredients.map((item, index) => (
                                    <div key={index} className="low-stock-item">
                                        <div className="stock-info">
                                            <strong className="ingredient-title">{item.ingredientname}</strong>
                                            <span className="stock-threshold-info">
                                                {translations.reorderlevel}: {item.lowstockthreshold} {item.baseunit}
                                            </span>
                                        </div>
                                        <div className="stock-pill warning">
                                            {item.currentstock} {item.baseunit}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="orders-list no-orders-flex-center">
                                <Typography variant="body2" className="no-orders-message text-success">
                                    ✓ {translations.allstocknormal}
                                </Typography>
                            </div>
                        )}
                    </div>

                    {/* Card 3: Customer Reviews Summary */}
                    <div className="rating-details-wrapper">
                        <RatingDetailsCard
                            totalReviews={dashboardData.reviewSummary.totalReviews}
                            ratingDistribution={{
                                "5": dashboardData.reviewSummary.fiveStar,
                                "4": dashboardData.reviewSummary.fourStar,
                                "3": dashboardData.reviewSummary.threeStar,
                                "2": dashboardData.reviewSummary.twoStar,
                                "1": dashboardData.reviewSummary.oneStar
                            }}
                            translations={translations}
                            averageRating={calculateAverageRating(dashboardData.reviewSummary)}
                        />
                    </div>
                </div>
            </div>
        </>
    );
};

export default Dashboard;