// Production : NODE_ENV=production, ou tout déploiement Vercel (VERCEL=1), même si NODE_ENV
// n'est pas défini. Le cookie Secure, les limites et les messages d'erreur ne dépendent
// ainsi plus d'une seule variable.
export const IS_PROD = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
