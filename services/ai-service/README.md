# AI Service
## SmartEats AI/ML Microservice

**Port**: 3006  
**Framework**: NestJS 10  
**Database**: MongoDB (conversations) + pgvector (embeddings)  
**Provider**: OpenAI (swappable via provider pattern)  

---

## Overview

The AI Service is the **most unique feature** of SmartEats — making it stand out from any basic food delivery app. It provides production-grade AI capabilities using a clean, provider-agnostic architecture.

---

## AI Features

### 1. Natural Language Food Search ⭐⭐⭐⭐

Parse natural language queries into structured restaurant/menu search parameters.

```
"spicy vegetarian pizza under ₹400 near me" →
{
  dietary: "vegetarian",
  spice: "hot",
  cuisine: "italian",
  maxPrice: 400,
  geo: { lat, lng, radius: 5 }
}
```

Implementation: OpenAI function calling (GPT-4o)

### 2. Meal Recommendations ⭐⭐⭐

Personalized dish recommendations based on:
- Order history (collaborative filtering)
- User AI taste profile (preferences, dietary restrictions)
- Time of day and weather (contextual)
- Trending items in the area

### 3. Smart Cart Suggestions ⭐⭐⭐

When a customer adds items to cart:
- Suggest complementary items ("Add raita to your biryani?")
- Detect missing items ("You ordered pasta but no garlic bread")
- Cross-sell popular add-ons for the restaurant

### 4. ETA Prediction ⭐⭐⭐⭐

ML-based delivery time estimation using:
- Current driver location and traffic
- Restaurant historical prep times
- Order complexity (number of items)
- Weather conditions
- Time of day demand patterns

### 5. Driver Assignment Ranking ⭐⭐⭐⭐⭐

Score and rank available drivers using:
- Distance (40% weight)
- Driver rating and acceptance rate (30%)
- AI behavioral score (30%):
  - Historical ETA accuracy
  - Delivery completion rate
  - Peak hour performance

### 6. Fraud Detection ⭐⭐⭐⭐⭐

Real-time fraud scoring on each order:
- Location anomaly (order from unusual location)
- Velocity checks (multiple orders in short time)
- Payment method risk score
- Behavioral patterns vs. historical baseline

Output: `{ fraudScore: 0.0-1.0, action: ALLOW|REVIEW|BLOCK }`

### 7. Restaurant Analytics Assistant ⭐⭐⭐⭐

Chat interface for restaurant owners:
- "What are my top-selling items this week?"
- "Why did my revenue drop last Tuesday?"
- "Which menu items should I promote?"

Uses RAG (Retrieval Augmented Generation) over restaurant data.

### 8. AI Customer Support ⭐⭐

Context-aware support chatbot:
- Order status queries
- Refund requests
- FAQ resolution
- Escalation to human when confidence is low

---

## Provider Abstraction Architecture

```typescript
// Provider interface — allows swapping AI providers
interface AIProvider {
  chat(messages: Message[], options?: ChatOptions): Promise<ChatResponse>;
  embed(text: string): Promise<number[]>;
  chatStream(messages: Message[], options?: ChatOptions): AsyncIterable<string>;
}

// Implementations
class OpenAIProvider implements AIProvider { ... }
class AnthropicProvider implements AIProvider { ... }
class GeminiProvider implements AIProvider { ... }

// Factory
class AIProviderFactory {
  create(provider: 'openai' | 'anthropic' | 'gemini'): AIProvider { ... }
}
```

This allows **zero-code-change** switching between AI providers.

---

## API Endpoints

| Method | Path                                   | Auth | Description                    |
|--------|----------------------------------------|------|--------------------------------|
| POST   | /api/v1/ai/nl-search                   | JWT  | Natural language food search   |
| POST   | /api/v1/ai/recommendations             | JWT  | Get meal recommendations       |
| POST   | /api/v1/ai/cart-suggestions            | JWT  | Smart cart suggestions         |
| POST   | /api/v1/ai/eta-prediction              | Internal | Predict delivery ETA       |
| POST   | /api/v1/ai/driver-ranking              | Internal | Rank available drivers     |
| POST   | /api/v1/ai/fraud-check                 | Internal | Score order fraud risk     |
| POST   | /api/v1/ai/analytics/query             | JWT  | Restaurant analytics chat  |
| POST   | /api/v1/ai/support/chat                | JWT  | Customer support chat      |
| GET    | /api/v1/ai/support/history             | JWT  | Conversation history       |
| GET    | /api/v1/health                         | None | Health check               |

---

## RAG Architecture

```
User Query
    ↓
Embedding (text-embedding-3-large)
    ↓
Vector Similarity Search (pgvector)
    ↓
Retrieved Context (menu items, reviews, etc.)
    ↓
Prompt Assembly (context + query + system prompt)
    ↓
LLM Response (GPT-4o)
    ↓
Post-processing + Streaming to client
```

---

## Conversation Memory

All support and analytics conversations are stored in MongoDB with TTL (7 days).

Memory management:
- Short-term: Last 10 messages in context window
- Long-term: Summarized older conversations via embedding search

---

## Rate Limiting

| Feature              | Limit         | Window  |
|----------------------|---------------|---------|
| NL Search            | 30/min        | Per user|
| Recommendations      | 100/min       | Per user|
| Fraud Check (internal) | 1000/min   | System  |
| Support Chat         | 20/min        | Per user|
| Analytics Chat       | 10/min        | Per user|
