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
```
