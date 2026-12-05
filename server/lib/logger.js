// Journal minimal vers la console.
// En serverless (Vercel), le système de fichiers est en lecture seule : on n'écrit
// pas de fichiers de log, la plateforme collecte stdout/stderr.
const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const current = LEVELS[process.env.LOG_LEVEL] ?? (process.env.NODE_ENV === 'test' ? -1 : LEVELS.info);

function log(level, message, meta) {
  if (LEVELS[level] > current) return;
  const line = { level, message, ...(meta ? { meta } : {}), time: new Date().toISOString() };
  const out = level === 'error' || level === 'warn' ? console.error : console.log;
  out(process.env.NODE_ENV === 'production' ? JSON.stringify(line) : `[${level}] ${message}`, meta ?? '');
}

const logger = {
  error: (m, meta) => log('error', m, meta),
  warn: (m, meta) => log('warn', m, meta),
  info: (m, meta) => log('info', m, meta),
  debug: (m, meta) => log('debug', m, meta),
};

export default logger;
