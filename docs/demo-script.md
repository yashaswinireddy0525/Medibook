# MediBook HMS — recorded product demo script

The automated demo (`npm run demo:record`, specs in `e2e/demo/`) follows this script scene by scene, in order.
Each chapter opens with a 3-second title card (chapter name and role). Before each scene a caption bar shows the
scene number and its **narration** line; after the scene the screen holds for 1.5 s.

**Storyline.** Priya Sharma, a new patient, registers online and books a cardiologist. At the hospital she sees
Dr. Ananya Iyer (Cardiology), who records notes, orders an **ECG** and a **chest X-ray**, writes a **prescription**
and **refers her to nutrition**. The lab and radiology upload results, the nutritionist sees the whole record, the
pharmacy dispenses, Priya pays **one bill** at the counter, accounts sees the revenue split by department, and the
**audit log** shows every view, including one break-glass access.

**Rules for the recording**
- Demo database only (`medibook_hms_demo`), reset and seeded before every recording; the dev database is never used.
- Staff sign in with the seeded staff IDs (README) and the seeded password; captions never show a password, and the
  password field is masked. Sign-in codes are read from the demo API's development log.
- Scenes marked **(if built)** are recorded only if the screen exists; otherwise they are skipped and listed in
  `demo-output/README.md`.
- **Two-window** scenes show two browser windows side by side in the final video.

Priya's details: *Priya Sharma*, Female, born 1988-03-22, mobile +91 98860 41237, email `priya.sharma@medibook.local`.

---

## Chapter 01 — Hospital setup
**Role:** Admin — Anita Rao (`HMS-ADM-0001`)

| # | Scene | Narration (caption) | Steps |
|---|---|---|---|
| 1.1 | Staff sign-in | Staff sign in with a hospital-issued staff ID, a password and a one-time code sent by email — at every login. | Open `/login` (Staff tab) → type staff ID → type password → **Continue** → type the 6-digit code → **Verify**. |
| 1.2 | Admin home | The admin home shows the hospital at a glance: active staff, departments, logins and locked accounts. | Hold on the stat cards, *Hospital setup* and *Alerts* cards. |
| 1.3 | Staff & roles | There is no self sign-up for staff. The admin creates each staff ID, role and department, and an invite is emailed. | Sidebar **Staff & roles** → **Add staff** → *Nisha Verma*, `nisha.verma@medibook.local`, Receptionist, Front Office → **Create & send invite** → the new staff ID appears in the list. |
| 1.4 | Departments | Clinical departments hold the doctors and appear on the reception board and the patient portal. | Sidebar **Departments** → select *Cardiology* → hold on the details. |
| 1.5 | Doctors & schedules | Each doctor's fee, weekly sessions and leaves drive every bookable slot. | Sidebar **Doctors & schedules** → filter *Cardiology* → select *Dr. Ananya Iyer* → scroll to *Weekly schedule* and *Leaves*. |
| 1.6 | Prices & tax | One service catalogue prices every bill line — consultations, tests, scans and medicines — each owned by a department. | Sidebar **Prices & tax** → *Lab tests* tab, then *Scans* tab → scroll to *ECG (12-lead)* and *Chest X-ray (PA view)*. |
| 1.7 | Consent & data requests (if built) | Consent records and patient data requests under India's DPDP Act are managed here. | Open the consent / data-request screen and hold. |
| 1.8 | Sign out | Every staff session ends with a sign-out, and idles out after 15 minutes. | Sidebar **Log out**. |

## Chapter 02 — Priya joins MediBook
**Role:** Patient — Priya Sharma (new)

