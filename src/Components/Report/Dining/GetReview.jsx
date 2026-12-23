import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import StarIcon from '@mui/icons-material/Star';
import RateReviewIcon from '@mui/icons-material/RateReview';
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import SentimentSatisfiedAltIcon from '@mui/icons-material/SentimentSatisfiedAlt';
import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import useDebounce from '../../../Hooks/useDebounce';
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import '../../../Scss/Report/Review/getreview.scss';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';

const GetReview = ({ searchValue, selectedFiscalYear, selectedBranch, dateFilter: externalDateFilter }) => {
    const { translations } = useLanguage();
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [warningMessage, setWarningMessage] = useState("");
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const [reviewData, setReviewData] = useState([]);
    const [kpis, setKpis] = useState({
        totalReviews: 0,
        avgRating: '0.0',
        fiveStarCount: 0,
        positivePercent: '0%',
    });
    const dateFilter = externalDateFilter || { fromDate: null, toDate: null };
    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState('createdAt');
    const [sortDirection, setSortDirection] = useState("desc");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setCurrentPage(1);
    }, [dateFilter.fromDate, dateFilter.toDate, selectedFiscalYear, selectedBranch, debouncedSearch]);

    useEffect(() => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        const fetchReviewData = async () => {
            if (!selectedBranch || !selectedFiscalYear) {
                setReviewData([]);
                setTotalRecords(0);
                setTotalPages(1);
                setKpis({ totalReviews: 0, avgRating: '0.0', fiveStarCount: 0, positivePercent: '0%' });
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                let url = `${adminPanelBackendPath}/Owner/Report/GetReviews/${ownerId}/${selectedFiscalYear}/${selectedBranch}`;
                const params = new URLSearchParams();
                if (dateFilter.fromDate) params.append('fromDate', dateFilter.fromDate);
                if (dateFilter.toDate) params.append('toDate', dateFilter.toDate);
                params.append('page', String(currentPage));
                params.append('limit', String(pageSize));
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                url += `?${params.toString()}`;

                const response = await fetch(url, {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });

                const result = await response.json();
                if (HandleUnauthorized(result, logoutUser, navigate)) return;
                if (response.ok) {
                    const revs = Array.isArray(result?.reviews) ? result.reviews : [];
                    setReviewData(revs);
                    if (result?.kpis) setKpis(result.kpis);
                    setTotalRecords(result.totalRecords !== undefined ? result.totalRecords : revs.length);
                    setTotalPages(result.totalPages !== undefined ? result.totalPages : Math.ceil((result.totalRecords || revs.length) / pageSize) || 1);
                } else {
                    const errorMessages = {
                        "Owner not found": translations.ownernotfound,
                        "Server error": translations.servererror
                    };
                    setWarningMessage(errorMessages[result.message] || result.message || translations.servererror);
                    setShowWarning(true);
                }
            } catch {
                setWarningMessage(translations.servererror);
                setShowWarning(true);
            } finally {
                setLoading(false);
            }
        };

        fetchReviewData();
    }, [navigate, logoutUser, ownerId, token, adminPanelBackendPath, selectedBranch, selectedFiscalYear, dateFilter.fromDate, dateFilter.toDate, currentPage, pageSize, debouncedSearch, sortColumn, sortDirection]);

    const sortReviews = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        {!loading && (
            <div className="kpi-summary-cards">
                <div className="kpi-card">
                    <div className="kpi-info">
                        <div className="kpi-title">{translations.totalreviews}</div>
                        <div className="kpi-value highlight">{kpis.totalReviews.toLocaleString()}</div>
                    </div>
                    <div className="kpi-icon-box">
                        <RateReviewIcon />
                    </div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-info">
                        <div className="kpi-title">{translations.averagerating}</div>
                        <div className="kpi-value revenue">{kpis.avgRating} ★</div>
                    </div>
                    <div className="kpi-icon-box">
                        <StarIcon />
                    </div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-info">
                        <div className="kpi-title">{translations.fivestarreviews}</div>
                        <div className="kpi-value positive">{kpis.fiveStarCount}</div>
                    </div>
                    <div className="kpi-icon-box">
                        <ThumbUpIcon />
                    </div>
                </div>
                <div className="kpi-card">
                    <div className="kpi-info">
                        <div className="kpi-title">{translations.satisfactionrate}</div>
                        <div className="kpi-value primary">{kpis.positivePercent}</div>
                    </div>
                    <div className="kpi-icon-box">
                        <SentimentSatisfiedAltIcon />
                    </div>
                </div>
            </div>
        )}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={5} rows={8} />
            ) : (
                <table className="reviewtable">
                    <thead>
                        <tr>
                            <th onClick={() => sortReviews('orderno')}>{translations.orderno} {renderSortIcon('orderno')}</th>
                            <th onClick={() => sortReviews('createdAtFormatted')}>{translations.date} {renderSortIcon('createdAtFormatted')}</th>
                            <th onClick={() => sortReviews('customername')}>{translations.Customer} {renderSortIcon('customername')}</th>
                            <th onClick={() => sortReviews('rating')}>{translations.rating} {renderSortIcon('rating')}</th>
                            <th>{translations.Review}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {reviewData.length > 0 ? (
                            reviewData.map((review, index) => (
                                <tr key={index}>
                                    <td># {review.orderno}</td>
                                    <td>{review.createdAtFormatted}</td>
                                    <td>{review.customername}</td>
                                    <td>
                                        <div className="rating-cell">
                                            {review.rating} <StarIcon fontSize="small" />
                                        </div>
                                    </td>
                                    <td>{review.review || "-"}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="5">{translations.noreviewsfound}</td>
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
            onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}
            totalRecords={totalRecords}
        />
    </>);
};

export default GetReview;