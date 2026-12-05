# Stage 1: build the jar with Maven and Java 21.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
# Download dependencies first, in their own layer, so code changes don't re-download them.
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src ./src
RUN mvn -q -DskipTests package

# Stage 2: run the jar on a small Java runtime. Only the jar is copied over, not Maven or the source.
# Secrets (JWT_SECRET etc.) are NOT baked in: compose passes them as environment variables at run time.
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
