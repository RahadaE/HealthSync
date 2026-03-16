# Step-by-Step Guide: Setting Up AI Health Chatbot

## Part 1: Getting Your OpenAI API Key

### Step 1.1: Create an OpenAI Account
1. Open your web browser
2. Go to: https://platform.openai.com/
3. Click "Sign Up" (if you don't have an account) or "Log In" (if you already have one)
4. Complete the sign-up/login process

### Step 1.2: Navigate to API Keys Section
1. Once logged in, look at the left sidebar
2. Click on "API keys" (or go directly to: https://platform.openai.com/api-keys)
3. You might see a message about adding payment method - that's normal (OpenAI charges for API usage)

### Step 1.3: Create a New API Key
1. Click the button that says "Create new secret key" or "+ Create new secret key"
2. Give it a name (optional, like "HealthSync Project")
3. Click "Create secret key"
4. **IMPORTANT:** Copy the key immediately! It will look like: `sk-proj-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`
5. Save it somewhere safe (you won't be able to see it again)

---

## Part 2: Setting Up the API Key on Your Computer

### Step 2.1: Open PowerShell
1. Press `Windows Key + X`
2. Select "Windows PowerShell" or "Terminal"
3. Or search for "PowerShell" in the Start menu

### Step 2.2: Navigate to Your Project Folder
Type this command and press Enter:
```powershell
cd d:\HealthSync
```

### Step 2.3: Set the API Key (Temporary - for testing)
Type this command (replace `your-actual-key-here` with the key you copied):
```powershell
$env:OPENAI_API_KEY = "sk-proj-your-actual-key-here"
```

**Example:**
```powershell
$env:OPENAI_API_KEY = "sk-proj-abc123xyz789..."
```

### Step 2.4: Verify the Key is Set
Type this to check:
```powershell
echo $env:OPENAI_API_KEY
```
You should see your API key displayed.

### Step 2.5: Set the API Key Permanently (Recommended)
For permanent setup, use this command:
```powershell
setx OPENAI_API_KEY "sk-proj-your-actual-key-here"
```

**⚠️ IMPORTANT:** After using `setx`, you MUST:
- Close PowerShell completely
- Close VS Code/Cursor if it's open
- Reopen everything

---

## Part 3: Starting Your Server

### Step 3.1: Make Sure You're in the Right Folder
In PowerShell, type:
```powershell
cd d:\HealthSync
```

### Step 3.2: Start the Server
Type:
```powershell
npm start
```

You should see:
```
Connected to SQLite database.
HealthSync running at:
http://localhost:3000/
```

**Keep this window open!** The server needs to keep running.

---

## Part 4: Testing the Chatbot

### Step 4.1: Open Your Website
1. Open a web browser (Chrome, Edge, Firefox, etc.)
2. Go to: `http://localhost:3000`

### Step 4.2: Login to Your Account
1. If you don't have an account, click "Create New Account" and register
2. If you have an account, enter your name and password
3. Click "Login"

### Step 4.3: Select Health Conditions
1. After login, you'll see the health condition page
2. Select your conditions (or select "Healthy" if none)
3. Click "Save"

### Step 4.4: Access the Dashboard
1. You'll be automatically redirected to the dashboard
2. Scroll down to find the **"🧑‍⚕️ AI Health Chatbot"** section
3. It should be at the bottom of the page

### Step 4.5: Test the Chatbot
1. In the chatbot input box, type a question like:
   - "What is BMI?"
   - "How can I lose weight safely?"
   - "What foods are good for diabetes?"
2. Click "Send" or press Enter
3. Wait a few seconds for the AI to respond

---

## Part 5: Troubleshooting

### Problem: "Chatbot is not configured" Error

**Solution:**
- The API key is not set
- Go back to Step 2.3 and set the key
- Make sure you restarted PowerShell after using `setx`

### Problem: "Failed to contact AI service" Error

**Possible Causes:**
1. **Invalid API Key:**
   - Double-check you copied the entire key correctly
   - Make sure there are no extra spaces

2. **No Payment Method:**
   - Go to https://platform.openai.com/account/billing
   - Add a payment method (OpenAI requires this for API access)

3. **Network Issues:**
   - Check your internet connection
   - Try again in a few minutes

### Problem: Chatbot Shows Nothing / No Response

**Check These:**
1. **Server Console:** Look at the PowerShell window where you ran `npm start`
   - Do you see any error messages?
   - Copy and share those errors

2. **Browser Console:**
   - Press `F12` in your browser
   - Click the "Console" tab
   - Look for red error messages
   - Share those errors

3. **Network Tab:**
   - In browser DevTools (F12), click "Network" tab
   - Send a message in the chatbot
   - Look for `/api/chat` request
   - Click on it and check the "Response" tab

### Problem: API Key Works But Then Stops

**Solution:**
- If you used `$env:OPENAI_API_KEY` (temporary), it only works for that PowerShell session
- Close PowerShell = key is gone
- Use `setx` for permanent setup (Step 2.5)

---

## Part 6: Understanding the Chatbot

### What It Can Do:
✅ Answer general health questions
✅ Explain nutrition and diet
✅ Provide fitness advice
✅ Explain medical terms (BMI, BMR, etc.)
✅ Give healthy lifestyle tips

### What It Cannot Do:
❌ Diagnose medical conditions
❌ Prescribe medications
❌ Handle emergencies
❌ Replace a real doctor

### Safety Features:
- The chatbot is programmed to remind users to see a doctor for serious issues
- It won't give emergency medical advice
- Always recommends professional medical care when needed

---

## Part 7: Daily Usage

### Starting Your Server Each Day:
1. Open PowerShell
2. Navigate: `cd d:\HealthSync`
3. Start server: `npm start`
4. Open browser: `http://localhost:3000`
5. Login and use the chatbot!

### Stopping Your Server:
- In the PowerShell window, press `Ctrl + C`
- This stops the server

---

## Quick Reference Commands

```powershell
# Navigate to project
cd d:\HealthSync

# Set API key temporarily
$env:OPENAI_API_KEY = "your-key-here"

# Set API key permanently
setx OPENAI_API_KEY "your-key-here"

# Check if key is set
echo $env:OPENAI_API_KEY

# Start server
npm start

# Stop server (in the running window)
Ctrl + C
```

---

## Need More Help?

If you're still having issues:
1. Check the server console for error messages
2. Check browser console (F12) for JavaScript errors
3. Verify your API key is correct
4. Make sure you have internet connection
5. Ensure OpenAI account has payment method added
