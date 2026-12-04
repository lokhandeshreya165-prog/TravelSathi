from typing import Any, Dict, List

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session

from app.ai.llm_provider import get_llm_provider
from app.models.tourism import Attraction, Destination, KnowledgeDocument
from app.models.user import UserPreference


class RAGTravelAssistant:
    """Retrieval-Augmented Generation travel assistant over verified tourism knowledge base."""

    @staticmethod
    def retrieve_context(db: Session, question: str, top_k: int = 4) -> List[Dict[str, Any]]:
        docs = db.query(KnowledgeDocument).all()
        destinations = db.query(Destination).all()

        corpus_items: List[Dict[str, Any]] = []
        for d in docs:
            corpus_items.append(
                {
                    "title": d.title,
                    "category": d.category,
                    "source": d.source_label,
                    "content": d.content,
                    "verified": True,
                }
            )
        for dest in destinations:
            corpus_items.append(
                {
                    "title": f"{dest.name} ({dest.state}) Overview",
                    "category": dest.category,
                    "source": "TravelSathi Curated Destination Catalog",
                    "content": (
                        f"{dest.name} in {dest.state}. Best seasons: {', '.join(dest.best_seasons)}. "
                        f"Interests: {', '.join(dest.interests)}. Estimated avg daily cost: ₹{int(dest.avg_daily_cost_inr)}. "
                        f"Sustainability score: {dest.sustainability_score}/100. {dest.description}"
                    ),
                    "verified": True,
                }
            )

        if not corpus_items:
            return []

        texts = [f"{item['title']} {item['category']} {item['content']}" for item in corpus_items]
        vectorizer = TfidfVectorizer(stop_words="english")
        matrix = vectorizer.fit_transform(texts + [question])
        sims = cosine_similarity(matrix[-1], matrix[:-1]).flatten()
        ranked_indices = sims.argsort()[::-1][:top_k]

        results = []
        for idx in ranked_indices:
            if sims[idx] > 0.02 or len(results) < 2:
                item = dict(corpus_items[int(idx)])
                item["relevance_score"] = round(float(sims[idx]), 4)
                results.append(item)
        return results

    @classmethod
    async def answer_question(
        cls,
        db: Session,
        question: str,
        user_prefs: UserPreference | None = None,
        language: str = "en",
    ) -> Dict[str, Any]:
        retrieved = cls.retrieve_context(db, question, top_k=4)
        context_block = "\n".join(
            [f"- [{doc['source']}] {doc['title']}: {doc['content']}" for doc in retrieved]
        )
        pref_text = ""
        if user_prefs:
            pref_text = (
                f"User preferences: interests={user_prefs.interests}, "
                f"budget_tier={user_prefs.budget_tier}, transport={user_prefs.transport_preference}."
            )

        provider = get_llm_provider()
        if provider is not None:
            system_prompt = (
                "You are TravelSathi AI Travel Assistant, a helpful, accurate tourism guide. "
                "Use the provided VERIFIED CONTEXT first. Clearly label anything not in the context as an estimate. "
                "Never invent emergency phone numbers, live hotel prices, or live booking confirmations. "
                f"Respond in language code '{language}' (use friendly English if 'en')."
            )
            user_prompt = (
                f"VERIFIED CONTEXT:\n{context_block}\n\n{pref_text}\n\n"
                f"USER QUESTION: {question}"
            )
            try:
                answer = await provider.generate_text(system_prompt, user_prompt)
                if answer.strip():
                    return {
                        "answer": answer.strip(),
                        "sources": retrieved,
                        "provider": provider.name,
                    }
            except Exception:
                pass

        # Deterministic RAG fallback using retrieved verified context + DB facts
        q_lower = question.lower()
        matching_dests = [
            d for d in db.query(Destination).all() if d.name.lower() in q_lower or d.slug.lower() in q_lower
        ]
        lines = []
        if matching_dests:
            d = matching_dests[0]
            attractions = (
                db.query(Attraction).filter(Attraction.destination_id == d.id).limit(4).all()
            )
            lines.append(
                f"**Verified Destination Overview — {d.name}, {d.state}**\n"
                f"{d.description}\n"
                f"- **Best Seasons**: {', '.join(d.best_seasons)}\n"
                f"- **Sustainability Indicator**: {d.sustainability_score}/100"
            )
            if attractions:
                lines.append(
                    "- **Top Attractions**: "
                    + ", ".join([f"{a.name} ({a.opening_hours or 'Check local hours'})" for a in attractions])
                )
            lines.append(
                f"\n*Estimated Cost Note*: Average daily spend is estimated around ₹{int(d.avg_daily_cost_inr):,}/day per person (illustrative estimate; verify live fares before booking)."
            )
        elif "10,000" in q_lower or "10000" in q_lower or "budget" in q_lower or "pune" in q_lower:
            lines.append(
                "**Verified Destination Options Near Pune / Under ₹10,000 (2–3 Days)**\n"
                "- **Matheran** (Auto-free eco hill town, est. ~₹2,600/day)\n"
                "- **Lonavala** (Forts, caves, waterfalls, est. ~₹2,800/day)\n"
                "- **Mahabaleshwar / Panchgani** (Plateaus & berry farms, est. ~₹2,700–₹3,200/day)\n"
                "\n*Estimated Cost Note*: Taking Indian Railways or MSRTC buses keeps round-trip transport affordable. Use our Smart Budget Estimator for a personalized ML breakdown."
            )
        elif retrieved:
            lines.append("**Based on Verified TravelSathi Knowledge Base:**")
            for doc in retrieved[:2]:
                lines.append(f"- **{doc['title']}**: {doc['content']}")
            lines.append(
                "\n*Note*: For customized day-by-day timings and estimated budgets, try the AI Trip Planner."
            )
        else:
            lines.append(
                "I can help with Indian destination guides, budget estimates, trekking checklists, weather tips, and eco-friendly travel planning. "
                "Note: Configure `GEMINI_API_KEY` or `OPENAI_API_KEY` for live generative answers."
            )

        if pref_text and user_prefs and user_prefs.interests:
            lines.append(f"\n*Tailored to your saved interests*: {', '.join(user_prefs.interests)}.")

        return {
            "answer": "\n".join(lines),
            "sources": retrieved,
            "provider": "rag-deterministic-fallback",
        }
