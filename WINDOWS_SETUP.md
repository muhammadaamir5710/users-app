# Windows Setup Guide

Quick setup guide for Windows users using PowerShell.

## Prerequisites

- Node.js 16 or higher
- PowerShell (comes with Windows)

## Setup Steps

### 1. Install Dependencies

```powershell
npm install
```

### 2. Build TypeScript

```powershell
npm run build
```

### 3. Start the Server

```powershell
npm start
```

The server will start on `http://localhost:3000`

## Testing the API

### Using PowerShell

```powershell
# Get user by ID
Invoke-WebRequest -Uri http://localhost:3000/users/1 -UseBasicParsing | Select-Object -ExpandProperty Content

# Get API info
Invoke-WebRequest -Uri http://localhost:3000 -UseBasicParsing | Select-Object -ExpandProperty Content

# Health check
Invoke-WebRequest -Uri http://localhost:3000/health -UseBasicParsing | Select-Object -ExpandProperty Content

# Cache status
Invoke-WebRequest -Uri http://localhost:3000/cache-status -UseBasicParsing | Select-Object -ExpandProperty Content
```

### Create a User (POST Request)

```powershell
$body = @{
    name = "Bob Wilson"
    email = "bob@example.com"
} | ConvertTo-Json

Invoke-WebRequest -Uri http://localhost:3000/users -Method POST -Body $body -ContentType "application/json" -UseBasicParsing | Select-Object -ExpandProperty Content
```

### Clear Cache (DELETE Request)

```powershell
Invoke-WebRequest -Uri http://localhost:3000/cache -Method DELETE -UseBasicParsing | Select-Object -ExpandProperty Content
```

## Quick Test Script

Save this as `test.ps1`:

```powershell
# Test User Data API

Write-Host "Testing User Data API..." -ForegroundColor Cyan
Write-Host ""

# Test 1: Get user 1
Write-Host "Test 1: Get user 1" -ForegroundColor Yellow
$response = Invoke-WebRequest -Uri http://localhost:3000/users/1 -UseBasicParsing
Write-Host $response.Content
Write-Host ""

# Test 2: Get user 2
Write-Host "Test 2: Get user 2" -ForegroundColor Yellow
$response = Invoke-WebRequest -Uri http://localhost:3000/users/2 -UseBasicParsing
Write-Host $response.Content
Write-Host ""

# Test 3: Create new user
Write-Host "Test 3: Create new user" -ForegroundColor Yellow
$body = @{
    name = "Test User"
    email = "test@example.com"
} | ConvertTo-Json

$response = Invoke-WebRequest -Uri http://localhost:3000/users -Method POST -Body $body -ContentType "application/json" -UseBasicParsing
Write-Host $response.Content
Write-Host ""

# Test 4: Cache status
Write-Host "Test 4: Cache status" -ForegroundColor Yellow
$response = Invoke-WebRequest -Uri http://localhost:3000/cache-status -UseBasicParsing
Write-Host $response.Content
Write-Host ""

Write-Host "All tests completed!" -ForegroundColor Green
```

Run it with:
```powershell
.\test.ps1
```

## Using curl (if installed)

If you have `curl.exe` installed (not PowerShell's alias):

```powershell
# Use curl.exe explicitly
curl.exe http://localhost:3000/users/1

# Or add to your path and use
& "C:\Windows\System32\curl.exe" http://localhost:3000/users/1
```

## Alternative: Use Git Bash

If you have Git for Windows installed, you can use Git Bash to run the bash scripts:

```bash
# In Git Bash
chmod +x scripts/*.sh
./scripts/test_api.sh
```

## Using Postman

For a better testing experience on Windows:

1. Download Postman from https://www.postman.com/downloads/
2. Import `postman_collection.json`
3. Run the collection

## Troubleshooting

### Port Already in Use

```powershell
# Find process using port 3000
netstat -ano | findstr :3000

# Kill the process (replace PID with actual process ID)
taskkill /PID <PID> /F
```

### Node.js Not Found

Make sure Node.js is installed and in your PATH:

```powershell
node --version
npm --version
```

If not found, download from https://nodejs.org/

### Permission Issues

Run PowerShell as Administrator if you encounter permission errors.

## Development Mode

For development with auto-reload:

```powershell
npm run dev
```

## Docker (Alternative)

If you prefer Docker:

```powershell
# Build image
docker build -t user-api .

# Run container
docker run -p 3000:3000 user-api
```

Or with Docker Compose:

```powershell
docker-compose up -d
```

## Quick Commands Reference

| Task | Command |
|------|---------|
| Install | `npm install` |
| Build | `npm run build` |
| Start | `npm start` |
| Dev mode | `npm run dev` |
| Test API | `Invoke-WebRequest -Uri http://localhost:3000/users/1 -UseBasicParsing` |

## Next Steps

- Read [README.md](README.md) for complete documentation
- Check [QUICK_START.md](QUICK_START.md) for more details
- See [TESTING.md](TESTING.md) for comprehensive testing guide

## Important Note About Rate Limiting

The API has rate limiting enabled:
- **10 requests per minute** (sustained)
- **5 requests per 10 seconds** (burst)

If you run tests too quickly, you'll get `429 Too Many Requests` errors. This is expected behavior!

**Solutions:**
1. Wait 10-15 seconds between test runs
2. Use Postman with delays between requests
3. Test individual endpoints manually

## Summary

✅ Server is running on http://localhost:3000
✅ Use `Invoke-WebRequest` for testing in PowerShell
✅ Or use Postman for a better experience
✅ All endpoints are working correctly
⚠️ Rate limiting is active (this is a feature!)

Happy coding! 🎉

