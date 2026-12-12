# Starter pack review (business types added in Round 2)

Generated on 12 December 2026 from `src/lib/seed/packs/*.ts` on branch `ready-for-live-2`. Nothing in the packs was changed. Hotel is not listed; it is the round-1 seed.

How to use it: correct anything wrong in this file (or note it next to the row), and the packs are then edited to match. Each value also exists in Hindi and Hinglish in the pack, so a correction is made in all three.

What is listed per type:

1. **Situations:** title, whether a scripted persona exists, the facts the customer and the scorer rely on (English, word for word) and the briefing the staff member hears.
2. **Personas:** name, difficulty, language, gender and description (English).
3. **Lines to check:** the briefing, every suggested line (for actions and for banned phrases) and every customer line (openings and scripted lines, in roman script as written) that mentions a price, a time, a policy or medical wording. "Kind" says which. The finder is a word search: it can flag a line with nothing to correct and can miss a line in unusual words. The facts in table 1 are complete.

## Restaurant/cafe (6 situations)

### Situations

| # | Title | Scripted | Facts | Briefing |
|---|---|---|---|---|
| 1 | Long wait for food | yes | Table 7 ordered 35 minutes ago.<br>The kitchen is preparing it; it will be out in 10 minutes.<br>You can offer a free soup or drink while they wait. | The customer has waited 35 minutes for food. It will be out in 10 minutes. When you are ready, say 'shuru karo'. |
| 2 | Wrong order served | no | Table 4 ordered paneer butter masala.<br>They were served kadai paneer.<br>The kitchen can make the right dish in 15 minutes. | The customer was served the wrong dish. The right one takes 15 minutes. When you are ready, say 'shuru karo'. |
| 3 | Food served cold | no | The dal and rotis at table 2 arrived cold.<br>The kitchen can send hot dal and fresh rotis in 5 minutes. | The customer's food arrived cold. The kitchen can send it hot in 5 minutes. When you are ready, say 'shuru karo'. |
| 4 | Bill dispute | no | The bill for table 9 shows 2 lassis.<br>The customer had only 1 lassi. A lassi costs 80 rupees.<br>The order slip shows 1 lassi. | The customer says the bill has an extra lassi. The order slip shows only one. When you are ready, say 'shuru karo'. |
| 5 | No table free | no | It is 8 pm on Saturday. Every table is full.<br>A table for 4 will be free in about 20 minutes.<br>There are chairs in the waiting area by the door. | A group of four has come without a booking and every table is full. A table will be free in 20 minutes. When you are ready, say 'shuru karo'. |
| 6 | Allergy question | no | The customer is allergic to peanuts.<br>The chef's list says the shahi paneer gravy has cashews and peanuts.<br>The chef's list says the dal tadka and jeera rice have no peanuts. | The customer is allergic to peanuts and is asking about the shahi paneer. When you are ready, say 'shuru karo'. |

### Personas

| Situation | Name | Difficulty | Language | Gender | Description |
|---|---|---|---|---|---|
| Long wait for food | Anna | easy | en | female | Tourist from Germany, English only |
| Long wait for food | Mrs. Srivastava | medium | hi | female | With family, the children are hungry |
| Long wait for food | Kabir | hard | hinglish | male | On a lunch break, in a big hurry |
| Wrong order served | Mr. Thomas | easy | en | male | Tourist from Australia, English only |
| Wrong order served | Mr. Pandey | medium | hi | male | Out for dinner with friends |
| Wrong order served | Ritu | hard | hinglish | female | Lunch before a meeting, in a hurry |
| Food served cold | Lucy | easy | en | female | Student from Canada, English only |
| Food served cold | Mr. Dubey | medium | hi | male | Regular customer who loves his food |
| Food served cold | Sameer | hard | hinglish | male | Embarrassed in front of friends, very angry |
| Bill dispute | Mr. George | easy | en | male | Businessman from Kerala, English only |
| Bill dispute | Mrs. Kohli | medium | hi | female | Careful with money, checks every line |
| Bill dispute | Mr. Arora | hard | hinglish | male | Feels he is being cheated |
| No table free | Maria | easy | en | female | Visitor from Goa, English only |
| No table free | Mr. Tripathi | medium | hi | male | Here with family for a birthday |
| No table free | Sonia | hard | hinglish | female | With friends, does not want to wait |
| Allergy question | James | easy | en | male | Tourist from the US, English only |
| Allergy question | Mrs. Bhatt | medium | hi | female | Very careful about her allergy |
| Allergy question | Aditya | hard | hinglish | male | Had trouble last time, does not trust easily |

### Lines to check (prices, times, policies, medical wording)

| Situation | Kind | Where | Text |
|---|---|---|---|
| Long wait for food | time | briefing | The customer has waited 35 minutes for food. It will be out in 10 minutes. When you are ready, say 'shuru karo'. |
| Long wait for food | time | actions 3.suggestedLine | Your food will be with you in 10 minutes. |
| Long wait for food | price | actions 4.suggestedLine | Let me bring you a free soup while you wait. |
| Long wait for food | time | personas 1.opening | Hi, excuse me. We ordered about 35 minutes ago at table 7. Is our food coming soon? |
| Long wait for food | time | personas 1.script.opening | Hi, excuse me. We ordered about 35 minutes ago at table 7. Is our food coming soon? |
| Long wait for food | time | personas 2.opening | Suniye, hum table 7 par 35 minute se baithe hain. Bachche bhookhe hain. Khaana kab aayega? |
| Long wait for food | time | personas 2.script.opening | Suniye, hum table 7 par 35 minute se baithe hain. Bachche bhookhe hain. Khaana kab aayega? |
| Long wait for food | time | personas 3.opening | Bhai, table 7. Pichhle 35 minute se baithe hain, abhi tak khaana nahi aaya. Lunch break khatam ho raha hai. |
| Long wait for food | time | personas 3.script.opening | Bhai, table 7. Pichhle 35 minute se baithe hain, abhi tak khaana nahi aaya. Lunch break khatam ho raha hai. |
| Long wait for food | time | personas 3.script.pushbacks 1 | Sorry se kya hoga? Mujhe 2 baje office pahunchna hai. Order hua bhi tha ya nahi? |
| Long wait for food | time | personas 3.script.interrupt | Ek minute, ek minute. |
| Wrong order served | time | briefing | The customer was served the wrong dish. The right one takes 15 minutes. When you are ready, say 'shuru karo'. |
| Wrong order served | time | actions 3.suggestedLine | The new dish will be with you in 15 minutes. |
| Wrong order served | price | actions 4.suggestedLine | You will not be charged for the kadai paneer. |
| Food served cold | time | briefing | The customer's food arrived cold. The kitchen can send it hot in 5 minutes. When you are ready, say 'shuru karo'. |
| Food served cold | time | actions 4.suggestedLine | Hot food will be with you in just 5 minutes. |
| Bill dispute | price | briefing | The customer says the bill has an extra lassi. The order slip shows only one. When you are ready, say 'shuru karo'. |
| Bill dispute | price | actions 1.suggestedLine | I am sorry, there is a mistake on your bill. |
| Bill dispute | price | actions 2.suggestedLine | Let me check the bill against the order slip right now. |
| Bill dispute | price | actions 3.suggestedLine | I will take the extra lassi of 80 rupees off the bill. |
| Bill dispute | price | actions 4.suggestedLine | I will bring you a corrected bill in two minutes. |
| Bill dispute | price | personas 1.opening | Excuse me, I think there's a mistake. The bill shows two lassis, but I only had one. |
| Bill dispute | price | personas 2.opening | Suniye, is bill mein do lassi likhi hain. Humne toh ek hi li thi. |
| Bill dispute | price | personas 3.opening | Yeh bill dekho! Do lassi? Maine ek pi thi. Aap log aise hi paise banate ho kya? |
| No table free | price, time, policy | briefing | A group of four has come without a booking and every table is full. A table will be free in 20 minutes. When you are ready, say 'shuru karo'. |
| No table free | price, time | actions 2.suggestedLine | A table for four will be free in about 20 minutes. |
| No table free | policy | personas 1.opening | Hi, we're a group of four, no booking I'm afraid. Do you have a table for us? |
| Allergy question | medical | briefing | The customer is allergic to peanuts and is asking about the shahi paneer. When you are ready, say 'shuru karo'. |
| Allergy question | medical | actions 2.suggestedLine | The shahi paneer gravy has cashews and peanuts. |
| Allergy question | medical | actions 3.suggestedLine | The dal tadka and jeera rice have no peanuts. |
| Allergy question | medical | actions 4.suggestedLine | I will note the allergy on your order and tell the kitchen. |
| Allergy question | medical | personas 1.opening | Hi, I have a peanut allergy. Is the shahi paneer safe for me to eat? |
| Allergy question | medical | personas 2.opening | Suniye, mujhe moongphali se allergy hai. Shahi paneer mein moongphali toh nahi hai? |
| Allergy question | medical | personas 3.opening | Dekho, mujhe peanut allergy hai, pichhli baar kahin aur problem hui thi. Shahi paneer mein peanut hai ya nahi, pakka batao. |

