@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo 请先安装 Node.js 24，再重新打开此文件。
 echo https://nodejs.org/
 pause
 exit /b 1
)
node launcher.cjs
if errorlevel 1 pause
