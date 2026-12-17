import { Link, useLocation } from 'react-router-dom';
import { useEffect } from 'react';

// Mentions légales, politique de confidentialité (Loi 25) et conditions d'utilisation.
// Une seule page, une section par sujet : /mentions-legales, /confidentialite, /conditions.

const Section = ({ id, title, children }) => (
  <section id={id} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-8 transition-colors scroll-mt-24">
    <h2 className="text-2xl font-semibold text-light-gray-900 dark:text-white mb-4">{title}</h2>
    <div className="space-y-3 text-light-gray-700 dark:text-gray-300 leading-relaxed">{children}</div>
  </section>
);

const SECTIONS = {
  '/mentions-legales': 'mentions-legales',
  '/confidentialite': 'confidentialite',
  '/conditions': 'conditions',
};

const Legal = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const id = SECTIONS[pathname];
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [pathname]);

  return (
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <Section id="mentions-legales" title="Mentions légales">
          <p>
            CookRoute est un projet de démonstration conçu et exploité par Louis Brunon, développeur web
            travailleur autonome à Québec (Québec, Canada).
          </p>
          <p>
            Le site est hébergé par Vercel Inc. (application) et Neon Inc. (base de données PostgreSQL).
          </p>
          <p>
            Pour toute question, voir la page <Link to="/contact" className="text-light-blue-600 dark:text-light-blue-400 underline">Nous contacter</Link>.
          </p>
        </Section>

        <Section id="confidentialite" title="Politique de confidentialité">
          <p>
            <strong>Responsable de la protection des renseignements personnels :</strong> Louis Brunon.
            Pour exercer vos droits ou poser une question, passez par la page{' '}
            <Link to="/contact" className="text-light-blue-600 dark:text-light-blue-400 underline">Nous contacter</Link>.
          </p>
          <p>
            <strong>Renseignements recueillis :</strong> votre adresse courriel, votre nom (facultatif), votre mot de
            passe (enregistré seulement sous forme chiffrée irréversible), votre pays et votre langue, ainsi que les
            recettes, la planification des repas et les listes d'épicerie que vous créez.
          </p>
          <p>
            <strong>Pourquoi :</strong> uniquement pour faire fonctionner votre compte et vous montrer vos recettes, vos
            coûts et votre planification. Vos renseignements ne sont ni vendus ni partagés à des fins publicitaires.
            Aucun outil de suivi ou de publicité n'est utilisé.
          </p>
          <p>
            <strong>Témoin (cookie) :</strong> un seul témoin de session, nécessaire à la connexion, valide 7 jours.
          </p>
          <p>
            <strong>Où :</strong> les données sont conservées chez nos hébergeurs (Vercel et Neon), qui peuvent les
            stocker à l'extérieur du Québec, notamment aux États-Unis.
          </p>
          <p>
            <strong>Durée de conservation :</strong> tant que votre compte existe. Quand vous supprimez votre compte,
            vos renseignements, vos recettes, votre planification et vos listes sont supprimés.
          </p>
          <p>
            <strong>Vos droits :</strong> vous pouvez consulter, corriger, télécharger ou supprimer vos renseignements.
            Dans <Link to="/parametres" className="text-light-blue-600 dark:text-light-blue-400 underline">Paramètres</Link>,
            les boutons « Télécharger mes données » et « Supprimer mon compte » le font directement.
          </p>
        </Section>

        <Section id="conditions" title="Conditions d'utilisation">
          <p>
            CookRoute est offert gratuitement, tel quel, comme projet de démonstration. Les prix et les coûts affichés
            sont des estimations et peuvent être inexacts.
          </p>
          <p>
            Vous êtes responsable du contenu que vous ajoutez. Le contenu illégal, offensant ou qui porte atteinte aux
            droits d'autrui peut être supprimé, et le compte associé fermé.
          </p>
          <p>
            Le compte de démonstration est partagé et remis à zéro : n'y enregistrez rien de personnel.
          </p>
        </Section>
      </div>
    </div>
  );
};

export default Legal;
