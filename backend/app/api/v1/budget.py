from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.ml.budget_predictor import BudgetPredictor
from app.models.operations import Notification
from app.models.trip import Expense, Trip
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.planner import BudgetEstimateRequest, ExpenseCreate, ExpenseOut

router = APIRouter(tags=["Smart Budget & Expenses"])


@router.post("/budget/estimate")
def estimate_budget(payload: BudgetEstimateRequest):
    model = BudgetPredictor.load()
    return model.predict(
        destination_slug=payload.destination_slug,
        travellers=payload.travellers,
        days=payload.days,
        season=payload.season,
        transport_type=payload.transport_type,
        accommodation_category=payload.accommodation_category,
    )


@router.get("/budget/trips/{trip_id}")
def get_trip_budget_summary(
    trip_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = db.query(Trip).filter(Trip.id == trip_id, Trip.user_id == current_user.id).first()
    if not trip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found.")

    expenses = db.query(Expense).filter(Expense.trip_id == trip.id).all()
    estimated_by_cat: dict[str, float] = {}
    actual_by_cat: dict[str, float] = {}

    for e in expenses:
        if e.is_estimated:
            estimated_by_cat[e.category] = estimated_by_cat.get(e.category, 0.0) + e.amount_inr
        else:
            actual_by_cat[e.category] = actual_by_cat.get(e.category, 0.0) + e.amount_inr

    total_estimated = sum(estimated_by_cat.values())
    total_actual = sum(actual_by_cat.values())
    remaining = round(trip.total_budget_inr - total_actual, 2)
    usage_pct = round((total_actual / max(1.0, trip.total_budget_inr)) * 100, 1)

    warnings = []
    if usage_pct >= 100:
        warnings.append("Budget exceeded! Actual spending has surpassed your target trip budget.")
    elif usage_pct >= 80:
        warnings.append(f"Budget alert: You have used {usage_pct}% of your ₹{int(trip.total_budget_inr):,} budget.")

    return {
        "trip_id": trip.id,
        "target_budget_inr": trip.total_budget_inr,
        "total_estimated_inr": round(total_estimated, 2),
        "total_actual_inr": round(total_actual, 2),
        "remaining_budget_inr": remaining,
        "usage_percentage": usage_pct,
        "warnings": warnings,
        "estimated_by_category": estimated_by_cat,
        "actual_by_category": actual_by_cat,
        "expenses": [ExpenseOut.model_validate(e) for e in expenses],
    }


@router.post("/expenses", response_model=ExpenseOut, status_code=status.HTTP_201_CREATED)
def add_expense(
    payload: ExpenseCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.trip_id:
        trip = db.query(Trip).filter(Trip.id == payload.trip_id, Trip.user_id == current_user.id).first()
        if not trip:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found.")
    exp = Expense(
        trip_id=payload.trip_id,
        group_id=payload.group_id,
        user_id=current_user.id,
        category=payload.category,
        title=payload.title.strip(),
        amount_inr=payload.amount_inr,
        is_estimated=payload.is_estimated,
        paid_by_user_id=current_user.id,
        split_among_user_ids=payload.split_among_user_ids,
    )
    db.add(exp)
    db.flush()

    if payload.trip_id and not payload.is_estimated:
        trip = db.query(Trip).filter(Trip.id == payload.trip_id).first()
        total_actual = sum(
            e.amount_inr for e in db.query(Expense).filter(Expense.trip_id == trip.id, Expense.is_estimated.is_(False)).all()
        )
        if trip and total_actual >= trip.total_budget_inr * 0.85:
            db.add(
                Notification(
                    user_id=current_user.id,
                    title="Budget Threshold Alert",
                    message=f"Trip '{trip.title}' actual expenses reached ₹{int(total_actual):,} of ₹{int(trip.total_budget_inr):,}.",
                    category="budget",
                    action_url="/budget",
                )
            )
    db.commit()
    db.refresh(exp)
    return exp


@router.get("/expenses/trip/{trip_id}", response_model=List[ExpenseOut])
def list_trip_expenses(trip_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    trip = db.query(Trip).filter(Trip.id == trip_id, Trip.user_id == current_user.id).first()
    if not trip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found.")
    return db.query(Expense).filter(Expense.trip_id == trip.id).order_by(Expense.created_at.desc()).all()


@router.delete("/expenses/{expense_id}", response_model=MessageResponse)
def delete_expense(expense_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    exp = db.query(Expense).filter(Expense.id == expense_id, Expense.user_id == current_user.id).first()
    if not exp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense not found.")
    db.delete(exp)
    db.commit()
    return MessageResponse(message="Expense deleted.")
