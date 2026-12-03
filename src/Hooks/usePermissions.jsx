import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../Middleware/Auth";

/**
 * Custom hook to manage and check page and action permissions for the logged in user (Owner or Manager).
 * - If user is Owner: All permissions (view, add, edit, delete, export) are TRUE by default.
 * - If user is Manager: Permissions are loaded from backend and cached in localStorage.
 */
const usePermissions = () => {
  const { ownerId, employeeId, userType, isManager, token } = useAuth();
  const adminPanelBackendPath = import.meta.env.VITE_BACKEND_URL;
  const [permissions, setPermissions] = useState(() => {
    try {
      const cached = localStorage.getItem("EMPLOYEE_PERMISSIONS");
      return cached ? JSON.parse(cached) : {};
    } catch {
      return {};
    }
  });
  const [loading, setLoading] = useState(isManager);

  const fetchPermissions = useCallback(async () => {
    if (!isManager || !employeeId || !ownerId || !token) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(
        `${adminPanelBackendPath}/Owner/Main/GetEmployeePermissions/${ownerId}/${employeeId}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "x-user": "admin",
          },
        }
      );
      const data = await response.json();
      if (response.ok && data?.permissions) {
        setPermissions(data.permissions);
        localStorage.setItem("EMPLOYEE_PERMISSIONS", JSON.stringify(data.permissions));
      }
    } catch (err) {
      console.error("Error fetching employee permissions:", err);
    } finally {
      setLoading(false);
    }
  }, [adminPanelBackendPath, employeeId, isManager, ownerId, token]);

  useEffect(() => {
    if (isManager) {
      fetchPermissions();
    }
  }, [fetchPermissions, isManager]);

  /**
   * Check if user has permission for a specific page and action.
   * @param {string} pageId - e.g. 'pos', 'employee', 'item', 'revenueReports'
   * @param {'view' | 'add' | 'edit' | 'delete' | 'export'} actionKey
   * @returns {boolean}
   */
  const hasPermission = useCallback(
    (pageId, actionKey = "view") => {
      // Owner always has full access
      if (!isManager) return true;

      if (!pageId) return true;
      const pagePerms = permissions[pageId];

      if (!pagePerms) return false;

      return Boolean(pagePerms[actionKey]);
    },
    [isManager, permissions]
  );

  const canView = useCallback((pageId) => hasPermission(pageId, "view"), [hasPermission]);
  const canAdd = useCallback((pageId) => hasPermission(pageId, "add"), [hasPermission]);
  const canEdit = useCallback((pageId) => hasPermission(pageId, "edit"), [hasPermission]);
  const canDelete = useCallback((pageId) => hasPermission(pageId, "delete"), [hasPermission]);
  const canExport = useCallback((pageId) => hasPermission(pageId, "export"), [hasPermission]);
  const canImport = useCallback((pageId) => hasPermission(pageId, "import") || hasPermission(pageId, "add"), [hasPermission]);

  return {
    isManager,
    userType,
    permissions,
    loading,
    hasPermission,
    canView,
    canAdd,
    canEdit,
    canDelete,
    canExport,
    canImport,
    refetchPermissions: fetchPermissions,
  };
};

export default usePermissions;