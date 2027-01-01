import { useState } from 'react';
import { planningService } from '../services/planningService';

const OPTIONS = [
  { weeksAgo: 1, label: 'La semaine dernière' },
  { weeksAgo: 2, label: 'Il y a 2 semaines' },
  { weeksAgo: 3, label: 'Il y a 3 semaines' },
  { weeksAgo: 4, label: 'Il y a 4 semaines' },
];

const mondayMinus = (mondayISO, weeks) => {
  const d = new Date(`${mondayISO}T12:00:00`);
  d.setDate(d.getDate() - 7 * weeks);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Recopie une semaine passée (recettes et portions) dans la semaine affichée. */
const CopyWeek = ({ mondayISO, onCopied }) => {
  const [open, setOpen] = useState(false);
  const [weeksAgo, setWeeksAgo] = useState(1);
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const copy = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const { copied, skipped } = await planningService.copyWeek(mondayMinus(mondayISO, weeksAgo), mondayISO, replace);
      const kept = skipped ? `, ${skipped} repas déjà prévu${skipped > 1 ? 's' : ''} gardé${skipped > 1 ? 's' : ''}` : '';
      setMessage(`${copied} repas copié${copied > 1 ? 's' : ''}${kept}.`);
      onCopied();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 text-center">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="text-sm text-light-blue-600 dark:text-light-blue-400 hover:underline"
      >
        🔁 Réutiliser une semaine
      </button>
      {open && (
        <div className="mt-3 mx-auto max-w-md rounded-lg border border-light-gray-200 dark:border-gray-600 p-3 text-left text-sm">
          <label className="block text-light-gray-700 dark:text-gray-300 mb-1" htmlFor="copy-week-source">
            Copier dans cette semaine les repas de :
          </label>
          <select
            id="copy-week-source"
            value={weeksAgo}
            onChange={(e) => setWeeksAgo(Number(e.target.value))}
            className="w-full rounded-md border border-light-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white px-2 py-2"
          >
            {OPTIONS.map((o) => (
              <option key={o.weeksAgo} value={o.weeksAgo}>
                {o.label}
              </option>
            ))}
          </select>
          <label className="mt-2 flex items-center gap-2 text-light-gray-700 dark:text-gray-300">
            <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} className="h-4 w-4" />
            Remplacer les repas déjà prévus cette semaine
          </label>
          <button
            type="button"
            onClick={copy}
            disabled={busy}
            className="mt-3 w-full rounded-md bg-light-blue-600 text-white px-3 py-2 font-medium disabled:opacity-50"
          >
            {busy ? 'Copie…' : 'Copier les repas'}
          </button>
          {message && <p className="mt-2 text-light-gray-600 dark:text-gray-300">{message}</p>}
        </div>
      )}
    </div>
  );
};

export default CopyWeek;
