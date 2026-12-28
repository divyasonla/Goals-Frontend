import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface User {
  username: string;
  email: string;
  role: string;
}

interface AuthContextType {
  user: User | null;
  setUser: (user: User | null, token?: string) => void;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  setUser: () => {},
  logout: () => {},
  isLoading: true,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUserState] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("goal_tracker_user") || sessionStorage.getItem("goal_tracker_user");
    const token = localStorage.getItem("goal_tracker_token") || sessionStorage.getItem("goal_tracker_token");
    if (stored && token) {
      try {
        setUserState(JSON.parse(stored));
        localStorage.setItem("goal_tracker_user", stored);
        localStorage.setItem("goal_tracker_token", token);
      } catch {}
    } else if (stored) {
      // Earlier app versions stored only the UI user object. Require a fresh
      // login so protected APIs never treat that client-side value as a session.
      localStorage.removeItem("goal_tracker_user");
      sessionStorage.removeItem("goal_tracker_user");
    }
    setIsLoading(false);

    const handleUnauthorized = () => {
      setUserState(null);
      localStorage.removeItem("goal_tracker_user");
      localStorage.removeItem("goal_tracker_token");
      sessionStorage.removeItem("goal_tracker_user");
      sessionStorage.removeItem("goal_tracker_token");
    };
    window.addEventListener("goal-tracker:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("goal-tracker:unauthorized", handleUnauthorized);
  }, []);

  const setUser = (user: User | null, token?: string) => {
    setUserState(user);
    if (user) {
      localStorage.setItem("goal_tracker_user", JSON.stringify(user));
      if (token) localStorage.setItem("goal_tracker_token", token);
    } else {
      localStorage.removeItem("goal_tracker_user");
      localStorage.removeItem("goal_tracker_token");
      sessionStorage.removeItem("goal_tracker_user");
      sessionStorage.removeItem("goal_tracker_token");
    }
  };

  const logout = () => {
    setUserState(null);
    localStorage.removeItem("goal_tracker_user");
    localStorage.removeItem("goal_tracker_token");
    sessionStorage.removeItem("goal_tracker_user");
    sessionStorage.removeItem("goal_tracker_token");
  };

  return (
    <AuthContext.Provider value={{ user, setUser, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};
