# Bit PWA

Application web progressive pour la gestion opérationnelle d'agences gérant un réseau transporteur.

## 🚀 Démarrage rapide

```bash
npm install
cp .env.example .env   # renseignez vos clés Firebase
npm run dev            # http://localhost:3000
```

## 📦 Build & déploiement

```bash
npm run build
firebase deploy
```

## 💰 Contrainte budgétaire

Conçu pour fonctionner **indéfiniment sur le plan Firebase Spark** (gratuit, sans carte bancaire) :

- Pas de Cloud Functions (toutes les opérations critiques s'exécutent côté client, sécurisées par `firestore.rules`).
- Pas de Firebase Cloud Storage.
- Pas de clé API Google Maps (utilisation de deep-links gratuits).
- Transactions Firestore atomiques pour les mouvements de stock.

## 🗂️ Architecture

Voir `firestore.rules` pour la matrice de sécurité complète. Rôles :

`directeur` · `contrôleur` · `superviseur` · `chef_agence` · `opérateur` · `technicien`

## 🔌 Fonctionnalités principales

- Offline-first (Dexie + Workbox) avec résolution de conflits par champ
- Pool de codes alphanumériques extensible par base
- Wizard d'enregistrement client en 5 étapes
- Signalement de pannes (2 flux selon rôle)
- Ping routeur Mikrotik via API RouterOS
- Stocks central + agence avec transactions atomiques
- Dashboard statistique (Recharts)
- Journal d'audit complet

## 📂 Structure

```
src/
├── App.jsx
├── main.jsx
├── db/                  # Dexie (IndexedDB)
├── firebase/            # Config Firebase
├── services/            # Logique métier (Firestore, Mikrotik, sync)
├── components/          # UI + Layout
├── pages/               # Routes
├── context/             # AuthContext
├── hooks/               # useAuth, useSync
└── utils/               # helpers, roles, codeGenerator
```

## ⚠️ Avant déploiement

1. Vérifiez vos règles : `firebase emulators:start --only firestore`
2. Créez un utilisateur avec rôle `directeur` directement dans Firestore (collection `users`)
3. Activez Auth (email/password) dans la console Firebase
4. Déployez : `firebase deploy`
