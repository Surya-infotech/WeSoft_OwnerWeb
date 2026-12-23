import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownward, ArrowUpward, UnfoldMore } from '@mui/icons-material';
import { useAuth } from '../../../Middleware/Auth';
import { useLanguage } from '../../../Context/useLanguage';
import useDebounce from '../../../Hooks/useDebounce';
import usePermissions from '../../../Hooks/usePermissions';
import AlertMessage from '../../../Pages/Custom/AlertMessage';
import CustomSwitch from '../../../Pages/Custom/CustomSwitch';
import DeleteButton from '../../../Pages/Custom/DeleteButton';
import DeleteModal from '../../../Pages/Custom/DeleteModal';
import EditButton from '../../../Pages/Custom/EditButton';
import Pagination from '../../../Pages/Custom/Pagination';
import TableSkeleton from '../../../Pages/Custom/TableSkeleton';
import WarningModal from '../../../Pages/Custom/WarningModal';
import CheckToken from '../../../utils/CheckToken';
import HandleUnauthorized from '../../../utils/HandleUnauthorized';
import { formatStaffTime } from '../../../utils/staffDateTimeFormat';
import '../../../Scss/HRMS/ShiftTemplates/getshifttemplates.scss';

const computeNetDurationText = (startHHmm, endHHmm, breakMins = 0) => {
    if (!startHHmm || !endHHmm) return '-';
    const [sh, sm] = String(startHHmm).split(':').map(Number);
    const [eh, em] = String(endHHmm).split(':').map(Number);
    if (!Number.isFinite(sh) || !Number.isFinite(eh)) return '-';
    let diff = (eh * 60 + (em || 0)) - (sh * 60 + (sm || 0));
    if (diff <= 0) diff += 24 * 60;
    const net = Math.max(0, diff - (Number(breakMins) || 0));
    const hrs = Math.floor(net / 60);
    const rem = net % 60;
    return `${hrs}h ${String(rem).padStart(2, '0')}m`;
};

