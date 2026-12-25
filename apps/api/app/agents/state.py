from typing import Annotated, TypedDict
import operator

class InvestigationState(TypedDict, total=False):
    run_id:str
    factory_id:str
    session_id:str
    state_version:int
    incident_evidence:dict
    selected_agents:list[str]
    pending_agents:list[str]
    completed_agents:Annotated[list[str],operator.add]
    attempted_agents:Annotated[list[str],operator.add]
    tool_results:Annotated[list[dict],operator.add]
    findings:Annotated[list[dict],operator.add]
    errors:Annotated[list[str],operator.add]
    assessment:dict
    rounds:int
    role:str
