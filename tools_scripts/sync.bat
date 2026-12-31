@echo off
rem Wrapper for tools_scripts/sync.sh on Windows (double-click or run from cmd).
rem Usage: sync.bat [commit message]
setlocal
set "BASH="
where bash >nul 2>nul && set "BASH=bash"
if not defined BASH if exist "%ProgramFiles%\Git\bin\bash.exe" set "BASH=%ProgramFiles%\Git\bin\bash.exe"
if not defined BASH if exist "%ProgramFiles(x86)%\Git\bin\bash.exe" set "BASH=%ProgramFiles(x86)%\Git\bin\bash.exe"
if not defined BASH if exist "%LOCALAPPDATA%\Programs\Git\bin\bash.exe" set "BASH=%LOCALAPPDATA%\Programs\Git\bin\bash.exe"
if not defined BASH (
  echo [x] Git Bash not found. Open Git Bash and run: bash tools_scripts/sync.sh
  if "%~1"=="" pause
  exit /b 1
)
"%BASH%" "%~dp0sync.sh" %*
if errorlevel 1 (
  echo.
  echo [x] sync failed
  if "%~1"=="" pause
  exit /b 1
)
if "%~1"=="" pause
endlocal
