@echo off
setlocal
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
    echo   [x] 没有找到 python 命令，请先安装 Python 3。
    pause
    exit /b 1
)

python tools\new_note.py
pause
endlocal
