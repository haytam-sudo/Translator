package org.example.translator;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.security.enterprise.credential.UsernamePasswordCredential;
import jakarta.security.enterprise.identitystore.CredentialValidationResult;
import jakarta.security.enterprise.identitystore.IdentityStore;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Set;

/**
 * Identity store with a single account, read from the TRANSLATOR_USER and
 * TRANSLATOR_PASSWORD environment variables. If either is missing, every login fails.
 */
@ApplicationScoped
public class EnvIdentityStore implements IdentityStore {

    public CredentialValidationResult validate(UsernamePasswordCredential credential) {
        String user = System.getenv("TRANSLATOR_USER");
        String password = System.getenv("TRANSLATOR_PASSWORD");
        if (user == null || user.isBlank() || password == null || password.isEmpty()) {
            return CredentialValidationResult.INVALID_RESULT;
        }
        // Check both fields every time, in constant time, so timing reveals nothing.
        boolean userOk = constantTimeEquals(user, credential.getCaller());
        boolean passwordOk = constantTimeEquals(password, credential.getPasswordAsString());
        if (userOk && passwordOk) {
            return new CredentialValidationResult(user, Set.of(SecurityConfig.ROLE_USER));
        }
        return CredentialValidationResult.INVALID_RESULT;
    }

    private static boolean constantTimeEquals(String expected, String actual) {
        if (actual == null) {
            return false;
        }
        return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
                actual.getBytes(StandardCharsets.UTF_8));
    }
}
