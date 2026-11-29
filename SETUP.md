# Setup guide: what you do while Claude writes the code

Checked against AWS's own pages on 29 Nov 2026. Work top to bottom; each step says **what to send back**.
**Never paste passwords, keys or secrets into the chat.** You type them into AWS, GitHub or Vercel yourself. I only need names, IDs and URLs.

## The architecture (and why)

```
Students' phones ──HTTPS──► Vercel (Next.js frontend, /web)
                                 │ HTTPS
                                 ▼
                     AWS Lambda + Function URL (Node API, /api) ──► Gmail SMTP (your App Password)
                                 │ SSL
                                 ▼
                     AWS RDS PostgreSQL db.t4g.micro (database)

GitHub (push to main) ──► GitHub Actions ──► deploys the API to Lambda + runs DB migrations
```

- **App Runner is not an option.** AWS stopped accepting new customers on 30 April 2026.
- **Lambda function URLs** give a fixed HTTPS address (`https://<id>.lambda-url.eu-north-1.on.aws`). There's no server to manage, and the free usage (1M requests and 400,000 GB-seconds per month) covers a cohort comfortably.
- **RDS PostgreSQL on db.t4g.micro** is explicitly covered by the new-account Free plan.
- **GitHub Actions with OIDC** means no AWS access keys exist anywhere. GitHub gets a short-lived permission that can only update this one function.

## What a new AWS account gives you (read this)
- New accounts start on the **Free plan**: **$100 credits**, plus up to $100 more for completing activities. It lasts **6 months or until the credits run out**, whichever comes first.
- When the Free plan ends, **the account closes and you lose access to resources and data.** AWS keeps it for 90 days, and you can upgrade within that window.
- The **Paid plan** doesn't close when credits run out. Remaining credits carry over and you pay only beyond them. Upgrade from **Billing → Upgrade plan → Upgrade account**.
- **My recommendation:** stay on the Free plan for the 8-week cohort. Set a calendar reminder for **month 5 (late April 2027)** to upgrade if the portal should keep running. Upgrading earlier is also fine; credits aren't lost.
- Your existing **zero-spend budget only sends alerts. It never blocks spending.** Keep it, and add the $10 budget in step 2.

---

## 0. Free disk space ✅ done (7.4 GB free)

## 1. GitHub ✅ done
The code is at https://github.com/shazdtechbro/fet-ai-robotics-portal

---

## 2. AWS account basics (10 min)
1. Sign in at https://console.aws.amazon.com
2. **Region** (top-right dropdown): choose **Europe (Stockholm) eu-north-1**. Check you are in Stockholm before every step below.
3. **Account ID:** click your account name (top right) and copy the 12-digit **Account ID**. → *Send it to me; it isn't secret.*
4. **Budgets:** search **Budgets** → you'll see your zero-spend budget, leave it → **Create budget** → *Use a template* → **Monthly cost budget** → name `fet-monthly` → amount **10** USD → your email → **Create budget**.
5. **MFA on root:** account name (top right) → **Security credentials** → **Assign MFA device** → Authenticator app → follow the prompts.

**Send back:** your Account ID + "AWS basics done".

---

## 3. RDS PostgreSQL: the database (15 min of clicks, about 10 min to provision)
> ⚠️ Choose the engine named **PostgreSQL**, **not "Aurora (PostgreSQL Compatible)"**. Aurora bills per hour of capacity and isn't the free db.t4g.micro. Don't use "Easy create" either; it picks Aurora by default.
>
> **Region:** use one region for the database **and** the Lambda function. London (eu-west-2) or Stockholm (eu-north-1) both work. Just keep them the same.

1. Search **RDS** → **Create database**.
2. **Standard create** → Engine type: **PostgreSQL** (the elephant logo, *not* Aurora) → Engine version: the newest **17.x** (or 16.x).
3. Templates: **Free tier** (if not listed, pick *Sandbox* or *Dev/Test*).
4. **Settings**
   - DB instance identifier: `fet-portal-db`
   - Master username: `fetadmin`
   - Credentials management: **Self managed** → type a strong password (24+ characters, letters and numbers only, **no** `@ / : " ' ?`). **Save it in your password manager.**
