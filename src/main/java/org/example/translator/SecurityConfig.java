package org.example.translator;

import jakarta.annotation.security.DeclareRoles;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.security.enterprise.authentication.mechanism.http.BasicAuthenticationMechanismDefinition;

/**
 * Enables HTTP Basic authentication (Jakarta Security) for the application.
 * Which URLs require a login is declared in WEB-INF/web.xml; users are checked by {@link EnvIdentityStore}.
 */
@BasicAuthenticationMechanismDefinition(realmName = "Translator")
@DeclareRoles(SecurityConfig.ROLE_USER)
@ApplicationScoped
public class SecurityConfig {

    public static final String ROLE_USER = "user";
}
