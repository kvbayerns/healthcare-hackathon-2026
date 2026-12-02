# The build context is the repository root, including both OpenAPI contracts.
FROM node:22-bookworm AS node
FROM maven:3.9-eclipse-temurin-25 AS build
COPY --from=node /usr/local/bin/ /usr/local/bin/
COPY --from=node /usr/local/lib/node_modules/ /usr/local/lib/node_modules/
WORKDIR /workspace/archive/status-backend
ARG QUARKUS_BUILD_PROFILE=demo

COPY archive/status-backend/pom.xml ./
COPY services/operator-client/package*.json ../../services/operator-client/
COPY contracts ../../contracts/
RUN mvn -B dependency:go-offline

COPY services/operator-client/ ../../services/operator-client/
COPY archive/status-backend/src src
RUN mvn -B package -DskipTests -Dquarkus.profile=${QUARKUS_BUILD_PROFILE}

FROM registry.access.redhat.com/ubi9/openjdk-25-runtime:1.24
ENV LANGUAGE='en_US:en'
ENV JAVA_OPTS_APPEND="-Dquarkus.http.host=0.0.0.0 -Djava.util.logging.manager=org.jboss.logmanager.LogManager"
ENV JAVA_APP_JAR="/deployments/quarkus-run.jar"

COPY --from=build --chown=185 /workspace/archive/status-backend/target/quarkus-app/lib/ /deployments/lib/
COPY --from=build --chown=185 /workspace/archive/status-backend/target/quarkus-app/*.jar /deployments/
COPY --from=build --chown=185 /workspace/archive/status-backend/target/quarkus-app/app/ /deployments/app/
COPY --from=build --chown=185 /workspace/archive/status-backend/target/quarkus-app/quarkus/ /deployments/quarkus/

EXPOSE 8080
USER 185

ENTRYPOINT [ "/opt/jboss/container/java/run/run-java.sh" ]
