# Supplies: toilet roll inside bathrooms, kitchen supplies, Pay tour copy — design (short)

**Why:** toilet roll tiles cluttered the Bathrooms row and looked like chores; houses also run out of washing-up liquid and dishwasher tablets; the tour didn't say you can only pay someone for a chore that's been given to you (the user's mum thought Pay was broken).

**Decided with the user:**
- Toilet roll lives inside each bathroom's page. Its rota stays per bathroom: only that bathroom's users, their own tally (unchanged logic).
- Washing-up liquid and dishwasher tablets: a separate "Kitchen supplies" section under Kitchen on Home, each with its own house-wide rota (same We're out → whose turn → I bought it flow as toilet roll). Not chores.

**My calls:**
- The bathroom tile on Home shows toilet roll status when it's out ("Out of toilet roll" / "Buy toilet roll" as your turn).
- Dishwasher tablets only show when the house has an active dishwasher chore.
- A house with no bathrooms set up keeps a single house-wide toilet roll tile (there's no bathroom page to put it in).
- Tour Pay copy: "When a chore's given to you, you can pay a housemate to do it instead. Set a price here, they do it, you pay them, and the points are yours. You can also earn money doing theirs."
- Firestore rules allow the two new names (group must be null for them).

**Approach:** extend the existing supplies module (lib/supplies) rather than a new system — same doc shape, same rules, same screen.
