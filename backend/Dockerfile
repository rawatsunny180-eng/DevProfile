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
# Memory limits so the JVM fits in Render's free 512 MB: 300 MB heap, capped class metadata,
# smaller thread stacks, and the Serial GC (lowest memory overhead). Override JAVA_OPTS on Render if needed.
ENV JAVA_OPTS="-Xmx300m -XX:MaxMetaspaceSize=128m -Xss512k -XX:+UseSerialGC -XX:TieredStopAtLevel=1"
# "sh -c" so $JAVA_OPTS is expanded; "exec" makes java the main process so it receives stop signals.
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
