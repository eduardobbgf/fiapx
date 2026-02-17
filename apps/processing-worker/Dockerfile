FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

# Instalar FFmpeg
RUN apk add --no-cache ffmpeg

COPY . .

RUN npm run build -- processing-worker

EXPOSE 3002

CMD ["npm", "run", "start:prod", "--", "processing-worker"]
