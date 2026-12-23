import { ArrowDownward, ArrowUpward, Download as DownloadIcon, UnfoldMore } from '@mui/icons-material';
import EditButton from '../../../Pages/Custom/EditButton';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import { IconButton, Tooltip } from '@mui/material';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import QRCodeStyling from "qr-code-styling";
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import { useLanguage } from '../../../Context/useLanguage';
import { useAuth } from '../../../Middleware/Auth';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import Pagination from '../../../Pages/Custom/Pagination';
import WarningModal from '../../../Pages/Custom/WarningModal';
import "../../../Scss/ManageTables/Table/gettable.scss";
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import usePermissions from '../../../Hooks/usePermissions';
import { useBranchFiscal } from '../../../Context/BranchFiscalContext';
import useDebounce from '../../../Hooks/useDebounce';

const generateStyledQRCode = async (data, logoSrc) => {
    const desiredQrCodeSize = 256;
    const logoSizeRatio = 0.35;
    const logoSize = desiredQrCodeSize * logoSizeRatio;
    const starbucksGreen = '#13ba1b';

    const qrCodeBase = new QRCodeStyling({
        width: desiredQrCodeSize,
        height: desiredQrCodeSize,
        data: data,
        dotsOptions: {
            color: starbucksGreen,
            type: "square"
        },
        cornersSquareOptions: {
            color: starbucksGreen,
            type: "extra-rounded"
        },
        cornersDotOptions: {
            color: starbucksGreen,
            type: "dot"
        },
    });

    const tempDivForBaseQr = document.createElement('div');
    qrCodeBase.append(tempDivForBaseQr);
    await new Promise(resolve => setTimeout(resolve, 100));

    const baseCanvas = tempDivForBaseQr.querySelector('canvas');
    if (!baseCanvas) {
        tempDivForBaseQr.remove();
    }

    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = desiredQrCodeSize;
    finalCanvas.height = desiredQrCodeSize;
    const ctx = finalCanvas.getContext('2d');

    ctx.drawImage(baseCanvas, 0, 0, desiredQrCodeSize, desiredQrCodeSize);

    tempDivForBaseQr.remove();

    const logo = new Image();
    logo.src = logoSrc;

    return new Promise((resolve) => {
        logo.onload = () => {
            const centerX = desiredQrCodeSize / 2;
            const centerY = desiredQrCodeSize / 2;
            const logoRadius = logoSize / 2;

            const backgroundCircleRadius = logoRadius + 5;

            let scaledWidth;
            let scaledHeight;
            const logoAspectRatio = logo.naturalWidth / logo.naturalHeight;
            const containerSize = logoSize;

            if (logoAspectRatio > 1) {
                scaledWidth = containerSize;
                scaledHeight = containerSize / logoAspectRatio;
            } else {
                scaledHeight = containerSize;
                scaledWidth = containerSize * logoAspectRatio;
            }

            const scaledLogoX = centerX - scaledWidth / 2;
            const scaledLogoY = centerY - scaledHeight / 2;

            ctx.save();
            ctx.beginPath();
            ctx.arc(centerX, centerY, backgroundCircleRadius, 0, Math.PI * 2, false);
            ctx.closePath();
            ctx.clip();
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
            ctx.restore();

            ctx.save();
            ctx.beginPath();
            ctx.arc(centerX, centerY, logoRadius, 0, Math.PI * 2, false);
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(logo, scaledLogoX, scaledLogoY, scaledWidth, scaledHeight);
            ctx.restore();

            resolve(finalCanvas.toDataURL('image/png'));
        };
        logo.onerror = (error) => {
            console.log("Error loading logo image:", error);
        };
    });
};

