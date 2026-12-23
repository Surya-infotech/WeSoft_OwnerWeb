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
        `${adminPanelBackendPath}/Owner/HRMS/GetEmployeePermissions/${ownerId}/${employeeId}`,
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
      const hasOwn = (k) => Object.prototype.hasOwnProperty.call(permissions, k);
      const empPerms = permissions.employee;

      if (pageId === "view_timesheets") {
        if (hasOwn("timesheets")) return Boolean(permissions.timesheets?.view);
        if (hasOwn("view_timesheets")) return Boolean(permissions.view_timesheets);
        return Boolean(empPerms?.view);
      }
      if (pageId === "edit_timesheets") {
        if (hasOwn("timesheets")) return Boolean(permissions.timesheets?.edit);
        if (hasOwn("edit_timesheets")) return Boolean(permissions.edit_timesheets);
        return Boolean(empPerms?.edit);
      }
      if (pageId === "manage_shift_roster") {
        if (hasOwn("shiftRoster")) {
          return Boolean(
            permissions.shiftRoster?.add ||
            permissions.shiftRoster?.edit ||
            permissions.shiftRoster?.delete
          );
        }
        if (hasOwn("manage_shift_roster")) return Boolean(permissions.manage_shift_roster);
        return Boolean(empPerms?.add || empPerms?.edit);
      }
      if (pageId === "view_staff_performance") {
        if (hasOwn("staffPerformanceReport")) return Boolean(permissions.staffPerformanceReport?.view);
        return Boolean(permissions.view_staff_performance);
      }
      if (pageId === "run_payroll") {
        if (hasOwn("payroll")) return Boolean(permissions.payroll?.add || permissions.payroll?.edit);
        if (hasOwn("run_payroll")) return Boolean(permissions.run_payroll);
        return Boolean(empPerms?.add && empPerms?.edit);
      }

      if (pageId === "inventory_stock_count") {
        if (hasOwn("inventoryStockCount")) {
          return Boolean(
            permissions.inventoryStockCount?.view ||
            permissions.inventoryStockCount?.add ||
            permissions.inventoryStockCount?.edit
          );
        }
        if (hasOwn("inventory_stock_count")) return Boolean(permissions.inventory_stock_count);
        return Boolean(permissions.inventoryAdjustments?.add || permissions.inventoryAdjustments?.view);
      }

      if (pageId === "approve_stock_count") {
        if (hasOwn("inventoryStockCount")) return Boolean(permissions.inventoryStockCount?.edit);
        if (hasOwn("approve_stock_count")) return Boolean(permissions.approve_stock_count);
        return Boolean(
          permissions.inventoryAdjustments?.edit ||
          (permissions.inventoryAdjustments?.add && permissions.inventoryAdjustments?.delete)
        );
      }

      if (pageId === "view_expected_stock_in_count") {
        if (hasOwn("inventoryStockCount")) return Boolean(permissions.inventoryStockCount?.export);
        if (hasOwn("view_expected_stock_in_count")) return Boolean(permissions.view_expected_stock_in_count);
        return Boolean(permissions.inventoryAdjustments?.edit);
      }

      if (pageId === "inventoryStockCount" && !hasOwn("inventoryStockCount")) {
        if (actionKey === "view" || actionKey === "add") {
          return Boolean(
            permissions.inventory_stock_count ??
            (permissions.inventoryAdjustments?.add || permissions.inventoryAdjustments?.view)
          );
        }
        if (actionKey === "edit") {
          return Boolean(permissions.approve_stock_count ?? permissions.inventoryAdjustments?.edit);
        }
        if (actionKey === "export") {
          return Boolean(permissions.view_expected_stock_in_count ?? permissions.inventoryAdjustments?.edit);
        }
        return false;
      }

      if (pageId === "timesheets" && !hasOwn("timesheets")) {
        if (hasOwn("view_timesheets") || hasOwn("edit_timesheets")) {
          return actionKey === "edit"
            ? Boolean(permissions.edit_timesheets)
            : Boolean(permissions.view_timesheets);
        }
        return Boolean(empPerms?.[actionKey]);
      }
      if (pageId === "shiftRoster" && !hasOwn("shiftRoster")) {
        if (hasOwn("manage_shift_roster")) return Boolean(permissions.manage_shift_roster);
        return Boolean(empPerms?.[actionKey]);
      }
      if (pageId === "payroll" && !hasOwn("payroll")) {
        if (hasOwn("run_payroll")) return Boolean(permissions.run_payroll);
        if (actionKey === "view" || actionKey === "export") {
          return Boolean(empPerms?.view && empPerms?.edit);
        }
        return Boolean(empPerms?.add && empPerms?.edit);
      }

      if (pageId === "rewards" && !hasOwn("rewards")) {
        if (actionKey === "view") return Boolean(permissions.view_rewards);
        if (actionKey === "add") return Boolean(permissions.add_rewards);
        if (actionKey === "edit") return Boolean(permissions.edit_rewards);
        return false;
      }
      if (pageId === "loyaltyReport" && !hasOwn("loyaltyReport")) {
        if (actionKey === "view" || actionKey === "export") {
          return Boolean(permissions.view_loyalty_report);
        }
        return false;
      }
      if (pageId === "giftCards" && !hasOwn("giftCards")) {
        if (actionKey === "view") return Boolean(permissions.view_gift_cards);
        if (actionKey === "add") return Boolean(permissions.add_gift_cards);
        if (actionKey === "edit") return Boolean(permissions.edit_gift_cards);
        return false;
      }
      if (pageId === "cashback" && !hasOwn("cashback")) {
        if (actionKey === "view") return Boolean(permissions.view_cashback);
        if (actionKey === "add") return Boolean(permissions.add_cashback);
        if (actionKey === "edit") return Boolean(permissions.edit_cashback);
        return false;
      }
      if (pageId === "giftCardLiabilityReport" && !hasOwn("giftCardLiabilityReport")) {
        if (actionKey === "view" || actionKey === "export") {
          return Boolean(
            permissions.view_gift_card_liability_report ??
            permissions.giftCardCashbackReport?.[actionKey] ??
            permissions.view_gift_card_cashback_report
          );
        }
        return false;
      }

      if (pageId === "cashbackWalletReport" && !hasOwn("cashbackWalletReport")) {
        if (actionKey === "view" || actionKey === "export") {
          return Boolean(
            permissions.view_cashback_wallet_report ??
            permissions.giftCardCashbackReport?.[actionKey] ??
            permissions.view_gift_card_cashback_report
          );
        }
        return false;
      }

      if (pageId === "giftCardCashbackReport" && !hasOwn("giftCardCashbackReport")) {
        if (actionKey === "view" || actionKey === "export") {
          return Boolean(permissions.view_gift_card_cashback_report);
        }
        return false;
      }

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