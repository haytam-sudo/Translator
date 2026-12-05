# Translator

API REST Jakarta EE qui traduit un texte de **n'importe quelle langue vers la Darija marocaine** (en écriture arabe), à l'aide de l'API **Google Gemini**. La langue source est détectée automatiquement.

## Technologies

- Java 17
- Jakarta EE 11 (JAX-RS, CDI, JSON-P)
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

Si le modèle principal est surchargé (429/503) ou trop lent, l'application réessaie automatiquement avec `gemini-2.5-flash`.

> Ne mettez jamais votre clé API dans le code ni dans Git.

## Lancer le projet

1. Compiler le WAR :
   ```bash
   ./mvnw clean package
   ```
2. Définir la clé API et démarrer WildFly :
   ```bash
   export GEMINI_API_KEY=votre_cle
   $WILDFLY_HOME/bin/standalone.sh
   ```
3. Déployer le WAR :
   ```bash
   cp target/Translator-1.0-SNAPSHOT.war $WILDFLY_HOME/standalone/deployments/
   ```

Depuis Eclipse, ajoutez plutôt le projet au serveur WildFly dans la vue **Servers**, et définissez `GEMINI_API_KEY` dans **Open launch configuration → Environment**.

## Utilisation

URL de base : `http://localhost:8080/Translator-1.0-SNAPSHOT/api`

### `GET /translate?text=...`

```bash
curl "http://localhost:8080/Translator-1.0-SNAPSHOT/api/translate?text=Bonjour"
```

### `POST /translate`

```bash
curl -X POST http://localhost:8080/Translator-1.0-SNAPSHOT/api/translate \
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

Les erreurs sont renvoyées sous la forme `{"error": "message"}` :

| Code | Cause                                         |
|------|-----------------------------------------------|
| 400  | Texte manquant ou JSON invalide               |
| 500  | `GEMINI_API_KEY` non définie sur le serveur   |
| 502  | Erreur ou réponse inattendue de Gemini        |
| 503  | Requête interrompue                           |
| 504  | Gemini n'a pas répondu à temps                |

## Documentation de l'API

Une fois l'application déployée, la documentation Swagger UI est disponible à :

**http://localhost:8080/Translator-1.0-SNAPSHOT/docs/**

La spécification OpenAPI se trouve dans `src/main/webapp/openapi.yaml`. Elle est écrite à la main : mettez-la à jour quand vous modifiez un endpoint.

## Structure du projet

```
src/main/java/org/example/translator/
├── mainApplication.java      # Active JAX-RS sous /api
├── TranslateRessource.java   # Endpoints /api/translate
├── GeminiClient.java         # Appels à l'API Gemini (avec modèle de secours)
└── InvalidJsonMapper.java    # Renvoie 400 si le JSON reçu est invalide
src/main/webapp/
├── openapi.yaml              # Spécification OpenAPI
└── docs/index.html           # Page Swagger UI
```