const GetTable = ({ searchValue = "", selectedBranch: propSelectedBranch }) => {
    const { logoutUser, ownerId } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { canEdit, canDelete } = usePermissions();
    const debouncedSearch = useDebounce(searchValue, 350);
    const { selectedBranch: contextBranch } = useBranchFiscal();
    const selectedBranch = propSelectedBranch !== undefined ? propSelectedBranch : contextBranch;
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
    const [tables, setTables] = useState([]);
    const [selectedTable, setSelectedTable] = useState(null);
    const [subdomain, setSubdomain] = useState("");
    const token = localStorage.getItem(tokenname);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState("asc");
    const [isDeleting, setIsDeleting] = useState(false);

    const fetchTables = useCallback(async () => {
        if (!CheckToken(token, logoutUser, navigate)) {
            setLoading(false);
            return;
        }
        if (!selectedBranch) {
            setTables([]);
            setTotalRecords(0);
            setTotalPages(1);
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: String(currentPage),
                limit: String(pageSize),
            });
            if (debouncedSearch && debouncedSearch.trim()) params.append("search", debouncedSearch.trim());
            if (sortColumn) {
                params.append("sortBy", sortColumn);
                params.append("order", sortDirection);
            }

            const response = await fetch(`${adminPanelBackendPath}/Owner/ManageTable/GetTable/${ownerId}/${selectedBranch}?${params.toString()}`, {
                method: "GET",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setSubdomain(data?.subdomain || "");
                if (data && typeof data.totalRecords === "number") {
                    const tableList = Array.isArray(data.tables) ? data.tables : (Array.isArray(data.data) ? data.data : []);
                    setTables(tableList);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data)) {
                    setTables(data);
                    setTotalRecords(data.length);
                    setTotalPages(Math.ceil(data.length / pageSize) || 1);
                } else if (Array.isArray(data?.tables)) {
                    setTables(data.tables);
                    setTotalRecords(data.tables.length);
                    setTotalPages(Math.ceil(data.tables.length / pageSize) || 1);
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
    }, [currentPage, pageSize, debouncedSearch, sortColumn, sortDirection, navigate, ownerId, token, logoutUser, adminPanelBackendPath, translations, selectedBranch]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedBranch, debouncedSearch]);

    useEffect(() => {
        fetchTables();
    }, [fetchTables]);

    const sortTables = (column) => {
        const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc";
        setSortColumn(column);
        setSortDirection(direction);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === "asc" ? (
            <ArrowUpward fontSize="small" />
        ) : (
            <ArrowDownward fontSize="small" />
        );
    };

    const visibleTables = tables;

    const handleEditClick = (_id) => navigate(`/ManageTables/EditTable/${_id}`);

    const handleDeleteClick = (table) => {
        setIsModalOpen(true);
        setSelectedTable(table);
    };

    const handleStatusChange = async (table) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        try {
            const updatedStatus = !table.status;
            const response = await fetch(`${adminPanelBackendPath}/Owner/ManageTable/UpdateTable_status/${ownerId}/${table._id}`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
                body: JSON.stringify({ status: updatedStatus }),
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setTables(tables.map(a => a._id === table._id ? { ...a, status: updatedStatus } : a));
                setSuccessMessage(` ${updatedStatus ? translations.tablestatusactive : translations.tablestatusinactive}`);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Table not found": translations.tablenotfound,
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

    const DeleteTables = async (tableId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(`${adminPanelBackendPath}/Owner/ManageTable/DeleteTable/${ownerId}/${tableId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "x-user": "admin" },
            });
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;
            if (response.ok) {
                setTables(tables.filter(a => a._id !== tableId));
                setIsModalOpen(false);
                setSuccessMessage(translations.deletetablesuccessfull);
            } else {
                const errorMessages = {
                    "Owner not found": translations.ownernotfound,
                    "Table not found": translations.tablenotfound,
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

    const downloadQRCode = async (table) => {
        try {
            if (!CheckToken(token, logoutUser, navigate)) return;
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/ManageTable/GenerateTableQR/${ownerId}/${table.branchid}/${table._id}`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "x-user": "admin",
                    },
                }
            );
            const resData = await response.json();
            if (HandleUnauthorized(resData, logoutUser, navigate)) return;
            if (!response.ok || !resData?.qrToken) {
                throw new Error(resData?.message || "Failed to generate signed QR token");
            }

            const signedToken = resData.qrToken;
            const websiteDomain = (import.meta.env.VITE_WEBSITE_DOMAIN || "").replace(/^\.+/, "");
            const protocol = typeof window !== "undefined" && window.location.protocol ? `${window.location.protocol}//` : "https://";

            const qrTargetUrl = subdomain && websiteDomain
                ? `${protocol}${subdomain}.${websiteDomain}/?data=${encodeURIComponent(signedToken)}`
                : (websiteDomain
                    ? `${protocol}${websiteDomain}/?data=${encodeURIComponent(signedToken)}`
                    : signedToken);

            const qrCodeImage = await generateStyledQRCode(qrTargetUrl, '/logo.png');

            const link = document.createElement('a');
            link.href = qrCodeImage;
            link.download = `table_${table.tableno}_qrcode.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch {
            setWarningMessage(translations.qrcodegenerationerror);
            setShowWarning(true);
        }
    };

    return (<>
        {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
        <div className="tablediv">
            {loading ? (
                <TableSkeleton columns={6} rows={8} hasAvatar />
            ) : (
                <table className="table-table">
                    <thead>
                        <tr>
                            <th onClick={() => sortTables("tableno")}> {translations.tableno} {renderSortIcon("tableno")} </th>
                            <th onClick={() => sortTables("areaname")}> {translations.area} {renderSortIcon("areaname")} </th>
                            <th onClick={() => sortTables("capacity")}> {translations.capacity} {renderSortIcon("capacity")} </th>
                            <th onClick={() => sortTables("availiblity")}> {translations.availabilitystatus || translations.availability} {renderSortIcon("availiblity")} </th>
                            <th onClick={() => sortTables("status")}>{translations.status} {renderSortIcon("status")}</th>
                            <th>{translations.action}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleTables.length > 0 ? (
                            visibleTables.map((table) => (
                                <tr key={table._id}>
                                    <td>{table.tableno}</td>
                                    <td>{table.areaname}</td>
                                    <td>{table.capacity}</td>
                                    <td>
                                        {(() => {
                                            const availStatus = (table.availiblity || 'Available').trim();
                                            const statusKey = availStatus.toLowerCase();
                                            return (
                                                <span className={`availability-badge ${statusKey}`}>
                                                    {availStatus}
                                                </span>
                                            );
                                        })()}
                                    </td>
                                    <td>
                                        <CustomSwitch checked={table.status} onChange={() => handleStatusChange(table)} disabled={!canEdit('table')} />
                                    </td>
                                    <td>
                                        <Tooltip title={translations.downloadqrcode} arrow>
                                            <span>
                                                <IconButton onClick={() => downloadQRCode(table)} aria-label={translations.downloadqrcode} className="download-icon">
                                                    <DownloadIcon fontSize="small" />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                        {canEdit('table') && <EditButton onClick={() => handleEditClick(table._id)} />}
                                        {canDelete('table') && <DeleteButton onClick={() => handleDeleteClick(table)} />}
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="6">{translations.notablesfound}</td>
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
                onDelete={() => DeleteTables(selectedTable._id)}
                name={`${selectedTable?.tableno}`}
                message={translations.table}
                headingname={translations.deletetable}
                isLoading={isDeleting}
            />
        )}
        {successMessage && (<AlertMessage message={successMessage} onClose={() => setSuccessMessage("")} />)}
    </>);
}

export default GetTable;