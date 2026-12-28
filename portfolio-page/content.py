"""All the words on the portfolio page. Edit here, then run build.py.

To add a client's name or testimonial to a case, set "client", "quote" and "quote_by".
The quote block only appears when "quote" is filled in.
"""


def bar(title):
    return f'<div class="win-bar"><i></i><i></i><i></i><span>{title}</span><em>Sample data</em></div>'


CASES = [
    {
        "client": "Agency owner",
        "before": "4 hours", "after": "18 min", "unit": "to send a proposal",
        "problem": "Proposals took four hours each. Clients went cold while they waited.",
        "built": "A proposal builder that reads the new brief, pulls from past proposals, pricing and wins, and writes the first draft.",
        "results": ["2 deals closed in week one", "No extra staff"],
        "tools": ["claude", "notion", "gmail"],
        "quote": "", "quote_by": "",
        "screen": bar("Proposal builder") + '''<div class="win-body prop">
<ul class="brief"><li><small>Client</small>NovaCo, SaaS startup</li><li><small>Need</small>Email automation and lead scoring</li><li><small>Timeline</small>3 weeks</li></ul>
<div class="paper"><h4>Proposal for NovaCo</h4><p class="ln">Hi Ravi, based on your current setup, two systems will pay back first.</p><p class="ln"><b>1. Inbox sorting.</b> Every lead gets read and routed before you open your email.</p><p class="ln"><b>2. Lead scoring.</b> Your team sees the warmest enquiries at the top of the list.</p><p class="ln"><b>Timeline.</b> Live in 3 weeks, with 30 days of support.</p></div>
<p class="done">Draft ready for review</p></div>''',
    },
    {
        "client": "Founder building on LinkedIn",
        "before": "4 hours", "after": "12 min", "unit": "to plan a week of content",
        "problem": "Posting three times a week, running out of ideas, and the posts felt far from what the audience cared about.",
        "built": "A Monday workflow that finds the questions people are asking on Reddit and turns each one into ready-to-write ideas.",
        "results": ["3x engagement", "Every idea starts from a real question"],
        "tools": ["reddit", "claude", "linkedin", "notion"],
        "quote": "", "quote_by": "",
        "screen": bar("Content calendar") + '''<div class="win-body">
<div class="ask"><small>r/freelance, 847 upvotes</small>How do you get your first 3 clients without a portfolio?</div>
<ul class="week"><li class="ln"><small>Mon</small><span>How I got my first 3 clients with no portfolio</span><em>LinkedIn</em></li><li class="ln"><small>Tue</small><span>The cold DM mistakes that cost me a year</span><em>YouTube</em></li><li class="ln"><small>Wed</small><span>7 reasons cold DMs get ignored, with fixes</span><em>X thread</em></li><li class="ln"><small>Thu</small><span>Landing clients before you have work to show</span><em>LinkedIn</em></li></ul>
<p class="done">Week planned in Notion</p></div>''',
    },
    {
        "client": "Sales team",
        "after": "+40%", "unit": "reply rate on follow-ups",
        "problem": "Second follow-ups were never sent. Leads went cold because nobody remembered.",
        "built": "A follow-up system that watches every thread, writes the next message on time, and tells the team in Slack.",
        "results": ["No leads falling through", "Runs without reminders"],
        "tools": ["gmail", "claude", "make", "slack"],
        "quote": "", "quote_by": "",
        "screen": bar("Follow-up tracker") + '''<div class="win-body"><ul class="track">
<li class="ln"><b>James M.</b><span class="dots"><i class="on"></i><i class="on"></i><i></i></span><em>Touch 2 sent</em></li>
<li class="ln"><b>Leila N.</b><span class="dots"><i class="on"></i><i class="on"></i><i class="on"></i></span><em class="hot">Replied</em></li>
<li class="ln"><b>Ravi S.</b><span class="dots"><i class="on"></i><i class="on"></i><i></i></span><em>Touch 2 sent</em></li>
<li class="ln"><b>Aisha O.</b><span class="dots"><i class="on"></i><i></i><i></i></span><em>Due tomorrow</em></li></ul>
<div class="ping ln"><span class="tool t-slack"></span><p><b>#sales</b>Leila replied to touch 3. Draft response is in your inbox.</p></div></div>''',
    },
    {
        "client": "Team with six meetings a week",
        "before": "30 min", "after": "0 min", "unit": "of note-taking per meeting",
        "problem": "Decisions were made out loud, then forgotten. The same things got argued again every sprint.",
        "built": "A meeting system that reads the transcript, pulls out decisions, owners and dates, then posts them to the right channel.",
        "results": ["Every decision captured", "Every task has an owner"],
        "tools": ["slack", "claude", "notion", "calendar"],
        "quote": "", "quote_by": "",
        "screen": bar("Meeting recap") + '''<div class="win-body"><div class="ask"><small>From the call, 47 minutes</small>"Let's move the launch to Nov 14, agreed? Sara, can you update the roadmap?"</div>
<div class="post"><h4><span class="tool t-slack"></span>#team-updates</h4><p class="ln"><em>Decided</em>Launch moves to Nov 14</p><p class="ln"><em>Decided</em>Feature X is out of version one</p><p class="ln"><em>Sara</em>Update the roadmap by Friday</p><p class="ln"><em>James</em>Send the revised quote by Monday</p><p class="ln"><em class="hot">Open</em>Legal review</p></div>
<p class="done">Posted 2 minutes after the call</p></div>''',
    },
]

