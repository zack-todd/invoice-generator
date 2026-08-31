import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

const USERS = ['user1', 'user2', 'user3'];

export function AuthProvider({ children }) {
  const [userId, setUserId] = useState(() => localStorage.getItem('userId') || null);

  function login(id) {
    localStorage.setItem('userId', id);
    setUserId(id);
  }

  function logout() {
    localStorage.removeItem('userId');
    setUserId(null);
  }

  return (
    <AuthContext.Provider value={{ userId, login, logout, users: USERS }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
