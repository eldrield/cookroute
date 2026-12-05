import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

// La session est un cookie httpOnly posé par le serveur : le navigateur ne stocke
// ni mot de passe ni jeton accessible au JavaScript. On demande simplement au
// serveur « qui suis-je ? » au chargement.
const AuthContext = createContext();

// L'interface affiche `displayName` : on l'aligne sur le champ `name` de l'API
const withDisplayName = (u) => (u ? { ...u, displayName: u.name || u.email.split('@')[0] } : null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch('/auth/me');
      setUser(withDisplayName(data.user));
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  const run = async (fn) => {
    setError(null);
    setLoading(true);
    try {
      return await fn();
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const register = (userData) =>
    run(async () => {
      const data = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: userData.email,
          password: userData.password,
          name: userData.name,
          countryId: userData.countryId || null,
          languageCode: userData.languageCode || null,
        }),
      });
      const u = withDisplayName(data.user);
      setUser(u);
      return u;
    });

  const login = (credentials) =>
    run(async () => {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: credentials.email, password: credentials.password }),
      });
      const u = withDisplayName(data.user);
      setUser(u);
      return u;
    });

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
    }
  };

  const updateProfile = (updates) =>
    run(async () => {
      const data = await apiFetch('/users/me', {
        method: 'PUT',
        body: JSON.stringify({
          name: updates.displayName ?? updates.name,
          countryId: updates.countryId,
          languageCode: updates.languageCode,
        }),
      });
      const u = withDisplayName(data.user);
      setUser(u);
      return u;
    });

  const clearError = () => setError(null);

  const role = user?.role || 'USER';
  const subscriptionPlan = user?.subscriptionPlan || 'FREE';

  const value = {
    user,
    loading,
    error,
    isAuthenticated: !!user,
    role,
    subscriptionPlan,
    isAdmin: role === 'ADMIN',
    isSubscribed: subscriptionPlan === 'SUBSCRIBED',
    isFreeTrial: subscriptionPlan === 'FREE_TRIAL',
    isFree: subscriptionPlan === 'FREE',
    register,
    login,
    logout,
    updateProfile,
    refreshUser,
    clearError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
