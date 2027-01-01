# CookRoute

**Des recettes, leur coût réel et le planning de la semaine, au même endroit.**

CookRoute calcule le coût de chaque recette à partir du prix des ingrédients, propose un planning des repas
de la semaine avec le coût et les calories par jour, et génère la liste de courses correspondante.
L'interface est disponible en 4 variantes (français et anglais, Canada et France) avec la devise du pays.

🔗 **Démo en ligne : [cookroute.louis-brunon.ca](https://cookroute.louis-brunon.ca)** — bouton « Essayer avec le compte de démo » sur la page de connexion.

---

## Fonctionnalités

- **Recettes** publiques ou privées, avec ingrédients, étapes, temps de préparation et de cuisson ;
  modification et suppression par leur auteur, **recettes sauvegardées** (favoris) et onglet des
  recettes publiques.
- **Portions ajustables** : sur la fiche d'une recette, les quantités et le coût suivent le nombre de portions.
- **Coût par recette et par portion**, calculé au prorata du prix des paquets, avec conversion d'unités
  (g ↔ kg, ml ↔ l, cuillères, tasses) ; **calories** par recette. Sans prix saisi sur la recette, le prix du
  catalogue d'ingrédients est utilisé.
- **Planning hebdomadaire** (matin, midi, soir) enregistré sur le compte, avec les portions de chaque
  repas et les totaux par jour ; ajout au planning depuis la fiche d'une recette ; affichage adapté au téléphone.
- **Réutiliser une semaine** : recopier les repas d'une semaine passée (1 à 4 semaines en arrière).
- **Liste de courses** générée depuis le planning : ingrédients regroupés par rayon, quantités selon les portions,
  coût estimé ; les cases cochées restent cochées quand on regénère la liste.
- **Garde-manger** : ce qu'on a déjà (« j'en ai toujours » ou une quantité) est retiré de la liste de courses.
- **Liste partagée** : un lien à envoyer (texto, courriel) pour lire et cocher la liste à plusieurs, sans compte ;
  le lien se révoque d'un bouton.
- **Importer une recette depuis un lien** : les données schema.org de la page pré-remplissent le formulaire,
  ingrédients reliés au catalogue.
- **Icône sur l'écran d'accueil** du téléphone (iPhone et Android), ouverture en plein écran.
- **Catalogue d'ingrédients** avec prix par enseigne (données indicatives).
- **4 langues / 2 pays** : fr-CA, en-CA, fr-FR, en-FR, prix affichés dans la devise du pays.
- **Thème clair / sombre.**

## Stack technique

| Domaine | Choix |
|---|---|
| Front-end | **React 18**, React Router, **Vite**, Tailwind CSS |
| API | **Node.js + Express** (API REST), validation avec **express-validator** |
| Données | **PostgreSQL** + **Prisma** (15 tables, migrations versionnées) |
| Sécurité | Mots de passe **bcrypt**, session **JWT en cookie httpOnly**, Helmet, limitation de débit |
| Tests | **Vitest + Supertest** sur une vraie base PostgreSQL de test |
| Déploiement | **Vercel** (front statique + API en fonction serverless) et **Neon** (PostgreSQL) |

## Architecture

```
cookroute/
├── src/                 Front React (pages, contextes, i18n)
├── server/
│   ├── app.js           Application Express (sécurité, routes, gestion d'erreurs)
│   ├── routes/          auth, users, recipes, ingredients, planning, shopping, stores…
│   ├── middleware/      authentification (cookie JWT) et contrôle des rôles
│   └── test/            tests d'intégration de l'API
├── api/index.js         Point d'entrée Vercel : toutes les requêtes /api/* vont à Express
└── prisma/              schéma, migrations et données de démo
```

Le front et l'API sont servis depuis **la même origine** (Vercel en production, proxy Vite en
développement). Le cookie de session reste donc `SameSite=Lax` et `httpOnly`, sans ouvrir le CORS.

## Sécurité : ce qui a été mis en place

Ce projet est né d'un prototype dont la connexion était simulée côté navigateur. La refonte a porté sur :

- **Authentification réelle** : mots de passe hachés avec bcrypt côté serveur (jamais stockés ni
  renvoyés en clair), session signée dans un cookie `httpOnly` inaccessible au JavaScript de la page.
- **L'utilisateur est identifié par sa session, jamais par ce qu'envoie le navigateur** : un `userId`
  glissé dans une requête est ignoré.
- **Contrôle de propriété** : une recette privée est invisible pour les autres (404), et seul son
  propriétaire peut la modifier ou la supprimer (403). Planning et listes de courses sont propres à chaque compte.
- **Pas de fuite d'information** à la connexion : même message et même temps de réponse que le compte
  existe ou non.
- **Entrées contrôlées** : validation de chaque route, tri limité à une liste de champs autorisés,
  pagination plafonnée, limitation de débit renforcée sur la connexion.
- **Import par lien protégé contre la SSRF** : le serveur n'ouvre que des adresses http(s) publiques
  (chaque IP résolue est vérifiée et la connexion se fait sur cette IP), redirections revérifiées,
  délai, taille et type de contenu limités.
- **Lien de partage** : jeton aléatoire de 192 bits, révocable ; la page partagée ne montre rien du propriétaire
  et ne permet que de cocher des articles de cette liste.
- **Secrets hors du code** : clé de session et base de données en variables d'environnement ;
  l'API refuse de démarrer sans clé de session suffisamment longue.

## Lancer le projet en local

Prérequis : Node.js 20+, PostgreSQL.

```bash
npm install
cp .env.example .env          # renseigner DATABASE_URL et JWT_SECRET
npm run db:migrate            # crée les tables
npm run db:seed               # données de démo (recettes, ingrédients, compte démo)
npm run dev                   # API sur :3901 + front sur http://localhost:5173
```

Compte de démo : `demo@cookroute.app` / `demo-cookroute`.

### Tests

Les tests tournent sur une **base PostgreSQL dédiée** (pas de simulation), pour vérifier les vraies
requêtes et contraintes :

```bash
createdb cookroute_test
# .env.test : DATABASE_URL vers cookroute_test (le nom doit contenir « test ») + JWT_SECRET
npm run test:db               # applique les migrations à la base de test
npm test
```

Ils couvrent l'inscription et la connexion, la confidentialité des recettes privées, l'interdiction de
modifier la recette d'un autre, les recettes sauvegardées, l'isolation des plannings entre utilisateurs,
les portions par repas et la génération de la liste de courses.

### Mise en ligne

Sur Vercel, le script `vercel-build` applique les migrations Prisma **seulement en production**, puis
construit le front. Les versions d'essai (preview) partagent la même base : elles ne la modifient pas.

## Pistes d'amélioration

- Code TypeScript et tests du front.

---

Conçu et développé par **[Louis Brunon](https://www.louis-brunon.ca)** — développeur web à Québec.
