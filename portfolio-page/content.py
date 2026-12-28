"""All the case study words on the portfolio page. Edit here, then run build.py.

FLAGSHIPS get a full-width architecture diagram. SYSTEMS get a card with a step flow.
Fill in "quote" and "quote_by" on any entry to show a client testimonial.
"""


def node(label, note="", kind="", icon=""):
    ic = f'<span class="tool t-{icon}"></span>' if icon else ""
    nt = f"<small>{note}</small>" if note else ""
    return f'<div class="node {kind}">{ic}<p><b>{label}</b>{nt}</p></div>'


DEPTS = [
    ("Research", ["Content researcher", "Content intel"]),
    ("Strategy", ["Content planner", "Idea catcher"]),
    ("Writing", ["Hook writer", "Scriptwriter", "Copywriter"]),
    ("Design", ["Carousel designer", "Graphic designer"]),
    ("Video", ["Video editor", "Motion designer"]),
    ("Distribution", ["Repurposer", "DM assistant", "Email strategist"]),
    ("Analytics", ["Performance tracker", "Weekly report"]),
]

CONTENT_OS = (
    '<div class="org"><div class="org-top">' + node("Creative director", "Human. Records and approves", "human")
    + '<i class="v"></i>' + node("Chief of Staff agent", "Plans the week and briefs every department", "agent", "claude")
    + '</div><div class="org-cols">'
    + "".join(f'<div><h4>{d}</h4><ul>{"".join(f"<li>{r}</li>" for r in rs)}</ul></div>' for d, rs in DEPTS)
    + '</div><div class="org-base"><b>Shared memory</b><span>Content Brain: voice, brand, audience, offers</span>'
      '<span>Ideas Inbox</span><span>Task Desk</span></div></div>')

CRM = (
    '<div class="lanes"><div class="lane"><p class="ev">When a lead enters the CRM</p><div class="flow">'
    + '<div class="stack">' + node("Intake form", "Answers and context") + node("Live web research", "Company and person") + "</div>"
    + node("Claude", "Reads both and writes the brief", "agent", "claude")
    + node("Pre-call brief", "Waiting in the pipeline", "out", "ghl") + "</div></div>"
    + '<div class="lane"><p class="ev">When a sales call ends</p><div class="flow">'
    + '<div class="stack">' + node("Call transcript", "Pulled automatically") + node("Intake form", "Cross-referenced") + "</div>"
    + node("Claude", "Matches needs to scope", "agent", "claude")
    + '<div class="stack">' + node("Proposal draft", "Ready to review", "out", "notion")
    + node("Project build", "Set up in your delivery tool", "out", "clickup") + "</div></div></div></div>")

CLIP = (
    '<div class="pipe"><div class="zone"><p class="ev">On the local machine</p><div class="stages">'
    + "".join(f'<div class="stage"><b>{t}</b><small>{d}</small></div>' for t, d in [
        ("1. Ingest", "A long episode from a link or file"),
        ("2. Transcribe", "Whisper, timed to every word"),
        ("4. Track", "Face tracking and active speaker detection"),
        ("5. Reframe", "Cropped to 9:16 on whoever is talking"),
        ("6. Render", "Captions, zooms, stat cards and name tags"),
    ])
    + '</div></div><div class="zone ai"><p class="ev">Claude, called once per video</p>'
    + node("3. Edit planner", "Reads the full transcript, picks the clips and plans every edit", "agent", "claude")
    + '</div><div class="zone outz"><p class="ev">For each clip</p><ul><li>Finished vertical reel</li><li>On-screen hook</li>'
      '<li>Post caption and hashtags</li><li>Cover image</li></ul></div></div>')

