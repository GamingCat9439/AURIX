@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto missing
where npm >nul 2>nul || goto missing
node -e "if (+process.versions.node.split('.')[0] < 24) process.exit(1)" || goto missing
if not exist node_modules\esbuild\package.json (echo Run setup.bat first. & exit /b 1)
if not exist "%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" (echo Install .NET Framework 4.8. & exit /b 1)
call npm test
if errorlevel 1 goto failed
call npm run build
if errorlevel 1 goto failed
exit /b 0
:missing
echo Install Node.js 24 LTS x64 with npm, then open a new terminal.
exit /b 1
:failed
echo AURIX build failed. Review the error above and README.md.
exit /b 1
