import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import type { User } from '../types/index';

type DemoRole = 'employee' | 'admin';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (role: DemoRole) => void;
  logout: () => Promise<void>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(() => {
    const savedRole = sessionStorage.getItem('roomflow-demo-role') as DemoRole | null;
    return savedRole ? getDemoUser(savedRole) : null;
  });
  const loading = false;

  const login = (role: DemoRole) => {
    sessionStorage.setItem('roomflow-demo-role', role);
    setUser(getDemoUser(role));
  };

  const logout = async () => {
    sessionStorage.removeItem('roomflow-demo-role');
    setUser(null);
  };

  const isAdmin = user?.$id === 'demo-admin';

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
};

const getDemoUser = (role: DemoRole): User => role === 'admin'
  ? { $id: 'demo-admin', name: '林知夏', email: 'admin@roomflow.demo' }
  : { $id: 'demo-user', name: '陈一诺', email: 'employee@roomflow.demo' };