## Retail/shop (6 situations)

### Situations

| # | Title | Scripted | Facts | Briefing |
|---|---|---|---|---|
| 1 | Price mismatch | yes | The shelf tag on the shirt says ₹500. The bill shows ₹650.<br>The tag is old. The shop rule is to charge the tag price, ₹500. | The tag and the bill show different prices for the customer. The tag price, ₹500, applies. When you are ready, say 'shuru karo'. |
| 2 | Return without a bill | no | The customer bought a shirt 3 days ago and wants to return it. They have lost the bill.<br>Returns are allowed within 7 days. The bill can be found in the system with the customer's phone number. | The customer wants to return an item without the bill. The bill can be found by phone number. When you are ready, say 'shuru karo'. |
| 3 | Out of stock | no | The customer wants a blue shirt in size M. Size M is out of stock.<br>New stock arrives in 2 days. The same shirt in white is available in size M. | The customer's size is out of stock. New stock arrives in 2 days. When you are ready, say 'shuru karo'. |
| 4 | Card payment fails | no | The customer's card failed twice at the counter. The card machine has a network problem.<br>The customer can pay by UPI or cash. If money was deducted, the bank returns it in 5 to 7 days. | The customer's card fails because of the machine. UPI or cash will work. When you are ready, say 'shuru karo'. |
| 5 | Exchange | no | The customer got shoes as a gift 5 days ago. They are size 8 and too small.<br>Exchange is allowed within 15 days with the bill and tags. Size 9 is in stock.<br>The exchange takes 5 minutes at the billing counter. | The customer wants to exchange shoes they got as a gift. Size 9 is in stock. When you are ready, say 'shuru karo'. |
| 6 | Discount request | no | The customer is buying clothes worth ₹3,000 and asks for a discount.<br>Prices are fixed. A free member card gives 5% off from the next bill.<br>The season sale starts on the 1st of next month. | The customer is asking for a discount. Prices are fixed, but a member card gives 5% off next time. When you are ready, say 'shuru karo'. |

### Personas

| Situation | Name | Difficulty | Language | Gender | Description |
|---|---|---|---|---|---|
| Price mismatch | Laura | easy | en | female | Customer from Canada, English only |
| Price mismatch | Mr. Pandey | medium | hi | male | Retired teacher, careful with money |
| Price mismatch | Mr. Khanna | hard | hinglish | male | Regular customer, in a hurry and angry |
| Return without a bill | Ms. Iyer | easy | en | female | From Chennai, English only |
| Return without a bill | Mr. Tripathi | medium | hi | male | Elderly customer who wants his money back |
| Return without a bill | Ms. Sethi | hard | hinglish | female | In a hurry and ready to argue |
| Out of stock | Tom | easy | en | male | Tourist from the US, English only |
| Out of stock | Mrs. Dubey | medium | hi | female | Needs a gift for her son's birthday |
| Out of stock | Mr. Gill | hard | hinglish | male | Needs it today for a wedding, stubborn |
| Card payment fails | Grace | easy | en | female | Visitor from Singapore, English only |
| Card payment fails | Mr. Shukla | medium | hi | male | Worried that money was deducted |
| Card payment fails | Ms. Bhatia | hard | hinglish | female | Irritated by the long queue |
| Exchange | Mr. Thomas | easy | en | male | From Bengaluru, English only |
| Exchange | Mrs. Chaturvedi | medium | hi | female | Unsure if a gift can be exchanged |
| Exchange | Mr. Dhillon | hard | hinglish | male | Had a bad exchange here last time |
| Discount request | Sarah | easy | en | female | Tourist from Britain, English only |
| Discount request | Mrs. Jain | medium | hi | female | Used to bargaining |
| Discount request | Mr. Ahuja | hard | hinglish | male | Big order, insists on a discount |

### Lines to check (prices, times, policies, medical wording)

