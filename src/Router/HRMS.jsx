import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";
import ModuleGuard from "../Middleware/ModuleGuard";

const Employee = lazy(() => import("../Pages/HRMS/Employee"));
const AddEmployee = lazy(() => import("../Components/HRMS/Employee/AddEmployee"));
const EditEmployee = lazy(() => import("../Components/HRMS/Employee/EditEmployee"));
const EmployeeOverview = lazy(() => import("../Components/HRMS/Employee/EmployeeOverview"));
const AttendanceTimesheets = lazy(() => import("../Pages/HRMS/AttendanceTimesheets"));
const ShiftSchedule = lazy(() => import("../Pages/HRMS/ShiftSchedule"));
const ShiftTemplates = lazy(() => import("../Pages/HRMS/ShiftTemplates"));
const AddShiftTemplate = lazy(() => import("../Components/HRMS/ShiftTemplates/AddShiftTemplate"));
const EditShiftTemplate = lazy(() => import("../Components/HRMS/ShiftTemplates/EditShiftTemplate"));
const Payroll = lazy(() => import("../Pages/HRMS/Payroll"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));

const HrmsRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route path="/" element={<ModuleGuard module="hrms"><Employee /></ModuleGuard>} />
                <Route path="Employee" element={<ModuleGuard module="hrms"><Employee /></ModuleGuard>} />
                <Route path="AddEmployee" element={<ModuleGuard module="hrms"><AddEmployee /></ModuleGuard>} />
                <Route path="EditEmployee/:id" element={<ModuleGuard module="hrms"><EditEmployee /></ModuleGuard>} />
                <Route path="EmployeeOverview/:id" element={<ModuleGuard module="hrms"><EmployeeOverview /></ModuleGuard>} />
                <Route path="Attendance" element={<ModuleGuard module="hrms"><AttendanceTimesheets /></ModuleGuard>} />
                <Route path="Shifts" element={<ModuleGuard module="hrms"><ShiftSchedule /></ModuleGuard>} />
                <Route path="ShiftTemplates" element={<ModuleGuard module="hrms"><ShiftTemplates /></ModuleGuard>} />
                <Route path="AddShiftTemplate" element={<ModuleGuard module="hrms"><AddShiftTemplate /></ModuleGuard>} />
                <Route path="EditShiftTemplate/:id" element={<ModuleGuard module="hrms"><EditShiftTemplate /></ModuleGuard>} />
                <Route path="Payroll" element={<ModuleGuard module="hrms"><Payroll /></ModuleGuard>} />
                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default HrmsRouter;