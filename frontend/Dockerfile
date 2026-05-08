# Stage 1: Build the Angular application
FROM node:18-alpine as builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy the rest of the application
COPY . .

# Build the app
RUN npm run build

# Stage 2: Serve the app with Nginx
FROM nginx:alpine

# Remove default nginx config and replace
RUN rm -rf /usr/share/nginx/html/*

# Note: Adjust 'frontend' in the path below if your angular.json outputs to a different folder
COPY --from=builder /app/dist/frontend/browser /usr/share/nginx/html/

# Drop privileges to non-root for better security
# Nginx alpine comes with a non-root user called 'nginx'
# USER nginx

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
