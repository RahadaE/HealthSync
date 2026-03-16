# AI Chatbot Setup Guide

## Common Issues and Solutions

### Issue 1: Chatbot Not Responding

**Most Common Cause:** OPENAI_API_KEY is not set

### Solution Steps:

1. **Check if API key is set:**
   ```powershell
   echo $env:OPENAI_API_KEY
   ```
   If nothing shows, the key is not set.

2. **Set the API key temporarily (for current session):**
   ```powershell
   $env:OPENAI_API_KEY = "your-actual-api-key-here"
   ```

3. **Set the API key permanently (Windows):**
   ```powershell
   setx OPENAI_API_KEY "your-actual-api-key-here"
   ```
   **Important:** After using `setx`, you must close and reopen your terminal/VS Code for it to take effect.

4. **Restart your server:**
   ```powershell
   npm start
   ```

5. **Test the chatbot** by sending a message in the dashboard.

### Issue 2: "Failed to contact AI service" Error

**Possible Causes:**
- Invalid API key
- Network connectivity issues
- OpenAI API is down

**Solutions:**
- Verify your API key is correct at https://platform.openai.com/api-keys
- Check your internet connection
- Check server console for detailed error messages

### Issue 3: Check Server Console

When you send a message, check your server console (where you ran `npm start`) for error messages. The improved error handling will show:
- If OPENAI_API_KEY is missing
- If the API request failed
- Detailed error messages from OpenAI

### Testing Without OpenAI API

If you want to test the chatbot without an OpenAI API key, you can temporarily modify the code to use a mock response. However, for production use, you'll need a valid OpenAI API key.

## Getting an OpenAI API Key

1. Go to https://platform.openai.com/
2. Sign up or log in
3. Navigate to API Keys section
4. Create a new API key
5. Copy the key and set it as OPENAI_API_KEY

**Note:** OpenAI API usage is paid. Make sure to monitor your usage and set up billing limits.

## Alternative: Using Other AI Providers

If you prefer to use a different AI provider (like Google Gemini, Anthropic Claude, etc.), the code can be modified to use their APIs instead. Let me know if you'd like help with that!