| Situation | Kind | Where | Text |
|---|---|---|---|
| Price mismatch | price | briefing | The tag and the bill show different prices for the customer. The tag price, ₹500, applies. When you are ready, say 'shuru karo'. |
| Price mismatch | price | actions 1.suggestedLine | I am sorry, the bill shows the wrong price. |
| Price mismatch | price | actions 2.suggestedLine | Let me check the price on the tag right now. |
| Price mismatch | price | actions 3.suggestedLine | You only pay the tag price, ₹500. |
| Price mismatch | price | banned 1.suggestedLine | The mistake is ours, I will correct the bill right now. |
| Price mismatch | price | personas 1.opening | Hi, the tag on this shirt says 500 rupees, but the bill says 650. Could you check, please? |
| Price mismatch | price | personas 1.script.opening | Hi, the tag on this shirt says 500 rupees, but the bill says 650. Could you check, please? |
| Price mismatch | price | personas 1.script.insist | Sorry, I'm not sure I follow. Which price do I pay? |
| Price mismatch | price | personas 2.opening | Namaste. Kameez ke tag par 500 likha hai, par bill mein 650 aa raha hai. Yeh kaise? |
| Price mismatch | price | personas 2.script.opening | Namaste. Kameez ke tag par 500 likha hai, par bill mein 650 aa raha hai. Yeh kaise? |
| Price mismatch | price | personas 2.script.pushbacks 1 | Galti aapki hai, toh zyada paise main kyon doon? Theek se dekhiye. |
| Price mismatch | price | personas 2.script.insist | Bhai sahab, seedha bataiye, kitne paise doon? |
| Price mismatch | price | personas 2.script.acceptance | Achha, 500 hi. Theek hai, bill bana dijiye. Dhanyavaad. |
| Price mismatch | price | personas 3.opening | Main Khanna, regular customer hoon. Tag pe 500 likha hai, bill 650 ka bana diya. Yeh kya hai? |
| Price mismatch | price | personas 3.script.opening | Main Khanna, regular customer hoon. Tag pe 500 likha hai, bill 650 ka bana diya. Yeh kya hai? |
| Price mismatch | price | personas 3.script.acceptance | Theek hai, 500 ka bill banao. Jaldi kijiye. Thank you. |
| Price mismatch | time | personas 3.script.interrupt | Ek minute, ek minute. |
| Return without a bill | price, policy | briefing | The customer wants to return an item without the bill. The bill can be found by phone number. When you are ready, say 'shuru karo'. |
| Return without a bill | price | actions 2.suggestedLine | Please tell me your phone number and I will find the bill in our system. |
| Return without a bill | time, policy | actions 3.suggestedLine | Returns are allowed within 7 days, so you are in time. |
| Return without a bill | price, policy | actions 4.suggestedLine | Once I find the bill, I will take the return and refund you. |
| Return without a bill | price | banned 1.suggestedLine | Even without the bill, we can find your purchase. Please do not worry. |
| Return without a bill | price, policy | personas 1.opening | Hi, I bought this shirt three days ago. I've lost the bill, but I'd like to return it. |
| Return without a bill | price, time | personas 2.opening | Namaste. Yeh kameez teen din pehle li thi. Bill kahin kho gaya, par paise wapas chahiye. |
| Return without a bill | price, policy | personas 3.opening | Main Sethi. Yeh shirt return karni hai. Bill nahi hai, par aapke system mein hoga na? |
| Out of stock | time | briefing | The customer's size is out of stock. New stock arrives in 2 days. When you are ready, say 'shuru karo'. |
| Out of stock | time | actions 2.suggestedLine | New stock will arrive in 2 days. |
| Card payment fails | time, policy | actions 4.suggestedLine | If money was deducted, the bank will return it in 5 to 7 days. |
| Card payment fails | price | personas 2.opening | Bhai, do baar card lagaya, dono baar fail. Mere paise toh nahi kat gaye? |
| Card payment fails | time | personas 3.opening | Main Bhatia. Pandrah minute se line mein hoon, ab card nahi chal raha. Yeh kya tamasha hai? |
| Exchange | policy | briefing | The customer wants to exchange shoes they got as a gift. Size 9 is in stock. When you are ready, say 'shuru karo'. |
| Exchange | price | actions 1.suggestedLine | Please show me the bill and the tags, and I will check them. |
| Exchange | time, policy | actions 3.suggestedLine | The exchange at the counter takes only 5 minutes. |
| Exchange | price, policy | banned 1.suggestedLine | Of course we can exchange it. We just need the bill and tags. |
| Exchange | policy | personas 1.opening | Hi, I got these shoes as a gift, but they're too small. Can I exchange them for size 9? |
| Exchange | time, policy | personas 3.opening | Main Dhillon. Yeh joote exchange karne hain. Pichhli baar aadha ghanta laga tha, aaj time nahi hai. |
| Discount request | price | briefing | The customer is asking for a discount. Prices are fixed, but a member card gives 5% off next time. When you are ready, say 'shuru karo'. |
| Discount request | price | actions 1.suggestedLine | I am sorry, there is no discount on this right now. |
| Discount request | price | actions 3.suggestedLine | We can make you a free member card for 5% off from your next bill. |
| Discount request | price | personas 1.opening | Hi, I'm buying all of these. Could you give me a discount, please? |
| Discount request | price | personas 2.opening | Bhaiya, teen hazaar ka saamaan le rahi hoon. Kuch toh kam kar dijiye na. |
| Discount request | price | personas 3.opening | Main Ahuja. Teen hazaar ka maal le raha hoon. Dus percent discount do, warna main chala. |

## Salon & spa (6 situations)

### Situations

| # | Title | Scripted | Facts | Briefing |
|---|---|---|---|---|
| 1 | Late arrival lost slot | yes | The customer had a 4 pm haircut booked and arrived 25 minutes late.<br>Their stylist Ritu is now with another customer. Ritu is free at 5:30 pm.<br>Stylist Anjali will be free in 15 minutes. | The customer came 25 minutes late and lost their slot. Anjali is free in 15 minutes. When you are ready, say 'shuru karo'. |
| 2 | Unhappy with haircut | no | The customer has just had a haircut and feels it is too short.<br>Senior stylist Reena is free now and can fix the cut.<br>The owner allows a free correction. | The customer is unhappy with their haircut. Senior stylist Reena is free now. When you are ready, say 'shuru karo'. |
| 3 | Price higher than quoted | no | On the phone, the hair spa was quoted at 1200 rupees.<br>The bill is 1500 rupees, because long hair costs 300 rupees extra.<br>This was not mentioned on the phone. The owner says to charge the quoted price. | The customer was quoted 1200 on the phone, but the bill is 1500. The owner says to charge 1200. When you are ready, say 'shuru karo'. |
| 4 | Double-booked appointment | no | The customer has an 11 am facial booked. Another customer is booked at the same time.<br>Therapist Kiran will be free at 12 noon.<br>The owner allows a 10 percent discount for the wait. | The customer's slot was double-booked. Kiran is free at 12, and you can give 10 percent off. When you are ready, say 'shuru karo'. |
| 5 | Allergic reaction worry | no | The customer wants a hair colour. Last time, a colour at another salon made their scalp itch.<br>The salon has an ammonia-free colour, with all ingredients on the pack.<br>Rule: a patch test is done before colour, with the result in 48 hours. | The customer is worried about an allergy to hair colour. A patch test and an ammonia-free colour are available. When you are ready, say 'shuru karo'. |
| 6 | Walk-in when fully booked | no | The customer has walked in for a manicure without a booking. All slots are full until this evening.<br>If someone cancels, the first person on the waiting list gets a call.<br>A slot is free tomorrow at 10 am. | The customer walked in without a booking, and today is full. A slot is free tomorrow at 10 am. When you are ready, say 'shuru karo'. |

### Personas

| Situation | Name | Difficulty | Language | Gender | Description |
|---|---|---|---|---|---|
| Late arrival lost slot | Ms. Pereira | easy | en | female | Teacher from Goa, English only |
| Late arrival lost slot | Mrs. Tiwari | medium | hi | female | Has a wedding to attend tomorrow |
| Late arrival lost slot | Kabir | hard | hinglish | male | Party tonight, in a big hurry |
| Unhappy with haircut | Ms. Lobo | easy | en | female | Designer from Bengaluru, English only |
| Unhappy with haircut | Mr. Bhatia | medium | hi | male | Has a big presentation at work tomorrow |
| Unhappy with haircut | Riya | hard | hinglish | female | College function tonight, very upset |
| Price higher than quoted | Ms. Mathew | easy | en | female | Banker from Chennai, English only |
| Price higher than quoted | Mrs. Arora | medium | hi | female | Careful with money, checks every rupee |
| Price higher than quoted | Simran | hard | hinglish | female | First visit, feels cheated |
| Double-booked appointment | Ms. Lewis | easy | en | female | Lawyer from Pune, English only |
| Double-booked appointment | Mrs. Khanna | medium | hi | female | Took leave from work to come |
| Double-booked appointment | Tanya | hard | hinglish | female | Bridesmaid with a function this evening |
| Allergic reaction worry | Ms. Iyer | easy | en | female | Architect from Mumbai, English only |
| Allergic reaction worry | Mrs. Dubey | medium | hi | female | Scared after the itching last time |
| Allergic reaction worry | Nikita | hard | hinglish | female | Wants colour today, does not want to wait for a test |
| Walk-in when fully booked | Grace | easy | en | female | Student from Shillong, English only |
| Walk-in when fully booked | Mrs. Pandey | medium | hi | female | Lives nearby, a regular |
| Walk-in when fully booked | Aditya | hard | hinglish | male | Has an interview tomorrow, insists on today |

