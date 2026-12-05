import { useI18n } from '../context/I18nContext';
import { useCountry } from '../context/CountryContext';

const CurrencyIndicator = ({ className = '' }) => {
  const { currency, currencySymbol } = useI18n();
  const { country } = useCountry();

  const getCountryFlag = (countryCode) => {
    return countryCode === 'CA' ? '🇨🇦' : '🇫🇷';
  };

  return (
    <div className={`inline-flex items-center gap-2 px-3 py-1 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-md text-sm ${className}`}>
      <span className="text-blue-700 dark:text-blue-300">
        {getCountryFlag(country)}
      </span>
      <span className="font-medium text-blue-800 dark:text-blue-200">
        {currency} {currencySymbol}
      </span>
    </div>
  );
};

export default CurrencyIndicator;
