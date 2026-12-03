import { ArrowDownward, ArrowUpward, Restaurant as RestaurantIcon, PointOfSale as PointOfSaleIcon, Schedule as ScheduleIcon, UnfoldMore } from '@mui/icons-material';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import { IconButton, Tooltip } from '@mui/material';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import LoadingSpinner from '../../../Pages/Custom/LoadingSpinner';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Main/Branch/getbranch.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import usePermissions from '../../../Hooks/usePermissions';
import useDebounce from '../../../Hooks/useDebounce';

const GetBranch = ({ searchValue = "" }) => {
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
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState(null);
    const token = localStorage.getItem(tokenname);
    const [sortColumn, setSortColumn] = useState("branchname");
    const [sortDirection, setSortDirection] = useState("asc");
    const [isDeleting, setIsDeleting] = useState(false);

    const debouncedSearch = useDebounce(searchValue, 350);

    // Reset pagination to page 1 whenever search or page size changes
    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, pageSize]);

    const fetchBranches = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setLoading(true);
            const queryParams = new URLSearchParams();
            queryParams.set("page", currentPage);
            queryParams.set("limit", pageSize);
            if (sortColumn) queryParams.set("sortBy", sortColumn);
            if (sortDirection) queryParams.set("order", sortDirection);
            if (debouncedSearch?.trim()) queryParams.set("search", debouncedSearch.trim());

            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/GetBranches/${ownerId}?${queryParams.toString()}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                if (data && typeof data.totalRecords === "number") {
                    setBranches(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setBranches(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else {
                    setBranches([]);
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
    }, [navigate, ownerId, token, logoutUser, translations, adminPanelBackendPath, currentPage, pageSize, sortColumn, sortDirection, debouncedSearch]);

    useEffect(() => {
        fetchBranches();
    }, [fetchBranches]);

    const sortBranches = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? <ArrowUpward fontSize="small" /> : <ArrowDownward fontSize="small" />;
    };

    const visibleBranches = branches;

    const handleEditClick = (_id) => navigate(`/Management/EditBranch/${_id}`);

    const handleBranchNameClick = (_id) => navigate(`/Management/BranchOverview/${_id}`);

    const handleTimeslotsClick = (_id) => navigate(`/Management/BranchOverview/${_id}`, { state: { activeTab: 1 } });

    const handleDeleteClick = (branch) => {
        setIsModalOpen(true);
        setSelectedBranch(branch);
    };

    const handleKotStationsClick = (branch) => {
        const isBranchActive = branch?.status === true || branch?.status === 'true';
        if (!isBranchActive) return;
        navigate(`/Management/BranchOverview/${branch._id}`, { state: { activeTab: 4 } });
    };

    const handlePosStationsClick = (branch) => {
        const isBranchActive = branch?.status === true || branch?.status === 'true';
        if (!isBranchActive) return;
        navigate(`/Management/BranchOverview/${branch._id}`, { state: { activeTab: 5 } });
    };

    const handleStatusChange = async (branch) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !branch.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/UpdateBranch_status/${ownerId}/${branch._id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({ status: updatedStatus }),
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setBranches(branches.map(b => b.branchid === branch.branchid ? { ...b, status: updatedStatus } : b));
                setSuccessMessage(` ${updatedStatus ? translations.branchstatusactive : translations.branchstatusinactive}`);
            } else {
                const errorMessages = {
                    "Branch limit exceeded. You have reached the maximum limit of branches for your current plan.": translations.branchlimitexceeded,
                    "Error updating usage limits. Branch status was updated but usage limits could not be updated.": translations.errorupdatingbranchstatususagelimits,
                    "You do not have an active subscription. Please subscribe to a plan first.": translations.noactivesubscription,
                    "Owner not found": translations.ownernotfound,
                    "Branch not found": translations.branchnotfound,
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

    const DeleteBranch = async (branchId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Main/DeleteBranch/${ownerId}/${branchId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const result = await response.json();
            if (HandleUnauthorized(result, logoutUser, navigate)) return;
            if (response.ok) {
                setBranches(branches.filter(b => b._id !== branchId));
                setIsModalOpen(false);
                setSuccessMessage(translations.deletebranchsuccessfull);
            } else {
                const errorMessages = {
                    "Error updating usage limits. Branch was deleted but usage limits could not be updated.": translations.errorupdatingbranchdeleteusagelimits,
                    "Branch not found": translations.branchnotfound,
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
            {loading ? <LoadingSpinner /> : (
                <table className="branchtable">
                    <thead>
                        <tr>
                            <th onClick={() => sortBranches("branchname")}>{translations.branch} {renderSortIcon("branchname")}</th>
                            <th onClick={() => sortBranches("businessname")}>{translations.Business} {renderSortIcon("businessname")}</th>
                            <th onClick={() => sortBranches("phone")}>{translations.phone} {renderSortIcon("phone")}</th>
                            <th onClick={() => sortBranches("status")}>{translations.status} {renderSortIcon("status")}</th>
                            <th>{translations.action}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleBranches.length > 0 ? (
                            visibleBranches.map((branch) => {
                                const isBranchActive = branch.status === true || branch.status === 'true';
                                return (
                                    <tr key={branch.branchid}>
                                        <td>
                                            <div className="container" onClick={() => handleBranchNameClick(branch._id)}>
                                                <img src={branch.imageUrl} alt={branch.branchname} loading="lazy" decoding="async" />
                                                <Tooltip title={translations.viewdetails} arrow>
                                                    <span>{branch.branchname}</span>
                                                </Tooltip>
                                            </div>
                                        </td>
                                        <td>{branch.businessname}</td>
                                        <td>{branch.phone}</td>
                                        <td>
                                            <CustomSwitch checked={branch.status} onChange={() => handleStatusChange(branch)} disabled={!canEdit('branch')} />
                                        </td>
                                        <td>
                                            {canEdit('branch') && <EditButton onClick={() => handleEditClick(branch._id)} />}
                                            <Tooltip title={translations.timeslots} arrow>
                                                <span>
                                                    <IconButton size="small" onClick={() => handleTimeslotsClick(branch._id)} aria-label={translations.timeslots} className="timeslots-icon">
                                                        <ScheduleIcon fontSize="small" />
                                                    </IconButton>
                                                </span>
                                            </Tooltip>
                                            <Tooltip title={!isBranchActive ? translations.branchinactive : translations.kotstations} arrow>
                                                <span>
                                                    <IconButton
                                                        size="small"
                                                        type="button"
                                                        onClick={() => handleKotStationsClick(branch)}
                                                        aria-label={translations.kotstations}
                                                        className="copy-kot-icon"
                                                        disabled={!isBranchActive}
                                                    >
                                                        <RestaurantIcon fontSize="small" />
                                                    </IconButton>
                                                </span>
                                            </Tooltip>
                                            <Tooltip title={!isBranchActive ? translations.branchinactive : translations.posstations} arrow>
                                                <span>
                                                    <IconButton
                                                        size="small"
                                                        type="button"
                                                        onClick={() => handlePosStationsClick(branch)}
                                                        aria-label={translations.posstations}
                                                        className="copy-pos-icon"
                                                        disabled={!isBranchActive}
                                                    >
                                                        <PointOfSaleIcon fontSize="small" />
                                                    </IconButton>
                                                </span>
                                            </Tooltip>
                                            {canDelete('branch') && <DeleteButton onClick={() => handleDeleteClick(branch)} />}
                                        </td>
                                    </tr>
                                )
                            })
                        ) : <tr><td colSpan="5">{translations.nobranchesfound}</td></tr>}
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
                onDelete={() => DeleteBranch(selectedBranch._id)}
                name={`${selectedBranch?.branchname}`}
                message={translations.branch}
                headingname={translations.deletebranch}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
};

export default GetBranch;