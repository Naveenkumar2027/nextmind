#!/bin/bash

# SmartTalk Production Setup Script
# This script sets up the complete production-ready notification system

set -e

echo "🚀 Setting up SmartTalk Production Notification System..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    print_error "Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if Docker Compose is available
if ! command -v docker-compose &> /dev/null; then
    print_error "Docker Compose is not installed. Please install Docker Compose and try again."
    exit 1
fi

print_status "Building WebSocket middleware..."
cd websocket-middleware
npm install
cd ..

print_status "Building React frontend..."
cd react-frontend
npm install
npm run build
cd ..

print_status "Starting production services..."
docker-compose -f docker-compose.production.yml up -d

print_status "Waiting for services to start..."
sleep 30

print_status "Enabling SmartTalk Notify app in Nextcloud..."
docker exec nextcloud-production php occ app:enable smarttalknotify

print_status "Setting up Redis configuration..."
docker exec nextcloud-production php occ config:system:set memcache.distributed --value="\\OC\\Memcache\\Redis"
docker exec nextcloud-production php occ config:system:set memcache.locking --value="\\OC\\Memcache\\Redis"
docker exec nextcloud-production php occ config:system:set redis host --value="redis"
docker exec nextcloud-production php occ config:system:set redis port --value="6379"
docker exec nextcloud-production php occ config:system:set redis password --value="redis_password"

print_status "Creating test users..."
docker exec nextcloud-production php occ user:add --password-from-env --display-name="Test User 1" testuser1
docker exec nextcloud-production php occ user:add --password-from-env --display-name="Test User 2" testuser2

print_status "Setting up Talk rooms..."
docker exec nextcloud-production php occ talk:room:create "SmartTalk Demo" 2

print_success "🎉 SmartTalk Production Setup Complete!"
echo ""
echo "📋 Access URLs:"
echo "   Nextcloud: http://localhost:8080"
echo "   Frontend:  http://localhost:3000"
echo "   WebSocket: ws://localhost:3001"
echo ""
echo "👤 Default Credentials:"
echo "   Admin: admin / admin123"
echo "   Test User 1: testuser1 / (check logs for password)"
echo "   Test User 2: testuser2 / (check logs for password)"
echo ""
echo "🔧 Management Commands:"
echo "   View logs: docker-compose -f docker-compose.production.yml logs -f"
echo "   Stop services: docker-compose -f docker-compose.production.yml down"
echo "   Restart: docker-compose -f docker-compose.production.yml restart"
echo ""
echo "📊 Health Checks:"
echo "   Nextcloud: http://localhost:8080"
echo "   WebSocket: http://localhost:3001/health"
echo "   Frontend: http://localhost:3000/health"
echo ""
print_warning "Please allow browser notifications when prompted!"
