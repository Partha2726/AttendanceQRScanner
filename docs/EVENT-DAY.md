# Running an event

For admins and OCs. Print this, or keep it open on a laptop.

## A few days before (admin)

1. **Start clean.** If the last event is still there, open **Logs**, press **Export CSV** and keep the file. Then **Clear Progress / Reset Logs > Start a new event**.
2. **Import people.** **Participants > Import CSV**. The first row needs the headings Name, Registration Number and Email. Read the preview: rows it can't use are listed with the reason.
3. **Name the event.** On **Queue**, type its name and, if you like, the date and place. Both go in the email.
4. **Send the passes.** Press **Flush Queue**. Keep that tab open and the laptop plugged in and awake. It sends about 450 passes a day at roughly 15 a minute, so for a bigger event start early: 1,000 people take three days.
5. **Fix failures.** Press **See who and why**, correct the address and press **Retry**. Also look in the sending Gmail account for bounced mail, because an address that doesn't exist can still show as Sent.
6. **Add rounds**, such as Entry and Lunch, on **Rounds**.
7. **Add OCs** on **Team**, using the Google address they'll sign in with.

## The day before

- Sign in and check the dashboard opens. If Supabase paused the project, press **Restore** in Supabase; it can take several minutes.
- Every OC signs in on the phone they'll use, presses **Start scanning**, allows the camera and scans one pass.
- Test the internet at the actual door. Scanning needs it. Have a mobile hotspot ready.
- Print the participant list. It's your backup if the internet fails completely.

## On the day

**Admin**

1. On **Rounds**, press **Start round** for Entry. Nothing can be scanned until a round is active.
2. Keep **Queue** sending so walk-ins get their pass by email.
3. When it's time for Lunch, press **Start round** on Lunch. Every scanner switches within 10 seconds.
4. Watch the dashboard. It updates every 3 seconds.

**OCs**

1. Open the site, press **Start scanning**, and turn the volume up.
2. Hold the pass inside the square. It checks people in by itself.

| You see | It means | Do this |
|---|---|---|
| **Green, Checked in** | Saved | Compare the name with their ID and wave them in |
| **Red, Already checked in** | This pass was used in this round, at the time shown | Check their ID. If it isn't them, call an admin |
| **Red, Not a valid pass** | The code isn't on our list | Use **Manual Search** |
| **Red, No active round** | Nobody has started a round | Ask an admin to start one |
| **Red, Not saved, scan again** | No reply came back | Check the internet and scan again. It won't count twice |

- **The pass won't scan:** ask them to turn up their brightness, or use **Manual Search** with their registration number.
- **They never registered:** press the blue button with a person and a plus (**Spot Registration**). It registers them, checks them in and queues their pass.
- **The internet is down:** tick names on the printed list with the time. When it's back, mark them present with **Manual Search**.

## Afterwards (admin)

1. Press **Stop round**.
2. **Logs > Export CSV**. Open it and check it has the number of rows you expect. **This file is your only record once you start a new event.**
3. Remove OCs who no longer need access on **Team**.
4. The file holds students' personal details, so keep it somewhere private and delete it when you no longer need it.

## If something goes wrong

| Problem | What to do |
|---|---|
| Someone sees "We don't have this email on our list" | The page shows the address they used. Add it on **Team**, or ask them to sign in with the one they registered. |
| The queue paused by itself | Read the reason on the page. If Gmail says the limit is reached, wait until tomorrow. If it says the sign-in was refused, make a new App Password and update it in Vercel. |
| The laptop closed while sending | Open **Queue** and press **Start sending**. Nobody is skipped. In rare cases one person gets the same pass twice, which is harmless. |
| Someone changed their email | Edit it under **Participants**. If their pass was already sent, the old one stops working, so flush the queue again. |
| The camera shows black or won't start | Close other apps using it, allow the camera in the browser's settings, and reload. **Manual Search** always works. |
