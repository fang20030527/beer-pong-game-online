# Nairaland Forum Post Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish one transparent English feedback-request topic about `https://www.playbeerpong.com/` in Nairaland's Gaming section.

**Architecture:** The work has two bounded stages: prepare and validate the exact public copy, then use Nairaland's new-topic form to publish it. The form may be filled before confirmation, but the submit action must wait for the user's action-time approval.

**Tech Stack:** Nairaland web interface, browser control, plain-text English copy

## Global Constraints

- Publish in Nairaland's Gaming section at `https://www.nairaland.com/newtopic?board=10`.
- State that the author built the surrounding website and guide, not the embedded game itself.
- Include exactly one external link: `https://www.playbeerpong.com/`.
- Avoid exaggerated claims, keyword repetition, and commercial calls to action.
- Show the final title and body to the user before submitting the topic.

---

### Task 1: Finalize the Public Post

**Files:**
- Read: `index.html`
- Read: `about.html`
- Read: `docs/superpowers/specs/2026-07-24-nairaland-forum-post-design.md`

**Interfaces:**
- Consumes: Verified facts and positioning from the website and approved design.
- Produces: The exact title and body that will be entered into Nairaland.

- [ ] **Step 1: Use the approved title**

```text
I Built A Free Beer Pong Browser Game Site – Feedback Welcome
```

- [ ] **Step 2: Use the approved body**

```text
Hi everyone,

I recently built a small website around a browser-based Beer Pong game and would appreciate some honest feedback from other gamers.

The goal was to make the game quick to open and easy to understand. It is free to play, works directly in the browser with no download or signup, supports desktop and mobile, includes a fullscreen option, and has a short guide covering controls and aiming tips.

You can try it here:
https://www.playbeerpong.com/

If you have a moment, I would especially like to know:

- Does the game load properly for you?
- How does the page feel on mobile?
- Are the instructions clear?
- Is there anything that would make the overall experience better?

I built the surrounding website and guide; the playable game itself is provided through Miniplay's official embedded player.

Thanks for taking a look. Honest feedback is welcome.
```

- [ ] **Step 3: Validate the copy**

Confirm that the body contains exactly one instance of `https://www.playbeerpong.com/`, does not claim ownership of the embedded game, and asks for specific feedback.

Expected: all three checks pass.

### Task 2: Fill and Submit the Nairaland Topic

**Files:**
- No local files created or modified.

**Interfaces:**
- Consumes: The exact title and body from Task 1 and an authenticated Nairaland session.
- Produces: A publicly accessible Nairaland topic URL, or a clear login blocker before any submission occurs.

- [ ] **Step 1: Check the Nairaland session**

Open `https://www.nairaland.com/newtopic?board=10`.

Expected: the new-topic form is visible. If Nairaland shows a login page, stop and ask the user to log in; do not request or handle their password.

- [ ] **Step 2: Fill the topic form**

Enter the exact Task 1 title and body into the corresponding fields.

Expected: both fields display the complete text and no submit action has occurred.

- [ ] **Step 3: Request action-time confirmation**

Show the user the exact title and body and state that clicking the submit control will publish them publicly under the signed-in Nairaland account.

Expected: the user explicitly confirms publication.

- [ ] **Step 4: Submit and verify**

Click the new-topic submit control once.

Expected: Nairaland navigates to a new public topic page in the Gaming section, where the title, body, and one external link are visible.

- [ ] **Step 5: Report the result**

Return the public topic URL to the user. If Nairaland rejects or moderates the submission, report the visible message without retrying duplicate posts.
