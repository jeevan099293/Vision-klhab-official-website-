# Dockerfile for Vision Klab Flask + Socket.IO app on Cloud Run

FROM python:3.11-slim

# Install system dependencies (if needed, keep minimal)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies first (better layer caching)
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Environment
ENV PORT=8080
ENV PYTHONUNBUFFERED=1

# Expose port (for documentation; Cloud Run uses PORT)
EXPOSE 8080

# Start the app
CMD ["python", "app.py"]
