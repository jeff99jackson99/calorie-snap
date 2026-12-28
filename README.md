# Calorie Snap

Phone web app for snapping a meal photo, estimating calories with Google Gemini, and totaling the last 7 days.

Meal data stays on the phone. Anything older than a week is deleted automatically so storage stays small.

Live app: https://jeff99jackson99.github.io/calorie-snap/

## Use it

1. Open the GitHub Pages link in Safari.
2. Tap Share → Add to Home Screen.
3. Open Settings in the app and paste a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).
4. Tap **Snap meal**, take a photo, check the estimate, and save.

The Gemini key is stored only in the browser on that device. It is not committed to this repository.

## Local preview

```bash
python3 -m http.server 4173
```

Then open `http://127.0.0.1:4173`.