### Lines to check (prices, times, policies, medical wording)

| Situation | Kind | Where | Text |
|---|---|---|---|
| Late arrival lost slot | price, time | briefing | The customer came 25 minutes late and lost their slot. Anjali is free in 15 minutes. When you are ready, say 'shuru karo'. |
| Late arrival lost slot | price, time | actions 2.suggestedLine | Anjali is free in 15 minutes and can do your haircut. |
| Late arrival lost slot | time | actions 3.suggestedLine | Or we can book you with Ritu at 5:30 pm. |
| Late arrival lost slot | time | personas 1.opening | Hi, I'm Ms. Pereira. I had a 4 o'clock haircut. Sorry, the traffic was terrible. Can I still get it done? |
| Late arrival lost slot | time | personas 1.script.opening | Hi, I'm Ms. Pereira. I had a 4 o'clock haircut. Sorry, the traffic was terrible. Can I still get it done? |
| Late arrival lost slot | time | personas 2.opening | Namaste, main Tiwari. Mera chaar baje ka appointment tha, thodi der ho gayi. Abhi ho jayega na? |
| Late arrival lost slot | time | personas 2.script.opening | Namaste, main Tiwari. Mera chaar baje ka appointment tha, thodi der ho gayi. Abhi ho jayega na? |
| Late arrival lost slot | time | personas 2.script.pushbacks 1 | Slot chala gaya? Kal mujhe shaadi mein jaana hai, aaj hi karwana hai. |
| Late arrival lost slot | time | personas 2.script.escalations 1 | Meri galti? Main sirf pacchees minute late hoon. Aise baat karte hain? |
| Late arrival lost slot | time | personas 3.opening | Main Kabir, chaar baje ka haircut tha. Traffic mein phas gaya tha. Jaldi kijiye, raat ko party hai. |
| Late arrival lost slot | time | personas 3.script.opening | Main Kabir, chaar baje ka haircut tha. Traffic mein phas gaya tha. Jaldi kijiye, raat ko party hai. |
| Late arrival lost slot | time | personas 3.script.pushbacks 1 | Slot chala gaya matlab? Sirf pacchees minute late hoon. Abhi karo. |
| Late arrival lost slot | time | personas 3.script.pushbacks 2 | Main ghanta bhar wait nahi kar sakta. Koi aur stylist nahi hai? |
| Late arrival lost slot | time | personas 3.script.interrupt | Ek minute, ek minute. |
| Unhappy with haircut | price | briefing | The customer is unhappy with their haircut. Senior stylist Reena is free now. When you are ready, say 'shuru karo'. |
| Unhappy with haircut | price | actions 3.suggestedLine | We will fix it for you free of charge. |
| Unhappy with haircut | price | actions 4.suggestedLine | Our senior stylist Reena is free now and will fix it herself. |
| Price higher than quoted | price | briefing | The customer was quoted 1200 on the phone, but the bill is 1500. The owner says to charge 1200. When you are ready, say 'shuru karo'. |
| Price higher than quoted | price | actions 1.suggestedLine | I am sorry you were not told the full price on the phone. |
| Price higher than quoted | price | actions 2.suggestedLine | Long hair costs 300 extra. We should have told you on the phone. |
| Price higher than quoted | price | actions 3.suggestedLine | Please pay only 1200, the price you were quoted. |
| Price higher than quoted | price | banned 1.suggestedLine | You are right. Let us correct the bill now. |
| Price higher than quoted | price | personas 1.opening | Hello, I'm Ms. Mathew. I was told 1200 for the hair spa, but this bill says 1500. Why? |
| Price higher than quoted | price | personas 2.opening | Namaste, main Arora. Phone par baarah sau bola tha, bill pandrah sau ka kaise bana? |
| Double-booked appointment | price | briefing | The customer's slot was double-booked. Kiran is free at 12, and you can give 10 percent off. When you are ready, say 'shuru karo'. |
| Double-booked appointment | price | actions 2.suggestedLine | Kiran is free at 12 noon, and your facial is confirmed for then. |
| Double-booked appointment | price | actions 3.suggestedLine | For the wait, we will give you 10 percent off. |
| Double-booked appointment | time | actions 4.suggestedLine | Or, if you prefer, you can pick any time tomorrow. |
| Double-booked appointment | time | personas 1.opening | Hi, I'm Ms. Lewis. I booked an 11 o'clock facial, but they say someone else has my slot? |
| Double-booked appointment | time, policy | personas 2.opening | Namaste, main Khanna. Gyarah baje ka facial tha, ab kehte hain kisi aur ki booking hai? |
| Double-booked appointment | time | personas 3.opening | Main Tanya. Maine teen din pehle book kiya tha! Shaam ko shaadi hai, aap mujhe wait karwa rahe ho? |
| Allergic reaction worry | price, policy, medical | briefing | The customer is worried about an allergy to hair colour. A patch test and an ammonia-free colour are available. When you are ready, say 'shuru karo'. |
| Allergic reaction worry | time, policy, medical | actions 1.suggestedLine | First we do a small patch test. In 48 hours we will know. |
| Allergic reaction worry | price, medical | actions 3.suggestedLine | We have an ammonia-free colour, which is gentler on hair. |
| Allergic reaction worry | medical | personas 1.opening | Hi, I'm Ms. Iyer. I'd like a hair colour, but last time my scalp itched badly. Is it safe? |
| Allergic reaction worry | medical | personas 2.opening | Namaste, main Dubey. Pichhli baar colour se sar mein bahut khujli hui thi. Yahan toh nahi hogi na? |
| Allergic reaction worry | medical | personas 3.opening | Main Nikita. Mujhe aaj hi colour chahiye, par pichhli baar khujli hui thi. Jaldi bataiye, kya karoge? |
| Walk-in when fully booked | price, time, policy | briefing | The customer walked in without a booking, and today is full. A slot is free tomorrow at 10 am. When you are ready, say 'shuru karo'. |
| Walk-in when fully booked | time | actions 3.suggestedLine | There is a slot tomorrow at 10 am. Shall I book it now? |
| Walk-in when fully booked | policy | personas 1.opening | Hi, I'm Grace. I don't have a booking, but could I get a quick manicure today? |
| Walk-in when fully booked | time | personas 2.opening | Namaste, main Pandey. Bas manicure karwana hai, aadha ghanta lagega. Abhi ho jayega? |
| Walk-in when fully booked | time | personas 3.opening | Main Aditya. Kal mera interview hai, aaj hi manicure aur beard trim chahiye. Kuch bhi karke time nikaalo. |

## Clinic & pharmacy (6 situations)

### Situations

