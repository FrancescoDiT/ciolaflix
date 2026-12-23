# Dalla radice del repository: docker build -f backend/Dockerfile -t ciolaflix-backend .
FROM maven:3.9-eclipse-temurin-25 AS build
WORKDIR /src/backend
COPY backend/pom.xml ./
COPY contracts /src/contracts
RUN --mount=type=cache,target=/root/.m2 mvn -B -q generate-sources
COPY backend/src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -q package -DskipTests \
    && java -Djarmode=tools -jar target/*.jar extract --layers --destination /layers \
    && mv /layers/application/*.jar /layers/application/app.jar

FROM eclipse-temurin:25-jre-alpine
RUN addgroup -S -g 10001 app && adduser -S -u 10001 -G app app
WORKDIR /app
COPY --from=build /layers/dependencies/ ./
COPY --from=build /layers/spring-boot-loader/ ./
COPY --from=build /layers/snapshot-dependencies/ ./
COPY --from=build /layers/application/ ./
USER app
ENV SPRING_PROFILES_ACTIVE=container
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=60s --retries=3 \
    CMD wget -q -O /dev/null "http://127.0.0.1:${PORT:-8080}/actuator/health/readiness" || exit 1
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
