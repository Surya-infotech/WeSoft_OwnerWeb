import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import StorefrontIcon from '@mui/icons-material/Storefront';
import { IconButton } from '@mui/material';
import Tooltip from '@mui/material/Tooltip';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import EditButton from '../../../Pages/Custom/EditButton';
import Pagination from '../../../Pages/Custom/Pagination';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import ViewButton from '../../../Pages/Custom/ViewButton';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CouponDetailModal from './CouponDetailModal';
import { useLanguage } from '../../../Context/useLanguage';
import useDebounce from '../../../Hooks/useDebounce';
import usePermissions from '../../../Hooks/usePermissions';
import { useAuth } from '../../../Middleware/Auth';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { getCouponActivationError } from '../../../utils/couponFormUtils';
import '../../../Scss/Marketing/Coupon/getcoupon.scss';

const GetCoupon = ({ searchValue = '', businessFilter = 'all', statusFilter = 'all' }) => {
    const navigate = useNavigate();
    const { logoutUser, ownerId } = useAuth();
    const { translations } = useLanguage();
    const { canEdit, canDelete } = usePermissions();

    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const token = localStorage.getItem(tokenname);

    const debouncedSearch = useDebounce(searchValue, 300);

    const [loading, setLoading] = useState(true);
    const [coupons, setCoupons] = useState([]);
    const [ownerTimeZone, setOwnerTimeZone] = useState('UTC');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedCoupon, setSelectedCoupon] = useState(null);
    const [viewCoupon, setViewCoupon] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [sortColumn, setSortColumn] = useState('createdAt');
    const [sortDirection, setSortDirection] = useState('desc');

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, businessFilter, statusFilter]);

    const fetchCoupons = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate) || !ownerId) return;
        try {
            setLoading(true);
            const params = new URLSearchParams();
            if (businessFilter && businessFilter !== 'all') params.append('businessid', businessFilter);
            if (statusFilter && statusFilter !== 'all') params.append('status', statusFilter);
            if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());

            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Marketing/GetAllCoupons/${ownerId}?${params.toString()}`,
                {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                setCoupons(Array.isArray(data?.coupons) ? data.coupons : []);
                if (data?.timeZone) {
                    setOwnerTimeZone(data.timeZone);
                }
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [adminPanelBackendPath, ownerId, token, logoutUser, navigate, businessFilter, statusFilter, debouncedSearch, translations.servererror]);

    useEffect(() => {
        fetchCoupons();
    }, [fetchCoupons]);

    const handleSort = (column) => {
        if (sortColumn === column) {
            setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortColumn(column);
            setSortDirection('asc');
        }
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const sortedCoupons = useMemo(() => {
        const list = [...coupons];
        list.sort((a, b) => {
            let valA = a[sortColumn];
            let valB = b[sortColumn];
            if (sortColumn === 'status') {
                valA = a.status ? 1 : 0;
                valB = b.status ? 1 : 0;
            } else {
                valA = String(valA || '').toLowerCase();
                valB = String(valB || '').toLowerCase();
            }
            if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
            if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });
        return list;
    }, [coupons, sortColumn, sortDirection]);

    const totalRecords = sortedCoupons.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
    const visibleCoupons = sortedCoupons.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    const handleEditClick = (id) => navigate(`/Marketing/EditCoupon/${id}`);

    const handleDeleteClick = (coupon) => {
        setSelectedCoupon(coupon);
        setIsModalOpen(true);
    };

    const handleStatusChange = async (coupon) => {
        if (!canEdit('coupon')) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        const nextStatus = !coupon.status;

        if (nextStatus) {
            const activationError = getCouponActivationError({
                endDate: coupon.endDate,
                usageLimitType: coupon.usageLimitType,
                usageLimit: coupon.usageLimit,
                usedCount: coupon.usedCount,
                status: true,
                timeZone: ownerTimeZone,
                translations,
            });
            if (activationError) {
                setWarningMessage(activationError);
                setShowWarning(true);
                return;
            }
        }

        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Marketing/ToggleCouponStatus/${ownerId}/${coupon._id}`,
                {
                    method: 'PATCH',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'x-user': 'admin' },
                    body: JSON.stringify({ status: nextStatus }),
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setCoupons((prev) =>
                    prev.map((c) =>
                        c._id === coupon._id
                            ? {
                                ...c,
                                status: nextStatus,
                            }
                            : c
                    )
                );
                setSuccessMessage(nextStatus ? translations.couponstatusactive : translations.couponstatusinactive);
            } else {
                if (nextStatus && ['expired', 'usage_limit', 'both'].includes(data?.code)) {
                    setCoupons((prev) =>
                        prev.map((c) => (c._id === coupon._id ? { ...c, status: false } : c))
                    );
                }
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const handleDeleteCoupon = async (couponId) => {
        if (!couponId) return;
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/Marketing/DeleteCoupon/${ownerId}/${couponId}`,
                {
                    method: 'DELETE',
                    headers: { Authorization: `Bearer ${token}`, 'x-user': 'admin' },
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setCoupons((prev) => prev.filter((c) => c._id !== couponId));
                setIsModalOpen(false);
                setSuccessMessage(translations.deletecouponsuccessfull);
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsDeleting(false);
            setIsModalOpen(false);
        }
    };

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={9} rows={8} />
                ) : (
                    <table className="coupontable">
                        <thead>
                            <tr>
                                <th onClick={() => handleSort('couponcode')}>
                                    {translations.couponcode} {renderSortIcon('couponcode')}
                                </th>
                                <th onClick={() => handleSort('couponname')}>
                                    {translations.couponname} {renderSortIcon('couponname')}
                                </th>
                                <th onClick={() => handleSort('couponLevel')}>
                                    {translations.couponscope} {renderSortIcon('couponLevel')}
                                </th>
                                <th onClick={() => handleSort('businessname')}>
                                    {translations.businessname} {renderSortIcon('businessname')}
                                </th>
                                <th>{translations.Branches}</th>
                                <th onClick={() => handleSort('startDate')}>
                                    {translations.startdate} {renderSortIcon('startDate')}
                                </th>
                                <th onClick={() => handleSort('endDate')}>
                                    {translations.enddate} {renderSortIcon('endDate')}
                                </th>
                                <th onClick={() => handleSort('status')}>
                                    {translations.status} {renderSortIcon('status')}
                                </th>
                                <th>{translations.action}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleCoupons.length > 0 ? (
                                visibleCoupons.map((coupon) => {
                                    const branchNames = (coupon.branchDetails || []).map((b) => b.branchname).filter(Boolean);
                                    const branchCount = branchNames.length || (coupon.branchids || []).length;

                                    return (
                                        <tr key={coupon._id}>
                                            <td>
                                                <span className="coupon-code-pill">{coupon.couponcode}</span>
                                            </td>
                                            <td>{coupon.couponname || '-'}</td>
                                            <td>
                                                <span className={`coupon-scope-badge ${coupon.couponLevel === 'branch' ? 'branch' : 'business'}`}>
                                                    {coupon.couponLevel === 'branch' ? <LocationOnIcon /> : <StorefrontIcon />}
                                                    <span>
                                                        {coupon.couponLevel === 'branch'
                                                            ? translations.branchlevel
                                                            : translations.businesslevel}
                                                    </span>
                                                </span>
                                            </td>
                                            <td>{coupon.businessname || '-'}</td>
                                            <td>
                                                {coupon.couponLevel === 'branch' ? (
                                                    branchCount > 1 ? (
                                                        <Tooltip title={branchNames.join(', ')} arrow>
                                                            <span
                                                                className="branch-count"
                                                                onClick={() => setViewCoupon(coupon)}
                                                            >
                                                                {branchCount}
                                                            </span>
                                                        </Tooltip>
                                                    ) : (
                                                        branchNames[0] || String(branchCount || '-')
                                                    )
                                                ) : (
                                                    translations.allbranches
                                                )}
                                            </td>
                                            <td>{coupon.startDateFormatted || coupon.startDate || '-'}</td>
                                            <td>{coupon.endDateFormatted || coupon.endDate || '-'}</td>
                                            <td>
                                                <CustomSwitch
                                                    checked={Boolean(coupon.status)}
                                                    onChange={() => handleStatusChange(coupon)}
                                                    disabled={!canEdit('coupon')}
                                                />
                                            </td>
                                            <td>
                                                <ViewButton onClick={() => setViewCoupon(coupon)} />
                                                <Tooltip title={translations.couponusagereport} arrow>
                                                    <IconButton
                                                        size="small"
                                                        className="edit-icon"
                                                        onClick={() => {
                                                            const singleBranchId =
                                                                coupon.couponLevel === 'branch' &&
                                                                    Array.isArray(coupon.branchids) &&
                                                                    coupon.branchids.length === 1
                                                                    ? coupon.branchids[0]
                                                                    : undefined;
                                                            navigate(
                                                                `/Report/CouponUsageReport?couponId=${coupon._id}`,
                                                                singleBranchId
                                                                    ? { state: { selectedBranchId: singleBranchId } }
                                                                    : undefined
                                                            );
                                                        }}
                                                    >
                                                        <AssessmentOutlinedIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                {canEdit('coupon') && (
                                                    <EditButton onClick={() => handleEditClick(coupon._id)} />
                                                )}
                                                {canDelete('coupon') && (
                                                    <DeleteButton onClick={() => handleDeleteClick(coupon)} />
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan="9">{translations.nocouponsfound || translations.nodatafound}</td>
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

            {isModalOpen && (
                <DeleteModal
                    open={isModalOpen}
                    onClose={() => !isDeleting && setIsModalOpen(false)}
                    onDelete={() => handleDeleteCoupon(selectedCoupon?._id)}
                    name={`${selectedCoupon?.couponname || selectedCoupon?.couponcode || ''}`}
                    message={translations.coupon}
                    headingname={translations.deletecoupon}
                    isLoading={isDeleting}
                />
            )}

            <CouponDetailModal
                open={Boolean(viewCoupon)}
                onClose={() => setViewCoupon(null)}
                coupon={viewCoupon}
            />

            {successMessage && <AlertMessage message={successMessage} onClose={() => setSuccessMessage('')} />}
        </>
    );
};

export default GetCoupon;