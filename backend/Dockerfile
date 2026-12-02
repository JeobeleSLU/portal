# Build stage
FROM maven:3.9-eclipse-temurin-21 AS builder
WORKDIR /app
COPY pom.xml .
COPY src ./src
# `-Dskip.native=true`: the native-image execution is bound to `package` in
# pom.xml. This image uses a plain Temurin JDK (no GraalVM), so native-image
# would abort the build. Native builds belong to Dockerfile.native instead.
RUN mvn -q clean package -DskipTests -Dskip.native=true

# Runtime stage
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
