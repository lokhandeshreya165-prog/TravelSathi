from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.ai.rag_service import RAGTravelAssistant
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.operations import ChatHistory
from app.models.user import User, UserPreference
from app.schemas.common import MessageResponse
from app.schemas.planner import ChatbotAskRequest

router = APIRouter(prefix="/chatbot", tags=["AI Travel Assistant (RAG)"])

SUGGESTED_QUESTIONS = [
    "Which places should I visit in Goa?",
    "Suggest a trip under ₹10,000 near Pune",
    "What should I carry for trekking?",
    "What is the best time to visit Mahabaleshwar?",
    "Give me Indian emergency helpline numbers",
]


@router.get("/suggestions")
def get_suggestions():
    return {"suggestions": SUGGESTED_QUESTIONS}


@router.post("/ask")
async def ask_assistant(
    payload: ChatbotAskRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = db.query(UserPreference).filter(UserPreference.user_id == current_user.id).first()
    db.add(
        ChatHistory(
            user_id=current_user.id,
            session_id=payload.session_id,
            role="user",
            content=payload.question.strip(),
            sources_json=[],
        )
    )
    result = await RAGTravelAssistant.answer_question(
        db=db,
        question=payload.question.strip(),
        user_prefs=prefs,
        language=payload.language,
    )
    db.add(
        ChatHistory(
            user_id=current_user.id,
            session_id=payload.session_id,
            role="assistant",
            content=result["answer"],
            sources_json=result["sources"],
        )
    )
    db.commit()
    return result


@router.get("/history")
def get_chat_history(
    session_id: str = "default",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(ChatHistory)
        .filter(ChatHistory.user_id == current_user.id, ChatHistory.session_id == session_id)
        .order_by(ChatHistory.created_at.asc())
        .all()
    )
    return [
        {
            "id": r.id,
            "role": r.role,
            "content": r.content,
            "sources": r.sources_json,
            "created_at": r.created_at,
        }
        for r in rows
    ]


@router.delete("/history", response_model=MessageResponse)
def clear_chat_history(
    session_id: str = "default",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(ChatHistory).filter(
        ChatHistory.user_id == current_user.id, ChatHistory.session_id == session_id
    ).delete()
    db.commit()
    return MessageResponse(message="Chat history cleared.")
