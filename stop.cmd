@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist ".pid" (echo 没有找到 .pid，服务可能未运行 & pause & exit /b)
set /p PID=<".pid"
echo 正在停止 PPT Studio (PID %PID%) ...
taskkill /PID %PID% /F
del ".pid" >nul 2>&1
pause
