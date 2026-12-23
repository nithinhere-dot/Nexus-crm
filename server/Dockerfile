
# Use Node.js 22 on a lightweight Debian image.
FROM node:22-trixie-slim

# Set the working directory inside the container.
WORKDIR /app

# Copy dependency manifests first.
COPY package*.json ./

# Install production dependencies.
RUN npm ci --omit=dev

# Copy application source code with ownership for the non-root runtime user.
COPY --chown=node:node . .

# Document the port used by the application.
EXPOSE 5000

# Run the application without root privileges.
USER node

# Start the application.
CMD ["npm", "start"]
