import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import LanguageIcon from '@mui/icons-material/Language';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import Tooltip from '@mui/material/Tooltip';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Main/Business/getbusiness.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import useDebounce from '../../../Hooks/useDebounce';

const GetBusiness = ({ searchValue = "" }) => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const websiteDomain = (import.meta.env.VITE_WEBSITE_DOMAIN || "").replace(/^\.+/, "");

    const getWebsiteUrl = (subdomain) => {
        if (!subdomain || !websiteDomain) return "";
        return `https://${subdomain}.${websiteDomain}`;
    };

    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [businesses, setBusinesses] = useState([]);
    const [selectedBusiness, setSelectedBusiness] = useState(null);
    const token = localStorage.getItem(tokenname);
    const [sortColumn, setSortColumn] = useState("businessname");
    const [sortDirection, setSortDirection] = useState("asc");
    const [isDeleting, setIsDeleting] = useState(false);

    const debouncedSearch = useDebounce(searchValue, 350);

    // Reset pagination to page 1 whenever search or page size changes
    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, pageSize]);

    const fetchBusinesses = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setLoading(true);
            const queryParams = new URLSearchParams();
            queryParams.set("page", currentPage);
            queryParams.set("limit", pageSize);
            if (sortColumn) queryParams.set("sortBy", sortColumn);
            if (sortDirection) queryParams.set("order", sortDirection);
            if (debouncedSearch?.trim()) queryParams.set("search", debouncedSearch.trim());

            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBusinesses/${ownerId}?${queryParams.toString()}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                if (data && typeof data.totalRecords === "number") {
                    setBusinesses(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setBusinesses(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else {
                    setBusinesses([]);
                    setTotalRecords(0);
                    setTotalPages(1);
                }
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
    }, [navigate, ownerId, token, logoutUser, adminPanelBackendPath, translations, currentPage, pageSize, sortColumn, sortDirection, debouncedSearch]);

    useEffect(() => {
        fetchBusinesses();
    }, [fetchBusinesses]);

    const handleBranchCountClick = (business) => {
        navigate(`/Management/BusinessOverview/${business._id}`, { state: { activeTab: 1 } });
    };

    const sortBusinesses = (column) => {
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

    const visibleBusinesses = businesses;

    const handleEditClick = (_id) => navigate(`/Management/EditBusiness/${_id}`);

    const handleBusinessOverviewClick = (businessId) => {
        navigate(`/Management/BusinessOverview/${businessId}`);
    };

    const handleDeleteClick = (business) => {
        setIsModalOpen(true);
        setSelectedBusiness(business);
    };

    const handleStatusChange = async (business) => {
        setLoading(true);
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !business.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/UpdateBusiness_status/${ownerId}/${business._id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({ status: updatedStatus }),
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setBusinesses(businesses.map(b => b.businessid === business.businessid ? { ...b, status: updatedStatus } : b));
                setSuccessMessage(` ${updatedStatus ? translations.businessstatusactive : translations.businessstatusinactive}`);
            } else {
                const errorMessages = {
                    "Business limit exceeded. You have reached the maximum limit of businesses for your current plan.": translations.businessstatuslimitexceeded,
                    "Error updating usage limits. Business status was updated but usage limits could not be updated.": translations.errorupdatingbusinessstatususagelimits,
                    "You do not have an active subscription. Please subscribe to a plan first.": translations.noactivesubscription,
                    "Business not found": translations.businessnotfound,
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

    const DeleteBusiness = async (businessId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/DeleteBusiness/${ownerId}/${businessId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setBusinesses(businesses.filter(b => b._id !== businessId));
                setIsModalOpen(false);
                setSuccessMessage(translations.deletebusinesssuccessfull);
            } else {
                const errorMessages = {
                    "Error updating usage limits. Business was deleted but usage limits could not be updated.": translations.errorupdatingbusinessdeleteusagelimits,
                    "Business not found": translations.businessnotfound,
                    "Cannot Delete Business because it is being used in a Branch.": translations.notdeletebecasuebranchcreated,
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
                <TableSkeleton columns={5} rows={8} hasAvatar />
            ) : (
                <table className="businesstable">
                    <thead>
                        <tr>
                            <th onClick={() => sortBusinesses("businessname")}>{translations.Business} {renderSortIcon("businessname")}</th>
                            <th onClick={() => sortBusinesses("subdomain")}>{translations.website} {renderSortIcon("subdomain")}</th>
                            <th>{translations.Branches}</th>
                            <th onClick={() => sortBusinesses("status")}> {translations.status} {renderSortIcon("status")}</th>
                            <th>{translations.action}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleBusinesses.length > 0 ? (
                            visibleBusinesses.map((business) => {
                                const websiteUrl = getWebsiteUrl(business.subdomain);
                                return (
                                    <tr key={business.businessid}>
                                        <td>
                                            <div className="container" onClick={() => handleBusinessOverviewClick(business._id)}>
                                                <img src={business.imageUrl} alt={business.businessname} loading="lazy" decoding="async" />
                                                <Tooltip title={translations.viewdetails} arrow>
                                                    <span>{business.businessname}</span>
                                                </Tooltip>
                                            </div>
                                        </td>
                                        <td>
                                            {websiteUrl ? (
                                                <Tooltip title={`${translations.openwebsite}: ${websiteUrl}`} arrow>
                                                    <a
                                                        href={websiteUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="business-website-link"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <LanguageIcon className="website-icon" />
                                                        <span className="website-text">{business.subdomain}.{websiteDomain}</span>
                                                        <OpenInNewIcon className="open-icon" />
                                                    </a>
                                                </Tooltip>
                                            ) : (
                                                <span className="no-website-text">-</span>
                                            )}
                                        </td>
                                        <td>
                                            <Tooltip title={business.branchCount > 0 ? translations.clicktoviewbranches : ""} arrow>
                                                <span
                                                    className={`branch-count-cell ${business.branchCount > 0 ? 'active' : ''}`}
                                                    onClick={business.branchCount > 0 ? () => handleBranchCountClick(business) : undefined}
                                                >
                                                    {business.branchCount}
                                                </span>
                                            </Tooltip>
                                        </td>
                                        <td>
                                            <CustomSwitch checked={business.status} onChange={() => handleStatusChange(business)} />
                                        </td>
                                        <td>
                                            <EditButton onClick={() => handleEditClick(business._id)} />
                                            <DeleteButton onClick={() => handleDeleteClick(business)} />
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td colSpan="5">{translations.nobusinessfound}</td>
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
        {isModalOpen && (
            <DeleteModal
                open={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onDelete={() => DeleteBusiness(selectedBusiness._id)}
                name={`${selectedBusiness?.businessname}`}
                message={translations.Business}
                headingname={translations.deletebusiness}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
}

export default GetBusiness;