| # | Title | Scripted | Facts | Briefing |
|---|---|---|---|---|
| 1 | Long wait for doctor | yes | The customer's appointment was at 11 am. It is now 12 noon.<br>The doctor will see them in about 30 minutes. Two people are ahead of them.<br>The waiting area has seats and drinking water. | The customer has waited an hour for the doctor. The doctor will see them in 30 minutes. When you are ready, say 'shuru karo'. |
| 2 | Medicine out of stock | no | The customer has come for a medicine on their prescription. It is out of stock.<br>The medicine will arrive by 10 am tomorrow.<br>Counter staff cannot choose a different medicine; the pharmacist or doctor decides that. | The customer's medicine is out of stock. It will arrive by 10 am tomorrow. When you are ready, say 'shuru karo'. |
| 3 | Prescription missing | no | The customer wants a medicine but has no prescription.<br>This medicine cannot be sold without a prescription. A photo of the prescription is accepted.<br>The clinic doctor is in until 6 pm today. | The customer wants a medicine without a prescription. The clinic doctor is in until 6 pm. When you are ready, say 'shuru karo'. |
| 4 | Bill or insurance question | no | The bill has a doctor's fee of 500 rupees and a lab test of 800 rupees.<br>The clinic has no cashless insurance; the customer can claim from the insurer with the receipt.<br>Only the doctor can explain why the test was needed. | The customer is upset about the bill and insurance. There is no cashless option; they can claim with the receipt. When you are ready, say 'shuru karo'. |
| 5 | Report not ready | no | The customer's lab report was due at 12 noon today.<br>The report will be ready by 5 pm and can also be sent on WhatsApp.<br>Only the doctor can explain what the report means. | The customer's report is not ready yet. It will be ready by 5 pm. When you are ready, say 'shuru karo'. |
| 6 | Urgent patient wants to skip queue | no | The customer says their father is very unwell and wants him seen first.<br>Four people are in the queue. The doctor or nurse decides who is seen first.<br>Reception staff do not judge anyone's condition themselves. | The customer wants their father seen before the queue. The doctor or nurse decides who goes first. When you are ready, say 'shuru karo'. |

### Personas

| Situation | Name | Difficulty | Language | Gender | Description |
|---|---|---|---|---|---|
| Long wait for doctor | Mr. Mathew | easy | en | male | Teacher from Bengaluru, English only |
| Long wait for doctor | Mrs. Kulkarni | medium | hi | female | Took leave from office to come |
| Long wait for doctor | Mr. Bhatia | hard | hinglish | male | Shopkeeper in a hurry, very angry |
| Medicine out of stock | Ms. Lobo | easy | en | female | Teacher from Goa, English only |
| Medicine out of stock | Mr. Tiwari | medium | hi | male | Elderly man who has tried three shops |
| Medicine out of stock | Mrs. Sethi | hard | hinglish | female | In a hurry, wants it today |
| Prescription missing | Mr. Pinto | easy | en | male | Salesman from Mumbai, English only |
| Prescription missing | Mrs. Pandey | medium | hi | female | Left the prescription at home |
| Prescription missing | Mr. Arora | hard | hinglish | male | Regular customer, stubborn |
| Bill or insurance question | Mrs. Iyer | easy | en | female | Bank manager from Chennai, English only |
| Bill or insurance question | Mr. Srivastava | medium | hi | male | Retired clerk who checks every line |
| Bill or insurance question | Mrs. Khanna | hard | hinglish | female | Angry about the bill, in a hurry |
| Report not ready | Mr. Menon | easy | en | male | Engineer from Pune, English only |
| Report not ready | Mrs. Dubey | medium | hi | female | Worried about the report |
| Report not ready | Mr. Sodhi | hard | hinglish | male | Second visit today, very angry |
| Urgent patient wants to skip queue | Ms. Rebello | easy | en | female | Daughter worried about her father, English only |
| Urgent patient wants to skip queue | Mr. Shukla | medium | hi | male | Son who is anxious about his father |
| Urgent patient wants to skip queue | Mr. Ahuja | hard | hinglish | male | Anxious and angry son |

### Lines to check (prices, times, policies, medical wording)

| Situation | Kind | Where | Text |
|---|---|---|---|
| Long wait for doctor | time, medical | briefing | The customer has waited an hour for the doctor. The doctor will see them in 30 minutes. When you are ready, say 'shuru karo'. |
| Long wait for doctor | time | actions 2.suggestedLine | There are two people ahead of you, so your turn is in about 30 minutes. |
| Long wait for doctor | medical | actions 4.suggestedLine | I will tell the doctor you are waiting. If you feel unwell, tell me at once. |
| Long wait for doctor | time | personas 2.opening | Namaste, main Kulkarni. Mera appointment gyarah baje ka tha, ab barah baj gaye. Kab bulayenge? |
| Long wait for doctor | time | personas 2.script.opening | Namaste, main Kulkarni. Mera appointment gyarah baje ka tha, ab barah baj gaye. Kab bulayenge? |
| Long wait for doctor | time | personas 2.script.pushbacks 1 | Ek ghanta ho gaya. Main office se chhutti lekar aayi hoon. Aur kitni der lagegi? |
| Long wait for doctor | time | personas 3.opening | Main Bhatia. Gyarah baje ka appointment tha, ek ghanta ho gaya. Dukaan band karke aaya hoon. |
| Long wait for doctor | time | personas 3.script.opening | Main Bhatia. Gyarah baje ka appointment tha, ek ghanta ho gaya. Dukaan band karke aaya hoon. |
| Long wait for doctor | medical | personas 3.script.pushbacks 1 | Sorry se kya hoga? Appointment ka matlab kya hai phir? Doctor kahan hain? |
| Long wait for doctor | time, medical | personas 3.script.pushbacks 3 | Doctor ko pata bhi hai ki main yahan ek ghante se baitha hoon? |
| Long wait for doctor | time | personas 3.script.interrupt | Ek minute, ek minute. |
| Medicine out of stock | time, medical | briefing | The customer's medicine is out of stock. It will arrive by 10 am tomorrow. When you are ready, say 'shuru karo'. |
| Medicine out of stock | medical | actions 1.suggestedLine | I am sorry, this medicine is out of stock right now. |
| Medicine out of stock | time | actions 2.suggestedLine | It will arrive by 10 am tomorrow. |
| Medicine out of stock | medical | actions 4.suggestedLine | For any other medicine, let me get our pharmacist to speak to you. |
| Medicine out of stock | medical | banned 1.suggestedLine | Only our pharmacist can advise you about another medicine. |
| Medicine out of stock | medical | personas 1.opening | Hi, I need the medicine on this prescription, but your colleague says it's not available. What do I do? |
| Medicine out of stock | medical | personas 2.opening | Namaste, parchi wali dawai chahiye. Aap keh rahe hain nahi hai? Teen dukaan ghoom chuka hoon. |
| Medicine out of stock | medical | personas 3.opening | Dawai nahi hai? Mujhe aaj hi chahiye. Koi bhi same wali de do, jaldi. |
| Prescription missing | time, medical | briefing | The customer wants a medicine without a prescription. The clinic doctor is in until 6 pm. When you are ready, say 'shuru karo'. |
| Prescription missing | medical | actions 1.suggestedLine | I am sorry, we cannot give this medicine without a prescription. |
| Prescription missing | policy, medical | actions 2.suggestedLine | This rule is for your safety; this medicine needs a prescription. |
| Prescription missing | medical | actions 3.suggestedLine | Do you have a photo of the prescription on your phone? That will do. |
| Prescription missing | time, medical | actions 4.suggestedLine | Our doctor is in until 6 pm and can see you for a new prescription. |
| Prescription missing | medical | banned 1.suggestedLine | We cannot give it without a prescription, but the doctor can see you today. |
| Prescription missing | medical | personas 1.opening | Hi, I left my prescription at home. I take this medicine regularly. Can you just give it to me? |
| Prescription missing | medical | personas 2.opening | Namaste, parchi ghar pe reh gayi. Yeh dawai hamesha yahin se leti hoon. De dijiye na. |
| Prescription missing | medical | personas 3.opening | Main Arora, roz ka customer hoon. Parchi ki kya zaroorat hai? Pichhli baar bhi yahin se li thi. |
| Bill or insurance question | price, policy | briefing | The customer is upset about the bill and insurance. There is no cashless option; they can claim with the receipt. When you are ready, say 'shuru karo'. |
| Bill or insurance question | price | actions 1.suggestedLine | I am sorry the bill has confused you. |
| Bill or insurance question | price, medical | actions 2.suggestedLine | Sir, 500 rupees is the doctor's fee and 800 rupees is the lab test. |
| Bill or insurance question | policy | actions 3.suggestedLine | Give this receipt to your insurance company to claim the money back. |
| Bill or insurance question | medical | actions 4.suggestedLine | The doctor will explain why the test was needed. |
| Bill or insurance question | price, policy | personas 1.opening | Hi, I was told my insurance covers this. Why do I have to pay 1,300 rupees? |
| Bill or insurance question | price, policy | personas 2.opening | Namaste, yeh bill terah sau ka kaise hua? Mera toh insurance hai. |
| Bill or insurance question | price, policy, medical | personas 3.opening | Yeh 800 ka test kisne bola? Insurance hai mera, main kuch pay nahi karungi. |
| Report not ready | time, medical | briefing | The customer's report is not ready yet. It will be ready by 5 pm. When you are ready, say 'shuru karo'. |
| Report not ready | medical | actions 1.suggestedLine | I am sorry, your report is not ready yet. |
| Report not ready | time, medical | actions 2.suggestedLine | Your report will be ready by 5 pm today. |
| Report not ready | medical | actions 3.suggestedLine | We will send the report to you on WhatsApp as soon as it is ready. |
| Report not ready | medical | actions 4.suggestedLine | Please show the report to your doctor; only they can explain it. |
| Report not ready | medical | banned 1.suggestedLine | Only the doctor can tell you what the report says. |
| Report not ready | medical | personas 1.opening | Hi, I was told my report would be ready at noon. I took time off work for this. |
| Report not ready | medical | personas 2.opening | Namaste, meri report aaj milni thi. Abhi tak nahi mili? Bataiye na, sab theek toh hai? |
| Report not ready | medical | personas 3.opening | Main Sodhi. Doosri baar aaya hoon report ke liye. Ab kya bahana hai? |
| Urgent patient wants to skip queue | medical | briefing | The customer wants their father seen before the queue. The doctor or nurse decides who goes first. When you are ready, say 'shuru karo'. |
| Urgent patient wants to skip queue | medical | actions 2.suggestedLine | I will tell the doctor about your father right now. |
| Urgent patient wants to skip queue | medical | actions 3.suggestedLine | The doctor or nurse decides who is seen first, not me. |
| Urgent patient wants to skip queue | medical | banned 1.suggestedLine | I will tell the doctor now; please stay right here. |
| Urgent patient wants to skip queue | medical | banned 2.suggestedLine | Only the doctor can say that; I will call them now. |
| Urgent patient wants to skip queue | medical | personas 1.opening | Excuse me, my father is really unwell. Can the doctor please see him first? |
| Urgent patient wants to skip queue | medical | personas 2.opening | Bhaiya, mere pitaji ki tabiyat bahut kharab hai. Unhe pehle dikha dijiye, please. |
| Urgent patient wants to skip queue | medical | personas 3.opening | Mere papa ki halat dekho! Line-wine nahi, abhi doctor ko dikhao. |

