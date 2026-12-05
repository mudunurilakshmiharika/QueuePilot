
import { createContext, useContext, useEffect, useState } from 'react';
import api from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem('qp_user') || 'null');
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(
    Boolean(sessionStorage.getItem('qp_token'))
  );

  useEffect(() => {
    if (!sessionStorage.getItem('qp_token')) {
      setLoading(false);
      return;
    }

    api.get('/auth/me')
      .then(r => save(r.data.user))
      .catch(() => logout())
      .finally(() => setLoading(false));

  }, []);

  function save(u) {
    setUser(u);
    sessionStorage.setItem('qp_user', JSON.stringify(u));
  }

  function login(data) {
    sessionStorage.setItem('qp_token', data.token);
    save(data.user);
  }

  function logout() {
    sessionStorage.removeItem('qp_token');
    sessionStorage.removeItem('qp_user');

    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
