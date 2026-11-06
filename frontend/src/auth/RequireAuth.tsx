import { Navigate, Outlet } from "react-router-dom";
import { useSession } from "./session";

export function RequireAuth() {
  const session = useSession();
  if (session.isPending) return <p className="main quiet">Loading your account…</p>;
  if (session.isError) {
    return <p className="main">The server could not be reached. Check your connection and reload this page.</p>;
  }
  if (!session.data) return <Navigate to="/sign-in" replace />;
  return <Outlet />;
}
