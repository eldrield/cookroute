import { useState, useEffect } from 'react';

const WeekCalendar = ({ selectedWeek, onWeekSelect, onClose }) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  
  // Navigation des mois
  const previousMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
  };

  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));
  };

  // Gestion des raccourcis clavier
  useEffect(() => {
    const handleKeyDown = (event) => {
      switch (event.key) {
        case 'Escape':
          onClose();
          break;
        case 'ArrowLeft':
          event.preventDefault();
          previousMonth();
          break;
        case 'ArrowRight':
          event.preventDefault();
          nextMonth();
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, currentMonth]);
  
  // Obtenir le début et la fin de la semaine sélectionnée
  const getWeekBounds = (date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Lundi = premier jour
    const monday = new Date(d.setDate(diff));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return { monday, sunday };
  };

  const selectedWeekBounds = getWeekBounds(selectedWeek);

  // Générer les jours du mois
  const generateCalendarDays = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    
    // Premier jour du mois
    const firstDay = new Date(year, month, 1);
    // Dernier jour du mois
    const lastDay = new Date(year, month + 1, 0);
    
    // Premier lundi à afficher (peut être du mois précédent)
    const startDate = new Date(firstDay);
    const dayOfWeek = firstDay.getDay();
    const daysToSubtract = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    startDate.setDate(firstDay.getDate() - daysToSubtract);
    
    // Générer 6 semaines (42 jours)
    const days = [];
    const currentDate = new Date(startDate);
    
    for (let i = 0; i < 42; i++) {
      days.push(new Date(currentDate));
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    return days;
  };

  const calendarDays = generateCalendarDays();

  // Vérifier si une date est dans la semaine sélectionnée
  const isInSelectedWeek = (date) => {
    return date >= selectedWeekBounds.monday && date <= selectedWeekBounds.sunday;
  };

  // Vérifier si une date est dans le mois courant
  const isCurrentMonth = (date) => {
    return date.getMonth() === currentMonth.getMonth();
  };

  // Gérer le clic sur une date
  const handleDateClick = (date) => {
    onWeekSelect(date);
    onClose();
  };

  const monthNames = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ];

  const dayNames = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-light-gray-200 dark:border-gray-600 p-4 w-80 animate-in fade-in-0 zoom-in-95 duration-200">
      {/* Header du calendrier */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={onClose}
          className="p-1 hover:bg-light-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
          title="Fermer"
        >
          <svg className="w-4 h-4 text-light-gray-400 dark:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        
        <div className="flex items-center gap-4">
          <button
            onClick={previousMonth}
            className="p-1 hover:bg-light-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
          >
            <svg className="w-5 h-5 text-light-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          
          <h3 className="text-lg font-semibold text-light-gray-900 dark:text-white">
            {monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}
          </h3>
          
          <button
            onClick={nextMonth}
            className="p-1 hover:bg-light-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
          >
            <svg className="w-5 h-5 text-light-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
        
        <div></div> {/* Spacer pour équilibrer la mise en page */}
      </div>

      {/* Jours de la semaine */}
      <div className="grid grid-cols-7 gap-1 mb-2">
        {dayNames.map(day => (
          <div key={day} className="text-center text-xs font-medium text-light-gray-500 dark:text-gray-400 py-2">
            {day}
          </div>
        ))}
      </div>

      {/* Grille du calendrier */}
      <div className="grid grid-cols-7 gap-1">
        {calendarDays.map((date, index) => {
          const isSelected = isInSelectedWeek(date);
          const isCurrent = isCurrentMonth(date);
          const isToday = date.toDateString() === new Date().toDateString();
          const isMonday = date.getDay() === 1;
          const isSunday = date.getDay() === 0;
          
          return (
            <button
              key={index}
              onClick={() => handleDateClick(date)}
              className={`
                h-8 w-8 text-sm transition-colors relative
                ${isSelected 
                  ? `bg-light-blue-600 text-white ${
                      isMonday ? 'rounded-l' : isSunday ? 'rounded-r' : ''
                    }` 
                  : isCurrent 
                    ? 'text-light-gray-900 dark:text-white hover:bg-light-blue-50 dark:hover:bg-gray-700 rounded' 
                    : 'text-light-gray-400 dark:text-gray-600 hover:bg-light-gray-50 dark:hover:bg-gray-700 rounded'
                }
                ${isToday && !isSelected ? 'ring-2 ring-light-blue-600 dark:ring-light-blue-400 rounded' : ''}
              `}
            >
              {date.getDate()}
              {/* Indicateur pour le début/fin de semaine sélectionnée */}
              {isSelected && isMonday && (
                <div className="absolute -left-1 top-0 bottom-0 w-1 bg-light-blue-700 rounded-l"></div>
              )}
              {isSelected && isSunday && (
                <div className="absolute -right-1 top-0 bottom-0 w-1 bg-light-blue-700 rounded-r"></div>
              )}
            </button>
          );
        })}
      </div>

      {/* Informations sur la semaine sélectionnée */}
      <div className="mt-4 pt-3 border-t border-light-gray-200 dark:border-gray-600">
        <div className="text-center mb-3">
          <div className="text-sm font-medium text-light-gray-900 dark:text-white">
            Semaine du {selectedWeekBounds.monday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} au {selectedWeekBounds.sunday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
          </div>
        </div>
        
        {/* Légende */}
        <div className="flex items-center justify-between text-xs text-light-gray-600 dark:text-gray-400">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-light-blue-600 rounded"></div>
            <span>Semaine sélectionnée</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 border-2 border-light-blue-600 dark:border-light-blue-400 rounded"></div>
            <span>Aujourd'hui</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WeekCalendar;