5. **Instance configuration:** **db.t4g.micro**
6. **Storage:** General Purpose SSD, **20 GiB**. Expand *Additional storage configuration* → **untick "Enable storage autoscaling"**.
7. **Connectivity**
   - Compute resource: **Don't connect to an EC2 compute resource**
   - **Public access: Yes** (the Lambda API reaches the database over the internet, protected by the password and SSL)
   - VPC security group: **Create new** → name `fet-db-sg`
8. **Database authentication:** Password authentication.
9. **Monitoring:** untick *Performance Insights* if shown (keeps it free).
10. **Additional configuration** (scroll down and expand it):
    - **Initial database name: `fetportal`** ← don't skip this
    - Backup retention: **7 days**
    - Tick **Enable deletion protection**
11. **Create database**. Wait until Status = **Available**.
12. Open `fet-portal-db` → **Connectivity & security** → click the **VPC security group** link (`fet-db-sg`) → **Inbound rules** tab → **Edit inbound rules** → on the PostgreSQL rule set Source = **Anywhere-IPv4** (`0.0.0.0/0`) → **Save rules**.

**Send back:** the **Endpoint** (e.g. `fet-portal-db.abc123xyz.eu-north-1.rds.amazonaws.com`). Never the password.

---

## 4. Gmail App Password (5 min)
1. https://myaccount.google.com/security → **2-Step Verification** must be **On**.
2. https://myaccount.google.com/apppasswords → App name `FET Portal` → **Create** → copy the 16 characters (no spaces) into your password manager.

**Send back:** which **Gmail address** it's for. (About 500 emails/day limit, plenty for the cohort.)

---

## 5. Lambda: the API function (10 min; do it now, the code arrives later)
1. Search **Lambda** (region Stockholm) → **Create function** → **Author from scratch**
   - Function name: `fet-portal-api`
   - Runtime: **Node.js 22.x**
   - Architecture: **arm64**
   - Permissions: leave the default (*Create a new role with basic Lambda permissions*)
   - **Create function**
2. **Configuration** tab → **General configuration** → **Edit** → Memory **512 MB**, Timeout **2 min 0 sec** (bulk emails take a while) → **Save**.
3. **Configuration** → **Function URL** → **Create function URL** → Auth type: **NONE** → **leave "Configure CORS" unticked** (the code handles CORS) → **Save**. Copy the **Function URL**.
4. **Configuration** → **Environment variables** → **Edit** → **Add environment variable** for each:

| Key | Value |
|---|---|
| `DATABASE_URL` | `postgresql://fetadmin:YOUR_DB_PASSWORD@YOUR_RDS_ENDPOINT:5432/fetportal?sslmode=require` |
| `JWT_SECRET` | a long random string. Generate one in PowerShell with: `[Convert]::ToBase64String((1..48 \| % {Get-Random -Max 256}))` |
| `SMTP_USER` | your Gmail address |
| `SMTP_PASS` | the 16-character App Password |
| `MAIL_FROM_NAME` | `AI & Robotics Bloc` |
| `FRONTEND_URL` | your Vercel URL (step 7). Put `http://localhost:3000` for now and update it later |
| `ADMIN_EMAILS` | your login email. You'll be the first admin and can add others from the admin console |

   → **Save**.

