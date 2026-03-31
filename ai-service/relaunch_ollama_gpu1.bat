@echo off
echo Setting Ollama to use GPU 1...

:: Set for the current session
set CUDA_VISIBLE_DEVICES=1
set ROCR_VISIBLE_DEVICES=1

:: Kill existing Ollama instance
echo Closing existing Ollama instances...
taskkill /IM ollama.exe /F >nul 2>&1

:: Wait a moment
timeout /t 2 /nobreak >nul

:: Start Ollama again with the new environment
echo Starting Ollama on GPU 1...
start "" "ollama" serve

echo.
echo ✅ Ollama has been restarted with GPU 1 visibility.
echo NOTE: If you are using the Ollama Tray App, it will now be running with index 1 restricted.
echo To make this permanent, add 'CUDA_VISIBLE_DEVICES' with value '1' to your Windows Environment Variables.
pause
