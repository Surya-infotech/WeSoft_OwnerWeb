import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/Inventory/Units/getunit.scss";
import { useLanguage } from '../../../Context/useLanguage';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import usePermissions from '../../../Hooks/usePermissions';
import useSubscriptionModules from '../../../Hooks/useSubscriptionModules';
import useDebounce from '../../../Hooks/useDebounce';

const GetUnits = ({ searchValue }) => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { canEdit, canDelete } = usePermissions();
    const { hasInventoryAccess } = useSubscriptionModules();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
    const tokenname = import.meta.env.VITE_OWNERTOKEN_NAME;
    const [loading, setLoading] = useState(true);
    const [warningMessage, setWarningMessage] = useState("");
    const [showWarning, setShowWarning] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [units, setUnits] = useState([]);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [selectedUnit, setSelectedUnit] = useState(null);
    const token = localStorage.getItem(tokenname);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [isDeleting, setIsDeleting] = useState(false);

    const debouncedSearch = useDebounce(searchValue, 350);

    const sortUnits = (column) => {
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

    const fetchUnits = async () => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: String(currentPage),
                limit: String(pageSize),
            });
            if (debouncedSearch && debouncedSearch.trim()) {
                params.append("search", debouncedSearch.trim());
            }
            if (sortColumn) {
                params.append("sortBy", sortColumn);
                params.append("order", sortDirection);
            }

            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/GetUnits/${ownerId}?${params.toString()}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                if (data && typeof data.totalRecords === "number") {
                    setUnits(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setUnits(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else {
                    setUnits([]);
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
    };

    useEffect(() => {
        fetchUnits();
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, ownerId, token, adminPanelBackendPath]);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    const visibleUnits = units;

    const handleEditClick = (_id) => navigate(`/Inventory/EditUnit/${_id}`);

    const handleDeleteClick = (unit) => {
        setIsModalOpen(true);
        setSelectedUnit(unit);
    };

    const handleStatusToggle = async (unit) => {
        if (!hasInventoryAccess) return;
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !unit.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/UpdateUnit_status/${ownerId}/${unit._id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({ status: updatedStatus })
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setUnits(units.map(u =>
                    (u._id === unit._id || u.unitid === unit.unitid) ? { ...u, status: updatedStatus } : u
                ));
                setSuccessMessage(updatedStatus ? translations.unitstatusactive : translations.unitstatusinactive);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Unit not found": translations.unitnotfound,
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

    const DeleteUnit = async (unitId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/Inventory/DeleteUnit/${ownerId}/${unitId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setUnits(units.filter(u => u._id !== unitId && u.unitid !== unitId));
                setIsModalOpen(false);
                setSuccessMessage(translations.unitdeletedsuccessfully);
                fetchUnits();
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Unit not found": translations.unitnotfound,
                    "Server error": translations.servererror
                };
                setWarningMessage(errorMessages[data.message] || translations.servererror);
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

    const showActionColumn = hasInventoryAccess && (canEdit('inventoryUnits') || canDelete('inventoryUnits'));

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={4} rows={8} />
            ) : (
                <table className="unittable">
                    <thead>
                        <tr>
                            <th onClick={() => sortUnits("unitname")}> {translations.unit} {renderSortIcon("unitname")} </th>
                            <th onClick={() => sortUnits("unitsymbol")}> {translations.symbol} {renderSortIcon("unitsymbol")} </th>
                            <th onClick={() => sortUnits("status")}> {translations.status} {renderSortIcon("status")} </th>
                            {showActionColumn && <th>{translations.action}</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {visibleUnits.length > 0 ? (
                            visibleUnits.map((unit) => (
                                <tr key={unit._id}>
                                    <td className="font-semibold">{unit.unitname}</td>
                                    <td>{unit.unitsymbol}</td>
                                    <td>
                                        <CustomSwitch
                                            checked={Boolean(unit.status)}
                                            onChange={() => handleStatusToggle(unit)}
                                            disabled={!hasInventoryAccess || !canEdit('inventoryUnits')}
                                        />
                                    </td>
                                    {showActionColumn && (
                                        <td>
                                            <div className="action-icons">
                                                {canEdit('inventoryUnits') && <EditButton onClick={() => handleEditClick(unit._id || unit.unitid)} />}
                                                {canDelete('inventoryUnits') && <DeleteButton onClick={() => handleDeleteClick(unit)} />}
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={showActionColumn ? 4 : 3}>{translations.nounitsfound}</td>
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
                onDelete={() => DeleteUnit(selectedUnit._id)}
                name={`${selectedUnit?.unitname}`}
                message={translations.unit}
                headingname={translations.deleteunit}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
};

export default GetUnits;