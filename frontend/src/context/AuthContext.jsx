import React, { createContext, useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { setUserCart } from '../redux/cartSlice';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const dispatch = useDispatch();

  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('userInfo');
      return saved ? JSON.parse(saved) : null;
    } catch {
      localStorage.removeItem('userInfo');
      return null;
    }
  });

  useEffect(() => {
    dispatch(setUserCart(user?._id || null));
  }, [user, dispatch]);

  const login = useCallback((userData) => {
    setUser(userData);
    localStorage.setItem('userInfo', JSON.stringify(userData));
    dispatch(setUserCart(userData?._id || null));
  }, [dispatch]);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem('userInfo');
    dispatch(setUserCart(null));
  }, [dispatch]);

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
