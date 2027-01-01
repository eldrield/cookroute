import { useI18n } from '../context/I18nContext';

// Ordre des rayons dans un magasin, à peu près : fruits et légumes d'abord, surgelés à la fin
const AISLES = ['vegetables', 'fruits', 'meat', 'seafood', 'dairy', 'grains', 'pastry', 'canned', 'oils', 'spices', 'beverages', 'frozen', 'hygiene', 'other'];
const AISLE_LABELS = {
  vegetables: 'Légumes', fruits: 'Fruits', meat: 'Viandes', seafood: 'Poissons et fruits de mer',
  dairy: 'Produits laitiers', grains: 'Céréales et légumineuses', pastry: 'Pâtisserie', canned: 'Conserves',
  oils: 'Huiles', spices: 'Épices et condiments', beverages: 'Boissons', frozen: 'Surgelés',
  hygiene: 'Hygiène', other: 'Autres',
};

const aisleOf = (item) => (AISLES.includes(item.ingredient?.category) ? item.ingredient.category : 'other');

/**
 * Articles d'une liste de courses, regroupés par rayon, avec une case à cocher.
 * `extra(item)` : bouton facultatif au bout de la ligne.
 */
const ShoppingItems = ({ items, onToggle, extra, large = false }) => {
  const { t, formatPrice } = useI18n();
  const groups = AISLES.map((aisle) => ({
    aisle,
    label: (() => {
      const key = `ingredients.categories.${aisle}`;
      const label = t(key);
      return label && label !== key ? label : AISLE_LABELS[aisle];
    })(),
    items: items
      .filter((i) => aisleOf(i) === aisle)
      .sort((a, b) => a.ingredient.name.localeCompare(b.ingredient.name, 'fr')),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section key={group.aisle}>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-light-gray-500 dark:text-gray-400 mb-1">
            {group.label}
          </h4>
          <ul className="divide-y divide-light-gray-100 dark:divide-gray-700">
            {group.items.map((item) => (
              <li key={item.id} className={`flex items-center gap-3 ${large ? 'py-3' : 'py-2'}`}>
                <input
                  id={`item-${item.id}`}
                  type="checkbox"
                  checked={item.isPurchased}
                  onChange={() => onToggle(item)}
                  className={`${large ? 'h-6 w-6' : 'h-4 w-4'} shrink-0 accent-light-blue-600`}
                />
                <label
                  htmlFor={`item-${item.id}`}
                  className={`flex-1 ${large ? 'text-base' : 'text-sm'} ${item.isPurchased ? 'line-through text-light-gray-400' : 'text-light-gray-800 dark:text-gray-200'}`}
                >
                  {item.ingredient.name}
                  <span className="ml-2 text-light-gray-500 dark:text-gray-400">
                    {Number(Number(item.quantity).toFixed(2)).toLocaleString('fr-CA')} {item.unit === 'pièce' && item.quantity > 1 ? 'pièces' : item.unit}
                  </span>
                </label>
                {item.estimatedPrice != null && (
                  <span className="text-sm text-light-gray-600 dark:text-gray-300">{formatPrice(item.estimatedPrice)}</span>
                )}
                {extra?.(item)}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

export default ShoppingItems;
