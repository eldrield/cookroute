// Build sur Vercel. Applique les migrations de la base seulement pour la production :
// la version d'essai (preview) utilise la même base, elle ne doit pas la modifier.
// Si la migration échoue, le build échoue et l'ancienne version reste en ligne.
import { execSync } from 'node:child_process';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });

if (process.env.VERCEL_ENV === 'production') {
  console.log('Production : application des migrations Prisma…');
  run('npx prisma migrate deploy');
} else {
  console.log(`Environnement « ${process.env.VERCEL_ENV ?? 'local'} » : migrations non appliquées.`);
}
run('npx vite build');