const GetShiftTemplates = ({ searchValue = '', selectedBranch }) => {
    const { logoutUser, ownerId, token } = useAuth();
    const navigate = useNavigate();
    const { translations } = useLanguage();
    const { canEdit, canDelete } = usePermissions();
    const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;

    const [loading, setLoading] = useState(true);
    const [templates, setTemplates] = useState([]);
    const [timeFormat, setTimeFormat] = useState('HH:mm');
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [sortColumn, setSortColumn] = useState(null);
    const [sortDirection, setSortDirection] = useState('asc');
    const [selectedTemplate, setSelectedTemplate] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');
    const [warningMessage, setWarningMessage] = useState('');
    const [showWarning, setShowWarning] = useState(false);

    const debouncedSearch = useDebounce(searchValue, 350);

    const sortTemplates = (column) => {
        const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        setSortColumn(column);
        setSortDirection(direction);
        setCurrentPage(1);
    };

    const renderSortIcon = (column) => {
        if (sortColumn !== column) return <UnfoldMore fontSize="small" />;
        return sortDirection === 'asc' ? (
            <ArrowUpward fontSize="small" />
        ) : (
            <ArrowDownward fontSize="small" />
        );
    };

    const fetchTemplates = useCallback(async () => {
        if (!selectedBranch) {
            setTemplates([]);
            setTotalRecords(0);
            setTotalPages(1);
            setLoading(false);
            return;
        }
        if (!CheckToken(token, logoutUser, navigate)) return;

        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: String(currentPage),
                limit: String(pageSize),
            });
            if (debouncedSearch && debouncedSearch.trim()) {
                params.append('search', debouncedSearch.trim());
            }
            if (sortColumn) {
                params.append('sortBy', sortColumn);
                params.append('order', sortDirection);
            }

            const response = await fetch(
                `${adminPanelBackendPath}/Owner/HRMS/GetShiftTemplates/${ownerId}/${selectedBranch}?${params.toString()}`,
                {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                if (data.timeFormat) setTimeFormat(data.timeFormat);
                if (data && typeof data.totalRecords === 'number') {
                    setTemplates(Array.isArray(data.data) ? data.data : []);
                    setTotalRecords(data.totalRecords);
                    setTotalPages(data.totalPages || 1);
                } else if (Array.isArray(data?.data)) {
                    setTemplates(data.data);
                    setTotalRecords(data.data.length);
                    setTotalPages(Math.ceil(data.data.length / pageSize) || 1);
                } else {
                    setTemplates([]);
                    setTotalRecords(0);
                    setTotalPages(1);
                }
            } else {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Server error': translations.servererror,
                };
                setWarningMessage(errorMessages[data.message] || data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setLoading(false);
        }
    }, [
        selectedBranch,
        currentPage,
        pageSize,
        debouncedSearch,
        sortColumn,
        sortDirection,
        ownerId,
        token,
        adminPanelBackendPath,
        logoutUser,
        navigate,
        translations,
    ]);

    useEffect(() => {
        fetchTemplates();
    }, [fetchTemplates]);

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch, selectedBranch]);

    const handleStatusChange = async (tpl) => {
        if (!CheckToken(token, logoutUser, navigate)) return;
        const rowId = tpl._id || tpl.templateId;
        const updatedStatus = !tpl.isActive;
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/HRMS/UpdateShiftTemplate_status/${ownerId}/${rowId}`,
                {
                    method: 'PUT',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                    body: JSON.stringify({ isActive: updatedStatus }),
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                setTemplates((prev) =>
                    prev.map((item) =>
                        (item._id && item._id === tpl._id) || (item.templateId && item.templateId === tpl.templateId)
                            ? { ...item, isActive: updatedStatus }
                            : item
                    )
                );
                setSuccessMessage(
                    updatedStatus
                        ? translations.shifttemplatestatusactive
                        : translations.shifttemplatestatusinactive
                );
            } else {
                setWarningMessage(data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        }
    };

    const handleEditClick = (id) => navigate(`/HRMS/EditShiftTemplate/${id}`);

    const handleDeleteClick = (tpl) => {
        setSelectedTemplate(tpl);
        setIsModalOpen(true);
    };

    const deleteTemplate = async (templateId) => {
        setIsDeleting(true);
        if (!CheckToken(token, logoutUser, navigate)) {
            setIsDeleting(false);
            return;
        }
        try {
            const response = await fetch(
                `${adminPanelBackendPath}/Owner/HRMS/DeleteShiftTemplate/${ownerId}/${templateId}`,
                {
                    method: 'DELETE',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'x-user': 'admin',
                    },
                }
            );
            const data = await response.json();
            if (HandleUnauthorized(data, logoutUser, navigate)) return;

            if (response.ok) {
                setIsModalOpen(false);
                setSuccessMessage(
                    translations.shifttemplatedeletedsuccessfully
                );
                fetchTemplates();
            } else {
                const errorMessages = {
                    'Owner not found': translations.ownernotfound,
                    'Shift template not found': translations.shifttemplatenotfound,
                    'Server error': translations.servererror,
                };
                setWarningMessage(errorMessages[data.message] || data.message || translations.servererror);
                setShowWarning(true);
            }
        } catch {
            setWarningMessage(translations.servererror);
            setShowWarning(true);
        } finally {
            setIsDeleting(false);
        }
    };

    const showActionColumn = canEdit('shiftRoster') || canDelete('shiftRoster');

    return (
        <>
            {showWarning && <WarningModal message={warningMessage} onClose={() => setShowWarning(false)} />}
            <div className="tablediv">
                {loading ? (
                    <TableSkeleton columns={showActionColumn ? 7 : 6} rows={8} />
                ) : (
                    <table className="shifttemplatestable">
                        <thead>
                            <tr>
                                <th onClick={() => sortTemplates('name')}>
                                    {translations.templatename} {renderSortIcon('name')}
                                </th>
                                <th onClick={() => sortTemplates('startTimeLocal')}>
                                    {translations.starttime} {renderSortIcon('startTimeLocal')}
                                </th>
                                <th onClick={() => sortTemplates('endTimeLocal')}>
                                    {translations.endtime} {renderSortIcon('endTimeLocal')}
                                </th>
                                <th onClick={() => sortTemplates('breakMinutes')}>
                                    {translations.breakminutes} {renderSortIcon('breakMinutes')}
                                </th>
                                <th>{translations.duration}</th>
                                <th onClick={() => sortTemplates('isActive')}>
                                    {translations.status} {renderSortIcon('isActive')}
                                </th>
                                {showActionColumn && <th>{translations.action}</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {templates.length > 0 ? (
                                templates.map((tpl) => {
                                    const rowId = tpl._id || tpl.templateId;
                                    return (
                                        <tr key={rowId}>
                                            <td>
                                                <span className="template-name-cell">
                                                    <span
                                                        className="template-color-dot"
                                                        style={{ backgroundColor: tpl.color || '#0284c7' }}
                                                    />
                                                    <span>{tpl.name}</span>
                                                </span>
                                            </td>
                                            <td>{formatStaffTime(tpl.startTimeLocal, timeFormat)}</td>
                                            <td>{formatStaffTime(tpl.endTimeLocal, timeFormat)}</td>
                                            <td>{tpl.breakMinutes || 0}m</td>
                                            <td>
                                                {computeNetDurationText(
                                                    tpl.startTimeLocal,
                                                    tpl.endTimeLocal,
                                                    tpl.breakMinutes
                                                )}
                                            </td>
                                            <td>
                                                <CustomSwitch
                                                    checked={Boolean(tpl.isActive)}
                                                    onChange={() => handleStatusChange(tpl)}
                                                    disabled={!canEdit('shiftRoster')}
                                                />
                                            </td>
                                            {showActionColumn && (
                                                <td>
                                                    <div className="action-buttons-cell">
                                                        {canEdit('shiftRoster') && (
                                                            <EditButton onClick={() => handleEditClick(rowId)} />
                                                        )}
                                                        {canDelete('shiftRoster') && (
                                                            <DeleteButton onClick={() => handleDeleteClick(tpl)} />
                                                        )}
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={showActionColumn ? 7 : 6}>{translations.notemplatesfound}</td>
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
                onPageSizeChange={(size) => {
                    setPageSize(size);
                    setCurrentPage(1);
                }}
                totalRecords={totalRecords}
            />
            {isModalOpen && selectedTemplate && (
                <DeleteModal
                    open={isModalOpen}
                    onClose={() => setIsModalOpen(false)}
                    onDelete={() => deleteTemplate(selectedTemplate._id || selectedTemplate.templateId)}
                    name={selectedTemplate.name}
                    message={translations.shifttemplates}
                    headingname={translations.deleteshifttemplate || translations.delete}
                    isLoading={isDeleting}
                />
            )}
            {successMessage && (
                <AlertMessage message={successMessage} onClose={() => setSuccessMessage('')} />
            )}
        </>
    );
};

export default GetShiftTemplates;