| # | Scene | Narration (caption) | Steps |
|---|---|---|---|
| 2.1 | Sign-up form | Priya is new. She registers online in under a minute — no visit to the hospital needed. | Open `/login` → **Patient** tab → *Get my Patient ID* → fill name, gender, date of birth, mobile, email → **Create account**. |
| 2.2 | Email code and Patient ID | A code sent to her email confirms the account, and she gets her hospital Patient ID straight away. | Type the 6-digit code → **Verify** → hold on *You're all set* with the Patient ID. |
| 2.3 | Patient home | Her home page: her Patient ID, specialities, and an assistant that books by chat. | **Go to my dashboard** → hold on the Patient ID card and the chat. |
| 2.4 | Chat assistant | She can simply ask the assistant for a cardiologist. | Type *I need a cardiologist* in the chat → send → hold on the doctor cards and slot chips. |
| 2.5 | Find a doctor | Or browse doctors by department, with their fee and free slots for the day. | Navbar **Find a doctor** → department *Cardiology* → hold on the doctor cards. |
| 2.6 | Family on her account | Family members can be added to her account and booked for, under one login. | **My appointments** → **Add a family member** → *Mohan Sharma*, Male, 1958-07-02, Father → **Add member**. |
| 2.7 | Download my data (if built) | Patients can download their data or ask for it to be deleted (DPDP). | Open the data-request screen and hold. |

## Chapter 03 — Front desk and the live board
**Role:** Receptionist — Kavya Menon (`HMS-REC-0001`)

| # | Scene | Narration (caption) | Steps |
|---|---|---|---|
| 3.1 | Sign-in | Kavya signs in at the front desk with her staff ID, password and emailed code. | Staff sign-in as `HMS-REC-0001`. |
| 3.2 | Live board | The live board shows every doctor. Status is calculated from schedules, leaves and the queue — never typed. | Hold on the stat cards and doctor cards (Available, In consultation, Running late, On leave). |
| 3.3 | Doctor's day grid | Filtering by department and picking a doctor shows the day's slots and the queue. | Department pill *Cardiology* → select *Dr. Ananya Iyer* (board date set to the booking day if it is not today) → hold on the day grid and the *Queue* card. |
| 3.4 | Live booking (two windows) | At home, Priya books Dr. Iyer online — the slot changes on Kavya's board within a second, with no refresh. | **Two windows:** left Priya's portal, right the reception board. Priya: **Find a doctor** → Cardiology → Dr. Iyer's first free slot (or her next free day) → **Continue to payment** → **Pay at hospital** → confirmation. The board shows the slot held, then booked. |
| 3.5 | Patient search | Kavya finds Priya by name, Patient ID or phone, with her appointments and family. | Board **Patients** → search *Priya Sharma* → select her → hold on *Appointments* and *Family*. |
| 3.6 | Arrival and token | Priya arrives. Kavya checks her in and she gets a queue token for Dr. Iyer. | If the booking is today: board → Dr. Iyer → Priya's slot → **Check in**. Otherwise: **New walk-in** → search *Priya* → Dr. Ananya Iyer → complaint → **Issue token** → **Done**. |
| 3.7 | Referrals to book | Doctors' referrals wait here until reception books them with the right department. | Hold on the *Referrals to book* card. |

## Chapter 04 — The cardiology consultation
**Role:** Doctor — Dr. Ananya Iyer, Cardiology (`HMS-DOC-0001`)

