# Build stage
FROM maven:3.9-eclipse-temurin-21 AS builder
WORKDIR /app
COPY pom.xml .
COPY src ./src
# `-Dskip.native=true`: the native-image execution is bound to `package` in
# pom.xml. This image uses a plain Temurin JDK (no GraalVM), so native-image
# would abort the build. Native builds belong to Dockerfile.native instead.
#
# The BuildKit cache mount keeps ~/.m2 between builds: without it every rebuild re-downloads the
# whole dependency set, which is slow and fails outright on a flaky connection
# ("Premature end of Content-Length delimited message body" from repo.maven.apache.org).
RUN --mount=type=cache,target=/root/.m2 mvn -q clean package -DskipTests -Dskip.native=true

# Complete the legacy portal's certificate chain.
# portal.slu.edu.ph serves an INCOMPLETE chain: it omits the "RapidSSL TLS RSA CA G1"
# intermediate. Browsers paper over this by fetching the intermediate via AIA; the JVM does not,
# so any Java client fails with "PKIX path building failed: unable to find valid certification
# path". We start from the JDK's own cacerts and append ONLY that intermediate (its issuer,
# DigiCert Global Root G2, is already trusted), so certificate verification is not weakened.
# Delete this block once the portal serves a complete chain.
COPY certs ./certs
RUN keytool -importcert -noprompt -cacerts -alias digicert-rapidssl-g1 \
        -file /app/certs/rapidssl-tls-rsa-ca-g1.crt -storepass changeit \
    && cp "${JAVA_HOME}/lib/security/cacerts" /app/app-truststore.jks

# Runtime stage
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar
COPY --from=builder /app/app-truststore.jks app-truststore.jks
# Use the trust store built above (JDK cacerts + the portal's intermediate CA).
ENV JAVA_TOOL_OPTIONS="-Djavax.net.ssl.trustStore=/app/app-truststore.jks -Djavax.net.ssl.trustStorePassword=changeit"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]

