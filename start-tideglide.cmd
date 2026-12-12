@echo off
cd /d "%~dp0"
node server\main.cjs
if errorlevel 1 pause