| # | Scene | Narration (caption) | Steps |
|---|---|---|---|
| 4.1 | Doctor dashboard | Dr. Iyer's dashboard: today's schedule, the patient now in consultation, and referrals sent to her. | Staff sign-in as `HMS-DOC-0001` → hold on the stat cards and *Today's schedule*. |
| 4.2 | Status change (two windows) | When she starts the consult, the reception board switches her to "In consultation" — live. | **Two windows:** left the doctor, right the reception board. Doctor: Priya's row → **Start consult**. The board card changes to *In consultation* with Priya's token. |
| 4.3 | Allergies | The record opens on the visit. She notes an allergy that every department will see. | **Update allergies** → *Penicillin (rash)* → **Save**. |
| 4.4 | Clinical notes | She records the complaint, findings, diagnosis and advice on the visit. | *Notes*: complaint, findings, diagnosis *Stable angina*, advice → **Save notes**. |
| 4.5 | ECG and chest X-ray | One order system: the ECG goes to the lab queue, the chest X-ray to radiology. | *Lab & radiology* tab → *ECG (12-lead)* → **Place order** → *Chest X-ray (PA view)* → **Place order**. |
| 4.6 | Prescription | The prescription is checked against the pharmacy formulary and sent to the pharmacy. | *Prescription* tab → *Atorvastatin 10 mg* 1 tablet 0-0-1 × 10 days; **+ Add medicine** → *Aspirin 75 mg* 1 tablet 1-0-0 × 10 days → **Save prescription**. |
| 4.7 | Nutrition referral | She refers Priya to a nutritionist, with the reason for the referral. | *Referral* tab → Department *Nutrition* → Doctor *Dr. Sneha Kulkarni* (the picker shows each doctor's live status) → reason → **Send referral**. |
| 4.8 | Complete the visit | Completing the visit puts the cardiology consultation on Priya's bill and locks the notes. | **Complete visit** → confirm → hold on *Charges on this visit* and *Read only*. |

## Chapter 05 — Lab and radiology
**Roles:** Lab technician — Ravi Kumar (`HMS-LAB-0001`); Radiology technician — Meera Pillai (`HMS-RAD-0001`)

| # | Scene | Narration (caption) | Steps |
|---|---|---|---|
| 5.1 | Lab queue | The lab sees its queue: patient, Patient ID, test, ordering doctor and urgency — never the doctor's notes. | Staff sign-in as `HMS-LAB-0001` → hold on Priya's ECG row. |
| 5.2 | Sample collected | Marking the sample collected moves the order to In progress. | Priya's row → **Sample collected**. |
| 5.3 | ECG result | The technician uploads the ECG findings, and the result goes onto Priya's timeline. | **Upload result** → findings *Sinus rhythm 78/min, no ST changes* → **Upload result** → row shows *Result ready*. |
| 5.4 | Radiology queue | Radiology works the same way, with its own queue of scans. | **Log out** → staff sign-in as `HMS-RAD-0001` → hold on Priya's chest X-ray row. |
| 5.5 | X-ray report | The scan is done and the report is attached. Dr. Iyer is alerted that results are ready. | **Scan done** → **Upload result** → findings *Clear lung fields, normal cardiac silhouette* → attach report image → **Upload result** → hold on *Results today*. |

## Chapter 06 — Nutrition referral and pharmacy
**Roles:** Doctor — Dr. Sneha Kulkarni, Nutrition (`HMS-DOC-0004`); Pharmacist — Suresh Babu (`HMS-PHA-0001`)

| # | Scene | Narration (caption) | Steps |
|---|---|---|---|
| 6.1 | Referrals to her | The nutritionist sees Priya under "Referrals to you", with Dr. Iyer's reason. | Staff sign-in as `HMS-DOC-0004` → hold on *Referrals to you*. |
| 6.2 | Shared timeline | One record for every department: the cardiologist's notes, the referral, and the ECG and X-ray results. | Priya's referral → **Timeline** → scroll through the entries. |
| 6.3 | Nutrition consult | Priya is sent in. The consult shows who referred her, and the diet plan is recorded on a new visit. | (Reception has issued the nutrition token off-camera.) Back to schedule → Priya → **Start consult** → *Referred by Dr. Ananya Iyer* → diagnosis and advice → **Save notes** → **Complete visit**. |
| 6.4 | Pharmacy queue | The pharmacy receives the prescription, and low-stock medicines are flagged. | **Log out** → staff sign-in as `HMS-PHA-0001` → hold on *Prescriptions to dispense* and *Stock alerts*. |
| 6.5 | Dispense | The pharmacist dispenses without seeing doctor notes, and the medicines are charged to the same bill. | Priya's row → **Dispense** → hold on the items → **Dispense in full**. |
| 6.6 | Stock goes down | Stock drops by exactly what was dispensed, and the movement is recorded with its cost. | Sidebar **Stock** → select *Atorvastatin 10 mg* → hold on the stock and *Recent movements*. |

## Chapter 07 — One bill and the accounts
**Roles:** Receptionist at the billing counter — Kavya Menon (`HMS-REC-0001`); Accounts — Farah Khan (`HMS-ACC-0001`)

| # | Scene | Narration (caption) | Steps |
|---|---|---|---|
| 7.1 | Billing counter | The billing counter shows today's collections and the bills still unpaid. | Staff sign-in as `HMS-REC-0001` → sidebar **Billing counter** → hold. |
| 7.2 | Priya's account | Searching for Priya opens her account: one bill per visit. | Search *Priya Sharma* → open her account → hold on *Bills*. |
| 7.3 | Bill lines | The cardiology bill holds the consultation, the ECG, the X-ray and the medicines, each tagged with its department. | Cardiology bill → **View** → hold on the lines → **Close**. |
| 7.4 | Payment | Priya pays every bill in one UPI payment, and a receipt is issued. Retries never charge twice. | Tick both bills → **UPI** → reference → **Record ₹… by UPI** → *Payment recorded*. |
| 7.5 | Close the day | At the end of the day the counter reconciles the cash drawer against what was recorded. | **Close the day** → hold on *Expected by method* (do not close). |
| 7.6 | Accounts dashboard | Accounts sees revenue by department: cardiology, laboratory, radiology, nutrition and pharmacy. | **Log out** → staff sign-in as `HMS-ACC-0001` → quick range **Today** → hold on *Revenue by department*. |
| 7.7 | Margin and channels | Pharmacy margin, appointments vs walk-ins, and collections by method and channel. | Scroll to *Pharmacy*, *Visits by department*, *Collections by method*. |
| 7.8 | Refund approval | Refunds raised at the counter wait for accounts to approve or reject. | *Refunds to approve* → **Approve** the waiting refund. |

## Chapter 08 — Security and the audit trail
**Roles:** Receptionist — Kavya Menon; Doctor — Dr. Karthik Rao, Orthopaedics (`HMS-DOC-0005`); Admin — Anita Rao (`HMS-ADM-0001`)

| # | Scene | Narration (caption) | Steps |
|---|---|---|---|
| 8.1 | Wrong code refused | A wrong sign-in code is refused. Five wrong tries lock the code for 15 minutes. | Staff sign-in as `HMS-REC-0001` with a wrong 6-digit code → hold on the error → enter the right code. |
| 8.2 | Reception can't open clinical notes | Reception can't open clinical records. The attempt is refused and logged. | Go to Priya's doctor-record URL → redirected back to the board. |
| 8.3 | Unrelated doctor refused | An orthopaedic surgeon who has never treated Priya is refused her record. | **Log out** → staff sign-in as `HMS-DOC-0005` → search *Priya* → **Open record** → *No access to this record*. |
| 8.4 | Break-glass | In an emergency he can break the glass with a reason: 60 minutes of read access, and the admin is alerted. | Type an emergency reason → **Break glass & open record** → the timeline opens. |
| 8.5 | Admin alert | The admin's home shows the break-glass alert straight away. | **Log out** → staff sign-in as `HMS-ADM-0001` → hold on *Alerts*. |
| 8.6 | Audit log | The audit log records the break-glass reason, every view made under it, and reception's refused attempt. | Sidebar **Audit log** → hold on the events → filter *Break-glass*, then *Access denied*. |
| 8.7 | Backups and integrations (if built) | The Super Admin runs backups and manages integrations from here. | Open the Super Admin backups / integrations screen and hold. |
| 8.8 | Closing | MediBook HMS — one visit record, every department, every view audited. | Closing title card. |
