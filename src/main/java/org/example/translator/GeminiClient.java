package org.example.translator;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.json.Json;
import jakarta.json.JsonArray;
import jakarta.json.JsonObject;
import jakarta.json.JsonReader;

import java.io.StringReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/**
 * Minimal client for the Gemini generateContent REST API.
 * Reads the API key from the GEMINI_API_KEY environment variable and the
 * model from GEMINI_MODEL (defaults to gemini-flash-latest). If that model is
 * overloaded (429/503) or slow to answer, it falls back to gemini-2.5-flash.
 */
@ApplicationScoped
public class GeminiClient {

    private static final String BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models/";
    private static final String DEFAULT_MODEL = "gemini-flash-latest";
    private static final String FALLBACK_MODEL = "gemini-2.5-flash";
    /** The primary model gets one short try; the fallback gets a longer timeout and one retry. */
    private static final Duration PRIMARY_TIMEOUT = Duration.ofSeconds(15);
    private static final Duration FALLBACK_TIMEOUT = Duration.ofSeconds(45);
    private static final int FALLBACK_ATTEMPTS = 2;

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public String generate(String systemInstruction, String userText) {
        String apiKey = System.getenv("GEMINI_API_KEY");
        if (apiKey == null || apiKey.isBlank()) {
            throw new GeminiException(500, "GEMINI_API_KEY is not set on the server");
        }
        String model = System.getenv().getOrDefault("GEMINI_MODEL", DEFAULT_MODEL);

        String body = Json.createObjectBuilder()
                .add("systemInstruction", Json.createObjectBuilder()
                        .add("parts", Json.createArrayBuilder()
                                .add(Json.createObjectBuilder().add("text", systemInstruction))))
                .add("contents", Json.createArrayBuilder()
                        .add(Json.createObjectBuilder()
                                .add("role", "user")
                                .add("parts", Json.createArrayBuilder()
                                        .add(Json.createObjectBuilder().add("text", userText)))))
                .add("generationConfig", Json.createObjectBuilder()
                        .add("temperature", 0.2))
                .build()
                .toString();

        HttpResponse<String> response = null;
        if (!model.equals(FALLBACK_MODEL)) {
            response = send(request(model, apiKey, body, PRIMARY_TIMEOUT), 1);
        }
        if (response == null || isOverloaded(response.statusCode())) {
            response = send(request(FALLBACK_MODEL, apiKey, body, FALLBACK_TIMEOUT), FALLBACK_ATTEMPTS);
        }
        if (response == null) {
            throw new GeminiException(504, "Gemini did not respond in time, try again");
        }
        JsonObject json = parse(response.body());

        if (response.statusCode() != 200) {
            String message = json.containsKey("error")
                    ? json.getJsonObject("error").getString("message", "unknown error")
                    : response.body();
            throw new GeminiException(502, "Gemini API error (" + response.statusCode() + "): " + message);
        }

        JsonArray candidates = json.getJsonArray("candidates");
        if (candidates == null || candidates.isEmpty()) {
            throw new GeminiException(502, "Gemini returned no candidates (the request may have been blocked)");
        }
        JsonArray parts = candidates.getJsonObject(0)
                .getJsonObject("content")
                .getJsonArray("parts");
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < parts.size(); i++) {
            text.append(parts.getJsonObject(i).getString("text", ""));
        }
        return text.toString().trim();
    }

    private static HttpRequest request(String model, String apiKey, String body, Duration timeout) {
        return HttpRequest.newBuilder()
                .uri(URI.create(BASE_URL + model + ":generateContent"))
                .timeout(timeout)
                .header("Content-Type", "application/json")
                .header("x-goog-api-key", apiKey)
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
    }

    private static boolean isOverloaded(int status) {
        return status == 429 || status == 503;
    }

    /**
     * Sends the request up to {@code attempts} times, retrying when Gemini is
     * overloaded (429/503) or times out. Returns null if every attempt timed out.
     */
    private HttpResponse<String> send(HttpRequest request, int attempts) {
        try {
            HttpResponse<String> response = null;
            for (int attempt = 1; attempt <= attempts; attempt++) {
                try {
                    response = http.send(request, HttpResponse.BodyHandlers.ofString());
                    if (!isOverloaded(response.statusCode())) {
                        return response;
                    }
                } catch (java.net.http.HttpTimeoutException e) {
                    response = null;
                }
                if (attempt < attempts) {
                    Thread.sleep(1000L * attempt);
                }
            }
            return response;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new GeminiException(503, "Interrupted while calling Gemini");
        } catch (java.io.IOException e) {
            throw new GeminiException(502, "Could not reach Gemini: " + e.getMessage());
        }
    }

    private static JsonObject parse(String body) {
        try (JsonReader reader = Json.createReader(new StringReader(body))) {
            return reader.readObject();
        } catch (RuntimeException e) {
            throw new GeminiException(502, "Unexpected response from Gemini: " + body);
        }
    }

    public static class GeminiException extends RuntimeException {
        private final int status;

        public GeminiException(int status, String message) {
            super(message);
            this.status = status;
        }

        public int getStatus() {
            return status;
        }
    }
}
