"""Short database transactions for investigation audit and budgets; never held during AI calls."""
import time
from sqlalchemy import select, func, delete
from app import models as m
from app.store import current, row, DomainError
from app.tools.catalog import capture
from app.ai.gemini_client import AIError

TERMINAL={"completed","failed","cancelled","stale","awaiting_information"}

class InvestigationRepository:
    def __init__(self,store,config):self.store=store;self.database=store.database;self.config=config

    def event(self,run_id,agent,kind,message):
        with self.database.write() as db:
            run=db.get(m.InvestigationRun,run_id)
            db.add(m.InvestigationEvent(factory_id=run.factory_id,run_id=run.id,agent=agent,kind=kind,message=message[:1200]))

    def enqueue(self,factory_id,incident_id,expected=None,retry=False):
        snapshot,context=capture(self.store,factory_id,incident_id)
        with self.database.write() as db:
            f,s=current(db,factory_id)
            if s.id!=snapshot["simulation"]["id"] or f.version!=snapshot["factory"]["version"]:raise DomainError(409,"state_changed","Factory changed; refresh and retry")
            if expected is not None and expected!=f.version:raise DomainError(409,"stale_version","Factory version changed")
            prior=list(db.scalars(select(m.InvestigationRun).where(m.InvestigationRun.incident_id==incident_id).order_by(m.InvestigationRun.created_at.desc())))
            if not retry:
                same=next((x for x in prior if x.state_version==f.version),None)
                if same:return same.id
            else:
                if not prior or prior[0].status not in ["failed","stale","awaiting_information","cancelled"]:raise DomainError(409,"retry_not_allowed","Only unsuccessful terminal runs may be retried")
                if len(prior)>=3:raise DomainError(409,"retry_limit","This incident has reached its three-run reassessment limit")
            if len(prior)>=3:raise DomainError(409,"investigation_limit","This incident has reached its run limit")
            active=next((x for x in prior if x.status in ["queued","investigating"]),None)
            if active:return active.id
            run=m.InvestigationRun(factory_id=f.id,session_id=s.id,incident_id=incident_id,state_version=f.version,
                attempt=max((x.attempt for x in prior),default=-1)+1,snapshot=snapshot,context=context)
            db.add(run);db.flush();run_id=run.id
            db.add(m.InvestigationEvent(factory_id=f.id,run_id=run_id,agent="orchestrator",kind="queued",message="Investigation queued against a captured read-only factory snapshot"))
        return run_id

    def auto_queue(self):
        if not self.config.ai_auto_investigate:return
        with self.database.read() as db:
            pairs=list(db.execute(select(m.Incident.factory_id,m.Incident.id).join(m.SimulationSession,m.Incident.session_id==m.SimulationSession.id).where(m.Incident.state=="open",m.SimulationSession.state!="archived",~select(m.InvestigationRun.id).where(m.InvestigationRun.incident_id==m.Incident.id).exists()).limit(10)))
        for factory,incident in pairs:
            try:self.enqueue(factory,incident)
            except (ValueError,DomainError):pass

    def claim(self,owner):
        with self.database.write() as db:
            now=time.time()
            for run in db.scalars(select(m.InvestigationRun).where(m.InvestigationRun.status=="investigating",m.InvestigationRun.lease_until<now)):
                run.status="failed";run.error="interrupted_run_retry_required";run.finished_at=m.now()
            active=db.scalar(select(func.count()).select_from(m.InvestigationRun).where(m.InvestigationRun.status=="investigating"))
            if active>=self.config.ai_max_concurrent_runs:return None
            run=db.scalar(select(m.InvestigationRun).where(m.InvestigationRun.status=="queued").order_by(m.InvestigationRun.created_at).limit(1))
            if not run:return None
            factory,session=current(db,run.factory_id)
            if session.id!=run.session_id:
                run.status="stale";run.error="simulation_session_changed";run.finished_at=m.now();return None
            run.status="investigating";run.owner=owner;run.lease_until=now+300;return run.id

    def check(self,run_id):
        with self.database.read() as db:
            run=db.get(m.InvestigationRun,run_id)
            if run.cancel_requested or run.status=="cancelled":raise AIError("cancelled")
            if run.status!="investigating":raise AIError("run_not_active")

    def charge(self,run_id,kind):
        with self.database.write() as db:
            run=db.get(m.InvestigationRun,run_id)
            if run.cancel_requested or run.status!="investigating":raise AIError("cancelled")
            field="model_calls" if kind=="model" else "steps"
            limit=self.config.ai_max_model_calls_per_run if kind=="model" else self.config.ai_max_steps_per_run
            if getattr(run,field)>=limit:raise AIError("investigation_budget_exhausted")
            setattr(run,field,getattr(run,field)+1);run.lease_until=time.time()+300

    def slot(self,run_id):
        with self.database.write() as db:
            now=time.time()
            db.execute(delete(m.AIRequestLease).where(m.AIRequestLease.expires_at<=now))
            active=db.scalar(select(func.count()).select_from(m.AIRequestLease).where(m.AIRequestLease.expires_at>now))
            if active>=self.config.ai_max_concurrent_requests:return None
            throttle=db.get(m.RunnerLease,"ai-request-throttle")
            if throttle and throttle.expires_at>now:return None
            if not throttle:
                throttle=m.RunnerLease(id="ai-request-throttle",owner="ai-rate-pacing",expires_at=0);db.add(throttle)
            throttle.expires_at=now+self.config.ai_min_request_interval
            lease=m.AIRequestLease(run_id=run_id,expires_at=now+self.config.ai_request_timeout+15)
            db.add(lease);db.flush();return lease.id

    def release(self,lease_id):
        with self.database.write() as db:
            lease=db.get(m.AIRequestLease,lease_id)
            if lease:db.delete(lease)

    def data(self,run_id):
        with self.database.read() as db:
            run=db.get(m.InvestigationRun,run_id)
            return row(run)

    def progress(self,run_id,**fields):
        with self.database.write() as db:
            run=db.get(m.InvestigationRun,run_id)
            if run.cancel_requested:return
            for name,value in fields.items():setattr(run,name,value)
            run.lease_until=time.time()+300

    def tool_start(self,run_id,agent,name,args):
        self.charge(run_id,"step")
        with self.database.write() as db:
            run=db.get(m.InvestigationRun,run_id);call=m.AgentToolCall(factory_id=run.factory_id,run_id=run_id,agent=agent,tool=name,arguments=args)
            db.add(call);db.flush();return call.id

    def tool_finish(self,call_id,result=None,error=None):
        with self.database.write() as db:
            call=db.get(m.AgentToolCall,call_id);run=db.get(m.InvestigationRun,call.run_id)
            call.result=result or {};call.error=error;call.status="failed" if error else "completed";call.finished_at=m.now()
            if not error:db.add(m.EvidenceReference(id=call.id,factory_id=run.factory_id,run_id=run.id,tool_call_id=call.id,session_id=run.session_id,state_version=run.state_version,source=call.tool))

    def finding(self,run_id,finding):
        with self.database.write() as db:
            run=db.get(m.InvestigationRun,run_id)
            db.add(m.AgentFinding(factory_id=run.factory_id,run_id=run_id,agent=finding.agent,payload=finding.model_dump(mode="json")))
            run.completed_agents=list(dict.fromkeys(run.completed_agents+[finding.agent]))

    def finish(self,run_id,assessment,incomplete=False):
        with self.database.write() as db:
            run=db.get(m.InvestigationRun,run_id)
            if run.cancel_requested:run.status="cancelled";return
            f,sim=current(db,run.factory_id)
            run.status="stale" if f.version!=run.state_version or sim.id!=run.session_id else "awaiting_information" if assessment.contradictions or incomplete else "completed"
            run.result=assessment.model_dump(mode="json");run.finished_at=m.now()
            for action in assessment.recommended_actions:db.add(m.RecoveryRecommendation(factory_id=f.id,run_id=run_id,payload=action.model_dump(mode="json")))
            for criterion in assessment.verification_criteria:db.add(m.VerificationCriterion(factory_id=f.id,run_id=run_id,payload=criterion.model_dump(mode="json")))

    def fail(self,run_id,code):
        with self.database.write() as db:
            run=db.get(m.InvestigationRun,run_id);run.status="cancelled" if run.cancel_requested or code=="cancelled" else "failed";run.error=code;run.finished_at=m.now()

    def cancel(self,factory_id,run_id):
        self.details(factory_id,run_id)
        with self.database.write() as db:
            run=db.get(m.InvestigationRun,run_id)
            if run.status not in TERMINAL:run.cancel_requested=True;run.status="cancelled";run.finished_at=m.now()

    def details(self,factory_id,run_id):
        with self.database.read() as db:
            run=db.get(m.InvestigationRun,run_id)
            if not run or run.factory_id!=factory_id:raise DomainError(404,"investigation_not_found","Investigation does not belong to this factory")
            result=row(run)
            for key in ["snapshot","context","owner","lease_until"]:result.pop(key,None)
            return result

    def list(self,factory_id):
        with self.database.read() as db:
            f,s=current(db,factory_id);ids=list(db.scalars(select(m.InvestigationRun.id).where(m.InvestigationRun.factory_id==f.id,m.InvestigationRun.session_id==s.id).order_by(m.InvestigationRun.created_at.desc()).limit(50)))
        return [self.details(factory_id,run_id) for run_id in ids]

    def records(self,factory_id,run_id,model,limit=100,offset=0):
        self.details(factory_id,run_id)
        with self.database.read() as db:return [row(x) for x in db.scalars(select(model).where(model.run_id==run_id,model.factory_id==factory_id).order_by(model.created_at).offset(offset).limit(limit))]


