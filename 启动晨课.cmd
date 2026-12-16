@echo off
setlocal
cd /d "%~dp0"
if not exist "Morning.jar" call "build.cmd"
if not exist "Morning.jar" goto help
if exist "runtime\bin\javaw.exe" (
  start "" "runtime\bin\javaw.exe" -Dfile.encoding=UTF-8 -jar "Morning.jar"
  exit /b
)
where javaw.exe >nul 2>nul
if not errorlevel 1 (
  start "" javaw.exe -Dfile.encoding=UTF-8 -jar "Morning.jar"
  exit /b
)
:help
echo Please install Java 17 or newer, or use the portable Windows edition.
pause
