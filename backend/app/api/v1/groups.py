import secrets
from collections import Counter
from datetime import date, timedelta
from typing import Dict, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.ai.trip_planner_service import TripPlannerService
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.group import Group, GroupInvitation, GroupMember, GroupVote
from app.models.operations import Notification
from app.models.trip import Expense
from app.models.user import User
from app.schemas.planner import (
    GroupCreate,
    GroupInviteCreate,
    GroupJoinRequest,
    GroupMemberPrefUpdate,
    GroupVoteCreate,
)

router = APIRouter(prefix="/groups", tags=["Smart Group Trip Planner"])


def _require_group_member(db: Session, group_id: int, user_id: int) -> Group:
    group = (
        db.query(Group)
        .options(joinedload(Group.members), joinedload(Group.votes))
        .filter(Group.id == group_id)
        .first()
    )
    if not group:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found.")
    if not any(m.user_id == user_id for m in group.members):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only group members can access this group.")
    return group


def _recompute_common_preferences(group: Group) -> dict:
    if not group.members:
        return {}
    budgets = [m.budget_inr for m in group.members]
    interest_counts = Counter()
    for m in group.members:
        for i in m.interests:
            interest_counts[i] += 1
    top_interests = [name for name, _ in interest_counts.most_common(4)]
    return {
        "member_count": len(group.members),
        "min_budget_inr": min(budgets),
        "avg_budget_inr": round(sum(budgets) / len(budgets), 2),
        "top_interests": top_interests,
    }


def _serialize_group(db: Session, group: Group) -> dict:
    user_ids = [m.user_id for m in group.members]
    users = {u.id: u for u in db.query(User).filter(User.id.in_(user_ids or [-1])).all()}
    vote_tally: Dict[str, int] = {}
    for v in group.votes:
        key = f"{v.vote_type}:{v.option_label}"
        vote_tally[key] = vote_tally.get(key, 0) + v.score

    return {
        "id": group.id,
        "name": group.name,
        "destination_id": group.destination_id,
        "destination_name": group.destination_name,
        "start_date": group.start_date,
        "end_date": group.end_date,
        "invite_code": group.invite_code,
        "created_by": group.created_by,
        "common_preferences": group.common_preferences_json,
        "generated_itinerary": group.generated_itinerary_json,
        "members": [
            {
                "user_id": m.user_id,
                "full_name": users[m.user_id].full_name if m.user_id in users else f"User #{m.user_id}",
                "role": m.role,
                "budget_inr": m.budget_inr,
                "interests": m.interests,
            }
            for m in group.members
        ],
        "votes": [
            {"id": v.id, "user_id": v.user_id, "vote_type": v.vote_type, "option_label": v.option_label}
            for v in group.votes
        ],
        "vote_tally": vote_tally,
    }


