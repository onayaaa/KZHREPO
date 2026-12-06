@echo off
rem Double-click this file to preview the site locally.
rem Extra args are passed through, e.g.:  serve.cmd -Port 9000
rem Close the window or press Ctrl+C to stop the server.
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1" %*
if errorlevel 1 pause
