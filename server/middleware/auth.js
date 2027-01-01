import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { IS_PROD } from '../lib/env.js';

export const SESSION_COOKIE = 'cookroute_session';
const SESSION_DAYS = 7;

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    // Refuser de démarrer plutôt que signer des sessions avec une clé faible ou absente
    throw new Error('JWT_SECRET manquant ou trop court (32 caractères minimum).');
  }
  return secret;
}

/** Crée le cookie de session (httpOnly : inaccessible au JavaScript de la page). */
export function setSessionCookie(res, userId) {
  const token = jwt.sign({ sub: userId }, getSecret(), { expiresIn: `${SESSION_DAYS}d` });
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: 'lax',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}

/**
 * Lit le cookie de session s'il existe et place l'utilisateur dans req.user.
 * Ne bloque jamais : les routes publiques fonctionnent aussi sans session.
 */
export async function loadUser(req, _res, next) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return next();
  try {
    const payload = jwt.verify(token, getSecret());
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, name: true, role: true, countryId: true, languageCode: true, subscriptionPlan: true },
    });
    if (user) req.user = user;
  } catch {
    // Jeton expiré ou falsifié : on continue comme un visiteur anonyme
  }
  next();
}

/** Exige une session valide. */
export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Connexion requise.' });
  next();
}

/** Exige le rôle administrateur. */
export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Connexion requise.' });
  if (req.user.role !== 'ADMIN') return res.status(403).json({ error: 'Action réservée aux administrateurs.' });
  next();
}
