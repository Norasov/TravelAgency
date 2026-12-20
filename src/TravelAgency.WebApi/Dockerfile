# Multi-stage (11.2): SDK собирает и публикует, лёгкий образ aspnet запускает.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
# Сначала только проекты — слой с restore кэшируется, пока не меняются зависимости.
COPY Directory.Build.props TravelAgency.slnx ./
COPY src/TravelAgency.Domain/TravelAgency.Domain.csproj src/TravelAgency.Domain/
COPY src/TravelAgency.Application/TravelAgency.Application.csproj src/TravelAgency.Application/
COPY src/TravelAgency.Infrastructure/TravelAgency.Infrastructure.csproj src/TravelAgency.Infrastructure/
COPY src/TravelAgency.WebApi/TravelAgency.WebApi.csproj src/TravelAgency.WebApi/
RUN dotnet restore src/TravelAgency.WebApi/TravelAgency.WebApi.csproj
COPY src/ src/
RUN dotnet publish src/TravelAgency.WebApi/TravelAgency.WebApi.csproj -c Release -o /app --no-restore /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
# В образе aspnet уже есть tzdata (часовой пояс Asia/Dushanbe) и ICU (культуры ru/en) — доустанавливать нечего.
ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    TZ=UTC
COPY --from=build /app .
# Ключи Data Protection (токены сброса пароля) — в volume, чтобы переживали пересборку контейнера.
# Б-1: загруженные фото — в volume /home/app/uploads.
ENV Uploads__Path=/home/app/uploads
RUN mkdir -p /home/app/.aspnet/DataProtection-Keys /home/app/uploads && chown -R $APP_UID /home/app/.aspnet /home/app/uploads
EXPOSE 8080
# Образ aspnet:10.0 запускает процесс под непривилегированным пользователем app.
USER $APP_UID
ENTRYPOINT ["dotnet", "TravelAgency.WebApi.dll"]