FLAGSHIPS = [
    {
        "name": "Content OS",
        "kind": "Multi-agent system", "status": "Runs our own content",
        "text": "A full content department run by AI employees. A Chief of Staff agent plans the week from what is working, then briefs seven departments that all read from the same memory.",
        "facts": [("16", "AI employees"), ("7", "departments"), ("1.2M", "views in one month")],
        "tools": ["claude"], "link": "https://content-os.aisavvyfounders.com/", "diagram": CONTENT_OS,
        "caption": "One human approves. Every agent shares one memory, so the voice stays the same from research to report.",
    },
    {
        "name": "CRM Intelligence Layer",
        "kind": "Event-driven automation", "status": "Client system",
        "text": "Sits on top of the CRM and does the work around every sales call. Research, briefing, proposal and project setup all happen without anyone opening a tab.",
        "facts": [("3 hrs", "of admin per call before"), ("10 min", "after")],
        "tools": ["ghl", "claude", "n8n", "notion", "clickup"], "link": "", "diagram": CRM,
        "caption": "Two events start the whole chain. The team reviews the output and never fills in the gaps by hand.",
    },
    {
        "name": "Clip It",
        "kind": "AI media pipeline", "status": "Live product",
        "text": "Turns one long podcast episode into a folder of finished vertical reels. Speech recognition, computer vision and rendering run locally, with a language model directing the edit.",
        "facts": [("9:16", "reels, captioned and branded"), ("1", "model call per video"), ("0", "videos uploaded to a cloud")],
        "tools": ["claude"], "link": "https://peaceful-daifuku-5a40ba.netlify.app/", "diagram": CLIP,
        "caption": "Heavy processing stays on the machine. The model is used once, where judgement matters.",
    },
]

SYSTEMS = [
    {"name": "Autonomous Lead Generation Agent", "kind": "Sales",
     "text": "Runs every day and builds pipeline without a sales team.",
     "steps": [("Scan", "Social signals from target accounts"), ("Qualify", "Scored against the ideal client profile"),
               ("Enrich", "Verified contact details found"), ("Reach out", "Personalised LinkedIn and email")],
     "tools": ["linkedin", "claude", "n8n", "ghl", "gmail"], "link": ""},
    {"name": "Sales Call Analyser", "kind": "Sales",
     "text": "Scores every discovery call and coaches the rep before the follow-up is written.",
     "steps": [("Capture", "Transcript pulled when the call ends"), ("Score", "Rep performance and buying motivation"),
               ("Detect", "Objections that went unaddressed"), ("Coach", "Report delivered to Slack")],
     "tools": ["claude", "slack"], "link": ""},
    {"name": "Client Delivery Automation", "kind": "Operations",
     "text": "Runs the client lifecycle from signature to case study.",
     "steps": [("Sign", "Intake form triggers the project build"), ("Onboard", "Call transcript becomes assigned tasks"),
               ("Deliver", "Work tracked in the delivery tool"), ("Prove", "Testimonial call becomes a case study and posts")],
     "tools": ["claude", "asana", "clickup", "notion", "stripe"], "link": ""},
    {"name": "Carousel Studio", "kind": "Live product",
     "text": "A design app that runs inside Claude and turns a topic into a finished, branded carousel.",
     "steps": [("Learn", "Voice picked up from past captions"), ("Write", "Slides drafted from one line"),
               ("Design", "17 templates with a saved brand kit"), ("Export", "PNG and animated MP4 for every slide")],
     "tools": ["claude"], "link": "https://aisavvy-carousel-studio.netlify.app/"},
]

STACK = [
    ("Reasoning", "Claude, with other models where they fit better"),
    ("Orchestration", "n8n, Make and custom agents"),
    ("CRM and sales", "GoHighLevel, LinkedIn, Gmail"),
    ("Knowledge", "Notion and shared brand memory"),
    ("Delivery", "Asana, ClickUp, Slack, Google Calendar"),
    ("Media", "Whisper, face tracking, automated rendering"),
]

PROCESS = [
    ("Audit", "A 45-minute call to map how work moves today and find the three builds with the most impact."),
    ("Architect", "Triggers, data, agents and approval points, designed around the tools you already use."),
    ("Build and deploy", "Built for your business, connected to your stack and put live."),
    ("Hand over", "You own the system fully."),
]
