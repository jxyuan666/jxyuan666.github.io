@echo off
setlocal
cd /d "%~dp0"

echo.
echo   ============================================
echo     知识库 · 本地预览
echo   ============================================
echo.

where python >nul 2>nul
if errorlevel 1 (
    echo   [x] 没有找到 python 命令。
    echo       请先安装 Python 3 并在安装时勾选 "Add to PATH"。
    echo.
    pause
    exit /b 1
)

if not exist "tools\build_site.py" (
    echo   [x] 当前目录看起来不是知识库项目根目录。
    echo       请把本文件放在 site.config.json 所在的目录下。
    echo.
    pause
    exit /b 1
)

echo   正在启动预览服务，稍后会自动打开浏览器……
echo   地址： http://127.0.0.1:8000/
echo   关闭那个黑色窗口即可停止服务。
echo.

start "知识库预览服务（关掉本窗口即停止）" cmd /k python tools\build_site.py --serve --watch --port 8000
timeout /t 3 /nobreak >nul
start "" http://127.0.0.1:8000/

endlocal
