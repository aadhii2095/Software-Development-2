FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev
RUN mkdir -p /app/uploads/resumes && chown -R node:node /app/uploads

COPY app.js db.js ./
COPY controllers ./controllers
COPY middleware ./middleware
COPY models ./models
COPY routes ./routes
COPY views ./views
COPY public ./public

USER node
EXPOSE 3000
CMD ["node", "app.js"]
