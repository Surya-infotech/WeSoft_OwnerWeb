import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import Tooltip from '@mui/material/Tooltip';
import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import useDebounce from '../../../Hooks/useDebounce';
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Marketing/Banner/getbanner.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import usePermissions from '../../../Hooks/usePermissions';

// MUI Icons
import StorefrontIcon from '@mui/icons-material/Storefront';
import LocationOnIcon from '@mui/icons-material/LocationOn';

const GetBanner = ({ searchValue }) => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { canEdit, canDelete } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const debouncedSearch = useDebounce(searchValue, 300);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [banners, setBanners] = useState([]);
    const [selectedBanner, setSelectedBanner] = useState(null);
    const token = localStorage.getItem(tokenname);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    useEffect(() => {
        const fetchBanners = async () => {
            if (!CheckToken(token, logoutUser, navigate)) return;
            try {
                setLoading(true);
                const params = new URLSearchParams();
                params.append('page', String(currentPage));
                params.append('limit', String(pageSize));
                if (debouncedSearch && debouncedSearch.trim()) params.append('search', debouncedSearch.trim());
                if (sortColumn) {
                    params.append('sortBy', sortColumn);
                    params.append('order', sortDirection);
                }
                const response = await fetch(`${adminPanelBackendPath}/Owner/Marketing/GetBanners/${ownerId}?${params.toString()}`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                });
                const data = await response.json();
                if (HandleUnauthorized(data, logoutUser, navigate)) return;
                if (response.ok) {
                    const list = Array.isArray(data) ? data : (data.banners || []);
                    setBanners(list);
                    setTotalRecords(data.totalRecords !== undefined ? data.totalRecords : list.length);
                    setTotalPages(data.totalPages !== undefined ? data.totalPages : Math.ceil((data.totalRecords || list.length) / pageSize) || 1);
                } else {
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
            } finally {
                setLoading(false);
            }
        };

        fetchBanners();
    }, [pageSize, currentPage, debouncedSearch, sortColumn, sortDirection, navigate, ownerId, token, logoutUser, adminPanelBackendPath, translations]);

    const sortBanners = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;

        return sortDirection === "asc" ? (
            <ArrowUpward fontSize="small" />
        ) : (
            <ArrowDownward fontSize="small" />
        );
    };

    const handleEditClick = (_id) => navigate(`/Marketing/EditBanner/${_id}`);

    const handleDeleteClick = (banner) => {
        setIsModalOpen(true);
        setSelectedBanner(banner);
    };

    const handleStatusChange = async (banner) => {
        setLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !banner.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/Marketing/UpdateBanner_status/${ownerId}/${banner._id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({ status: updatedStatus }),
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setBanners(banners.map(b => b._id === banner._id ? { ...b, status: updatedStatus } : b));
                setSuccessMessage(` ${updatedStatus ? translations.bannerstatusactive : translations.bannerstatusinactive}`);
            } else {
                const errorMessages = {
                    "Banner not found": translations.bannernotfound,
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    };

    const DeleteBanner = async (bannerId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Marketing/DeleteBanner/${ownerId}/${bannerId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setBanners(banners.filter(b => b._id !== bannerId));
                setIsModalOpen(false);
                setSuccessMessage(translations.deletebannersuccessfull);
            } else {
                const errorMessages = {
                    "Banner not found": translations.bannernotfound,
                    "Owner not found": translations.ownernotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[result.message] || translations.servererror);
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

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={7} rows={8} hasAvatar />
            ) : (
                <table className="bannertable">
                    <thead>
                        <tr>
                            <th onClick={() => sortBanners("titlePrefix")}>{translations.banner} {renderSortIcon("titlePrefix")}</th>
                            <th onClick={() => sortBanners("bannerLevel")}>{translations.bannerlevel} {renderSortIcon("bannerLevel")}</th>
                            <th onClick={() => sortBanners("tag")}>{translations.bannertag} {renderSortIcon("tag")}</th>
                            <th onClick={() => sortBanners("businessname")}>{translations.business} {renderSortIcon("businessname")}</th>
                            <th onClick={() => sortBanners("branchname")}>{translations.branch} {renderSortIcon("branchname")}</th>
                            <th onClick={() => sortBanners("status")}> {translations.status} {renderSortIcon("status")}</th>
                            <th>{translations.action}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {banners.length > 0 ? (
                            banners.map((banner) => {
                                const isBranchLevel = banner.bannerLevel === "branch";
                                const headline = `${banner.titlePrefix || ""} ${banner.titleHighlight || ""}`.trim() || "-";
                                return (
                                    <tr key={banner._id}>
                                        <td>
                                            <div className="container" onClick={() => handleEditClick(banner._id)}>
                                                <img
                                                    src={banner.image || "/placeholder.png"}
                                                    alt={headline}
                                                    loading="lazy"
                                                    decoding="async"
                                                    onError={(e) => { e.target.src = "/placeholder.png"; }}
                                                />
                                                <Tooltip title={translations.viewdetails} arrow>
                                                    <span>{headline}</span>
                                                </Tooltip>
                                            </div>
                                        </td>
                                        <td>
                                            {isBranchLevel ? (
                                                <span className="banner-scope-badge branch">
                                                    <LocationOnIcon />
                                                    {translations.branchlevel}
                                                </span>
                                            ) : (
                                                <span className="banner-scope-badge business">
                                                    <StorefrontIcon />
                                                    {translations.businesslevel}
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            {banner.tag ? (
                                                <span className="banner-tag-badge">{banner.tag}</span>
                                            ) : "-"}
                                        </td>
                                        <td>{banner.businessname || "-"}</td>
                                        <td>{banner.branchname || "-"}</td>
                                        <td>
                                            <CustomSwitch
                                                checked={banner.status}
                                                onChange={() => handleStatusChange(banner)}
                                                disabled={!canEdit("banner")}
                                            />
                                        </td>
                                        <td>
                                            {canEdit("banner") && <EditButton onClick={() => handleEditClick(banner._id)} />}
                                            {canDelete("banner") && <DeleteButton onClick={() => handleDeleteClick(banner)} />}
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td colSpan="7">{translations.nobannersfound}</td>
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
                onClose={() => setIsModalOpen(false)}
                onDelete={() => DeleteBanner(selectedBanner._id)}
                name={`${selectedBanner?.titlePrefix ? selectedBanner.titlePrefix + ' ' : ''}${selectedBanner?.titleHighlight || ''}`.trim() || 'Banner'}
                message={translations.banner}
                headingname={translations.deletebanner}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
};

export default GetBanner;
