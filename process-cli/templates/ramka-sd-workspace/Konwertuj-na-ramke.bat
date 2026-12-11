@echo off
setlocal EnableExtensions
cd /d "%~dp0"
set "HERE=%~dp0"
set "ROOT=%~dp0."

if not exist "%~dp0cli-path.txt" (
  echo Brak pliku cli-path.txt.
  echo Uruchom najpierw Ustaw-sciezke-cli.bat
  pause
  exit /b 1
)

set /p CLI_PATH=<"%~dp0cli-path.txt"
if not defined CLI_PATH (
  echo Plik cli-path.txt jest pusty.
  echo Uruchom ponownie Ustaw-sciezke-cli.bat
  pause
  exit /b 1
)

setlocal EnableDelayedExpansion
if not exist "!CLI_PATH!" (
  echo Nie znaleziono:
  echo "!CLI_PATH!"
  pause
  exit /b 1
)

set "EXT=!CLI_PATH:~-3!"
if /I "!EXT!"==".js" (
  where node >nul 2>&1
  if errorlevel 1 (
    echo Node.js nie jest w PATH. Zainstaluj Node.js 18 lub nowszy.
    pause
    exit /b 1
  )
  node "!CLI_PATH!" sync "!ROOT!" -d 1200x1600 --orientation portrait
) else (
  call "!CLI_PATH!" sync "!ROOT!" -d 1200x1600 --orientation portrait
)
set "ERR=!ERRORLEVEL!"

echo.
if "!ERR!"=="0" (
  echo Gotowe. Skopiuj folder images na karte SD.
) else (
  echo Byly bledy. Sprawdz inbox\_failed
)
pause
exit /b !ERR!
