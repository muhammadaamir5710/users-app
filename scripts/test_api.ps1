# User Data API Test Script for PowerShell
# This script tests all endpoints of the API

$BaseUrl = "http://localhost:3000"
$Pass = 0
$Fail = 0

Write-Host "=========================================" -ForegroundColor Blue
Write-Host "User Data API - Test Suite" -ForegroundColor Blue
Write-Host "=========================================" -ForegroundColor Blue
Write-Host ""

function Test-Endpoint {
    param(
        [string]$Name,
        [string]$Method,
        [string]$Endpoint,
        [int]$ExpectedStatus,
        [string]$Body = $null
    )
    
    Write-Host "Testing: $Name... " -NoNewline
    
    try {
        $params = @{
            Uri = "$BaseUrl$Endpoint"
            Method = $Method
            UseBasicParsing = $true
            ErrorAction = 'SilentlyContinue'
        }
        
        if ($Body) {
            $params.Body = $Body
            $params.ContentType = "application/json"
        }
        
        $response = Invoke-WebRequest @params
        $status = $response.StatusCode
    }
    catch {
        $status = $_.Exception.Response.StatusCode.value__
    }
    
    if ($status -eq $ExpectedStatus) {
        Write-Host "[PASS]" -ForegroundColor Green -NoNewline
        Write-Host " (Status: $status)"
        $script:Pass++
    }
    else {
        Write-Host "[FAIL]" -ForegroundColor Red -NoNewline
        Write-Host " (Expected: $ExpectedStatus, Got: $status)"
        $script:Fail++
    }
}

# Check if server is running
Write-Host "Checking if server is running..." -ForegroundColor Yellow
try {
    $null = Invoke-WebRequest -Uri "$BaseUrl/health" -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
    Write-Host "[OK] Server is running" -ForegroundColor Green
}
catch {
    Write-Host "[ERROR] Server is not running at $BaseUrl" -ForegroundColor Red
    Write-Host "Please start the server with: npm start" -ForegroundColor Yellow
    exit 1
}
Write-Host ""

# Run tests
Write-Host "Running API Tests..." -ForegroundColor Blue
Write-Host ""

# Test 1: Health check
Test-Endpoint -Name "Health check" -Method "GET" -Endpoint "/health" -ExpectedStatus 200

# Test 2: API info
Test-Endpoint -Name "API info" -Method "GET" -Endpoint "/" -ExpectedStatus 200

# Test 3: Get existing user
Test-Endpoint -Name "Get user 1" -Method "GET" -Endpoint "/users/1" -ExpectedStatus 200

# Test 4: Get another user
Test-Endpoint -Name "Get user 2" -Method "GET" -Endpoint "/users/2" -ExpectedStatus 200

# Test 5: Get non-existent user
Test-Endpoint -Name "Get non-existent user" -Method "GET" -Endpoint "/users/999" -ExpectedStatus 404

# Test 6: Get invalid user ID
Test-Endpoint -Name "Get invalid user ID" -Method "GET" -Endpoint "/users/abc" -ExpectedStatus 400

# Test 7: Create user
$createUserBody = @{
    name = "Test User"
    email = "test@example.com"
} | ConvertTo-Json
Test-Endpoint -Name "Create user" -Method "POST" -Endpoint "/users" -ExpectedStatus 201 -Body $createUserBody

# Test 8: Create user - missing name
$missingNameBody = @{
    email = "test@example.com"
} | ConvertTo-Json
Test-Endpoint -Name "Create user (missing name)" -Method "POST" -Endpoint "/users" -ExpectedStatus 400 -Body $missingNameBody

# Test 9: Create user - invalid email
$invalidEmailBody = @{
    name = "Test"
    email = "invalid"
} | ConvertTo-Json
Test-Endpoint -Name "Create user (invalid email)" -Method "POST" -Endpoint "/users" -ExpectedStatus 400 -Body $invalidEmailBody

# Test 10: Cache status
Test-Endpoint -Name "Get cache status" -Method "GET" -Endpoint "/cache-status" -ExpectedStatus 200

# Test 11: Metrics
Test-Endpoint -Name "Get metrics" -Method "GET" -Endpoint "/metrics" -ExpectedStatus 200

# Test 12: Clear cache
Test-Endpoint -Name "Clear cache" -Method "DELETE" -Endpoint "/cache" -ExpectedStatus 200

# Test 13: 404 route
Test-Endpoint -Name "404 route" -Method "GET" -Endpoint "/nonexistent" -ExpectedStatus 404

Write-Host ""
Write-Host "=========================================" -ForegroundColor Blue
if ($Fail -eq 0) {
    Write-Host "All tests passed! ($Pass tests)" -ForegroundColor Green
    Write-Host "=========================================" -ForegroundColor Blue
    exit 0
}
else {
    Write-Host "Some tests failed" -ForegroundColor Red
    Write-Host "Passed: $Pass" -ForegroundColor Green
    Write-Host "Failed: $Fail" -ForegroundColor Red
    Write-Host "=========================================" -ForegroundColor Blue
    exit 1
}