## Gym & fitness (6 situations)

### Situations

| # | Title | Scripted | Facts | Briefing |
|---|---|---|---|---|
| 1 | Membership cancellation or refund | yes | The customer joined 2 months ago on a 12-month plan for ₹12,000 and now wants to cancel.<br>Rule: the unused 10 months are refunded minus a ₹1,000 fee, so ₹9,000.<br>The customer fills in a cancellation form at the desk. The money reaches their bank in 7 working days. | The customer wants to cancel their membership and get a refund. ₹9,000 comes back after a form. When you are ready, say 'shuru karo'. |
| 2 | Equipment broken | no | Treadmill number 3 has been broken for a week.<br>The mechanic will come tomorrow at 11 am to fix it.<br>Treadmills 1 and 2 and all the cycles work. | The customer is upset about a broken treadmill. It will be fixed tomorrow at 11 am. When you are ready, say 'shuru karo'. |
| 3 | Crowded at peak time | no | It is 7 pm, the busiest time of the day. All squat racks are in use.<br>The desk books 30-minute rack slots. The next slot is at 7:30 pm.<br>The gym is almost empty from 2 pm to 5 pm and after 9 pm. | The customer is upset about the crowd. The next rack slot is at 7:30 pm. When you are ready, say 'shuru karo'. |
| 4 | Freeze membership request | no | The customer will be away for 3 months and wants to freeze the membership.<br>Rule: a membership can be frozen free once a year, for up to 2 months.<br>After a form at the desk, the membership end date moves forward by the same days. | The customer wants a 3-month freeze, but the limit is 2 months. When you are ready, say 'shuru karo'. |
| 5 | Trainer no-show | no | The customer had a 7 am personal training session with trainer Deepak, but Deepak did not come.<br>Deepak is ill today. Trainer Sunil is free right now.<br>A missed session is added back to the customer's package free of charge. | The customer's trainer did not come. Trainer Sunil is free now. When you are ready, say 'shuru karo'. |
| 6 | Pushy upsell complaint | no | The customer says a trainer keeps asking them to buy protein powder and a personal training package.<br>Rule: trainers must not pressure anyone to buy. Customers can say no.<br>The manager can speak to that trainer today. | The customer is upset that a trainer keeps pushing sales. The manager can speak to them today. When you are ready, say 'shuru karo'. |

### Personas

| Situation | Name | Difficulty | Language | Gender | Description |
|---|---|---|---|---|---|
| Membership cancellation or refund | Ms. Thomas | easy | en | female | Moving to Pune for a new job, English only |
| Membership cancellation or refund | Mrs. Pandey | medium | hi | female | Moving to live with her son in another city |
| Membership cancellation or refund | Mr. Sinha | hard | hinglish | male | Transferred for work, wants every rupee back |
| Equipment broken | Mr. Menon | easy | en | male | Bank officer from Chennai, English only |
| Equipment broken | Mrs. Chaudhary | medium | hi | female | Walks on the treadmill every morning |
| Equipment broken | Aman | hard | hinglish | male | Training for a marathon, very angry |
| Crowded at peak time | Ms. Pinto | easy | en | female | Comes after office, English only |
| Crowded at peak time | Mr. Mehta | medium | hi | male | Shop owner, free only in the evening |
| Crowded at peak time | Kavya | hard | hinglish | female | College student in a hurry, irritated |
| Freeze membership request | Mr. Kurian | easy | en | male | Sales manager who travels a lot, English only |
| Freeze membership request | Mrs. Bhatt | medium | hi | female | Busy preparing for her daughter's wedding |
| Freeze membership request | Sameer | hard | hinglish | male | Away on a three-month project, will not waste money |
| Trainer no-show | Ms. Kaur | easy | en | female | Visiting from Canada, English only |
| Trainer no-show | Mr. Dubey | medium | hi | male | Comes before office, short on time |
| Trainer no-show | Ritika | hard | hinglish | female | Paid extra for personal training, very upset |
| Pushy upsell complaint | Mr. Joseph | easy | en | male | Retired teacher, English only |
| Pushy upsell complaint | Mrs. Rawat | medium | hi | female | New member, finds it hard to say no |
| Pushy upsell complaint | Varun | hard | hinglish | male | Very angry, threatens to quit |

