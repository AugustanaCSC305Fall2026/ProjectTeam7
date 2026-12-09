import { Outlet } from "react-router-dom";
import StudentLayout from "./StudentLayout";
import "../pages/ManagerShared.css";

const managerNavItems = [
  { to: "/manager", label: "Dashboard", end: true },
  { to: "/manager/employees", label: "Employees" },
  { to: "/manager/availability", label: "Availability" },
  { to: "/manager/hours", label: "Hours" },
  { to: "/manager/corrections", label: "Time Corrections" },
  { to: "/manager/shifts", label: "Shifts" },
  { to: "/manager/calendar", label: "Calendar" },
  { to: "/manager/applications", label: "Applications" },
  { to: "/manager/reports", label: "Reports" },
  { to: "/manager/messages", label: "Messages" },
];

function ManagerLayout() {
  return (
    <StudentLayout
      title="Manager"
      subtitle="Manage your assigned campus job."
      sectionLabel="MANAGE"
      navItems={managerNavItems}
      showProfileLink={false}
    >
      <Outlet />
    </StudentLayout>
  );
}

export default ManagerLayout;
