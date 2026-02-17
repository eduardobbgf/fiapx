FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

RUN npm run build -- fiapx

EXPOSE 3000

CMD ["npm", "run", "start:prod", "--", "fiapx"]
