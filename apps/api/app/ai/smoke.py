"""Minimal real connectivity probe; outputs no credentials or raw provider errors."""
import asyncio
import json
import sys
from pydantic import BaseModel
from app.config import Settings
from app.ai.gemini_client import GeminiClient, AIError

class Probe(BaseModel):
    connected: bool

async def main():
    gateway=GeminiClient(Settings(gemini_model="") if "--discover" in sys.argv else Settings())
    try:
        response=await gateway.generate("Return connected=true. This is a minimal connectivity test, with no factory data.",schema=Probe)
        data=Probe.model_validate_json(response.text)
        if data.connected and "--save-model" in sys.argv:
            from dotenv import set_key
            set_key(str(Settings.model_config["env_file"]),"GEMINI_MODEL",gateway.model)
        print(json.dumps({"model":gateway.model,"live_request":True,"connected":data.connected}))
    except AIError as error: print(json.dumps({"live_request":True,"connected":False,"error":error.code,"model":gateway.model or None}))
    finally: await gateway.close()

if __name__=="__main__": asyncio.run(main())


