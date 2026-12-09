import { Outlet } from "react-router-dom";
import StudentLayout from "./StudentLayout";

const supervisorNavItems = [
  { to: "/supervisor", label: "Dashboard", end: true },
  { to: "/supervisor/jobs", label: "Jobs" },
  { to: "/supervisor/management", label: "Management" },
  { to: "/supervisor/messages", label: "Messages" },
];

function SupervisorLayout({ children }) {
  return (
    <StudentLayout
      title="Administrator"
      subtitle="Manage campus employment."
      sectionLabel="MANAGE"
      navItems={supervisorNavItems}
      navLabel="Administrator navigation"
      showProfileLink={false}
    >
      {children || <Outlet />}
    </StudentLayout>
  );
}

export default SupervisorLayout;
