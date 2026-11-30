"""About, Privacy, Refund and Terms: one copy of the text, served to the web and mobile apps.

Edit here and redeploy the API; neither app needs a new release. Bump UPDATED when the meaning changes.
"""

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/v1/legal")

UPDATED = "30 November 2026"
SUPPORT = "Help & support (in the app's Me tab, or the Support page on the website)"

PAGES: dict[str, dict] = {
    "about": {
        "title": "About Rakkoon",
        "intro": "Rakkoon helps you speak English with confidence: out loud, every day, with instant feedback.",
        "sections": [
            ("What we do", [
                "Most English courses teach you to read and write. Rakkoon is about speaking. You talk with an AI partner in "
                "real situations, like a job interview or ordering at a café, and get a score, your mistakes and more natural "
                "ways to say things.",
                "You can prepare for interviews from your own resume, fix your recent mistakes with the Mistake Coach, speak "
                "for a minute in JAM, and play quick daily games: Daily Word, Word Chain and Tongue Twisters.",
            ]),
            ("Made for learners in India", [
                "Explanations come in simple English or Hinglish, whichever you prefer. Payments are in rupees by UPI or card, "
                "with no auto-renewal.",
            ]),
            ("Your privacy comes first", [
                "Your voice recordings are scored and then deleted. They are never stored. You can delete your account and "
                "all your practice data at any time from the app.",
            ]),
            ("Talk to us", [f"Questions, ideas or problems? Write to us through {SUPPORT}. A real person reads every message."]),
        ],
    },
    "privacy": {
        "title": "Privacy Policy",
        "intro": "This policy explains what Rakkoon collects, why, who helps us process it, and the choices you have. "
                 "It applies to the Rakkoon website and mobile apps.",
        "sections": [
            ("What we collect", [
                "Account details: your name, email address, mobile number and birth year. If you sign in with Google, we also "
                "receive your Google profile photo.",
                "Practice data: the activities you do, your scores, XP and streak, the mistakes found in your answers, your "
                "level and your language preference.",
                "Support messages: what you write to our support team and our replies.",
                "Payments: which plan you bought, the amount, the date and the payment reference. Card, UPI and bank details "
                "go directly to our payment provider, Razorpay. We never see or store them.",
            ]),
            ("Your voice recordings", [
                "When you speak, the recording is sent to our speech service to turn it into text and score it. The recording "
                "is deleted as soon as it has been scored. We never store your recordings, and we keep only the resulting text, "
                "score and feedback.",
            ]),
            ("Why we use it", [
                "To run your account, score your speaking and give feedback, track your progress, provide the plan you paid "
                "for, answer support requests, keep the service safe from abuse, and meet legal and tax obligations.",
                "We do not sell your personal data, and we do not use it for advertising.",
            ]),
            ("Who helps us", [
                "We use trusted service providers who process data only to run Rakkoon: Supabase (sign-in and database), "
                "OpenAI (speech-to-text and language feedback), Plivo and Microsoft Azure (spoken replies), Razorpay "
                "(payments), Google (sign-in with Google) and Vercel (hosting). Some of them may process data outside India.",
            ]),
            ("Children", [
                "Learners must be at least 6 years old. Learners under 18 can use Rakkoon only with the consent of a parent or "
                "guardian, which we ask for when the account is set up. We process children's data only to provide the "
                "learning service, in line with India's Digital Personal Data Protection Act, 2023.",
            ]),
            ("How long we keep it", [
                "We keep your account and practice data while your account exists. Payment records are kept for as long as tax "
                "law requires, even after an account is deleted. Support conversations are kept with your account.",
            ]),
            ("Your choices and rights", [
                "You can see and update your details in the app, change your language preference, and delete your account "
                "from the Me screen. Deleting your account permanently removes your profile, scores, mistakes and support "
                "messages, and your sign-in.",
                f"You can ask us for a copy of your data, to correct it, or to raise a privacy concern through {SUPPORT}.",
            ]),
            ("Security", [
                "Data is sent over encrypted connections (HTTPS), and access to our systems is restricted. No system is "
                "perfectly secure, and we will tell you if a breach affects your data, as the law requires.",
            ]),
            ("Changes", [
                "We may update this policy. The date at the top shows the latest version. For important changes we will let "
                "you know in the app.",
            ]),
        ],
    },
    "refunds": {
        "title": "Refund Policy",
        "intro": "Rakkoon plans are one-time payments by UPI or card. They never renew automatically, so you are never "
                 "charged again without choosing to buy.",
        "sections": [
            ("7-day refund", [
                "You can get a full refund within 7 days of payment if you have used no more than one of the plan's paid "
                "interviews.",
                "A plan you bought that has not started yet (because it is waiting for your current plan to end) can be "
                "refunded in full until it starts.",
            ]),
            ("Always refunded", [
                "Failed payments where money left your account but no plan was given, duplicate payments, and wrong charges "
                "are always refunded in full, whenever you tell us.",
            ]),
            ("Not refundable", [
                "Payments older than 7 days, plans where more than one paid interview has been used, and plans removed because "
                "the account broke our Terms & Conditions.",
            ]),
            ("How to ask", [
                f"Write to us through {SUPPORT} and choose the topic \"Payments & plans\". Include the plan name and the date "
                "of payment. We reply within 2 business days.",
                "Approved refunds go back to the original payment method through Razorpay. Banks usually take 5–7 business "
                "days to show the money. When a refund is approved, the plan ends and your account returns to the Free plan.",
            ]),
        ],
    },
    "terms": {
        "title": "Terms & Conditions",
        "intro": "These terms are the agreement between you and Rakkoon when you use the Rakkoon website or apps. "
                 "By creating an account you accept them.",
        "sections": [
            ("Who can use Rakkoon", [
                "You must be at least 6 years old. If you are under 18, a parent or guardian must agree to these terms for you "
                "and supervise your use.",
                "Give true details when you sign up, keep your sign-in safe, and use one account per person. Each mobile number "
                "can be used for one account.",
            ]),
            ("Plans and payments", [
                "Rakkoon has a free plan and paid plans. Each plan's price, length, speaking minutes per day and number of "
                "interviews are shown before you pay. Payments are one-time, in Indian rupees, and handled by Razorpay. Plans "
                "do not renew automatically.",
                "If you buy a plan while another is active, a pricier plan starts at once and replaces the current one; a "
                "cheaper or equal plan starts when the current one ends. Refunds follow our Refund Policy.",
            ]),
            ("Fair use", [
                "Do not misuse Rakkoon: no abusive, hateful or sexual content, no attempts to break, overload or copy the "
                "service, no automated access, and no reselling of accounts. Daily speaking limits and request limits apply.",
                "We may block or delete accounts that break these rules, without a refund.",
            ]),
            ("AI feedback", [
                "Scores, corrections and conversations are produced by AI. They are meant to help you practise and can be "
                "wrong. They are not a certified language assessment, and interview practice does not guarantee a job.",
            ]),
            ("Your content and ours", [
                "You keep the rights to what you write and say. You let us process it to give you feedback and run the "
                "service, as described in our Privacy Policy.",
                "The Rakkoon name, mascot, design and content belong to Rakkoon. Do not copy them without permission.",
            ]),
            ("Availability and liability", [
                "We work to keep Rakkoon running but cannot promise it will always be available or error-free. We may change "
                "or pause features, for example for maintenance.",
                "To the extent the law allows, Rakkoon is not liable for indirect losses, and our total liability for any "
                "claim is limited to the amount you paid us in the 3 months before it.",
            ]),
            ("Ending your account", [
                "You can delete your account at any time from the Me screen. Unused paid time is not refunded, except as the "
                "Refund Policy says.",
            ]),
            ("Law and disputes", [
                "These terms are governed by the laws of India, and the courts of India have jurisdiction.",
                f"Please contact us first through {SUPPORT}; most problems are solved quickly that way.",
            ]),
            ("Changes", [
                "We may update these terms. The date at the top shows the latest version. If you keep using Rakkoon after an "
                "update, the new terms apply.",
            ]),
        ],
    },
}


@router.get("")
def index():
    return [{"slug": slug, "title": p["title"]} for slug, p in PAGES.items()]


@router.get("/{slug}")
def page(slug: str):
    p = PAGES.get(slug)
    if not p:
        raise HTTPException(404, "Page not found.")
    return {"slug": slug, "title": p["title"], "updated": UPDATED, "intro": p["intro"],
            "sections": [{"heading": h, "paragraphs": ps} for h, ps in p["sections"]]}
