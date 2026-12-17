import { Link } from 'react-router-dom';

const Contact = () => (
  <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 transition-colors">
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors space-y-3 text-light-gray-700 dark:text-gray-300">
        <h1 className="text-3xl font-bold text-light-gray-900 dark:text-white mb-4">Nous contacter</h1>
        <p>
          CookRoute est un projet de Louis Brunon. Pour une question, un problème avec votre compte, un mot de passe
          oublié ou une demande sur vos renseignements personnels, écrivez-lui à partir de son site :{' '}
          <a
            href="https://www.louis-brunon.ca/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-light-blue-600 dark:text-light-blue-400 underline"
          >
            louis-brunon.ca
          </a>
          .
        </p>
        <p>
          Voir aussi la{' '}
          <Link to="/confidentialite" className="text-light-blue-600 dark:text-light-blue-400 underline">
            politique de confidentialité
          </Link>
          .
        </p>
      </div>
    </div>
  </div>
);

export default Contact;
