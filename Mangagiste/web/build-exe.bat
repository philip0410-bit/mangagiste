@echo off
setlocal
cd /d "%~dp0"

echo === 1/4 Installation des dependances du site ===
call npm install
if errorlevel 1 goto erreur

echo === 2/4 Construction du site ===
call npx vite build
if errorlevel 1 goto erreur

echo === 3/4 Preparation de l'application PC ===
if exist desktop\dist rmdir /s /q desktop\dist
xcopy /E /I /Y /Q dist desktop\dist >nul
cd desktop
call npm install
if errorlevel 1 goto erreur

echo === 4/4 Creation du .exe ===
call npm run package
if errorlevel 1 goto erreur
cd ..

echo.
echo Termine ! Le programme est dans : desktop\release\Mangagiste-win32-x64\Mangagiste.exe
explorer desktop\release\Mangagiste-win32-x64
pause
exit /b 0

:erreur
echo.
echo Une erreur est survenue. Fais une capture de cette fenetre.
pause
exit /b 1
