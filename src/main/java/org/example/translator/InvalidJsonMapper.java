package org.example.translator;

import jakarta.json.Json;
import jakarta.ws.rs.ProcessingException;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.ExceptionMapper;
import jakarta.ws.rs.ext.Provider;

/** Turns malformed request bodies into a clean 400 instead of a 500 with a stack message. */
@Provider
public class InvalidJsonMapper implements ExceptionMapper<ProcessingException> {
    @Override
    public Response toResponse(ProcessingException e) {
        return Response.status(400)
                .entity(Json.createObjectBuilder()
                        .add("error", "Invalid JSON body, expected {\"text\": \"...\"}")
                        .build())
                .type(MediaType.APPLICATION_JSON)
                .build();
    }
}
