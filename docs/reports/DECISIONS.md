# What I need from you

In the order that unblocks the most. [SETUP.md](../SETUP.md) has the exact clicks for each account.

## 1. Google sign-in on the test project

Nobody can sign in until this exists, so you can't try the site yet.

1. Create the Google Cloud client ([SETUP step 2](../SETUP.md#2-google-sign-in)). For now it needs one redirect address:
   `https://olzqbququvpboewivspd.supabase.co/auth/v1/callback`
2. Turn on Google in the `attendance-test` project and paste in the client ID and secret.
3. In the same project, under **Authentication > URL Configuration > Redirect URLs**, add both:
   - `http://localhost:3000/auth/callback`
   - `https://attendance-*-partha16.vercel.app/auth/callback`

Then open the preview, <https://attendance-jvh1v8i44-partha16.vercel.app>. Vercel asks you to log in to Vercel first, because previews are private. For a phone, log in to Vercel on the phone too.

**Then try a VIT address.** Some colleges block their accounts from signing in to outside apps. If VIT does, students must register with a personal Gmail, or you run with the student dashboard off. Better to know before you collect registrations.

## 2. Which addresses are permanent admins?

All three test emails are currently permanent admins, so none of them can try the OC or student screens. **I suggest keeping one.** Then add the second as an OC on the Team page and import the third as a participant. Change `INITIAL_ADMIN_EMAILS` in `.env.local` and in Vercel's Preview settings, then redeploy.

## 3. Do you approve the look?

You were going to approve it before I built the other screens. You were away, so I followed the approved `DESIGN.md` and carried on. Pictures are in [images](images/): [scanner](images/scanner.png), [dashboard](images/dashboard.png), [queue](images/queue.png), [student pass and email](images/student-and-email.png). Colours and type are set in one place, so changes are cheap.

## 4. Which Gmail account sends the passes?

**I suggest an account the club already uses.** Google is more likely to block a new one. You'll need to turn on 2-Step Verification and make an App Password ([SETUP step 3](../SETUP.md#3-the-gmail-account-that-sends-passes)). Put it in the settings yourself; please don't paste it into the chat. Then we send 20 real passes to people who've agreed.

## 5. Student dashboard on or off for the first event?

**I suggest off for the first event.** The emailed pass is all anyone needs, and it leaves fewer things to go wrong. It's one setting, so you can turn it on later.

## 6. Going live

When 1 to 4 work, say so and I can do most of this with you:

- create the tables in `attendance-live`
- add the live settings to Vercel
- merge `build` into `main`

Check the Supabase Billing page says **Free** before we start.

## 7. Tests only people can do

- Scan with one real Android phone and one real iPhone, including a dim or cracked screen.
- Turn on alerts on both. On the iPhone, add the site to the Home Screen first.
- Turn off Wi-Fi in the middle of a scan. It must say "Not saved".
- Run a mock event with about 20 people using only [EVENT-DAY.md](../EVENT-DAY.md), then compare the export with a paper list.

---

# Choices I made for you

Tell me if you want any of these changed.

| Choice | Why |
|---|---|
| Changing someone's email after their pass was sent **cancels the old pass** | It may have gone to a stranger |
| "Start a new event" keeps the team but deletes participants, rounds, questions, announcements and alert sign-ups | OCs are often the same people |
| The event needs a name before passes can be sent | The email says what the pass is for |
| Green closes itself after 2 seconds; red stays until tapped | Keeps the line moving, but nobody can miss a problem |
| An unknown Gmail error pauses the queue | Safer than marking hundreds of people as failed |
| An admin or OC who is also a participant only sees the staff side | They still have the pass in their email |
| Students can have 5 open questions and 5 devices with alerts | Stops one person flooding the desk |
| Added: announcements on the student page, Stop round, Resend pass, Remove participant | Small gaps you would hit during an event |
| Not added: offline scanning, several events at once | You ruled these out in the plan |
