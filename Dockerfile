FROM node:22-alpine

RUN apk add --no-cache make gcc g++ python3 build-base

ENV PORT=80 TERM=xterm

RUN mkdir -p /usr/src/app
WORKDIR /usr/src/app

COPY package.json package-lock.json /usr/src/app/
RUN npm ci --omit=dev

COPY . /usr/src/app

RUN npm run build
EXPOSE 3000

CMD [ "npm", "start" ]
