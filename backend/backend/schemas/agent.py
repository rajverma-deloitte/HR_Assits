from pydantic import BaseModel, Field, field_validator
from typing import Literal


class ConversationMessage(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field(min_length=1, max_length=4000)


class AgentRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[ConversationMessage] = Field(default_factory=list, max_length=12)
    force_escalation: bool = False

    @field_validator("message")
    @classmethod
    def validate_message(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Message cannot be blank.")
        return value


class AgentDraft(BaseModel):
    reply: str = Field(min_length=1, max_length=4000)
    intent: str = Field(min_length=1, max_length=100)
    should_escalate: bool
    escalation_reason: str | None = Field(default=None, max_length=500)


class AgentResponse(BaseModel):
    request_id: str
    status: Literal["answered", "pending_review"]
    intent: str
    reply: str
    should_escalate: bool
    escalation_reason: str | None = None


class PendingReview(BaseModel):
    request_id: str
    message: str
    intent: str
    draft_reply: str
    should_escalate: bool
    escalation_reason: str | None = None
    created_at: str


class ReviewRequest(BaseModel):
    decision: Literal["approve", "reject"]
    reason: str | None = None


class ReviewResponse(BaseModel):
    request_id: str
    status: Literal["approved", "rejected"]
    reply: str | None = None
    review_reason: str | None = None
    created_at: str
    reviewed_at: str