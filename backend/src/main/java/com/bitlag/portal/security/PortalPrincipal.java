package com.bitlag.portal.security;

/**
 * Authenticated principal stored in the {@code SecurityContext} by
 * {@link SessionAuthenticationFilter}. Carries only what the service layer needs to look the
 * student up — nothing sensitive.
 *
 * @param studentId primary key of the {@code student} row
 * @param idNumber  legacy portal ID number
 */
public record PortalPrincipal(Long studentId, String idNumber) implements java.io.Serializable {
}
