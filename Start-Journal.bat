@echo off
title Trading Journal
echo Starting your Trading Journal...
echo Please wait a moment while the server spins up.

:: Change directory to where the script is located
cd /d "%~dp0"

:: Open the browser
start http://localhost:3000

:: Run the local Next.js server
npm run dev
