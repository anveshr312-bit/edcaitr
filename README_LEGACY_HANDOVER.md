# EDC AITR — Legacy Handover & Zero-Code Content Management Guide

Welcome to the **EDC AITR Official Website**. This platform was engineered so that any future student lead, director, advisor, or media team member can update the website content, replace photos, and manage speakers/investors **without writing or editing any code**.

---

## 1. Visual Admin CMS (Easiest & Recommended)

You can manage the website through a visual, friendly dashboard:

1. Go to: **`/workspace/content`** (or log into `/workspace` and click **"Site Content & Guests CMS →"**).
2. **Keynote Speakers**:
   - Click **"Edit"** on any speaker to change their name, company, designation, or badge edition.
   - Click **"Browse"** to pick a new photo from your computer or phone — it uploads and links automatically.
   - Click **"+ Add New Speaker"** or **"Delete"** as needed.
3. **Angel Investors & VCs**:
   - Manage the 3D coverflow showcase of investors.
   - Update firm names, investor titles, or upload high-res photos.
4. **E-Summit Settings**:
   - Change the Conclave title (e.g. *E-Summit*), tagline, top badge (*The Most Awaited Event*), venue, dates/schedule status (*Dates to be Announced*), and description paragraph.
5. **Save Changes**:
   - Click **"Save & Publish Live"** in the top right. Changes are immediately visible across the website without restarting the server.

---

## 2. Direct File Editing via GitHub / Notepad (Zero-Dependency Fallback)

If the server or workspace is not running and you want to make changes directly on GitHub:

1. Open the file:
   ```
   frontend/src/data/siteContent.json
   ```
2. This is a clean, simple JSON file containing:
   - `"summit"`: Information for the annual E-Summit.
   - `"speakers"`: List of keynote speakers (name, designation, organization, photo path).
   - `"investors"`: List of angel investors & venture capitalists.
3. Simply edit the text in GitHub's web editor and commit. The website will automatically update!

---

## 3. Photo & Image Folders

- **Speaker / Investor Headshots**: `frontend/public/Past Speakers/`
- **General Event Photos & Galas**: `frontend/public/Images/events/`
- **Direct Web Uploads**: `frontend/public/uploads/`

---

*Engineered with longevity and simplicity for the Entrepreneurship Development Cell, Acropolis Institute of Technology & Research (AITR), Indore.*
