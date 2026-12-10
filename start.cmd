@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动 PPT Studio ...
start "" http://127.0.0.1:7788
node server.js
pause
