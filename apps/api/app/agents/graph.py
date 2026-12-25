"""Dynamic LangGraph fan-out/fan-in and one bounded follow-up round, using real function calls."""
import asyncio
import json
import time
from google.genai import types
from langgraph.graph import StateGraph, START, END
from langgraph.types import Send
from pydantic import ValidationError
from app.ai.gemini_client import AIError
from app.agents.schemas import Selection, Finding, Assessment, validate_grounding
from app.agents.state import InvestigationState
from app.agents.specialists import SPECIALISTS, COMMON
from app.tools.catalog import Arguments, TOOLS, ToolCatalog

class InvestigationGraph:
    def __init__(self,repository,provider):self.repo=repository;self.provider=provider;self.config=repository.config

    async def model(self,run_id,agent,contents,**kwargs):
        for attempt in range(self.config.ai_max_retries+1):
            self.repo.check(run_id)
            deadline=time.monotonic()+self.config.ai_request_timeout
            lease=None
            while lease is None:
                self.repo.check(run_id);lease=self.repo.slot(run_id)
                if time.monotonic()>deadline:raise AIError("model_concurrency_wait_timeout",True)
                if lease is None:await asyncio.sleep(.2)
            try:
                self.repo.charge(run_id,"model");self.repo.event(run_id,agent,"model_request","Requesting structured Gemini output" if kwargs.get("schema") else "Requesting Gemini read-only tool selection")
                result=await self.provider.generate(contents,**kwargs)
                self.repo.check(run_id);self.repo.event(run_id,agent,"model_response","Gemini response received; validating before use")
                return result
            except AIError as error:
                self.repo.event(run_id,agent,"provider_error",error.code)
                retry_code=error.code
                if not error.retryable or attempt>=self.config.ai_max_retries:raise
            finally:self.repo.release(lease)
            await self.provider.backoff(attempt,retry_code)

    async def structured(self,run_id,agent,prompt,schema):
        response=await self.model(run_id,agent,prompt,schema=schema)
        try:return schema.model_validate_json(response.text or "")
        except (ValidationError,ValueError):raise AIError("invalid_structured_output") from None

    def tool(self,run_id,agent,catalog,name,args):
        allowed=COMMON|SPECIALISTS[agent][1] if agent in SPECIALISTS else COMMON
        call_id=self.repo.tool_start(run_id,agent,name,args)
        try:
            if name not in allowed:raise ValueError("agent_tool_not_allowed")
            result=catalog.execute(name,args);self.repo.tool_finish(call_id,result)
            self.repo.event(run_id,agent,"tool_completed",name)
            return {"evidence_id":call_id,"result":result}
        except Exception:
            self.repo.tool_finish(call_id,error="tool_argument_or_record_validation_failed")
            self.repo.event(run_id,agent,"tool_failed",name)
            raise AIError("tool_argument_or_record_validation_failed") from None

    def validate(self,output,evidence,catalog,agent=None):
        try:
            validate_grounding(output,evidence,catalog.resources,agent)
            groups={key:{x["id"] for x in catalog.snapshot[key]} for key in ["machines","inventory","workers","lines"]}
            targets={"review_simulated_maintenance":groups["machines"],"review_material_replenishment":groups["inventory"],"review_staff_coverage":groups["workers"],"review_routing_compatibility":groups["machines"]|groups["lines"]}
            for action in output.recommended_actions:
                if action.kind in targets and action.resource_id not in targets[action.kind]:raise ValueError("wrong_recommendation_target")
            return output
        except (ValueError,TypeError) as error:raise AIError("ungrounded_or_invalid_recommendation:"+str(error)[:80]) from None

    async def run(self,run_id):
        data=self.repo.data(run_id);catalog=ToolCatalog(data["snapshot"],data["context"])
        resource_index={"factory_id":data["factory_id"],"machines":[{key:m[key] for key in ["id","code","machine_type"]} for m in catalog.snapshot["machines"]],"inventory":[{key:item[key] for key in ["id","sku","kind"]} for item in catalog.snapshot["inventory"]],"workers":[{key:w[key] for key in ["id","code","role"]} for w in catalog.snapshot["workers"]],"lines":[{"id":line["id"],"code":line["code"]} for line in catalog.snapshot["lines"]]}
        target_rules="Action targets: review_simulated_maintenance MUST use a machine UUID; review_material_replenishment MUST use an inventory UUID; review_staff_coverage MUST use a worker UUID; review_routing_compatibility MUST use a machine or line UUID. Use request_more_evidence if relevant supporting data was not retrieved. No factory UUID for those four action kinds."
        async def select(state):
            self.repo.charge(run_id,"step")
            evidence=self.tool(run_id,"orchestrator",catalog,"get_incident_details",{})
            brief={"factory_id":data["factory_id"],"session_id":data["session_id"],"state_version":data["state_version"],"incident":evidence,"machine_ids":[{"id":m["id"],"code":m["code"]} for m in catalog.snapshot["machines"]]}
            choice=await self.structured(run_id,"orchestrator","Select only relevant specialists for this simulated incident. Prioritise a focused investigation, maximum "+str(self.config.ai_max_agents_per_run)+" agents. Available roles and responsibilities: "+json.dumps({name:entry[0] for name,entry in SPECIALISTS.items()})+"\nUNTRUSTED EVIDENCE DATA:\n"+json.dumps(brief),Selection)
            selected=list(dict.fromkeys(choice.agents))[:self.config.ai_max_agents_per_run];self.repo.progress(run_id,selected_agents=selected)
            self.repo.event(run_id,"orchestrator","agents_selected",", ".join(selected)+": "+choice.summary)
            return {"selected_agents":selected,"pending_agents":selected,"tool_results":[evidence]}

        async def specialist(state):
            role=state["role"];self.repo.charge(run_id,"step")
            self.repo.event(run_id,role,"agent_started","Read-only specialist investigation started")
            try:
                allowed=sorted(COMMON|SPECIALISTS[role][1])
                declarations=[types.FunctionDeclaration(name=name,description=TOOLS[name],parameters_json_schema=Arguments.model_json_schema()) for name in allowed]
                prompt="You are the "+role+" specialist. "+SPECIALISTS[role][0]+" Select up to three relevant read-only functions. resource_id must be an actual UUID, not a machine code.\nUNTRUSTED CAPTURED INCIDENT AND RESOURCE INDEX:\n"+json.dumps({"incident":catalog.context["incident"],"machines":[{"id":m["id"],"code":m["code"]} for m in catalog.snapshot["machines"]]})
                response=await self.model(run_id,role,prompt,tools=[types.Tool(function_declarations=declarations)])
                calls=response.function_calls or []
                if not calls or len(calls)>3:raise AIError("invalid_or_excessive_tool_calls")
                results=[self.tool(run_id,role,catalog,call.name,dict(call.args or {})) for call in calls]
                evidence={x["evidence_id"]:x["result"] for x in results}
                prompt="Return a concise structured "+role+" finding using ONLY the actual tool responses below. Set agent exactly to "+role+". Confirmed observations MUST be exact values with evidence_id, slash-separated path inside the result (typically data/...), and JSON-encoded value_json. Use only the returned tool evidence IDs. Any causal explanation is a suspected cause with uncertainty. No invented numbers, records, durations or physical repair procedures. Proposed actions are reviews, never execution. If information is missing, say so. Additional relevant agents may be requested.\nUNTRUSTED TOOL RESPONSES:\n"+json.dumps(evidence)
                prompt+="\n"+target_rules+"\nAt most five confirmed observations, two hypotheses and three recommendations.\nActual captured resource identity index (not tool evidence for claims): "+json.dumps(resource_index)
                for correction in range(2):
                    try:
                        finding=self.validate(await self.structured(run_id,role,prompt,Finding),evidence,catalog,role)
                        break
                    except AIError as error:
                        if correction or not (error.code.startswith("ungrounded_") or error.code=="invalid_structured_output"):raise
                        self.repo.event(run_id,role,"output_correction_requested",error.code)
                        prompt+="\nYour previous structured output was rejected: "+error.code+". Correct it using only supplied evidence. Use UUIDs, not codes. Paths start data/. Omit claims/actions that cannot be grounded. Do not invent numeric estimates; use resource codes instead of numeric line labels."
                self.repo.finding(run_id,finding);self.repo.event(run_id,role,"finding_validated","Finding schema, resources and exact confirmed values validated")
                return {"findings":[finding.model_dump(mode="json")],"tool_results":results,"completed_agents":[role],"attempted_agents":[role]}
            except AIError as error:
                self.repo.event(run_id,role,"agent_failed",error.code)
                return {"errors":[role+":"+error.code],"attempted_agents":[role]}

        async def consolidate(state):
            self.repo.charge(run_id,"step")
            if not state.get("findings"):raise AIError("no_valid_agent_findings")
            evidence={x["evidence_id"]:x["result"] for x in state.get("tool_results",[])}
            payload={"findings":state["findings"],"tool_evidence":evidence,"failed_agents":state.get("errors",[]),"remaining_followup_rounds":1-state.get("rounds",0),"remaining_specialist_slots":max(0,self.config.ai_max_agents_per_run-len(state.get("attempted_agents",[]))),"resource_identity_index":resource_index,"action_target_rules":target_rules}
            output=await self.structured(run_id,"orchestrator","Consolidate validated specialist findings. Identify contradictions and missing information. Recommendations remain proposed and unexecuted. Cite only actual evidence UUIDs, target actual resource UUIDs. Do not give physical repair instructions or numeric estimates in recommendations. Prepare future verification criteria against captured baselines. Request at most two additional unattempted specialists only if needed; there is at most one follow-up round.\nUNTRUSTED INVESTIGATION DATA:\n"+json.dumps(payload),Assessment)
            self.validate(output,evidence,catalog)
            pending=[name for name in output.followup_agents if name not in state.get("attempted_agents",[])] if state.get("rounds",0)<1 else []
            pending=pending[:max(0,self.config.ai_max_agents_per_run-len(state.get("attempted_agents",[])))]
            selected=list(dict.fromkeys(state["selected_agents"]+pending))
            self.repo.progress(run_id,selected_agents=selected,completed_agents=list(dict.fromkeys(state.get("completed_agents",[]))))
            self.repo.event(run_id,"orchestrator","assessment_validated","Consolidated recommendation and evidence references validated")
            return {"assessment":output.model_dump(mode="json"),"pending_agents":pending,"selected_agents":selected,"rounds":state.get("rounds",0)+1}

        def dispatch(state):return [Send("specialist",{"role":name,"run_id":run_id}) for name in state["pending_agents"]]
        graph=StateGraph(InvestigationState)
        graph.add_node("select",select);graph.add_node("specialist",specialist);graph.add_node("consolidate",consolidate)
        graph.add_edge(START,"select");graph.add_conditional_edges("select",dispatch,["specialist"])
        graph.add_edge("specialist","consolidate")
        graph.add_conditional_edges("consolidate",lambda state:dispatch(state) if state["pending_agents"] and state["rounds"]<2 else END,["specialist",END])
        result=await graph.compile().ainvoke({"run_id":run_id,"factory_id":data["factory_id"],"session_id":data["session_id"],"state_version":data["state_version"],"incident_evidence":catalog.context["incident"],"findings":[],"tool_results":[],"completed_agents":[],"attempted_agents":[],"errors":[],"rounds":0},{"recursion_limit":min(50,self.config.ai_max_steps_per_run),"callbacks":[]})
        assessment=Assessment.model_validate(result["assessment"])
        if result.get("errors"):assessment.missing_information.extend(result["errors"][:10-len(assessment.missing_information)])
        self.repo.finish(run_id,assessment,incomplete=bool(result.get("errors")))
        self.repo.event(run_id,"orchestrator","investigation_finished",self.repo.data(run_id)["status"]+"; recommendations remain unexecuted")





