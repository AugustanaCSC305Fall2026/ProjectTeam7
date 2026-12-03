import { lazy, Suspense } from "react";
import { createHashRouter, Link, RouterProvider } from "react-router-dom";

import Login from "./pages/Login";
import CreateAccount from "./pages/CreateAccount";
import NotFound from "./pages/NotFound";
import Shifts from "./pages/Shifts";
import ShiftHistory from "./pages/ShiftHistory";
import Hours from "./pages/Hours";
import Home from "./pages/Home";
import Calendar from "./pages/Calendar";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleProtectedRoute from "./components/RoleProtectedRoute";
import SupervisorLayout from "./components/SupervisorLayout";
import SupervisorDashboard from "./pages/SupervisorDashboard";
import SupervisorCorrections from "./pages/SupervisorCorrections";
import SupervisorSchedule from "./pages/SupervisorSchedule";
import SupervisorAvailability from "./pages/SupervisorAvailability";
import SupervisorAssignments from "./pages/SupervisorAssignments";
import SupervisorJobs from "./pages/SupervisorJobs";
import Availability from "./pages/Availability";
import ManagerMessages from "./pages/ManagerMessages";
import Messages from "./pages/Messages";
import ManagerLayout from "./components/ManagerLayout";
import ManagerDashboard from "./pages/ManagerDashboard";
import ManagerEmployees from "./pages/ManagerEmployees";
import ManagerHours from "./pages/ManagerHours";
import ManagerShifts from "./pages/ManagerShifts";
import ManagerApplications from "./pages/ManagerApplications";
import ManagerCalendar from "./pages/ManagerCalendar";
import ManagerAvailability from "./pages/ManagerAvailability";
import ManagerReports from "./pages/ManagerReports";
import StudentJobs from "./pages/StudentJobs";

const SupervisorManagement = lazy(() => import("./pages/SupervisorManagement"));

/*
 * We use the react-router-dom library to load pages based
 * on path. This object configures which paths map to which
 * page.
 *
 * Matching happens from top to bottom; the last path is "*",
 * which is the fall-through case when no other path matches.
 */
const router = createHashRouter([
  {
    path: "/",
    element:(
    <ProtectedRoute>
      <Home />
    </ProtectedRoute>
    ),
  },
  {
    path: "/login",
    element: <Login />,
  },
  {
    path: "/create-account",
    element: <CreateAccount />,
  },
  {
  path: "/shifts",
  element: (
    <ProtectedRoute>
      <Shifts />
    </ProtectedRoute>
    ),
  },
  {
  path: "/shift-history",
  element: (
    <ProtectedRoute>
      <ShiftHistory />
    </ProtectedRoute>
    ),
  },
  {
  path: "/hours",
  element: (
    <ProtectedRoute>
      <Hours />
    </ProtectedRoute>
    ),
  },
  {
  path: "/calendar",
  element: (
    <ProtectedRoute>
      <Calendar />
    </ProtectedRoute>
    ),
  },
  {
    path: "/availability",
    element: (
      <ProtectedRoute>
        <Availability />
      </ProtectedRoute>
    ),
  },
  {
    path: "/messages",
    element: (
      <ProtectedRoute>
        <Messages />
      </ProtectedRoute>
    ),
  },
  {
    path: "/jobs",
    element: (
      <ProtectedRoute>
        <StudentJobs />
      </ProtectedRoute>
    ),
  },
  {
  path: "/manager",
    element: (
      <RoleProtectedRoute requiredRole="MANAGER">
        <ManagerLayout />
      </RoleProtectedRoute>
    ),
    children: [
      { index: true, element: <ManagerDashboard /> },
      {
        path: "employees",
        element: <ManagerEmployees />,
      },
      {
        path: "availability",
        element: <ManagerAvailability />,
      },
      {
        path: "hours",
        element: <ManagerHours />,
      },
      {
        path: "corrections",
        element: <SupervisorCorrections basePath="/manager/corrections" />,
      },
      {
        path: "shifts",
        element: <ManagerShifts />,
      },
      {
        path: "calendar",
        element: <ManagerCalendar />,
      },
      {
        path: "applications",
        element: <ManagerApplications />,
      },
      {
        path: "reports",
        element: <ManagerReports />,
      },
    {
      path: "messages",
      element: <ManagerMessages />,
    },
    ],
  },
  {
  path: "/supervisor",
  element: (
    <RoleProtectedRoute requiredRole="ADMIN">
      <SupervisorLayout />
    </RoleProtectedRoute>
  ),
  children: [
    { index: true, element: <SupervisorDashboard /> },
    {
      path: "jobs",
      element: <SupervisorJobs />,
    },
    {
      path: "management",
      element: (
        <Suspense fallback={<section className="supervisor-jobs" role="status">Loading Management…</section>}>
          <SupervisorManagement />
        </Suspense>
      ),
      errorElement: (
        <section className="supervisor-jobs">
          <h2>Management</h2>
          <p role="alert">Management could not load. Reload the page to try again.</p>
          <button type="button" onClick={() => window.location.reload()}>Reload Management</button>
          {" "}
          <Link to="/supervisor/jobs">Go to Jobs</Link>
        </section>
      ),
    },
    {
      path: "schedule",
      element: <SupervisorSchedule />,
    },
    {
      path: "assignments",
      element: <SupervisorAssignments />,
    },
    {
      path: "corrections",
      element: <SupervisorCorrections />,
    },
    {
      path: "messages",
      element: <Messages supervisorMode />,
    },
    {
      path: "availability",
      element: <SupervisorAvailability />,
    },
  ],
},
  {
    path: "*",
    element: <NotFound />,
  },

]);

function App() {
  return (
    <>
      <RouterProvider router={router} />
    </>
  );
}

export default App;