SYSTEMS = [
    {"name": "Lead generation agent",
     "text": "Finds and contacts the right prospects every day, so your pipeline fills while you work.",
     "steps": ["Watches target accounts", "Checks fit against your ideal client", "Finds verified contact details", "Sends personal outreach"],
     "for": "agencies, consultants and B2B service providers"},
    {"name": "CRM intelligence layer",
     "text": "Three hours of admin around every sales call, done in ten minutes without you.",
     "steps": ["New lead arrives", "Pre-call brief is written", "Call ends, proposal is drafted", "Project is set up"],
     "for": "service business owners buried in post-call admin"},
    {"name": "Sales call analyser",
     "text": "Every discovery call scored and turned into a coaching report your team can use.",
     "steps": ["Call ends", "Rep and buyer signals are scored", "Missed objections are flagged", "Report lands in Slack"],
     "for": "founders with a sales team"},
    {"name": "Content intelligence engine",
     "text": "Your team opens Monday with the week already mapped, in your brand voice.",
     "steps": ["Pulls top posts in your niche", "Finds the hooks that worked", "Writes the brief"],
     "for": "personal brand businesses"},
    {"name": "Client delivery automation",
     "text": "From signed contract to case study, the whole client journey runs on a system.",
     "steps": ["Client signs, project is built", "Onboarding call becomes tasks", "Testimonial call becomes a case study"],
     "for": "service businesses with a delivery team"},
]


def wf(name, dept, tools, before, after, *steps):
    return dict(name=name, dept=dept, tools=tools, before=before, after=after,
                steps=list(zip(("Starts when", "What it does", "What you get"), steps)))


WORKFLOWS = [
    wf("Inbox sorter", "Operations", ["gmail", "claude", "make", "slack"], "90 min a day", "0 min",
       "An email arrives.", "Reads it and decides: lead, invoice, support, follow-up or low priority.",
       "A labelled inbox before you open it, and a Slack ping for anything urgent."),
    wf("Proposal builder", "Sales", ["claude", "notion", "gmail"], "4 hours", "18 min",
       "You paste a new client brief.", "Pulls from your past proposals, pricing, case studies and objections.",
       "A priced, formatted first draft written for that client."),
    wf("Pre-call brief", "Sales", ["gmail", "claude", "notion"], "20 min a call", "10 sec",
       "A call is 30 minutes away, or you ask for it.", "Reads the full email history with that person.",
       "Where things stand, what to say and what to avoid."),
    wf("Content calendar from Reddit", "Marketing", ["reddit", "claude", "notion", "linkedin", "youtube"], "4 hours a week", "12 min",
       "Monday morning.", "Pulls the top questions from the communities your buyers use.",
       "A full week of blog, LinkedIn, YouTube and short video ideas in Notion."),
    wf("Weekly pain point digest", "Marketing", ["reddit", "claude", "notion"], "6 hours a week", "0 min",
       "Every Monday at 6am.", "Scans five communities, groups complaints by theme and ranks them.",
       "A Notion report with real posts in your customers' own words."),
    wf("Customer persona builder", "Marketing", ["reddit", "claude", "notion"], "3 weeks", "4 hours",
       "You run it on demand or weekly.", "Reads thousands of posts for fears, goals, objections and exact phrases.",
       "A persona document you can write copy from, without paying for surveys."),
    wf("Podcast to content pack", "Marketing", ["claude", "linkedin", "x", "youtube", "notion"], "5 hours an episode", "1 upload",
       "You upload an episode or transcript.", "Rewrites it for each platform.",
       "A LinkedIn post, X thread, Instagram caption, newsletter snippet and blog intro."),
    wf("Product newsletter writer", "Marketing", ["claude", "gmail", "notion"], "3 hours", "25 min",
       "You paste the product, the audience and three benefits.", "Writes the subject line, hook, features and call to action.",
       "A finished newsletter ready for your email tool."),
    wf("Expert comment drafter", "Marketing", ["reddit", "claude", "notion"], "45 min each", "5 min",
       "A daily scan finds questions you can answer.", "Drafts a helpful reply in your tone, with no pitch.",
       "A review queue in Notion. Nothing posts until you approve it."),
    wf("Competitor content report", "Marketing", ["youtube", "linkedin", "claude", "notion"], "Done by hand", "Weekly report",
       "Every week.", "Tracks competitor videos, posts, newsletters and ads.",
       "What is growing, why it works and the gaps you can own."),
    wf("Meeting prep", "Operations", ["slack", "gmail", "claude", "notion", "calendar"], "10 min a meeting", "Sent for you",
       "30 minutes before a calendar event.", "Gathers the last 14 days of messages, emails and documents on the topic.",
       "An agenda with context, sent to everyone attending."),
    wf("Meeting recap", "Operations", ["slack", "claude", "notion", "calendar"], "30 min a meeting", "0 min",
       "A meeting ends.", "Pulls out decisions, tasks, owners, deadlines and open questions.",
       "A Slack post with everyone tagged, and a Notion record."),
]

FAQ = [
    ("Who owns the system once it is built?", "You do. We design it, build it, deploy it and hand it over."),
    ("What do you build with?", "Claude is our main model because it reasons well and works reliably with other tools. We connect it to what you already use, including Notion, Gmail, Slack, GoHighLevel, n8n and Make."),
    ("How is this different from buying an automation tool?", "A tool gives you templates. We build around how your business already works, then connect it to your existing tools."),
    ("What happens on the audit call?", "In 45 minutes we map your current workflows, find the three builds that would help you the fastest, and give you a clear plan. You keep the plan whether you work with us or not."),
]
