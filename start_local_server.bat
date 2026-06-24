@echo off
setlocal EnableExtensions
cd /d "%~dp0"

set PORT=8765
set HOST=127.0.0.1

echo.
echo ======================================
echo  ginger-local simple server launcher
echo ======================================
echo Folder: %cd%
echo URL   : http://%HOST%:%PORT%/
echo.
echo Keep this window OPEN while using the site.
echo.

REM Try py first (recommended on Windows)
where py >nul 2>nul
if %errorlevel%==0 (
  echo Starting with: py -3 -m http.server %PORT% --bind %HOST%
  py -3 -m http.server %PORT% --bind %HOST%
  goto :done
)

REM Fallback to python
where python >nul 2>nul
if %errorlevel%==0 (
  echo Starting with: python -m http.server %PORT% --bind %HOST%
  python -m http.server %PORT% --bind %HOST%
  goto :done
)

echo ERROR: Python not found.
echo Install Python OR ensure py/python is in PATH.

:done
echo.
echo (Press any key to close this window)
pause >nul
