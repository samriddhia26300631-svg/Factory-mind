import asyncio
from uuid import uuid4
from app.ai.gemini_client import GeminiClient, AIError
from app.agents.repository import InvestigationRepository
from app.agents.graph import InvestigationGraph

class InvestigationService:
    def __init__(self,store,config,provider=None):
        self.config=config;self.repo=InvestigationRepository(store,config)
        self.provider=provider or GeminiClient(config);self.graph=InvestigationGraph(self.repo,self.provider)
        self.tasks={};self.owner=str(uuid4());self.worker_error=None

    async def execute(self,run_id):
        try:await asyncio.wait_for(self.graph.run(run_id),timeout=240)
        except asyncio.CancelledError:self.repo.fail(run_id,"cancelled");raise
        except AIError as error:self.repo.fail(run_id,error.code)
        except TimeoutError:self.repo.fail(run_id,"investigation_wall_time_limit")
        except Exception:self.repo.fail(run_id,"investigation_validation_or_internal_error")

    async def loop(self):
        failures=0
        while True:
            if self.provider.configured:
                try:
                    await asyncio.to_thread(self.repo.auto_queue)
                    self.tasks={key:task for key,task in self.tasks.items() if not task.done()}
                    while len(self.tasks)<self.config.ai_max_concurrent_runs:
                        run_id=await asyncio.to_thread(self.repo.claim,self.owner)
                        if not run_id:break
                        self.tasks[run_id]=asyncio.create_task(self.execute(run_id))
                    failures=0;self.worker_error=None
                except Exception:
                    failures+=1;self.worker_error="investigation_worker_temporarily_unavailable"
                    if failures>=3:
                        self.worker_error="investigation_worker_stopped_after_three_failures"
                        return
            await asyncio.sleep(1)

    async def close(self):
        for task in self.tasks.values():task.cancel()
        await asyncio.gather(*self.tasks.values(),return_exceptions=True)
        await self.provider.close()

