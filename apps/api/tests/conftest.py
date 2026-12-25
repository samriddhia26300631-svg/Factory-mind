"""Never initialize the developer database when importing the ASGI application in tests."""
import os
os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["RUNNER_ENABLED"] = "false"
os.environ["GEMINI_API_KEY"] = ""
os.environ["AI_AUTO_INVESTIGATE"] = "false"
