@echo off
cd /d "%~dp0"
py -m pip install pywebview pyinstaller pyserial pymavlink || goto :fail
py -m PyInstaller --noconfirm --onefile --windowed --collect-submodules pymavlink --collect-submodules serial --name GliderTelemetry --add-data "*.html;." --add-data "*.js;." --add-data "*.css;." --add-data "*.json;." --add-data "*.png;." desktop.py || goto :fail
if not exist dist\web mkdir dist\web
for %%e in (html js css json png) do copy /y *.%%e dist\web >nul
echo Done. Your app is dist\GliderTelemetry.exe
pause
exit /b
:fail
echo Build failed. Copy the error above.
pause
