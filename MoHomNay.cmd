@echo off
cd /d "%~dp0"
set "PYTHON_CMD=python"
if exist ".venv\Scripts\python.exe" set "PYTHON_CMD=.venv\Scripts\python.exe"
"%PYTHON_CMD%" build.py --daily --open
if errorlevel 1 (
  echo Khong cap nhat duoc. Mo index.html de xem ban ngoai tuyen.
  pause
)
