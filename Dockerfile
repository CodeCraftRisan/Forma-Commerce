FROM node:24-bookworm-slim AS frontend
WORKDIR /project/web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM maven:3.9.11-eclipse-temurin-21 AS build
WORKDIR /project
COPY pom.xml settings.xml ./
COPY src/ src/
COPY --from=frontend /project/src/main/resources/static/ src/main/resources/static/
RUN mvn -s settings.xml -B -ntp -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /project/target/forma-1.0.jar app.jar
USER 10001
EXPOSE 8080
ENTRYPOINT ["java","-Xmx215m","-Xss512k","-XX:ActiveProcessorCount=2","-XX:+UseSerialGC","-jar","app.jar"]
