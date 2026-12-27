# Start both FINDLY FastAPI backend and Vite React frontend
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting FINDLY Backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000"

Write-Host "Starting FINDLY Frontend on http://localhost:5173 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"

Write-Host "Open http://localhost:5173 in your browser." -ForegroundColor Yellow
