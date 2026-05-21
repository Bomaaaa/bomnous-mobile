# Local backend + phone testing (jury prep)

Use this when **Railway is not deploying**. Your phone talks to **FastAPI on your PC**, but data still lives in **Railway PostgreSQL** (same as production).

---

## Step 1 — Backend `.env`

```bash
cd ~/bomnous-grad-backend
cp .env.example .env
nano .env   # or open in Cursor
```

Set **only** `DATABASE_URL` from Railway:

1. [railway.app](https://railway.app) → **PostgreSQL** service (not the API service)
2. **Connect** → copy **public** URL (`*.proxy.rlwy.net` or `*.railway.app`)
3. Paste into `.env`:

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@HOST:PORT/railway
```

Keep the default `SECRET_KEY`, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES` from `.env.example`.

---

## Step 2 — Start the API

```bash
cd ~/bomnous-grad-backend
conda activate bomnous-ai-shop
chmod +x run_local.sh
./run_local.sh
```

Leave this terminal open. You should see:

`Uvicorn running on http://0.0.0.0:8000`

**Quick test (new terminal):**

```bash
curl http://127.0.0.1:8000/
```

Expected: `{"message":"Bomnous Shops Backend is running!🚀"}`

---

## Step 3 — Your PC Wi-Fi IP

On Windows (PowerShell or CMD):

```text
ipconfig
```

Use the **Wi-Fi** IPv4 address (often `192.168.88.x`). Example from this machine: **`192.168.88.215`**.

---

## Step 4 — Mobile `.env`

Edit `~/bomnous-mobile/.env`:

```env
EXPO_PUBLIC_API_URL=http://192.168.88.215:8000
```

Replace `192.168.88.215` with **your** Wi-Fi IP.

Comment out or remove the Railway URL while testing locally.

---

## Step 5 — Start Expo (phone on same Wi‑Fi)

```bash
cd ~/bomnous-mobile
REACT_NATIVE_PACKAGER_HOSTNAME=192.168.88.215 npx expo start -c
```

Replace IP with yours. Scan QR with **Expo Go** on your phone.

---

## If the phone cannot reach the API

WSL sometimes blocks LAN access. In **Windows PowerShell as Administrator**:

```powershell
$wslIp = (wsl hostname -I).Trim().Split(" ")[0]
netsh interface portproxy add v4tov4 listenport=8000 listenaddress=0.0.0.0 connectport=8000 connectaddress=$wslIp
```

Then use `http://YOUR_WINDOWS_WIFI_IP:8000` in `.env` again.

Allow port **8000** in Windows Firewall if prompted.

---

## What works locally (full latest code)

| Feature | Local API |
|---------|-----------|
| Cart / checkout (`2026`) | Yes |
| Orders + cancel | Yes |
| Follow shop | Yes |
| Seller publish | Yes |
| Shop products | Yes |
| Chat | Yes (Supabase in mobile `.env`) |

---

## Web vs phone (Expo)

| Feature | Web | Phone (recommended for jury) |
|---------|-----|------------------------------|
| Cancel order confirm | Uses browser `confirm()` (fixed) | Native alert |
| Publish product | Works if seller + shop set up | Same |
| Avatar / camera upload | Limited | Full |
| Virtual try-on video | Message only | Plays video |

Use **Expo Go on your phone** for the jury demo. Web is fine for quick API checks.

---

## Demo reminders

| Item | Value |
|------|--------|
| Checkout code | `2026` |
| Seeded seller | `garderobe.lefkosa@bomnous.com` / `Bomnous2026!` |

---

## After Railway is back

Restore mobile `.env`:

```env
EXPO_PUBLIC_API_URL=https://bomnous-grad-backend-production.up.railway.app
```

Stop local `./run_local.sh` (Ctrl+C) and `npx expo start -c`.
