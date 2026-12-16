@echo off
setlocal
cd /d "%~dp0"
if not exist "build\app" mkdir "build\app"
javac --release 17 -encoding UTF-8 -d "build\app" "src\Main.java" "src\WeatherAgent.java" "src\Forecast.java" || exit /b 1
where jar.exe >nul 2>nul
if not errorlevel 1 goto jar
for /f "tokens=2 delims==" %%J in ('java -XshowSettings:properties -version 2^>^&1 ^| findstr /C:"java.home ="') do for /f "tokens=*" %%K in ("%%J") do if exist "%%K\bin\jar.exe" (
  "%%K\bin\jar.exe" --create --file "Morning.jar" --main-class Main -C "build\app" . -C "." "web"
  exit /b
)
:jar
jar --create --file "Morning.jar" --main-class Main -C "build\app" . -C "." "web"