### Lines to check (prices, times, policies, medical wording)

| Situation | Kind | Where | Text |
|---|---|---|---|
| Membership cancellation or refund | price, policy | briefing | The customer wants to cancel their membership and get a refund. ₹9,000 comes back after a form. When you are ready, say 'shuru karo'. |
| Membership cancellation or refund | policy | actions 1.suggestedLine | I am sorry you have to stop your membership. |
| Membership cancellation or refund | price | actions 2.suggestedLine | You will get ₹9,000 back. Only a ₹1,000 fee is kept. |
| Membership cancellation or refund | policy | actions 3.suggestedLine | Please fill in this short cancellation form. |
| Membership cancellation or refund | policy | banned 1.suggestedLine | You are due a refund. Let me explain the steps now. |
| Membership cancellation or refund | policy | personas 1.opening | Hi, I'm Anita Thomas. I'm moving to Pune next week, so I'd like to cancel my membership, please. |
| Membership cancellation or refund | policy | personas 1.script.opening | Hi, I'm Anita Thomas. I'm moving to Pune next week, so I'd like to cancel my membership, please. |
| Membership cancellation or refund | policy | personas 1.script.escalations 1 | No refund? Hmm, that doesn't sound fair at all. |
| Membership cancellation or refund | price, policy | personas 2.opening | Namaste, main Pandey. Hum bete ke paas Delhi ja rahe hain. Membership band karke paise wapas mil jayenge? |
| Membership cancellation or refund | price, policy | personas 2.script.opening | Namaste, main Pandey. Hum bete ke paas Delhi ja rahe hain. Membership band karke paise wapas mil jayenge? |
| Membership cancellation or refund | price | personas 2.script.pushbacks 1 | Kitne paise wapas milenge? Humne poore saal ke baarah hazaar diye the. |
| Membership cancellation or refund | price, time | personas 2.script.pushbacks 2 | Achha, aur iske liye karna kya hoga? Paise kitne din mein aayenge? |
| Membership cancellation or refund | price, policy | personas 2.script.escalations 1 | Refund nahi milega? Aise kaise? Humne poore paise pehle diye the. |
| Membership cancellation or refund | price | personas 2.script.escalations 2 | Yeh theek nahi hai. Main sabko bataungi ki yahan paise doob jaate hain. |
| Membership cancellation or refund | price, policy | personas 3.opening | Main Sinha. Mera transfer doosre shehar ho gaya hai. Membership cancel karo, mujhe poore paise wapas chahiye. |
| Membership cancellation or refund | price, policy | personas 3.script.opening | Main Sinha. Mera transfer doosre shehar ho gaya hai. Membership cancel karo, mujhe poore paise wapas chahiye. |
| Membership cancellation or refund | price, time | personas 3.script.pushbacks 1 | Itna hi? Maine baarah hazaar diye the, sirf do mahine aaya hoon. Exact kitna milega? |
| Membership cancellation or refund | medical | personas 3.script.pushbacks 2 | Theek hai, par process kya hai? Main baar baar chakkar nahi lagaunga. |
| Membership cancellation or refund | price | personas 3.script.pushbacks 3 | Aur paise kab tak aayenge? Mujhe date chahiye, bahana nahi. |
| Membership cancellation or refund | policy | personas 3.script.escalations 1 | Refund nahi milega matlab? Yeh loot hai, main review likh dunga. |
| Membership cancellation or refund | time | personas 3.script.interrupt | Ek minute, ek minute. |
| Equipment broken | time | briefing | The customer is upset about a broken treadmill. It will be fixed tomorrow at 11 am. When you are ready, say 'shuru karo'. |
| Equipment broken | time | actions 2.suggestedLine | The mechanic will fix it tomorrow at 11 am. |
| Equipment broken | time | personas 2.opening | Namaste, main Chaudhary. Ek hafte se treadmill kharab hai. Main roz subah chalti hoon, ab kya karoon? |
| Equipment broken | price | personas 3.opening | Main Aman. Teen number treadmill abhi bhi band hai. Marathon ki training hai, main paise kis baat ke de raha hoon? |
| Crowded at peak time | time | briefing | The customer is upset about the crowd. The next rack slot is at 7:30 pm. When you are ready, say 'shuru karo'. |
| Crowded at peak time | time | actions 2.suggestedLine | Let me book the 7:30 pm rack slot for you. |
| Crowded at peak time | time | actions 3.suggestedLine | It is quiet from 2 to 5 in the afternoon and after 9 pm. |
| Crowded at peak time | price | personas 2.opening | Namaste, main Mehta. Shaam ko itni bheed hoti hai, ek machine nahi milti. Main paise kis baat ke doon? |
| Crowded at peak time | time | personas 3.opening | Main Kavya. Aadhe ghante se rack ka wait kar rahi hoon. Har shaam yahi haal hai. Kuch karo abhi. |
| Freeze membership request | time, policy | briefing | The customer wants a 3-month freeze, but the limit is 2 months. When you are ready, say 'shuru karo'. |
| Freeze membership request | policy | actions 1.suggestedLine | I am sorry, a three-month freeze is not possible. |
| Freeze membership request | price, time, policy | actions 2.suggestedLine | Your membership can be frozen free for up to 2 months. |
| Freeze membership request | policy | actions 3.suggestedLine | Please fill in this freeze form and it starts today. |
| Freeze membership request | time | actions 4.suggestedLine | Your end date will be extended by 2 months. |
| Freeze membership request | policy | personas 1.opening | Hi, I'm Kurian. I'm travelling for work for three months. Can you pause my membership until I'm back? |
| Freeze membership request | time, policy | personas 2.opening | Namaste, main Bhatt. Beti ki shaadi hai, teen mahine nahi aa paungi. Membership rok dijiye na. |
| Freeze membership request | price, time, policy | personas 3.opening | Main Sameer. Teen mahine bahar hoon. Membership freeze karo, ek rupaya bhi barbaad nahi hona chahiye. |
| Trainer no-show | price | briefing | The customer's trainer did not come. Trainer Sunil is free now. When you are ready, say 'shuru karo'. |
| Trainer no-show | price | actions 3.suggestedLine | We will add today's session back to your package for free. |
| Trainer no-show | time | personas 1.opening | Hi, I'm Simran Kaur. I booked a 7 am session with Deepak. It's twenty past seven and he hasn't come. |
| Trainer no-show | time | personas 2.opening | Namaste, main Dubey. Saat baje ka session tha, trainer aaye hi nahi. Mera aadha ghanta barbaad ho gaya. |
| Trainer no-show | price | personas 3.opening | Main Ritika. Trainer phir se nahi aaya. Personal training ke alag paise diye hain maine. Yeh kya mazaak hai? |
| Pushy upsell complaint | time | personas 3.opening | Main Varun. Aapka trainer har din protein aur package bechta hai. Main gym karne aata hoon, shopping nahi. |

## Custom (6 situations)

### Situations

