@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Optik Okuyucu baslatiliyor...
echo Tarayicida acin: http://localhost:8080
echo Kapatmak icin bu pencereyi kapatin.
start "" http://localhost:8080
py -m http.server 8080
