@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo 请先安装 Node.js 24。
 goto failed
)
node launcher.cjs --check
if errorlevel 1 goto failed
node test.mjs
if errorlevel 1 goto failed
node setup-test.mjs
if errorlevel 1 goto failed
node qa/backup-test.mjs
if errorlevel 1 goto failed
echo.
echo 自动自检全部通过。请再用 start.cmd 验证浏览器和实际客户端。
pause
exit /b 0
:failed
echo 自检未通过，请查看上方提示。
pause
exit /b 1
