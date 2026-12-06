# Translator: Code Walkthrough Script (about 5 minutes)

**Show** = what to put on screen. The quoted text is what to say.

---

## 1. Introduction (30 s)

**Show:** the project tree.

> This is a Jakarta EE REST service that translates text from any language into Moroccan Darija. It sends the text to Google's Gemini AI and returns the translation as JSON. The API is protected with HTTP Basic authentication.
>
> The code is six classes. I'll follow one request through them.

---

## 2. Security (1 min)

**Show:** `WEB-INF/web.xml`, then `SecurityConfig.java`, then `EnvIdentityStore.java`.

> First, the server checks who is calling.
>
> - `web.xml` says **what** is protected: every URL under `/api/*` needs the role `user`. The Swagger docs stay public.
> - `SecurityConfig` says **how** to log in: `@BasicAuthenticationMechanismDefinition` turns on HTTP Basic, from Jakarta Security.
> - `EnvIdentityStore` checks the username and password. Its `validate` method compares them with two environment variables, `TRANSLATOR_USER` and `TRANSLATOR_PASSWORD`, so no password is in the code. If they match, the caller gets the `user` role. If not, the server answers **401**.

---

## 3. The REST endpoint (1 min 15 s)

**Show:** `mainApplication.java`, then `TranslateRessource.java`.

> `mainApplication` turns on JAX-RS under `/api`. `TranslateRessource`, with `@Path("/translate")`, gives us the URL `/api/translate`.
>
> - `translate()` handles **POST** with a JSON body like `{"text": "Bonjour"}`.
> - `translateGet()` handles **GET** with `?text=Bonjour`.
>
> Both call `doTranslate()`. It checks that the text isn't empty (otherwise **400**), passes it to `GeminiClient` along with the instruction "translate into Moroccan Darija", and returns the original text and its translation as JSON.
>
> `GeminiClient` isn't created with `new`: it's injected by CDI with `@Inject`.

---

## 4. Calling Gemini (1 min 15 s)

**Show:** `GeminiClient.java`, the `generate()` method.

> `GeminiClient` does the actual work. `generate()` reads the API key from the `GEMINI_API_KEY` environment variable, builds the JSON request, and sends it to Gemini over HTTPS.
>
> If the main model is overloaded or too slow, it automatically retries with a backup model.
>
> Every failure becomes a `GeminiException` that carries an HTTP status: **500** if the key is missing, **502** if Gemini returns an error, **504** if Gemini doesn't answer in time. `TranslateRessource` catches it and sends that status back as `{"error": "..."}`.
>
> Last, `InvalidJsonMapper` handles broken JSON: it returns a clean **400** instead of a server error.

---

## 5. Demo (45 s)

**Show:** a terminal.

```bash
java -jar target/Translator-bootable.jar
```

> Without a login, the request is refused:

```bash
curl -i "http://localhost:8080/api/translate?text=Bonjour"        # 401
```

> With a login, we get the translation:

```bash
curl -u admin:PASSWORD "http://localhost:8080/api/translate?text=Bonjour"
```

---

## 6. Conclusion (15 s)

> To sum up: security checks the caller, `TranslateRessource` validates the text, `GeminiClient` translates it, and every error comes back as clean JSON. Each class has one job, and all the secrets stay in environment variables.
