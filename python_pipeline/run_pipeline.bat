@echo off
REM Wrapper: activates .venv and runs pipeline.py with the JSON payload arg
REM Usage: run_pipeline.bat "<json payload>"

SET SCRIPT_DIR=%~dp0
SET VENV_DIR=%SCRIPT_DIR%.venv

REM Try Git Bash python (venv bin) path first
SET PYTHON_CANDIDATES=^
  "%VENV_DIR%\Scripts\python.exe" ^
  "%VENV_DIR%\Scripts\python3.exe" ^
  "%VENV_DIR%\bin\python3"

REM Activate Windows Scripts if available
IF EXIST "%VENV_DIR%\Scripts\activate.bat" (
    CALL "%VENV_DIR%\Scripts\activate.bat"
    python "%SCRIPT_DIR%pipeline.py" %1
) ELSE (
    REM Unix-style venv — must use bash to resolve symlinks
    IF EXIST "C:\Program Files\Git\bin\bash.exe" (
        "C:\Program Files\Git\bin\bash.exe" -c "source '%SCRIPT_DIR%.venv/bin/activate' && python '%SCRIPT_DIR%pipeline.py' '%~1'"
    ) ELSE IF EXIST "C:\Program Files\Git\usr\bin\bash.exe" (
        "C:\Program Files\Git\usr\bin\bash.exe" -c "source '%SCRIPT_DIR%.venv/bin/activate' && python '%SCRIPT_DIR%pipeline.py' '%~1'"
    ) ELSE (
        echo [ERROR] No Python or Git Bash found. Please install Python or Git for Windows. 1>&2
        exit /b 1
    )
)
