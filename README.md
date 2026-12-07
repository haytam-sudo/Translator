# Translator

API REST Jakarta EE qui traduit un texte de **n'importe quelle langue vers la Darija marocaine** (en écriture arabe), à l'aide de l'API **Google Gemini**. La langue source est détectée automatiquement.

📖 **Documentation Swagger UI :** [http://localhost:8080/Translator-1.0-SNAPSHOT/docs/](http://localhost:8080/Translator-1.0-SNAPSHOT/docs/) (une fois l'application déployée, voir [Documentation de l'API](#documentation-de-lapi))

## Technologies

- Java 17
- Jakarta EE 11 (JAX-RS, CDI, JSON-P, Jakarta Security)
- WildFly
- Maven
- Google Gemini (`generateContent`)
- Swagger UI pour la documentation

## Prérequis

- JDK 17 ou plus récent
- Maven (ou le wrapper `./mvnw` fourni)
- Un serveur WildFly
- Une clé API Gemini (à créer sur [Google AI Studio](https://aistudio.google.com/app/apikey))

## Configuration

L'application lit sa configuration dans des variables d'environnement du serveur :

| Variable         | Obligatoire | Description                                                      |
|------------------|-------------|------------------------------------------------------------------|
| `GEMINI_API_KEY` | oui         | Clé API Gemini                                                   |
| `GEMINI_MODEL`   | non         | Modèle utilisé (par défaut `gemini-flash-latest`)                |
| `TRANSLATOR_USER`     | oui    | Nom d'utilisateur pour accéder à l'API                       |
| `TRANSLATOR_PASSWORD` | oui    | Mot de passe pour accéder à l'API                            |

Si le modèle principal est surchargé (429/503) ou trop lent, l'application réessaie automatiquement avec `gemini-2.5-flash`.

> Ne mettez jamais votre clé API ni vos mots de passe dans le code ou dans Git.

## Sécurité

L'API (`/api/*`) est protégée par une **authentification HTTP Basic**, avec Jakarta Security :

- `SecurityConfig.java` active le mécanisme Basic (`@BasicAuthenticationMechanismDefinition`, realm `Translator`).
- `EnvIdentityStore.java` vérifie l'utilisateur et le mot de passe avec `TRANSLATOR_USER` et `TRANSLATOR_PASSWORD`, et lui donne le rôle `user`. Si ces variables ne sont pas définies, toutes les connexions sont refusées.
- `WEB-INF/web.xml` exige le rôle `user` pour toutes les URL `/api/*`. La documentation Swagger (`/docs/`) reste publique.

Sans identifiants valides, l'API répond `401 Unauthorized`.

> HTTP Basic envoie le mot de passe simplement encodé en Base64 : en production, servez l'API uniquement en **HTTPS**.

### Configuration de WildFly (une seule fois)

Pour que WildFly utilise l'`IdentityStore` de l'application, le domaine de sécurité `other` doit avoir `integrated-jaspi` à `false` :

```bash
$WILDFLY_HOME/bin/jboss-cli.sh --connect \
  --commands="/subsystem=undertow/application-security-domain=other:write-attribute(name=integrated-jaspi,value=false),reload"
```

## Lancer le projet

1. Compiler le WAR :
   ```bash
   ./mvnw clean package
   ```
2. Définir les variables et démarrer WildFly :
   ```bash
   export GEMINI_API_KEY=votre_cle
   export TRANSLATOR_USER=admin
   export TRANSLATOR_PASSWORD=un_mot_de_passe_solide
   $WILDFLY_HOME/bin/standalone.sh
   ```
3. Déployer le WAR :
   ```bash
   cp target/Translator-1.0-SNAPSHOT.war $WILDFLY_HOME/standalone/deployments/
   ```

Depuis Eclipse, ajoutez plutôt le projet au serveur WildFly dans la vue **Servers**, et définissez `GEMINI_API_KEY`, `TRANSLATOR_USER` et `TRANSLATOR_PASSWORD` dans **Open launch configuration → Environment**.

### Avec un conteneur embarqué (WildFly Bootable JAR)

`./mvnw clean package` produit aussi `target/Translator-bootable.jar` : un WildFly 42 réduit (JAX-RS, CDI, JSON, Jakarta Security) avec l'application déjà déployée. Aucune installation de WildFly n'est nécessaire, ni la configuration `integrated-jaspi` ci-dessus (elle est appliquée par `src/main/wildfly/security.cli`).

```bash
export GEMINI_API_KEY=votre_cle
export TRANSLATOR_USER=admin
export TRANSLATOR_PASSWORD=un_mot_de_passe_solide
java -jar target/Translator-bootable.jar
```

L'application est servie à la racine : `http://localhost:8080/api/translate` et `http://localhost:8080/docs/`.
Pour changer de port (par exemple si un autre WildFly utilise déjà 8080) : `java -jar target/Translator-bootable.jar -Djboss.socket.binding.port-offset=100` (port 8180).

En développement, `./mvnw wildfly:dev` lance l'application et la redéploie à chaque modification.

## Utilisation

URL de base : `http://localhost:8080/Translator-1.0-SNAPSHOT/api`

### `GET /translate?text=...`

```bash
curl -u admin:un_mot_de_passe_solide \
     "http://localhost:8080/Translator-1.0-SNAPSHOT/api/translate?text=Bonjour"
```

### `POST /translate`

```bash
curl -u admin:un_mot_de_passe_solide \
     -X POST http://localhost:8080/Translator-1.0-SNAPSHOT/api/translate \
     -H "Content-Type: application/json" \
     -d '{"text": "Bonjour, comment ça va ?"}'
```

### Réponse

```json
{
  "text": "Bonjour, comment ça va ?",
  "targetLanguage": "Moroccan Darija",
  "translation": "السلام، كيداير؟"
}
```

### Erreurs

Les erreurs sont renvoyées sous la forme `{"error": "message"}` (sauf la 401, renvoyée par le serveur) :

| Code | Cause                                         |
|------|-----------------------------------------------|
| 400  | Texte manquant ou JSON invalide               |
| 401  | Identifiants absents ou invalides             |
| 500  | `GEMINI_API_KEY` non définie sur le serveur   |
| 502  | Erreur ou réponse inattendue de Gemini        |
| 503  | Requête interrompue                           |
| 504  | Gemini n'a pas répondu à temps                |

## Documentation de l'API

Une fois l'application déployée, la documentation Swagger UI est disponible à :

**http://localhost:8080/Translator-1.0-SNAPSHOT/docs/**

Pour tester les endpoints depuis Swagger UI, cliquez sur **Authorize** et saisissez vos identifiants.

La spécification OpenAPI se trouve dans `src/main/webapp/openapi.yaml`. Elle est écrite à la main : mettez-la à jour quand vous modifiez un endpoint.

## Clients

Quatre clients utilisent cette API. Ils appellent tous `POST /api/translate` avec une authentification HTTP Basic, et aucun ne contient de mot de passe : chaque utilisateur saisit ses identifiants dans le client.

```
translatorClientPython/  Client web (Python / Flask)        → navigateur, http://localhost:3000
translatorClientPhP/     Client web (PHP)                   → navigateur, http://localhost:3001
translatorExtention/     Extension Chrome (panneau latéral) → Chrome 116+
translatorMobileApp/     Application mobile (Expo / React Native) → Android, iOS
```

> Les clients utilisent par défaut l'URL du WildFly installé, `http://localhost:8080/Translator-1.0-SNAPSHOT`. Avec le bootable JAR, l'API est à la racine : utilisez `http://localhost:8080`.

### Client web Python (`translatorClientPython/`)

Une page web (HTML, CSS, JavaScript) servie par une petite application **Flask** (`app.py`). Le backend n'envoie pas d'en-têtes CORS, donc Flask transmet les appels `/api/*` à l'API (proxy).

- Connexion avec les identifiants de l'API (option *Se souvenir de moi*).
- Traduction avec Ctrl+Entrée, bouton copier, historique des 20 dernières traductions.
- **Traduction voix à voix** : on parle dans le micro, le texte est traduit puis la traduction en Darija est lue à voix haute (Web Speech API, Chrome et Edge).

```bash
cd translatorClientPython
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python app.py          # http://localhost:3000
```

L'URL de l'API se change avec la variable `API_BASE` (par exemple `API_BASE=http://localhost:8080`). Détails : [`translatorClientPython/README.md`](translatorClientPython/README.md).

### Client web PHP (`translatorClientPhP/`)

Les mêmes fonctions que le client Python, avec son propre style « Majorelle » (bleu Majorelle, safran, motif zellige). Le serveur local est écrit en **PHP** (`router.php`), sans framework ni extension : il sert les fichiers de `public/` et transmet les appels `/api/*` à l'API avec les flux HTTP de PHP. Il tourne sur le serveur intégré de PHP (PHP 8.0 ou plus).

```bash
cd translatorClientPhP
php -S 127.0.0.1:3001 -t public router.php    # http://localhost:3001
```

L'URL de l'API se change aussi avec `API_BASE`. Détails : [`translatorClientPhP/README.md`](translatorClientPhP/README.md).

### Extension Chrome (`translatorExtention/`)

Une extension **Chrome Manifest V3** qui traduit dans un panneau latéral.

- Traduire du texte saisi dans le panneau, ou le texte **sélectionné** sur n'importe quelle page.
- Clic droit → *Translate "…" to Darija*, ou le raccourci **Alt+Maj+T**.
- Historique des 10 dernières traductions.
- **Paramètres** (⚙) : URL de l'API, nom d'utilisateur et mot de passe, test de connexion.

Installation : ouvrir `chrome://extensions`, activer le **Mode développeur**, cliquer sur **Charger l'extension non empaquetée** et choisir le dossier `translatorExtention`. Saisissez ensuite le mot de passe dans les paramètres (⚙). Détails : [`translatorExtention/README.md`](translatorExtention/README.md).

### Application mobile (`translatorMobileApp/`)

Une application **Expo / React Native** (TypeScript) pour Android et iOS, en français (« Traducteur Darija »).

- Traduction avec affichage du Darija de droite à gauche, bouton copier, historique.
- Écran de paramètres : URL de l'API, nom d'utilisateur, mot de passe (enregistrés sur le téléphone avec AsyncStorage).

```bash
cd translatorMobileApp
npm install
npx expo start                   # scanner le QR code avec Expo Go
```

Sur un téléphone, `localhost` désigne le téléphone lui-même : dans les paramètres, utilisez l'adresse IP de l'ordinateur sur le réseau local (par exemple `http://192.168.1.19:8080/Translator-1.0-SNAPSHOT`), ou `10.0.2.2` depuis l'émulateur Android. Le téléphone et l'ordinateur doivent être sur le même réseau.

## Structure du projet

```
src/main/java/org/example/translator/
├── mainApplication.java      # Active JAX-RS sous /api
├── TranslateRessource.java   # Endpoints /api/translate
├── GeminiClient.java         # Appels à l'API Gemini (avec modèle de secours)
├── InvalidJsonMapper.java    # Renvoie 400 si le JSON reçu est invalide
├── SecurityConfig.java       # Active l'authentification HTTP Basic
└── EnvIdentityStore.java     # Vérifie les identifiants (variables d'environnement)
src/main/webapp/
├── WEB-INF/web.xml           # Protège /api/* (rôle « user »)
├── WEB-INF/jboss-web.xml     # Domaine de sécurité WildFly « other »
├── openapi.yaml              # Spécification OpenAPI
└── docs/index.html           # Page Swagger UI
src/main/wildfly/
└── security.cli              # Configuration du WildFly embarqué (bootable jar)
docs/                         # Diagrammes UML (PlantUML + PNG) et script de présentation
translatorClientPython/       # Client web (Python / Flask)
translatorClientPhP/          # Client web (PHP)
translatorExtention/          # Extension Chrome
translatorMobileApp/          # Application mobile (Expo / React Native)
```
