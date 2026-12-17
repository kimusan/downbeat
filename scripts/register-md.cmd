@echo off
rem Registers this portable Downbeat as an "Open with" choice for .md files
rem for the current user (no admin needed). Windows requires the final
rem "always use this app" decision to be made by you in the Open-with dialog,
rem so this script can only get Downbeat onto the list.
setlocal

set "DIR=%~dp0"
set "EXE="
for %%F in ("%DIR%Downbeat_*_x64_portable.exe" "%DIR%app.exe") do if not defined EXE if exist "%%F" set "EXE=%%~fF"

if not defined EXE (
    echo No Downbeat portable exe found in %DIR%.
    echo Keep this script next to the exe and run it from there.
    pause
    exit /b 1
)

echo Registering "%EXE%" for .md files...

reg add "HKCU\Software\Classes\Downbeat.md" /ve /d "Downbeat Markdown Document" /f >nul
reg add "HKCU\Software\Classes\Downbeat.md\DefaultIcon" /ve /d "\"%EXE%\",0" /f >nul
reg add "HKCU\Software\Classes\Downbeat.md\shell\open\command" /ve /t REG_EXPAND_SZ /d "\"%EXE%\" \"%%1\"" /f >nul
reg add "HKCU\Software\Classes\.md\OpenWithProgids" /v "Downbeat.md" /d "" /f >nul
if errorlevel 1 (
    echo Registration failed.
    pause
    exit /b 1
)

echo Done. Downbeat now appears in "Open with" for .md files.
echo.
echo To make it the DEFAULT app: right-click any .md file, choose
echo "Open with" then "Choose another app", pick Downbeat, and tick
echo "Always use this app". Windows insists on that last click
echo coming from you; no script is allowed to make it.
echo.
pause
