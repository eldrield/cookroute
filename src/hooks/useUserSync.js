import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { userService } from '../services/userService';

/**
 * Synchronise la langue et le pays de l'interface avec les préférences
 * enregistrées sur le compte connecté.
 */
export const useUserSync = () => {
  const { user } = useAuth();
  const { changeLanguage, changeCountry, language, country } = useI18n();

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;

    userService
      .getMe()
      .then(({ user: dbUser }) => {
        if (cancelled || !dbUser) return;
        if (dbUser.languageCode && dbUser.languageCode !== language) changeLanguage(dbUser.languageCode);
        const countryCode = dbUser.country?.code;
        if (countryCode && countryCode !== country) changeCountry(countryCode);
      })
      .catch(() => {
        // Préférences non chargées : on garde celles de l'interface
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  return {
    isUserSynced: !!user?.id,
    userCountry: country,
    userLanguage: language,
  };
};
