@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto missing
where npm >nul 2>nul || goto missing
node -e "if (+process.versions.node.split('.')[0] < 24) process.exit(1)" || goto missing
call npm ci --ignore-scripts
if errorlevel 1 goto failed
node node_modules\electron\install.js
if errorlevel 1 goto failed
exit /b 0
:missing
echo Install Node.js 24 LTS x64 with npm, then open a new terminal.
exit /b 1
:failed
echo AURIX setup failed. Review the error above and README.md.
exit /b 1
