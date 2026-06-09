# YouTube Analytics Setup

The dashboard works locally without YouTube connected. When you are ready to sync real channel data, add Google OAuth credentials and connect from the Analytics view.

Official references:

- [Google OAuth 2.0 for web server apps](https://developers.google.com/identity/protocols/oauth2/web-server)
- [YouTube Data API channels.list](https://developers.google.com/youtube/v3/docs/channels/list)
- [YouTube Analytics API reports.query](https://developers.google.com/youtube/analytics/reference/reports/query)
- [YouTube Analytics API metrics](https://developers.google.com/youtube/analytics/metrics)

## 1. Create a Google Cloud project

1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project for Beyond The Scoreline.
3. Open **APIs & Services**.

## 2. Enable the APIs

Enable both APIs in the same project:

- **YouTube Data API v3**
- **YouTube Analytics API**

The app uses the Data API to find your channel, uploads playlist, video titles, publish dates, views, likes, and comments. It uses the Analytics API for watch time, average view duration, impressions, CTR, subscribers gained, and daily views.

## 3. Configure the OAuth consent screen

1. In **APIs & Services**, open **OAuth consent screen**.
2. Choose **External** for a personal account, then fill in the required app name and contact fields.
3. Add yourself as a test user while the app is in testing mode.
4. Add these scopes if Google asks for them:

```text
https://www.googleapis.com/auth/youtube.readonly
https://www.googleapis.com/auth/yt-analytics.readonly
```

## 4. Create OAuth credentials

1. Open **APIs & Services > Credentials**.
2. Click **Create Credentials > OAuth client ID**.
3. Choose **Web application**.
4. Add this authorized redirect URI:

```text
http://localhost:3000/api/youtube/auth/callback
```

5. Copy the generated client ID and client secret.

## 5. Add local environment variables

Create `.env.local` in the project root:

```bash
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:3000/api/youtube/auth/callback
YOUTUBE_ANALYTICS_START_DATE=2020-01-01
```

Token storage is local-only. After OAuth succeeds, refresh/access tokens are encrypted into `.local/youtube-token.enc.json`. If `YOUTUBE_TOKEN_ENCRYPTION_KEY` is not set, the app creates `.local/youtube-token-key`. The `.local/` directory is ignored by Git.

## 6. Run locally and connect

```bash
npm install
npm run dev
```

Open `http://localhost:3000`, go to **Analytics**, then click **Connect YouTube**. After approval, click **Sync YouTube Analytics**.

Matched videos are saved into your local workspace. Unmatched uploads appear in **YouTube Video Matching**, where you can attach them to existing ideas. Backups include ideas, scripts, thumbnails, production history, manual metrics, and last synced analytics snapshots. OAuth tokens are never included in JSON backups.
