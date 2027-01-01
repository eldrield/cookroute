import { useState } from 'react';
import { Link } from 'react-router-dom';
import { planningService, toISODate } from '../services/planningService';

const MEALS = [
  { key: 'matin', label: 'Matin' },
  { key: 'midi', label: 'Midi' },
  { key: 'soir', label: 'Soir' },
];

/** Petit formulaire : planifier une recette à une date et un repas, avec le nombre de portions. */
const AddToPlanning = ({ recipe, defaultServings, onDone }) => {
  const [date, setDate] = useState(toISODate(new Date()));
  const [meal, setMeal] = useState(new Date().getHours() < 15 ? 'midi' : 'soir');
  const [servings, setServings] = useState(defaultServings || recipe.servings || 1);
  const [status, setStatus] = useState(null); // null | 'saving' | 'done'
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setStatus('saving');
    setError(null);
    try {
      await planningService.setMeal(date, meal, recipe.id, Number(servings));
      setStatus('done');
    } catch (err) {
      setError(err.message);
      setStatus(null);
    }
  };

  const field =
    'w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white';

  if (status === 'done') {
    const label = MEALS.find((m) => m.key === meal)?.label.toLowerCase();
    const day = new Date(`${date}T12:00:00`).toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' });
    return (
      <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-900 dark:border-green-800 dark:bg-green-900/20 dark:text-green-200">
        Ajoutée au planning : {day}, {label}, {servings} portion{servings > 1 ? 's' : ''}.{' '}
        <Link to="/planification" className="font-semibold underline">
          Voir le planning
        </Link>
        <button type="button" onClick={onDone} className="ml-3 underline">
          Fermer
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4 rounded-lg border border-green-200 dark:border-gray-600 bg-green-50/50 dark:bg-gray-700/50 p-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
        <label className="col-span-2 sm:col-span-1 text-sm text-light-gray-700 dark:text-gray-300">
          Date
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={`${field} mt-1`} />
        </label>
        <label className="text-sm text-light-gray-700 dark:text-gray-300">
          Repas
          <select value={meal} onChange={(e) => setMeal(e.target.value)} className={`${field} mt-1`}>
            {MEALS.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-light-gray-700 dark:text-gray-300">
          Portions
          <input
            type="number"
            min="1"
            max="50"
            required
            value={servings}
            onChange={(e) => setServings(e.target.value)}
            className={`${field} mt-1`}
          />
        </label>
        <button
          type="submit"
          disabled={status === 'saving'}
          className="col-span-2 sm:col-span-1 bg-green-600 text-white px-4 py-2 rounded-md font-semibold hover:bg-green-700 disabled:opacity-50"
        >
          {status === 'saving' ? 'Ajout…' : 'Planifier'}
        </button>
      </div>
      <p className="mt-2 text-xs text-light-gray-500 dark:text-gray-400">
        S'il y a déjà une recette à ce repas, elle est remplacée.
      </p>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </form>
  );
};

export default AddToPlanning;
