@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

set "REMOTE=https://github.com/jxyuan666/jxyuan666.github.io.git"

echo.
echo   ============================================
echo     知识库 · 发布到 GitHub
echo   ============================================
echo.

git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 (
    echo   [!] 当前目录还不是 Git 仓库，现在进行首次初始化。
    echo.
    echo       前提：你已经登录 GitHub，并在网页上创建了空仓库
    echo             jxyuan666.github.io（不要勾选任何初始化文件）
    echo.
    pause
    git init || goto :fail
    git branch -M main
    git remote add origin %REMOTE% 2>nul
    echo.
    echo   [√] 初始化完成
    echo.
)

echo   [1/4] 构建站点（顺便检查笔记有没有语法问题）……
python tools\build_site.py --clean
if errorlevel 1 goto :fail

echo.
echo   [2/4] 检查渲染器……
where node >nul 2>nul
if errorlevel 1 (
    echo       （未安装 Node，跳过自检）
) else (
    node tools\selftest.js
    if errorlevel 1 goto :fail
)

echo.
echo   [3/4] 提交改动……
git add -A
git diff --cached --quiet
if errorlevel 1 (
    set /p "msg=       请输入本次提交说明（直接回车使用默认）： "
    if "!msg!"=="" set "msg=更新笔记"
    git commit -m "!msg!"
) else (
    echo       没有检测到任何改动。
)

echo.
echo   [4/4] 推送到 GitHub……
git push -u origin main
if errorlevel 1 goto :pushfail

echo.
echo   ============================================
echo     [√] 发布成功！
echo.
echo     约 1 分钟后访问： https://jxyuan666.github.io/
echo     构建进度可在这里查看：
echo     https://github.com/jxyuan666/jxyuan666.github.io/actions
echo   ============================================
echo.
pause
exit /b 0

:fail
echo.
echo   [x] 构建或自检失败，已中止发布。请根据上面的提示修改。
echo.
pause
exit /b 1

:pushfail
echo.
echo   [x] 推送失败。常见原因：
echo       · 还没有在 GitHub 上创建仓库 jxyuan666.github.io
echo       · 第一次推送需要登录，请在弹出的窗口里完成 GitHub 授权
echo       · 网络问题，可以稍后重试
echo.
pause
exit /b 1
