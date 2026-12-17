# Soulspire — single-container image
# Builds the Angular client (node:22-alpine), publishes the .NET 10 API,
# and serves the client from the API's wwwroot (same origin, no CORS needed).
#
# Build from the repo root:  docker build -t soulspire .
# Run:                       docker run -p 8080:8080 -v soulspire-data:/app/data soulspire
# (mount a volume at /app/data or the SQLite database is lost on redeploy)

# ---------- Stage 1: build the Angular client ----------
FROM node:22-alpine AS client-build
WORKDIR /src/client

# Install dependencies first (better layer caching; npm ci needs both files)
COPY client/package.json client/package-lock.json ./
RUN npm ci

# Build the production bundle -> dist/soulspire/browser
COPY client/ ./
RUN npm run build -- --configuration production

# ---------- Stage 2: build the .NET API ----------
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS server-build
WORKDIR /src

COPY server/ ./server/
COPY server.Tests/ ./server.Tests/
RUN dotnet publish server/Soulspire.Server.csproj -c Release -o /app/publish

# ---------- Stage 3: runtime ----------
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

# Published API (+ client dist copied into wwwroot below)
COPY --from=server-build /app/publish ./

# Serve the Angular bundle from the API's static files root (same origin as /api)
COPY --from=client-build /src/client/dist/soulspire/browser ./wwwroot

# SQLite data directory — mount a persistent volume here
RUN mkdir -p /app/data

ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080

ENTRYPOINT ["dotnet", "Soulspire.Server.dll"]
