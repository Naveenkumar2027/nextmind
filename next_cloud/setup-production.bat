@echo off
REM SmartTalk Production Setup Script for Windows
REM This script sets up the complete production-ready notification system

echo 🚀 Setting up SmartTalk Production Notification System...

REM Check if Docker is running
docker info >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Docker is not running. Please start Docker and try again.
    exit /b 1
)

REM Check if Docker Compose is available
docker-compose --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Docker Compose is not installed. Please install Docker Compose and try again.
    exit /b 1
)

echo [INFO] Building WebSocket middleware...
cd websocket-middleware
call npm install
cd ..

echo [INFO] Building React frontend...
cd react-frontend
call npm install
call npm run build
cd ..

echo [INFO] Starting production services...
docker-compose -f docker-compose.production.yml up -d

echo [INFO] Waiting for services to start...
timeout /t 30 /nobreak >nul

echo [INFO] Enabling SmartTalk Notify app in Nextcloud...
docker exec nextcloud-production php occ app:enable smarttalknotify

echo [INFO] Setting up Redis configuration...
docker exec nextcloud-production php occ config:system:set memcache.distributed --value="\\OC\\Memcache\\Redis"
docker exec nextcloud-production php occ config:system:set memcache.locking --value="\\OC\\Memcache\\Redis"
docker exec nextcloud-production php occ config:system:set redis host --value="redis"
docker exec nextcloud-production php occ config:system:set redis port --value="6379"
docker exec nextcloud-production php occ config:system:set redis password --value="redis_password"

echo [INFO] Creating test users...
docker exec nextcloud-production php occ user:add --password-from-env --display-name="Test User 1" testuser1
docker exec nextcloud-production php occ user:add --password-from-env --display-name="Test User 2" testuser2

echo [INFO] Setting up Talk rooms...
docker exec nextcloud-production php occ talk:room:create "SmartTalk Demo" 2

echo.
echo 🎉 SmartTalk Production Setup Complete!
echo.
echo 📋 Access URLs:
echo    Nextcloud: http://localhost:8080
echo    Frontend:  http://localhost:3000
echo    WebSocket: ws://localhost:3001
echo.
echo 👤 Default Credentials:
echo    Admin: admin / admin123
echo    Test User 1: testuser1 / (check logs for password)
echo    Test User 2: testuser2 / (check logs for password)
echo.
echo 🔧 Management Commands:
echo    View logs: docker-compose -f docker-compose.production.yml logs -f
echo    Stop services: docker-compose -f docker-compose.production.yml down
echo    Restart: docker-compose -f docker-compose.production.yml restart
echo.
echo 📊 Health Checks:
echo    Nextcloud: http://localhost:8080
echo    WebSocket: http://localhost:3001/health
echo    Frontend: http://localhost:3000/health
echo.
echo ⚠️  Please allow browser notifications when prompted!
pause
