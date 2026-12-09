# ---- Etape 1 : build ----
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
# -ntp : pas de barre de progression ; sans -q, une erreur de build reste lisible dans les logs du CI.
# Nouvelles tentatives en cas de coupure réseau lors des téléchargements Maven.
ENV MAVEN_ARGS="-B -ntp -Daether.connector.http.retryHandler.count=5"
RUN mvn dependency:go-offline
COPY src ./src
RUN mvn package -DskipTests

# ---- Etape 2 : execution ----
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
