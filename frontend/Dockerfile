# Contexte de construction : la racine du projet (voir docker-compose.yml),
# pour pouvoir embarquer le campus.json d'un site de départ dans la version statique.

FROM node:24-alpine AS build
# api (défaut) : l'application appelle /api (microservices)
# statique     : data/campus.json embarqué, itinéraire calculé dans le navigateur
ARG SOURCE_DONNEES=api
# 5g : textes « réseau 5G »
ARG RESEAU=
# Site par défaut ; en version statique, le seul site embarqué
ARG SITE=ept
# false : pas d'outil d'administration (/admin), et /api/admin/ bloqué par nginx (déploiement 5g)
ARG ADMIN=true
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
COPY services/campus-service/src/main/resources/seed/ /src/seed/
RUN if [ "$SOURCE_DONNEES" = "statique" ]; then \
      VITE_ADMIN=false VITE_RESEAU=$RESEAU VITE_SITE=$SITE CAMPUS_JSON=/src/seed/$SITE.json npm run build:statique; \
    else \
      VITE_ADMIN=$ADMIN VITE_RESEAU=$RESEAU VITE_SITE=$SITE npm run build; \
    fi

FROM nginx:1.27-alpine
ARG SOURCE_DONNEES=api
ARG ADMIN=true
COPY frontend/nginx/ /tmp/nginx/
RUN cp /tmp/nginx/${SOURCE_DONNEES}.conf /etc/nginx/conf.d/default.conf \
    && mkdir -p /etc/nginx/snippets \
    && if [ "$ADMIN" = "false" ]; then cp /tmp/nginx/sans-admin.conf /etc/nginx/snippets/admin.conf; \
       else : > /etc/nginx/snippets/admin.conf; fi \
    && rm -r /tmp/nginx
COPY --from=build /src/frontend/dist /usr/share/nginx/html
