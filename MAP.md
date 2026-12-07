# Mama Esther v5.2 - Carte du Projet & Flux

## 1. Stack Technique

- **Front-end** : React / Vite
- **Base de données** : Supabase (PostgreSQL) + backend Express/Sequelize (`backend-newsletter/`)
- **Emailing** : Resend (`backend-newsletter/utils/send-email.js`)
- **Hébergement** : LWS

## 2. Fichiers Clés

- `src/lib/supabaseNewsletter.js` : Inscription / désinscription côté Supabase (`subscribers`).
- `backend-newsletter/routes/Subscription.js` : Route Express d'inscription (Sequelize + email bienvenue Resend).
- `backend-newsletter/routes/unsubscribe.js` : Route Express de désinscription (actuellement en suppression).
- `backend-newsletter/routes/newsletters.js` : Route Express de diffusion (`Subscriber.findAll()` — à filtrer sur `status = 'active'`).
- `backend-newsletter/utils/send-email.js` : Initialisation Resend (`RESEND_API_KEY`) et fonctions d'envoi.

## 3. Points à Unifier / Automatiser (À traiter plus tard)

- Harmoniser la source de vérité abonnés entre Supabase et Sequelize.
- Filtrer strictement les destinataires actifs (`status = 'active'`) avant tout envoi.
- Clarifier le flux confirmation / notification / désinscription / broadcast et la remontée d'erreurs Resend.
