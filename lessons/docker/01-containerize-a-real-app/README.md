# Docker Tutorial for Beginners: Containerize a Real App Step by Step

Lab for the TechOps Mentor video **"Docker Tutorial for Beginners: Containerize a Real App Step by Step"**.

## Goal

Run the [shortlink](../../../apps/shortlink) API and a PostgreSQL database in two containers that talk to each other, and keep the data when the database container is replaced.

## You need

- Docker Engine or Docker Desktop (`docker version` shows both **Client** and **Server**)
- `curl`
- Free ports 8080 and 3000 on your machine

All commands run from the repository root unless noted.

## Steps

### 1. Check your install

```bash
docker version
docker run hello-world
```

**Check:** the output contains `Hello from Docker!`.

### 2. Your first container

```bash
docker run -d --name web -p 8080:80 nginx:alpine
docker ps
docker logs web
```

**Check:** http://localhost:8080 shows "Welcome to nginx!". Then clean up:

```bash
docker stop web && docker rm web
```

### 3. Read the Dockerfile

Open [`apps/shortlink/api/Dockerfile`](../../../apps/shortlink/api/Dockerfile):

```dockerfile
# pinned base image
FROM node:22-alpine
WORKDIR /app
# dependencies first, so the slow npm ci layer stays cached when only code changes
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
# then the code (filtered by .dockerignore)
COPY . .
# don't run as root
USER node
# documentation only; -p publishes the port
EXPOSE 3000
CMD ["node", "server.js"]
```

`.dockerignore` keeps `node_modules`, `.git` and any `.env` file out of the image.

### 4. Build the image

```bash
cd apps/shortlink/api
docker build -t shortlink-api:1.0 .
docker images shortlink-api
```

**Check:** run the same `docker build` again. The steps show `CACHED` and it finishes in a second or two.

### 5. Run it without a database (it fails on purpose)

```bash
docker run -d --name api -p 3000:3000 shortlink-api:1.0
docker ps -a --filter name=api
docker logs api
```

**Check:** status is `Exited (1)` and the log says `Error: getaddrinfo ENOTFOUND db`. The app looks for a host called `db`, which doesn't exist yet.

```bash
docker rm api
```

### 6. Create a network and start PostgreSQL with a volume

```bash
docker network create shortlink

docker run -d --name db --network shortlink \
  -e POSTGRES_USER=shortlink \
  -e POSTGRES_PASSWORD=change-me \
  -e POSTGRES_DB=shortlink \
  -v pgdata:/var/lib/postgresql/data \
  postgres:17-alpine
```

**Check:** `docker exec db pg_isready -U shortlink` prints `accepting connections`.

> `postgres:17` stores data in `/var/lib/postgresql/data`. Version 18 changed the default path, so keep the tag pinned when you copy this command.

### 7. Run the API on the same network

```bash
docker run -d --name api --network shortlink -p 3000:3000 \
  -e PGHOST=db -e PGUSER=shortlink -e PGPASSWORD=change-me -e PGDATABASE=shortlink \
  shortlink-api:1.0

docker logs api
```

**Check:** the log says `shortlink api listening on 3000`.

### 8. Use the app

```bash
curl -s -X POST localhost:3000/api/links \
  -H 'content-type: application/json' \
  -d '{"url":"https://docs.docker.com/get-started/"}'
# {"code":"ByGC1p","short":"http://localhost:3000/ByGC1p","url":"https://docs.docker.com/get-started/"}

curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' localhost:3000/<code>
# 302 https://docs.docker.com/get-started/
```

**Check:** opening `http://localhost:3000/<code>` in a browser lands on the Docker docs.

### 9. Prove the data survives

```bash
docker rm -f db
# start it again with exactly the same command as step 6
docker run -d --name db --network shortlink \
  -e POSTGRES_USER=shortlink -e POSTGRES_PASSWORD=change-me -e POSTGRES_DB=shortlink \
  -v pgdata:/var/lib/postgresql/data postgres:17-alpine

curl -s localhost:3000/api/links/<code>/stats
```

**Check:** your link is still there, with its click count. The container was replaced; the data lived in the `pgdata` volume.

## Common mistakes

| Symptom | Cause | Fix |
|---|---|---|
| `ECONNREFUSED 127.0.0.1:5432` | App connects to `localhost` inside its own container | Use the container name (`db`) on a shared network |
| `port is already allocated` | Something on the host uses that port | Pick another host port: `-p 3001:3000` |
| Browser can't connect, container is running | No `-p` flag (`EXPOSE` doesn't publish) | Add `-p 3000:3000` |
| Build behaves differently next month | `latest` / unpinned tags | Pin versions: `node:22-alpine`, `postgres:17-alpine` |
| Secrets in a pushed image | `.env` copied by `COPY . .` | `.dockerignore` + pass settings at runtime |

## Clean up

```bash
docker rm -f api db
docker network rm shortlink
docker volume rm pgdata        # deletes the database data
docker rmi shortlink-api:1.0
```

## Next

The `docker run` commands in steps 6–7 are long. The next lesson replaces them with one Docker Compose file.
