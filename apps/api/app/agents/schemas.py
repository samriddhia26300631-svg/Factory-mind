"""Public decision summaries only. No hidden reasoning or unbounded conversation state."""
import json
import re
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

Role=Literal["monitoring","maintenance","production","inventory","procurement","quality","finance","workforce","verification"]
Status=Literal["queued","investigating","awaiting_information","completed","failed","cancelled","stale"]

class Strict(BaseModel):
    model_config=ConfigDict(extra="forbid",str_strip_whitespace=True,allow_inf_nan=False)

class Selection(Strict):
    agents:list[Role]=Field(min_length=1,max_length=4)
    priority:Literal["routine","urgent"]
    summary:str=Field(max_length=1000)

class Observation(Strict):
    evidence_id:str
    path:str=Field(description="Exact slash-separated path in the tool result, e.g. machines/0/code",max_length=200)
    value_json:str=Field(description="JSON encoding of the EXACT value found at the evidence path",max_length=2000)

class Hypothesis(Strict):
    statement:str=Field(max_length=1200)
    evidence_ids:list[str]=Field(min_length=1,max_length=10)
    uncertainty:str=Field(max_length=600)

class Recommendation(Strict):
    kind:Literal["review_simulated_maintenance","review_material_replenishment","review_staff_coverage","review_routing_compatibility","review_quality_containment","request_more_evidence"]
    resource_id:str
    description:str=Field(max_length=1200,description="Proposed review only. No physical repair instructions or invented numeric estimates.")
    evidence_ids:list[str]=Field(min_length=1,max_length=10)

class Criterion(Strict):
    resource_id:str
    metric:Literal["operating_status","sensor_status","health_status","inventory_quantity","quality_defects","line_throughput"]
    condition:Literal["normal","available","no_new_defects","improves_over_captured_baseline"]
    evidence_ids:list[str]=Field(min_length=1,max_length=10)
    failure_condition:str=Field(max_length=600)

class Finding(Strict):
    agent:Role
    summary:str=Field(max_length=1800)
    confirmed_observations:list[Observation]=Field(max_length=16)
    suspected_causes:list[Hypothesis]=Field(max_length=6)
    evidence_ids:list[str]=Field(min_length=1,max_length=20)
    affected_resource_ids:list[str]=Field(max_length=20)
    operational_constraints:list[str]=Field(max_length=10)
    missing_information:list[str]=Field(max_length=10)
    recommended_actions:list[Recommendation]=Field(max_length=6)
    uncertainty:str=Field(max_length=1000)
    followup_agents:list[Role]=Field(max_length=2)

class Assessment(Strict):
    summary:str=Field(max_length=2500)
    contradictions:list[str]=Field(max_length=8)
    missing_information:list[str]=Field(max_length=10)
    recommended_actions:list[Recommendation]=Field(max_length=8)
    verification_criteria:list[Criterion]=Field(max_length=8)
    followup_agents:list[Role]=Field(max_length=2)

class StartInput(Strict):
    expected_version:int|None=Field(default=None,ge=0)

def validate_grounding(output, evidence, resource_ids, expected_agent=None):
    """Only exact tool values can be presented as confirmed facts; prose remains AI interpretation."""
    if expected_agent and output.agent!=expected_agent: raise ValueError("wrong_agent")
    def refs(ids):
        if not ids or any(value not in evidence for value in ids): raise ValueError("unknown_evidence")
    if isinstance(output,Finding):
        refs(output.evidence_ids)
        if any(value not in resource_ids for value in output.affected_resource_ids): raise ValueError("unknown_resource")
        for claim in output.confirmed_observations:
            refs([claim.evidence_id]); value=evidence[claim.evidence_id]
            try:
                for part in claim.path.split("/") if claim.path else []: value=value[int(part)] if isinstance(value,list) else value[part]
                if json.dumps(json.loads(claim.value_json),sort_keys=True)!=json.dumps(value,sort_keys=True): raise ValueError("unsupported_fact")
            except (KeyError,IndexError,TypeError,json.JSONDecodeError): raise ValueError("unsupported_fact") from None
        for hypothesis in output.suspected_causes: refs(hypothesis.evidence_ids)
    actions=output.recommended_actions
    for action in actions:
        refs(action.evidence_ids)
        if action.resource_id not in resource_ids: raise ValueError("unknown_resource")
        if re.search(r"(?:\b\d+(?:\.\d+)?\s*(?:minutes?|hours?|seconds?|units?|percent|%|INR)\b|[₹$]\s*\d+)",action.description): raise ValueError("unsupported_numeric_recommendation")
    if isinstance(output,Assessment):
        for criterion in output.verification_criteria:
            refs(criterion.evidence_ids)
            if criterion.resource_id not in resource_ids: raise ValueError("unknown_resource")
    return output