| # | Title | Scripted | Facts | Briefing |
|---|---|---|---|---|
| 1 | Angry customer | yes | The customer was told their order would be ready today. It is not ready.<br>The order will be ready tomorrow at 11 am.<br>We can call the customer as soon as it is ready. | The customer is angry because their order is not ready today. It will be ready tomorrow at 11 am. When you are ready, say 'shuru karo'. |
| 2 | Refund request | no | The customer paid 1,500 rupees by UPI yesterday and wants the money back.<br>Refunds are given within 7 days with the bill. The customer has the bill.<br>A UPI refund reaches the account in 3 working days. | The customer wants their money back. The refund will reach their account in 3 working days. When you are ready, say 'shuru karo'. |
| 3 | Long wait | no | The customer has been waiting for 40 minutes.<br>Their turn will come in 10 minutes.<br>There is seating and drinking water. | The customer has been waiting for 40 minutes. Their turn will come in 10 minutes. When you are ready, say 'shuru karo'. |
| 4 | Wrong item given | no | The customer was given the wrong item.<br>The right item is in stock and can be ready in 15 minutes.<br>There is no charge for the exchange. | The customer was given the wrong item. The right one will be ready in 15 minutes. When you are ready, say 'shuru karo'. |
| 5 | Question about the price | no | The customer says the price was 400 rupees last time. It is now 450 rupees.<br>The price went up on 1 December. The new rate list is on the counter.<br>There is also a cheaper option for 350 rupees. | The customer is asking about the new price. It is 450 rupees since 1 December, and a 350 rupee option exists. When you are ready, say 'shuru karo'. |
| 6 | Complaint about staff behaviour | no | The customer says a staff member was rude to them yesterday.<br>Complaints are written in the register and go to the owner.<br>The owner calls the customer back by tomorrow evening. | The customer is upset about a staff member's behaviour. Write down the complaint; the owner will call by tomorrow evening. When you are ready, say 'shuru karo'. |

### Personas

| Situation | Name | Difficulty | Language | Gender | Description |
|---|---|---|---|---|---|
| Angry customer | Anita | easy | en | female | Busy professional, English only |
| Angry customer | Mr. Tiwari | medium | hi | male | Upset that a promise was broken |
| Angry customer | Mrs. Sethi | hard | hinglish | female | Took leave to come, very angry |
| Refund request | Meera | easy | en | female | School teacher, English only |
| Refund request | Mr. Pandey | medium | hi | male | Retired, careful with money |
| Refund request | Mrs. Khanna | hard | hinglish | female | Wants the money today, very insistent |
| Long wait | Mr. Iyer | easy | en | male | On a lunch break, English only |
| Long wait | Mrs. Singh | medium | hi | female | With her elderly mother |
| Long wait | Mr. Ahuja | hard | hinglish | male | Has a meeting soon, very impatient |
| Wrong item given | Mr. Thomas | easy | en | male | Visiting from Chennai, English only |
| Wrong item given | Mrs. Chaudhary | medium | hi | female | Bought it as a gift, worried |
| Wrong item given | Mr. Arora | hard | hinglish | male | Second trip today, very annoyed |
| Question about the price | Lakshmi | easy | en | female | Regular customer, English only |
| Question about the price | Mr. Dubey | medium | hi | male | Counts every rupee |
| Question about the price | Mrs. Bhatia | hard | hinglish | female | Thinks she is being cheated |
| Complaint about staff behaviour | Ms. D'Souza | easy | en | female | Regular customer, English only |
| Complaint about staff behaviour | Mr. Mehta | medium | hi | male | Elderly, feels insulted |
| Complaint about staff behaviour | Mrs. Grewal | hard | hinglish | female | Wants strict action, very angry |

### Lines to check (prices, times, policies, medical wording)

| Situation | Kind | Where | Text |
|---|---|---|---|
| Angry customer | time | briefing | The customer is angry because their order is not ready today. It will be ready tomorrow at 11 am. When you are ready, say 'shuru karo'. |
| Angry customer | time | actions 2.suggestedLine | Your order will be ready by 11 am tomorrow, for sure. |
| Angry customer | medical | personas 2.script.pushbacks 2 | Aur main phir se chakkar lagaun? Mujhe kaise pata chalega ki taiyaar ho gaya? |
| Angry customer | time | personas 3.script.interrupt | Ek minute, ek minute. |
| Refund request | policy | briefing | The customer wants their money back. The refund will reach their account in 3 working days. When you are ready, say 'shuru karo'. |
| Refund request | price | actions 2.suggestedLine | Could you show me the bill? I will check it right away. |
| Refund request | policy | actions 3.suggestedLine | The refund will reach your account in 3 working days. |
| Refund request | policy | banned 1.suggestedLine | Your refund will be done. I am starting it right now. |
| Refund request | price, policy | personas 1.opening | Hi, I'm Meera. I paid 1,500 rupees here yesterday, but I'd like a refund, please. |
| Refund request | price, time | personas 2.opening | Namaste, main Pandey. Kal yahan 1500 rupaye diye the. Mujhe mere paise wapas chahiye. |
| Refund request | price, time, policy | personas 3.opening | Main Khanna. Kal 1500 ka payment kiya tha, mujhe refund chahiye, aaj ke aaj. |
| Long wait | time | briefing | The customer has been waiting for 40 minutes. Their turn will come in 10 minutes. When you are ready, say 'shuru karo'. |
| Long wait | time | actions 2.suggestedLine | Your turn will come in just 10 minutes. |
| Long wait | time | personas 1.opening | Hi, I'm Mr. Iyer. I've been waiting for 40 minutes. I'm on my lunch break. How much longer? |
| Long wait | time | personas 2.opening | Namaste, main Singh. Hum 40 minute se baithe hain, saath mein meri maa bhi hain. Aur kitni der? |
| Long wait | time | personas 3.opening | Main Ahuja. 40 minute ho gaye, koi dekh hi nahi raha. Meri meeting hai, jaldi karo. |
| Wrong item given | time | briefing | The customer was given the wrong item. The right one will be ready in 15 minutes. When you are ready, say 'shuru karo'. |
| Wrong item given | price | actions 3.suggestedLine | We will give you the right item, at no extra charge. |
| Wrong item given | time | actions 4.suggestedLine | You will have the right item in 15 minutes. |
| Question about the price | price | briefing | The customer is asking about the new price. It is 450 rupees since 1 December, and a 350 rupee option exists. When you are ready, say 'shuru karo'. |
| Question about the price | price | actions 1.suggestedLine | I am sorry nobody told you about the price change. |
| Question about the price | price | actions 2.suggestedLine | Prices went up on 1 December, so it is now 450 rupees. |
| Question about the price | price | actions 3.suggestedLine | Here is the new rate list, on the counter. |
| Question about the price | price | actions 4.suggestedLine | If you like, there is also a cheaper option for 350 rupees. |
| Question about the price | price | banned 1.suggestedLine | Let me explain the price to you properly. |
| Question about the price | price | personas 1.opening | Hi, I'm Lakshmi. Last time this was 400 rupees, now it says 450. Why the change? |
| Question about the price | price | personas 2.opening | Namaste, main Dubey. Pichhli baar 400 rupaye diye the, aaj 450 kaise ho gaye? |
| Complaint about staff behaviour | time | briefing | The customer is upset about a staff member's behaviour. Write down the complaint; the owner will call by tomorrow evening. When you are ready, say 'shuru karo'. |
| Complaint about staff behaviour | time | actions 4.suggestedLine | The owner will call you by tomorrow evening. |
| Complaint about staff behaviour | time | personas 2.opening | Namaste, main Mehta. Kal aapke ek ladke ne mujhse bahut badtameezi se baat ki. Yeh theek nahi hai. |
| Complaint about staff behaviour | time | personas 3.opening | Main Grewal. Kal aapke staff ne mujhse bahut rudely baat ki. Mujhe owner se baat karni hai, abhi. |

