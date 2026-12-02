# Build from the repository root so the contracts and both operator clients are available.
FROM node:26-bookworm AS node
FROM maven:3.9.16-eclipse-temurin-25 AS build
RUN apt-get update && apt-get install -y --no-install-recommends libatomic1 && rm -rf /var/lib/apt/lists/*
COPY --from=node /usr/local/bin/ /usr/local/bin/
COPY --from=node /usr/local/lib/node_modules/ /usr/local/lib/node_modules/
WORKDIR /workspace/services/planb_backend

COPY services/planb_backend/pom.xml ./
COPY services/planb_backend/src/main/ src/main/
COPY services/operator-client/ ../operator-client/
COPY services/operator-frontend/ ../operator-frontend/
COPY contracts/ ../../contracts/

RUN mvn -B package -Dmaven.test.skip=true

FROM eclipse-temurin:25-jre
ARG SPRING_BUILD_PROFILE=demo
ENV SPRING_PROFILES_ACTIVE=${SPRING_BUILD_PROFILE}
WORKDIR /app
COPY --from=build --chown=10001:10001 /workspace/services/planb_backend/target/planb-backend.jar app.jar
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
