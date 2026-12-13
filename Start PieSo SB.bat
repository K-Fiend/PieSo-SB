@echo off
setlocal
cd /d "%~dp0"
title PieSo SB soundboard

set "NODE=node"
where node >nul 2>nul
if errorlevel 1 (
  if exist "%ProgramFiles%\nodejs\node.exe" (
    set "NODE=%ProgramFiles%\nodejs\node.exe"
  ) else (
    echo.
    echo  Node.js is not installed.
    echo  Install it from https://nodejs.org/ and run this file again.
    echo.
    pause
    exit /b 1
  )
)

start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:4321'"

"%NODE%" server.js
if errorlevel 1 pause