**Send back:** the **Function URL** (it isn't secret).

---

## 6. Let GitHub deploy to Lambda without keys (OIDC, 10 min)
**6a. Identity provider (once per account)**
1. Search **IAM** → left menu **Identity providers** → **Add provider**
2. Provider type: **OpenID Connect**
3. Provider URL: `https://token.actions.githubusercontent.com`
4. Audience: `sts.amazonaws.com`
5. **Add provider**

**6b. Deploy role**
1. IAM → **Roles** → **Create role** → Trusted entity: **Web identity**
2. Identity provider: `token.actions.githubusercontent.com` · Audience: `sts.amazonaws.com`
3. GitHub organization: `shazdtechbro` · GitHub repository: `fet-ai-robotics-portal` · GitHub branch: `main` → **Next**
4. Skip adding managed permissions → **Next** → Role name: `github-deploy-fet-portal` → **Create role**
5. Open the new role → **Add permissions** → **Create inline policy** → **JSON** tab → paste this, replacing `ACCOUNT_ID` with your 12-digit ID:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["lambda:UpdateFunctionCode", "lambda:GetFunction", "lambda:GetFunctionConfiguration", "lambda:PublishVersion"],
    "Resource": "arn:aws:lambda:eu-north-1:ACCOUNT_ID:function:fet-portal-api"
  }]
}
```
6. **Next** → name `deploy-fet-portal-api` → **Create policy**.

**6c. GitHub secrets** (repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**)

| Name | Value |
|---|---|
| `AWS_DEPLOY_ROLE_ARN` | the role's ARN, e.g. `arn:aws:iam::123456789012:role/github-deploy-fet-portal` |
| `DATABASE_URL` | the same value as in Lambda (used only to run database migrations during deploy) |

**Send back:** "OIDC done".

---

## 7. Vercel: the frontend (5 min, can do now)
1. https://vercel.com → **Add New… → Project** → import `fet-ai-robotics-portal`
2. **Root Directory** → **Edit** → `web` → Continue. Framework: Next.js (auto).
3. **Deploy**.
4. When the API is live: **Settings → Environment Variables** → add `NEXT_PUBLIC_API_URL` = the Lambda Function URL, and `NEXT_PUBLIC_SITE_URL` = your Vercel URL → **Deployments → ⋯ → Redeploy**.
5. Then go back to Lambda → Environment variables → set `FRONTEND_URL` to the Vercel URL.

**Send back:** the Vercel URL.

---

## 8. Automatic emails: one daily schedule (5 min, after the API is deployed)
This makes Lambda run once every morning. **Mondays** send the weekly email; on **other days** check-ins go out on the interval you set in **Admin → Automated emails** (every 2 days by default). Messages, timing and on/off are all controlled from the admin. Nothing here needs changing later.

1. AWS search bar: type `EventBridge` → open **Amazon EventBridge**. Check the region is **Stockholm (eu-north-1)**.
2. Left menu: **Scheduler → Schedules** → **Create schedule**.
3. **Schedule name:** `fet-portal-daily`
4. **Schedule pattern:** choose **Recurring schedule** → **Cron-based schedule**, then fill in:
   - Minutes `0` · Hours `8` · Day of month `*` · Month `*` · Day of the week `?` · Year `*`
   - **Time zone:** `Africa/Lagos`
   - **Flexible time window:** `Off`
5. **Next**. Target: **AWS Lambda** → **Invoke** → Lambda function: `fet-portal-api`.
6. **Payload** box: paste exactly
```json
{"job":"daily"}
```
7. **Next**. Permissions: **Create new role for this schedule**. Leave retry settings as they are → **Next** → **Create schedule**.

**Test it now (optional):** Lambda → `fet-portal-api` → **Test** tab → Event JSON `{"job":"daily"}` → **Test**. The log shows how many emails went to each cohort (or why it skipped, e.g. "not a check-in day").

Send back: "schedule done".

---

## Assets and info I still need
1. **WhatsApp group invite link**
2. Official **FET or bloc logo** (SVG/PNG), if one exists
3. Real **FET social links** (only real ones are shown)
4. *(Optional)* launch opportunities, the Week 1 badge without sparkles, a custom domain
5. Certificate signatories and their transparent-PNG signatures: you'll upload these yourself in **Admin → Certificate**

## Expected cost
| Item | Cost |
|---|---|
| Vercel Hobby | free |
| Lambda | within the free monthly usage at cohort scale |
| RDS db.t4g.micro + 20 GB | covered by the Free plan credits; a small monthly charge on the Paid plan (comes out of remaining credits first) |
| Gmail SMTP | free |
