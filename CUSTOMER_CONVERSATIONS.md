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

### Conversation 2: Yash

* **Role:** Indie Founder / Creator (PocketBookAi)
* **Company Stage:** Bootstrapped consumer app (revenue-generating, steady MRR)
* **Approximate Monthly LLM Spend:** ~$8/month

**Direct Quotes**
* "PocketBookAi takes the expenses users log and uses Gemini 3.5 Flash to suggest where they can cut back and save."
* "Even with decent usage, my API bill barely hits $8 a month. Since it works well and MRR covers it easily, optimizing current costs just isn't a priority."
* "I want to add receipt scanning so users can log spending from a photo, but I haven't built it yet because vision models feel expensive—I just want a cheap one that actually works."
* "I honestly hadn't even heard of prompt caching before you mentioned it."

**Most Surprising Thing They Said**
His current text bill is too small to justify optimizing, but uncertainty about vision costs is stopping him from shipping receipt scanning. The useful question for him is what a planned feature would cost, rather than how much he could save today.

**What It Changed in the Product**
Reinforced the existing message when potential savings are under $50/month, so users can judge whether switching is worth the effort. The "cheapest that works" option supports comparing planned text workloads with estimated usage. Receipt scanning exposed a future gap: the current calculator does not price image inputs or validate vision-model quality.

### Conversation 3: Rohan

* **Role:** Freelance Full-stack Developer
* **Company Stage:** Independent / client automation project (small local agency)
* **Approximate Monthly LLM Spend:** ~$45/month

**Direct Quotes**
* "I built a nightly cron job that pulls customer feedback forms, tags sentiment, and writes a short digest using Claude Sonnet."
* "The script runs at 2 AM while nobody is awake, so speed doesn't matter at all—I just picked the default API endpoint because that's what was in the quickstart."
* "I didn't even know batch pricing existed for overnight jobs. Fifty percent off for basically changing one API call is a no-brainer."

**Most Surprising Thing They Said**
His whole workflow could wait overnight, but he had never checked batch pricing. He used the quickstart's default endpoint even though response speed did not matter. That makes the potential saving easier to explain through his actual job than through a pricing table alone.

**What It Changed in the Product**
Reinforced the existing "Requests that can wait" control. A follow-up copy change is to add examples such as nightly digests, cron jobs, and bulk tagging so users can recognize eligible traffic. The calculator estimates discounts only where batch rates are verified; it does not submit batch jobs or change the user's API integration.
