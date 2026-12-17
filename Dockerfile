# ---- Etape 1 : build ----
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -q package -DskipTests
# Jar decompose : demarrage plus rapide qu'avec un jar imbrique
RUN java -Djarmode=tools -jar target/*.jar extract --destination extracted \
    && mv extracted/*.jar extracted/app.jar

# ---- Etape 2 : execution ----
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/extracted/ ./
# Demarrage a blanc, sans base, pour archiver les classes chargees (CDS) : demarrages suivants plus rapides.
# La cle JWT est tiree au hasard pour cette seule commande, elle n'est pas gardee dans l'image.
RUN JWT_SECRET="$(head -c 48 /dev/urandom | base64 -w0)" \
    java -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh \
      -Dspring.flyway.enabled=false \
      -Dspring.jpa.hibernate.ddl-auto=none \
      -Dspring.jpa.properties.hibernate.boot.allow_jdbc_metadata_access=false \
      -jar app.jar > /tmp/cds.log 2>&1 || (cat /tmp/cds.log && exit 1); \
    rm -f /tmp/cds.log && test -f app.jsa
USER 1000:1000
EXPOSE 8080
ENTRYPOINT ["java", "-XX:SharedArchiveFile=app.jsa", "-jar", "app.jar"]
