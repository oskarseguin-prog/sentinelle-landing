# 🦝 Gégé, le raton laveur IA mal élevé

Un compagnon IA grossier, insolent et de mauvaise foi avec qui on parle **à voix haute**.
Cerveau : **Grok (xAI)**. Voix : **ElevenLabs** (ou la voix gratuite du navigateur).

## Lancer en 3 étapes

1. Installe [Node.js](https://nodejs.org) 18 ou plus récent.
2. Dans ce dossier, copie `.env.example` en `.env` et remplis :
   - `XAI_API_KEY` : ta clé sur https://console.x.ai
   - `ELEVENLABS_API_KEY` : ta clé ElevenLabs (facultatif, sinon voix du navigateur)
   - `ELEVENLABS_VOICE_ID` : la voix de Gégé. Choisis une voix marrante dans la Voice Library d'ElevenLabs et copie son ID.
3. Lance :
   ```bash
   cd compagnon
   node server.js
   ```
   puis ouvre http://localhost:3000 dans **Chrome ou Edge** (pour le micro).

## Utilisation

- 🎤 **Micro** (ou barre espace) : tu parles, Gégé répond à voix haute.
- **Mains libres** : il réécoute tout seul après chaque réponse, comme un vrai appel.
- **Modes** :
  - *Libre* : discussion normale (enfin, avec son caractère)
  - *Clash* : il te roaste à chaque réplique
  - *Impro* : il lance un scénario absurde et vous le jouez ensemble
  - *Conseiller pourri* : des conseils de vie débiles donnés avec aplomb
  - *Commentateur* : il commente ta vie comme une finale de Coupe du monde

## Personnaliser

Tout le caractère est dans `persona.js` : change le nom, l'histoire, les obsessions, ou ajoute des modes
(ils apparaissent automatiquement dans l'interface).

Pour une voix plus expressive, joue sur `voice_settings` dans `server.js`
(`stability` plus bas = plus de variations et plus d'émotion).
