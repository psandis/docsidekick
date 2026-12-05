@echo off
rem Windows: double click
cd /d "%~dp0"
where node >nul 2>nul || echo docsidekick needs Node.js 22.12 or newer: https://nodejs.org
where node >nul 2>nul && node tools/start.js %*
pause
