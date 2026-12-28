import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRole?: string;
}

const ProtectedRoute = ({ children, allowedRole }: ProtectedRouteProps) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  const isStaff = ["teacher", "admin", "aa"].includes(String(user.role || "").toLowerCase());
  if (allowedRole) {
    if (allowedRole === "teacher" && !isStaff) {
      return <Navigate to="/student" replace />;
    }
    if (allowedRole !== "teacher" && user.role !== allowedRole) {
      return <Navigate to={isStaff ? "/teacher" : "/student"} replace />;
    }
  }

  return <>{children}</>;
};

export default ProtectedRoute;
