# Google OAuth Setup Guide

## Setting Up Google OAuth for Vision Klab

Follow these steps to enable "Continue with Google" login:

### Step 1: Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click "Create Project" or select existing project
3. Name it "Vision Klab" (or your choice)
4. Click "Create"

### Step 2: Enable Google Sign-In API

1. In the sidebar, go to **APIs & Services** > **Library**
2. Search for "Google+ API" or "Google Identity"
3. Click on it and press **Enable**

### Step 3: Create OAuth 2.0 Credentials

1. Go to **APIs & Services** > **Credentials**
2. Click **+ CREATE CREDENTIALS** > **OAuth client ID**
3. If prompted, configure the OAuth consent screen:
   - Choose "External" (for testing)
   - Fill in:
     - App name: Vision Klab Official Y25
     - User support email: your email
     - Developer contact: your email
   - Click **Save and Continue**
   - Skip "Scopes" (just click Save and Continue)
   - Add test users if needed
   - Click **Save and Continue**

4. Back to Create OAuth client ID:
   - Application type: **Web application**
   - Name: Vision Klab Web Client
   - Authorized JavaScript origins:
     - `http://localhost:5000`
     - `http://127.0.0.1:5000`
   - Authorized redirect URIs:
     - `http://localhost:5000`
     - `http://localhost:5000/login`
   - Click **Create**

5. Copy your **Client ID** (looks like: `123456789-abcdefg.apps.googleusercontent.com`)

### Step 4: Update Your Code

1. Open `templates/login.html`
2. Find this line:
```html
data-client_id="YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com"
```

3. Replace with your actual Client ID:
```html
data-client_id="123456789-abcdefg.apps.googleusercontent.com"
```

### Step 5: Test Google Login

1. Restart your Flask server
2. Go to http://localhost:5000/login
3. You should see a "Sign in with Google" button
4. Click it and sign in with your Google account
5. You'll be automatically registered and logged in!

---

## How It Works

1. **User clicks "Sign in with Google"**
   - Google's JavaScript library opens a popup
   - User selects their Google account
   - Google returns a JWT token with user info

2. **Frontend sends token to backend**
   - Token contains: email, name, profile picture
   - Sent to `/api/auth/google` endpoint

3. **Backend verifies and creates/logs in user**
   - Decodes the JWT token
   - Checks if user exists by email
   - If new user → creates account automatically
   - If existing user → logs them in
   - Creates session

4. **User is redirected to home page**
   - Fully authenticated
   - Can use all features

---

## Benefits of Google OAuth

✅ **No Password Management**
- Users don't need to remember another password
- More secure (Google's security)

✅ **Quick Registration**
- One-click sign up
- No email verification needed

✅ **Trust & Convenience**
- Users trust Google
- Familiar login experience

✅ **Auto-fill Profile**
- Name and email automatically filled
- Profile picture from Google account

---

## Security Notes

🔒 **For Production:**

1. **Add your production domain** to authorized origins:
   - `https://yourdomain.com`

2. **Use HTTPS only** in production
   - Google OAuth requires HTTPS for non-localhost

3. **Properly verify tokens** on backend
   - Current implementation is simplified
   - Use `google-auth` library for production:
   ```bash
   pip install google-auth
   ```

4. **Store Client ID securely**
   - Use environment variables
   - Don't commit to Git

---

## Troubleshooting

### Issue: "Sign in with Google" button not showing

**Solution:**
- Check browser console for errors
- Verify Client ID is correct
- Ensure Google Sign-In script is loaded
- Check network connectivity

### Issue: "redirect_uri_mismatch" error

**Solution:**
- Add the exact URL to Google Cloud Console
- Include both `http://localhost:5000` and `http://127.0.0.1:5000`
- URLs must match exactly (including port)

### Issue: "Access blocked: This app's request is invalid"

**Solution:**
- Complete OAuth consent screen setup
- Add yourself as a test user
- Wait a few minutes for changes to propagate

### Issue: Token verification fails

**Solution:**
- Install proper verification library
- For production, use:
```python
from google.oauth2 import id_token
from google.auth.transport import requests

# Verify token
idinfo = id_token.verify_oauth2_token(
    token, 
    requests.Request(), 
    GOOGLE_CLIENT_ID
)
```

---

## Production Deployment Checklist

- [ ] Get Google Client ID and Secret
- [ ] Add production domain to Google Console
- [ ] Enable HTTPS
- [ ] Use environment variables for credentials
- [ ] Implement proper token verification
- [ ] Set up OAuth consent screen properly
- [ ] Test with multiple accounts
- [ ] Add error handling
- [ ] Log OAuth events
- [ ] Add rate limiting

---

## Alternative: Testing Without Google Setup

If you don't want to set up Google OAuth right now:

1. Comment out the Google Sign-In section in `login.html`
2. Use regular email/password login
3. Create admin account manually via MongoDB

The site works perfectly without Google OAuth - it's just an additional convenience feature!

---

## Quick Test (Without Real Google Setup)

For testing purposes, you can use these credentials:

**Test Admin Account:**
- Username: `admin`
- Email: `admin@visionklab.com`
- Password: `admin123`

Create it via MongoDB:
```javascript
db.users.insertOne({
  username: "admin",
  email: "admin@visionklab.com",
  password: "pbkdf2:sha256:...",  // Run through password hash
  is_admin: true,
  created_at: new Date()
})
```

Or register normally and update to admin:
```javascript
db.users.updateOne(
  {email: "youremail@gmail.com"},
  {$set: {is_admin: true}}
)
```

---

**Now you have full Google OAuth integration! 🎉**

Users can choose between:
- 🔐 Traditional login (email + password)
- 🔵 Continue with Google (one-click)

And only **admins** can upload content! 👨‍💼
