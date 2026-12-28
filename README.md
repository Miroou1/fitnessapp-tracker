# FITRANK

Plateforme d'évaluation et de classement de performance physique, conçue pour les coaches qui encadrent des évaluations en séance avec plusieurs clients.

**100 % local.** Toutes les données (participants, séances, résultats, réglages) sont stockées dans l'IndexedDB de votre navigateur, sur cet appareil uniquement. Aucun compte, aucun serveur, aucune base de données distante, aucune synchronisation cloud — aucune transmission de données n'a lieu, y compris vers Vercel ou GitHub.

## Fonctionnalités

- **Participants** : fiche (nom, âge, taille, poids), profil avec historique et progression
- **Séances d'évaluation** : planification, démarrage, clôture ; exercices activables par séance
- **Séance en direct** : grand chronomètre fiable (calcul par horodatage — reste exact si l'écran se verrouille), saisie rapide du résultat avec confirmation, état préservé en cas de rafraîchissement
- **6 exercices standard** : Sprint 20 m, Pompes 60 s, Squats 60 s, Gainage, Burpees 60 s, Test d'endurance 6 min — modifiables, désactivables, complétibles par vos propres exercices
- **Évaluation de condition après chaque exercice** : RPE 1–10, état de condition (5 niveaux avec repères de récupération), FC optionnelle — enregistrés **séparément du score**, qui n'en dépend jamais
- **Signaux de sécurité** : vertiges, essoufflement inhabituel, douleur thoracique, douleur → alerte immédiate, arrêt de la sollicitation, marquage « à revoir » et recommandation d'avis médical
- **Scoring transparent** : score 0–100 par exercice (modèle linéaire à repères, modifiable dans Paramètres), moyenne pondérée sur les exercices **complétés uniquement** — jamais de zéro pour un exercice manquant
- **Niveaux** : Débutant (0–39), Intermédiaire (40–59), Avancé (60–74), Athlète (75–89), Élite (90–100)
- **Leaderboard** : podium, filtres, recherche, participants incomplets clairement séparés du classement officiel, **mode compétition plein écran** pour TV/vidéoprojecteur
- **Analytics** : score moyen par séance, répartition des niveaux, score moyen par exercice
- **Rapports** : rapport PDF de séance, rapport PDF individuel, exports CSV (classement, résultats bruts + condition, statistiques), sauvegarde JSON complète
- **Sauvegarde / restauration** : export JSON intégral ; import en mode fusion ou remplacement — avant tout remplacement, une sauvegarde de récupération est téléchargée automatiquement
- **PWA installable, fonctionne hors ligne** : le service worker ne met en cache que les fichiers applicatifs, jamais de données de participants

## Installation

Prérequis : Node.js 18+.

```bash
npm install
npm run dev
```

Ouvrez http://localhost:3000.

## Déploiement (GitHub + Vercel)

1. Créez un dépôt GitHub et poussez ce projet (`git init`, commit, push).
2. Sur [vercel.com](https://vercel.com), importez le dépôt — aucune configuration nécessaire (Next.js détecté automatiquement).
3. Chaque appareil ouvrant l'application dispose de **son propre stockage local indépendant**. Pour transférer des données entre appareils : *Paramètres → Exporter une sauvegarde complète* sur l'appareil source, puis *Importer* sur l'appareil cible.

Les mises à jour du déploiement **n'effacent pas** les données locales : IndexedDB est conservé par le navigateur indépendamment des versions de l'application.

## Confidentialité

Vos données restent exclusivement sur cet appareil. Aucun compte, aucune base de données distante et aucune synchronisation cloud ne sont utilisés.

> Pensez à exporter régulièrement une sauvegarde JSON (Paramètres ou Rapports). Vider les données de site du navigateur efface l'IndexedDB.

## Sécurité des participants

L'application n'incite jamais à l'effort malgré la douleur ou des symptômes préoccupants ; les signaux déclarés déclenchent une alerte et un marquage « à revoir ». Ne classez jamais ces symptômes comme une fatigue normale — recommandez une évaluation médicale.

---

FITRANK 1.0.0 — Next.js 14 · TypeScript · Tailwind CSS · IndexedDB (idb) · Recharts · jsPDF
