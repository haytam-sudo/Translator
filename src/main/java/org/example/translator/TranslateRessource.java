package org.example.translator;

import jakarta.inject.Inject;
import jakarta.json.Json;
import jakarta.json.JsonObject;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

/**
 * Translates text from any language into Moroccan Darija, using Gemini.
 * The source language is detected automatically.
 *
 * POST /api/translate   body: {"text": "..."}
 * GET  /api/translate?text=...
 */
@Path("/translate")
public class TranslateRessource {

    static final String TARGET_LANGUAGE = "Moroccan Darija";

    private static final String INSTRUCTION =
            "You are a professional translator. Detect the language of the user's text and "
            + "translate it into Moroccan Darija (الدارجة المغربية). "
            + "Use natural, everyday Darija as spoken in Morocco, not Modern Standard Arabic, "
            + "written in Arabic script. Common French/Spanish loanwords used in Darija are fine. "
            + "If the text is already in Darija, return it written in Arabic script. "
            + "Reply with only the translated text: no quotes, notes, or explanations. "
            + "Preserve formatting, line breaks, and placeholders.";

    @Inject
    GeminiClient gemini;

    public static class TranslateRequest {
        public String text;
    }

    @POST
    @Consumes(MediaType.APPLICATION_JSON)
    @Produces(MediaType.APPLICATION_JSON)
    public Response translate(TranslateRequest request) {
        return doTranslate(request == null ? null : request.text);
    }

    @GET
    @Produces(MediaType.APPLICATION_JSON)
    public Response translateGet(@QueryParam("text") String text) {
        return doTranslate(text);
    }

    private Response doTranslate(String text) {
        if (text == null || text.isBlank()) {
            return error(400, "'text' is required");
        }
        try {
            String translation = gemini.generate(INSTRUCTION, text);
            JsonObject result = Json.createObjectBuilder()
                    .add("text", text)
                    .add("targetLanguage", TARGET_LANGUAGE)
                    .add("translation", translation)
                    .build();
            return Response.ok(result).build();
        } catch (GeminiClient.GeminiException e) {
            return error(e.getStatus(), e.getMessage());
        }
    }

    private static Response error(int status, String message) {
        JsonObject body = Json.createObjectBuilder().add("error", message).build();
        return Response.status(status).entity(body).type(MediaType.APPLICATION_JSON).build();
    }
}