@router.get("")
def list_my_groups(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    member_group_ids = [m.group_id for m in db.query(GroupMember).filter(GroupMember.user_id == current_user.id).all()]
    groups = (
        db.query(Group)
        .options(joinedload(Group.members), joinedload(Group.votes))
        .filter(Group.id.in_(member_group_ids or [-1]))
        .order_by(Group.created_at.desc())
        .all()
    )
    return [_serialize_group(db, g) for g in groups]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_group(
    payload: GroupCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    invite_code = secrets.token_hex(4).upper()
    group = Group(
        name=payload.name.strip(),
        destination_id=payload.destination_id,
        destination_name=payload.destination_name.strip(),
        start_date=payload.start_date or (date.today() + timedelta(days=14)),
        end_date=payload.end_date or (date.today() + timedelta(days=17)),
        invite_code=invite_code,
        created_by=current_user.id,
    )
    db.add(group)
    db.flush()
    db.add(
        GroupMember(
            group_id=group.id,
            user_id=current_user.id,
            role="ADMIN",
            budget_inr=payload.budget_inr,
            interests=payload.interests,
        )
    )
    db.flush()
    group = _require_group_member(db, group.id, current_user.id)
    group.common_preferences_json = _recompute_common_preferences(group)
    db.commit()
    return _serialize_group(db, group)


@router.post("/join")
def join_group(
    payload: GroupJoinRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    group = (
        db.query(Group)
        .options(joinedload(Group.members), joinedload(Group.votes))
        .filter(Group.invite_code == payload.invite_code.strip().upper())
        .first()
    )
    if not group:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid group invitation code.")
    if not any(m.user_id == current_user.id for m in group.members):
        db.add(
            GroupMember(
                group_id=group.id,
                user_id=current_user.id,
                role="MEMBER",
                budget_inr=15000,
                interests=["Beaches", "Food and culture"],
            )
        )
        db.commit()
        group = _require_group_member(db, group.id, current_user.id)
        group.common_preferences_json = _recompute_common_preferences(group)
        db.commit()
    return _serialize_group(db, group)


@router.get("/{group_id}")
def get_group_detail(group_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    group = _require_group_member(db, group_id, current_user.id)
    return _serialize_group(db, group)


@router.post("/{group_id}/preferences")
def update_member_preferences(
    group_id: int,
    payload: GroupMemberPrefUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    group = _require_group_member(db, group_id, current_user.id)
    member = next(m for m in group.members if m.user_id == current_user.id)
    member.budget_inr = payload.budget_inr
    member.interests = payload.interests
    db.flush()
    group.common_preferences_json = _recompute_common_preferences(group)
    db.commit()
    return _serialize_group(db, group)


@router.post("/{group_id}/invite")
def invite_member(
    group_id: int,
    payload: GroupInviteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    group = _require_group_member(db, group_id, current_user.id)
    inv = GroupInvitation(
        group_id=group.id,
        invited_by=current_user.id,
        invited_email=payload.email.lower(),
        token=secrets.token_urlsafe(12),
    )
    db.add(inv)
    invited_user = db.query(User).filter(User.email == payload.email.lower()).first()
    if invited_user:
        db.add(
            Notification(
                user_id=invited_user.id,
                title=f"Group Trip Invitation: {group.name}",
                message=f"{current_user.full_name} invited you to join '{group.name}'. Use invite code: {group.invite_code}",
                category="group",
                action_url="/groups",
            )
        )
    db.commit()
    return {"message": f"Invitation created for {payload.email}", "invite_code": group.invite_code}


@router.post("/{group_id}/vote")
def vote_option(
    group_id: int,
    payload: GroupVoteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    group = _require_group_member(db, group_id, current_user.id)
    existing = (
        db.query(GroupVote)
        .filter(
            GroupVote.group_id == group.id,
            GroupVote.user_id == current_user.id,
            GroupVote.vote_type == payload.vote_type,
            GroupVote.option_label == payload.option_label,
        )
        .first()
    )
    if not existing:
        db.add(
            GroupVote(
                group_id=group.id,
                user_id=current_user.id,
                vote_type=payload.vote_type,
                option_label=payload.option_label,
                score=1,
            )
        )
        db.commit()
    group = _require_group_member(db, group_id, current_user.id)
    return _serialize_group(db, group)


@router.post("/{group_id}/generate-itinerary")
async def generate_group_itinerary(
    group_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    group = _require_group_member(db, group_id, current_user.id)
    common = _recompute_common_preferences(group)
    group.common_preferences_json = common
    budget = float(common.get("min_budget_inr", 15000)) * max(1, len(group.members))
    interests = common.get("top_interests") or ["Nature", "Food and culture"]

    start = group.start_date or date.today() + timedelta(days=14)
    end = group.end_date or start + timedelta(days=2)

    generated, _, provider_name = await TripPlannerService.generate_itinerary(
        db=db,
        starting_location="Group Origin",
        destination_name=group.destination_name,
        start_date=start,
        end_date=end,
        travellers=len(group.members),
        total_budget_inr=budget,
        interests=interests,
        travel_type="Group",
        transportation_preference="train",
        accommodation_preference="midrange",
    )
    payload = generated.model_dump()
    payload["ai_provider_used"] = provider_name
    group.generated_itinerary_json = payload
    db.commit()
    return _serialize_group(db, group)


@router.get("/{group_id}/settlements")
def get_group_settlements(
    group_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    group = _require_group_member(db, group_id, current_user.id)
    expenses = db.query(Expense).filter(Expense.group_id == group.id).all()
    member_ids = [m.user_id for m in group.members]
    users = {u.id: u.full_name for u in db.query(User).filter(User.id.in_(member_ids or [-1])).all()}

    balances: Dict[int, float] = {uid: 0.0 for uid in member_ids}
    total_spend = 0.0

    for exp in expenses:
        total_spend += exp.amount_inr
        payer = exp.paid_by_user_id or exp.user_id
        participants = [uid for uid in (exp.split_among_user_ids or member_ids) if uid in balances]
        if not participants:
            participants = member_ids
        share = exp.amount_inr / max(1, len(participants))
        if payer in balances:
            balances[payer] += exp.amount_inr
        for p in participants:
            balances[p] -= share

    # Greedy settlement pairs
    debtors = [[uid, -bal] for uid, bal in balances.items() if bal < -0.5]
    creditors = [[uid, bal] for uid, bal in balances.items() if bal > 0.5]
    debtors.sort(key=lambda x: x[1], reverse=True)
    creditors.sort(key=lambda x: x[1], reverse=True)

    settlements = []
    i = j = 0
    while i < len(debtors) and j < len(creditors):
        d_uid, d_amt = debtors[i]
        c_uid, c_amt = creditors[j]
        transfer = round(min(d_amt, c_amt), 2)
        if transfer > 0:
            settlements.append(
                {
                    "from_user_id": d_uid,
                    "from_name": users.get(d_uid, f"User #{d_uid}"),
                    "to_user_id": c_uid,
                    "to_name": users.get(c_uid, f"User #{c_uid}"),
                    "amount_inr": transfer,
                }
            )
        debtors[i][1] -= transfer
        creditors[j][1] -= transfer
        if debtors[i][1] <= 0.5:
            i += 1
        if creditors[j][1] <= 0.5:
            j += 1

    return {
        "group_id": group.id,
        "total_group_spend_inr": round(total_spend, 2),
        "member_balances": [
            {"user_id": uid, "name": users.get(uid, f"User #{uid}"), "net_balance_inr": round(bal, 2)}
            for uid, bal in balances.items()
        ],
        "settlements": settlements,
        "expenses": [
            {
                "id": e.id,
                "title": e.title,
                "category": e.category,
                "amount_inr": e.amount_inr,
                "paid_by_name": users.get(e.paid_by_user_id or e.user_id, "Member"),
            }
            for e in expenses
        ],
    }
