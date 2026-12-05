import { Link } from 'react-router-dom';

const Home = () => {
  return (
    <div className="bg-gradient-to-b from-light-blue-50 to-white dark:from-gray-800 dark:to-gray-900 transition-colors">
      {/* Hero Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-6xl font-bold text-light-gray-900 dark:text-white mb-6">
            Gérez vos recettes et planifiez vos repas facilement
          </h1>
          <p className="text-xl text-light-gray-600 dark:text-gray-300 mb-8 max-w-3xl mx-auto leading-relaxed">
            Ce site permet d'enregistrer vos propres recettes, calculer leurs coûts, 
            et planifier vos repas de la semaine. Simplifiez votre organisation culinaire 
            avec CookRoute.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/ajouter-recette"
              className="bg-light-blue-600 text-white px-8 py-3 rounded-lg font-semibold hover:bg-light-blue-700 transition-colors shadow-lg"
            >
              Créer une recette
            </Link>
            <Link
              to="/planification"
              className="bg-white dark:bg-gray-800 text-light-blue-600 dark:text-light-blue-400 px-8 py-3 rounded-lg font-semibold border-2 border-light-blue-600 dark:border-light-blue-400 hover:bg-light-blue-50 dark:hover:bg-gray-700 transition-colors"
            >
              Voir la planification
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white dark:bg-gray-900 transition-colors">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-light-gray-900 dark:text-white mb-16">
            Fonctionnalités principales
          </h2>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Feature 1 */}
            <div className="text-center p-6 rounded-xl bg-light-gray-50 dark:bg-gray-800 hover:shadow-lg dark:hover:shadow-gray-700/50 transition-shadow">
              <div className="w-16 h-16 bg-light-blue-100 dark:bg-light-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-light-blue-600 dark:text-light-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C20.832 18.477 19.246 18 17.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-3">
                Création et gestion de recettes
              </h3>
              <p className="text-light-gray-600 dark:text-gray-300">
                Enregistrez facilement vos recettes avec ingrédients, étapes et temps de préparation.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="text-center p-6 rounded-xl bg-light-gray-50 dark:bg-gray-800 hover:shadow-lg dark:hover:shadow-gray-700/50 transition-shadow">
              <div className="w-16 h-16 bg-light-blue-100 dark:bg-light-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-light-blue-600 dark:text-light-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-3">
                Calcul automatique des coûts
              </h3>
              <p className="text-light-gray-600 dark:text-gray-300">
                Calculez précisément le coût de vos recettes en fonction du prix des ingrédients.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="text-center p-6 rounded-xl bg-light-gray-50 dark:bg-gray-800 hover:shadow-lg dark:hover:shadow-gray-700/50 transition-shadow">
              <div className="w-16 h-16 bg-light-blue-100 dark:bg-light-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-light-blue-600 dark:text-light-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-3">
                Planification des repas
              </h3>
              <p className="text-light-gray-600 dark:text-gray-300">
                Organisez vos repas de la semaine et optimisez vos courses.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="text-center p-6 rounded-xl bg-light-gray-50 dark:bg-gray-800 hover:shadow-lg dark:hover:shadow-gray-700/50 transition-shadow">
              <div className="w-16 h-16 bg-light-blue-100 dark:bg-light-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-light-blue-600 dark:text-light-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-3">
                Génération par IA (bientôt)
              </h3>
              <p className="text-light-gray-600 dark:text-gray-300">
                Prochainement : génération automatique de recettes personnalisées par intelligence artificielle.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-light-blue-600 dark:bg-light-blue-700">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-6">
            Prêt à commencer ?
          </h2>
          <p className="text-light-blue-100 dark:text-light-blue-200 text-lg mb-8">
            Rejoignez CookRoute dès maintenant et transformez votre façon de cuisiner.
          </p>
          <Link
            to="/inscription"
            className="bg-white dark:bg-gray-100 text-light-blue-600 dark:text-light-blue-700 px-8 py-3 rounded-lg font-semibold hover:bg-light-gray-50 dark:hover:bg-gray-200 transition-colors shadow-lg inline-block"
          >
            S'inscrire gratuitement
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Home;
