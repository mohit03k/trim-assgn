### Conversation 1: A.S.

* **Role:** Full-stack Developer
* **Company Stage:** Bootstrapped side project (small SaaS, ~150 users)
* **Approximate Monthly LLM Spend:** ~$80/month

**Direct Quotes**
* "For basic stuff like classifying user inputs, I just use Groq's free tier with Qwen 3.8 27B. No point paying for that."
* "Everything else—the actual chat and summary features—runs on OpenAI. Honestly, I don't even know my exact token counts; 
   I just check my OpenAI dashboard at the end of the month and hope it didn't spike."
* "I've heard of prompt caching, I just haven't bothered reading the docs to set it up yet."

**Most Surprising Thing They Said**
Even though he was resourceful enough to offload simple classification to a free Groq model, he had no idea how many input or 
output tokens his main OpenAI features actually used per call.

**What It Changed in the Product**
Prioritised plain-English intake above the manual form so users can start with what they know. Unknown token counts stay blank for review rather 
than being guessed. Kept caching optional, with a short explanation of repeated prompts and cache hits.
