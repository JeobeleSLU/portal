# Extra CA certificates

## `rapidssl-tls-rsa-ca-g1.crt`

The **intermediate** CA certificate for `*.slu.edu.ph`.

- **Subject:** `CN=RapidSSL TLS RSA CA G1, OU=www.digicert.com, O=DigiCert Inc, C=US`
- **Issuer:** `CN=DigiCert Global Root G2, OU=www.digicert.com, O=DigiCert Inc, C=US`
- **Source:** <https://cacerts.digicert.com/RapidSSLTLSRSACAG1.crt> (public certificate, not a secret)
- **Valid until:** 2027-11-02

### Why it is vendored

`portal.slu.edu.ph` serves an **incomplete TLS chain** — it does not send this intermediate.
Browsers (and therefore the old Playwright scraping scripts) recover by fetching the
intermediate through **AIA**, so the site appears fine in Chrome. The JVM does **no** AIA
fetching, so every Java client fails with:

```
javax.net.ssl.SSLHandshakeException: PKIX path building failed:
  sun.security.provider.certpath.SunCertPathBuilderException:
    unable to find valid certification path to requested target
```

Reproduce it independently with the JDK alone (no app, no Docker):

```java
new java.net.URL("https://portal.slu.edu.ph/").openConnection().connect(); // throws the above
```

### What the build does with it

`backend/Dockerfile` copies the JDK's own `cacerts`, appends **only** this intermediate, and
points the runtime at that trust store. Verification is **not** weakened: the root
(`DigiCert Global Root G2`) is still validated — the chain is merely completed, which is exactly
what a browser does automatically.

### Removing it

Once `portal.slu.edu.ph` sends a complete chain (verify with
`openssl s_client -connect portal.slu.edu.ph:443 -servername portal.slu.edu.ph` and look for a
`s:` line for RapidSSL), delete this file, the `COPY certs`/`keytool` block in the Dockerfile, the
`app-truststore.jks` copy and the `JAVA_TOOL_OPTIONS` env var.

For **local** runs (`./mvnw spring-boot:run`) the same gap exists; either run with
`JAVA_TOOL_OPTIONS=-Djavax.net.ssl.trustStore=<path-to-a-truststore-with-this-cert>` or import
the certificate into your JDK's `cacerts`.
