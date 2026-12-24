@echo off
cd /d "%~dp0prototype"
call npx vite --port 5199 --strictPort --open
