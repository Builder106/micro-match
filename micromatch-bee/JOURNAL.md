# journal

## 2026-12-28: the bee

started this for the open agentic web challenge. it's a new site next to MicroMatch, not a mode inside it. the bee cuts one big job into small pieces and MicroMatch finds people for small jobs, so they'd fit together later.

no server. a piece of work is a link with the text packed inside, and the finished piece comes back as another link. that gets rid of accounts and of us holding anyone's documents. the cost is that a job lives in one browser, which is fine for now :)

each piece has a secret in its link and the return has to carry it. sending a piece back out makes a new secret, so the old link stops working.

## 2026-12-28: who gets to approve

returned text comes from strangers, so the agent that reads it only gets to leave notes. the agent that can ask for approval only gets what the reader noted, never the piece itself. splitting those two did more than any prompt wording could, because a tricked model still has no tool to misuse.

approving and handing out both end at the same question the page's own buttons ask.

## 2026-12-28: small things that bit me

the runtime refuses `pattern` in a tool's input schema and then the whole assistant fails to load. use `maxLength` and check the rest in code.

the "back" patches used to float up and down. looked nice, but a button that never holds still is hard to click, so now only the shadow moves.

language is required when an agent starts a job, even for a contact list ("none"). when it was optional the scripted check left it out for a translation, and a small model could too.

numbers get compared whole, so 8:15 vs 8:45 shows up as that and not as "15 is missing".

## 2026-12-28: way too technical

the first version read like a tool for me. the assistant opened on key settings, the pieces showed raw links, and everything was "sewn in" or "handed out". someone running a food pantry would've closed the tab.

now there's one connect button, a plain chat with a few questions you can tap, and a ready-made message to copy or email for each piece. the agent view is still there behind a checkbox in "how it works".

tried hiding the message box until an account is connected. the conformance check looks for it while the page is still loading, so it only passed sometimes. the box always shows now, and sending too early points at the connect button.

one sneaky bug: leaving a text field saves and redraws, which could swap out the button you were halfway through clicking. drawing waits for the click to finish now.

## 2026-12-29: dropped the Welcome Table

the second site was a made-up supper program that existed so the bee had someone to talk to. an invented partner agreeing with our own site doesn't prove anything, and it made the real part look fake too.

the example is now Ready.gov's power outage guide with its official spanish. i changed one number on purpose (48 hours to 72) so there's a mistake to catch, and the page says so.

the invented phone list went as well. a real list would've meant asking strangers to ring real numbers for a demo, so there just isn't one.

the kit had a link to instructions that didn't exist, oops. it has its own page now with the steps and a working list.

## 2026-12-29: no keys, ever

the live page opened with "connect a free account" and that killed it. nobody running a food pantry is signing up for an ai service to check a leaflet.

so the site pays now. there's one little function that holds the openrouter key and forwards the calls, and the agents still run in the browser. first time the bee has talked to a real model too, and it found the 72 by itself :)

went with claude haiku 5.5. groq's free plan is 100 calls a day and one question can take 8. openrouter already moves between hosts for this model, so a second provider would only have added another bill to watch.

the budget is small on purpose. there's a limit per visitor, and the key has its own cap.

## 2026-12-29: too much going on

the quilt filled the whole page. six loud patterns, two dark and white cards, two red buttons, a word list, a chat with three suggestions and a paragraph under it. pretty in a screenshot, exhausting to use.

now it's a yellow half (what this is, ask the bee) and a white half (the job as a plain list). the quilt is one strip of small squares down the list. everything else waits until you ask for it.

## 2026-12-29: free model first

switched to glm 5.3's free version on openrouter. of the free ones that can use tools it's the only one hosted by someone who promises not to keep the text.

it thinks a lot by default, 40 seconds for one check. low effort gets that to about 6 and it still finds the 72.

the free calls are 1,000 a day for the whole account, and they were already gone when i tried. no paid backup though. when they run out the bee just says so and the rest of the page carries on.

## 2026-12-29: four free services

glm's free version turned out to live on one host that everybody shares, and it said no to every single call i made tonight. the bee was basically mute :/

so now there are four free services and it goes down the list until one answers. nvidia direct, the same model on openrouter, gemini, then requesty. nemotron 3 ultra is quick too, about 7 seconds for a full check, and it found the 72.

the trade is privacy. free means they may keep the text and learn from it, so the page says that now and asks people to leave out private stuff. the old line promising nobody keeps a copy is gone.

nvidia's free plan is trial only. fine for the hackathon, not fine if this ever becomes a real product.

gemini refuses a conversation another model started unless every tool call carries a signature. there's an official placeholder for that, so the function adds it.
