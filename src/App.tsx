import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import StudentDailyPage from "./pages/StudentDailyPage";
import StudentWeeklyPage from "./pages/StudentWeeklyPage";
import StudentReportsPage from "./pages/StudentReportsPage";
import StudentSettingsPage from "./pages/StudentSettingsPage";
import StudentGrowthPage from "./pages/StudentGrowthPage";
import StudentMentorPage from "./pages/StudentMentorPage";
import StudentFeedbackPage from "./pages/StudentFeedbackPage";
import TeacherDashboard from "./pages/TeacherDashboard";
import NotFound from "./pages/NotFound";
import DashboardPage from "./pages/DashboardPage";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/student" element={<ProtectedRoute allowedRole="student"><StudentDailyPage /></ProtectedRoute>} />
            <Route path="/student/weekly" element={<ProtectedRoute allowedRole="student"><StudentWeeklyPage /></ProtectedRoute>} />
            <Route path="/student/reports" element={<ProtectedRoute allowedRole="student"><StudentReportsPage /></ProtectedRoute>} />
            <Route path="/student/settings" element={<ProtectedRoute allowedRole="student"><StudentSettingsPage /></ProtectedRoute>} />
            <Route path="/student/growth" element={<ProtectedRoute allowedRole="student"><StudentGrowthPage /></ProtectedRoute>} />
            <Route path="/student/mentor" element={<ProtectedRoute allowedRole="student"><StudentMentorPage /></ProtectedRoute>} />
            <Route path="/student/feedback" element={<ProtectedRoute allowedRole="student"><StudentFeedbackPage /></ProtectedRoute>} />
            <Route path="/teacher" element={<ProtectedRoute allowedRole="teacher"><TeacherDashboard /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
