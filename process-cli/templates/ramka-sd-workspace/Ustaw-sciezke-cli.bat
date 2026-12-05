@echo off
setlocal EnableExtensions
cd /d "%~dp0"

echo.
echo Ustawienie sciezki do programu konwersji (jednorazowo).
echo Wpisz sciezke do cli.js, przeciagnij plik w to okno
echo albo wskaz folder process-cli lub node_modules\.bin
echo.

set "INPUT=%~1"
if not defined INPUT set /p "INPUT=Sciezka: "
set "INPUT=%INPUT:"=%"

if not defined INPUT (
  echo Nie podano sciezki.
  pause
  exit /b 1
)

if exist "%INPUT%\cli.js" set "INPUT=%INPUT%\cli.js"
if exist "%INPUT%\photoframe-process.cmd" set "INPUT=%INPUT%\photoframe-process.cmd"

if not exist "%INPUT%" (
  echo Nie znaleziono pliku:
  echo %INPUT%
  pause
  exit /b 1
)

for %%I in ("%INPUT%") do set "ABS=%%~fI"

set "TAIL3=%ABS:~-3%"
set "TAIL4=%ABS:~-4%"
if /I "%TAIL3%"==".js" goto save
if /I "%TAIL4%"==".cmd" goto save

echo To nie jest cli.js ani photoframe-process.cmd:
echo %ABS%
pause
exit /b 1

:save
setlocal EnableDelayedExpansion
> "%~dp0cli-path.txt" echo(!ABS!
endlocal
echo.
echo Zapisano cli-path.txt:
echo %ABS%
echo.
echo Teraz kliknij Konwertuj-na-ramke.bat
pause
exit /b 0
