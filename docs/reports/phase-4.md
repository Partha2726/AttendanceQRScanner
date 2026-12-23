# Phase 4: Email

**Status: built, but no real email has been sent. Waiting for a Gmail account.** ![Queue](images/queue.png)

## What's there
- The pass email, with the QR code inside the message. [See it here](images/student-and-email.png), on the right.
- Flush Queue, pause, resume and retry. Sending continues while you use other admin pages, as long as the tab stays open.
- 450 emails in any 24 hours. Walk-ins go first and can use up to 490. Gmail's own limit is about 500.
- If Gmail refuses the sign-in or says the limit is reached, everything pauses and nobody is marked as failed. A bad address only affects that person.

## Checks
| Check | Result |
|---|---|
| A real email built and delivered to a pretend mail server on this computer | Arrives with the right details, and the pass inside it scans |
| Bad address, wrong password, daily limit, lost connection | Each handled as above |
| Three batches started at the same moment | One runs, the others wait |
| Five passes sent from the Queue page while moving to another page (test mode) | All five marked sent |

## Still to check
How the email looks in the Gmail app, whether it lands in spam, and whether Google accepts this many from your account. Only the 20-email test can show that.

## Good to know
"Sent" means Gmail accepted it. If an address doesn't exist, Gmail may only say so later in its own inbox.
