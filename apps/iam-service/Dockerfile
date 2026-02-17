FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

RUN npm run build -- iam-service

EXPOSE 3001

CMD ["npm", "run", "start:prod", "--", "iam-service"]
