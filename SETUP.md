# Setup guide: what you do while Claude writes the code

Work top to bottom. Each step says **what to send back**.
**Never paste passwords or secrets into the chat.** You'll type them straight into AWS or Vercel yourself; I only need names, hosts and URLs.

Architecture we're deploying:

```
Students' phones ──► Vercel (Next.js frontend, /web)
                          │  HTTPS
                          ▼
                    AWS App Runner (Node API, /api)  ──►  Gmail SMTP (your Gmail, App Password)
                          │
                          ▼
                    AWS RDS PostgreSQL (database)
```

---

## 0. Free disk space (blocking)
The production build needs about 1.5 GB free on C:.
1. Start → type `Disk Cleanup` → choose C: → **Clean up system files** → tick everything except *Downloads* → **OK**.
2. Empty the Recycle Bin.
3. Settings → System → Storage → *Temporary files* → remove.

**Send back:** "disk done" plus the free space shown.

---

## 1. GitHub repository (5 min)
1. Go to https://github.com/new
2. Repository name: `fet-ai-robotics-portal`. Select **Private**. Do **not** add a README, .gitignore or licence.
3. Click **Create repository**.

**Send back:** the repo URL. I'll push the code. The first push opens a browser window asking you to sign in to GitHub; approve it.

---

## 2. Vercel: frontend (10 min, after I push)
1. https://vercel.com → **Add New… → Project** → import `fet-ai-robotics-portal`.
2. **Root Directory:** click *Edit* → select `web` → Continue.
3. Framework preset: **Next.js** (auto-detected). Leave the build settings at their defaults.
4. Environment variables: none needed yet.
5. Click **Deploy**.

**Send back:** the production URL (e.g. `https://fet-ai-robotics-portal.vercel.app`).

---

## 3. AWS account safety (10 min, do this first in AWS)
1. Sign in at https://console.aws.amazon.com as the root user.
2. Region (top right): **Europe (London) eu-west-2**. Use this region for everything.
3. **Budget alert:** search "Budgets" → **Create budget** → *Use a template* → **Monthly cost budget** → amount `15` (USD) → your email → Create. This emails you before costs surprise you.
4. **MFA on root:** top-right account name → *Security credentials* → **Assign MFA device** → authenticator app.

**Send back:** "AWS safe".

---

## 4. AWS RDS: the database (15 min to click, about 10 min to provision)
1. Search **RDS** → **Create database**.
2. **Standard create**. Engine: **PostgreSQL**. Engine version: the newest **16.x or 17.x**.
3. Templates: **Free tier** (if not shown, choose *Sandbox* or *Dev/Test*).
4. Settings:
   - DB instance identifier: `fet-portal-db`
   - Master username: `fetadmin`
   - Credentials management: **Self managed**. Type a strong password (20+ characters, letters and numbers, **no** `@ / " '` characters). **Save it in your password manager.**
5. Instance configuration: **db.t4g.micro** (or db.t3.micro).
6. Storage: gp3, **20 GB**. *Untick* "Enable storage autoscaling".
7. Connectivity:
   - Compute resource: *Don't connect to an EC2 compute resource*
   - **Public access: Yes** (App Runner reaches the database over the internet, protected by the password and SSL; we can tighten this later)
   - VPC security group: **Create new**, name `fet-db-sg`
8. **Additional configuration** (scroll down, expand):
   - **Initial database name: `fetportal`** (don't skip this)
   - Backup retention: 7 days
9. Click **Create database**. Wait until the status says **Available**.
10. Open `fet-portal-db` → **Connectivity & security** tab → click the security group `fet-db-sg` → **Inbound rules** → **Edit inbound rules** → the PostgreSQL rule: Source = **Anywhere-IPv4 (0.0.0.0/0)** → **Save rules**.

**Send back:** the **Endpoint** (looks like `fet-portal-db.xxxx.eu-west-2.rds.amazonaws.com`). Not the password.

---

## 5. Gmail: sending emails as you (5 min)
1. https://myaccount.google.com/security → make sure **2-Step Verification** is **On**.
2. https://myaccount.google.com/apppasswords → App name `FET Portal` → **Create**.
3. Copy the 16-character password into your password manager. You'll paste it into AWS in step 6, not into the chat.

Note: Gmail allows about 500 emails per day, which is plenty for a cohort. If the bloc grows past that, we can switch to Amazon SES.

**Send back:** "gmail done" and **which Gmail address** it's for.

---

## 6. AWS App Runner: the API (I'll tell you when; the backend code must be pushed first)
1. Search **App Runner** → **Create service**.
2. Source: **Source code repository** → **Add new** GitHub connection → install the AWS Connector app on `fet-ai-robotics-portal` only.
3. Repository `fet-ai-robotics-portal`, branch `main`, **Source directory `/api`**. Deployment trigger: **Automatic**.
4. Configure build: **Use a configuration file** (I include `apprunner.yaml`).
5. Service name `fet-portal-api`. CPU **0.25 vCPU**, memory **0.5 GB**.
6. **Environment variables** (Add each one; this is where your secrets go):

| Name | Value |
|---|---|
| `DATABASE_URL` | `postgresql://fetadmin:YOUR_DB_PASSWORD@YOUR_RDS_ENDPOINT:5432/fetportal?sslmode=require` |
| `JWT_SECRET` | any long random string (64+ characters) |
| `SMTP_USER` | your Gmail address |
| `SMTP_PASS` | the 16-character Gmail App Password (no spaces) |
| `MAIL_FROM_NAME` | `AI & Robotics Bloc` |
| `FRONTEND_URL` | your Vercel URL from step 2 |
| `ADMIN_EMAILS` | your email (comma-separate extra admins) |

7. Health check: HTTP, path `/health`.
8. **Create & deploy**. Wait for **Running**.

**Send back:** the App Runner **Default domain** (e.g. `https://xxxx.eu-west-2.awsapprunner.com`).

If App Runner says it isn't available for your account, tell me and we'll use **Lightsail Containers** instead (same idea, about $7/month).

---

## 7. Connect the frontend to the API (2 min)
Vercel → your project → **Settings → Environment Variables**:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | the App Runner URL from step 6 |
| `NEXT_PUBLIC_SITE_URL` | your Vercel URL |

Then **Deployments → ⋯ → Redeploy**.

---

## Assets and info I still need
1. **WhatsApp group invite link** (for the "Join the group" button)
2. **Official FET or bloc logo** (SVG or PNG), if one exists
3. **Admin emails:** who besides you can access the admin console
4. **Real FET social links** (Instagram, X, LinkedIn); only shown if real
5. **Certificate signatory:** confirm "Sanni Shazily Oladipupo, Bloc Head", or add a co-signer
6. *(Optional)* Real opportunities to publish at launch. Otherwise you'll post them from the admin console.
7. *(Optional)* Week 1 badge regenerated without the sparkle stars
8. *(Optional)* A custom domain (e.g. `ai.fetunilag.com`) if you own one
9. **Weeks 1–2 content** once the curriculum is final (due Wed 2 Dec). You'll upload it as JSON from the admin console, which shows you the exact format.

## Rough monthly cost
- Vercel Hobby: free
- RDS db.t4g.micro: free for the first 12 months on a new account (free-tier credits), about $15/month afterwards
- App Runner 0.25 vCPU / 0.5 GB: about $5–10/month at this traffic
- Gmail SMTP: free
