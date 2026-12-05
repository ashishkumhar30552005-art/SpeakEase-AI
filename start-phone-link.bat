@echo off
REM Makes a temporary https link so you can open SpeakEase AI on your phone (camera/mic need https).
REM Prerequisites: ML service, backend and frontend (npm run dev) are already running.
REM One-time install:  winget install Cloudflare.cloudflared
cloudflared tunnel --url http://localhost:5173
pause
