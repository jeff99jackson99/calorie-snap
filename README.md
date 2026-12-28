# Calorie Snap

Phone web app for snapping a meal photo, estimating calories with Google Gemini, and totaling the last 7 days.

Meal data stays on the phone. Anything older than a week is deleted automatically so storage stays small.

Live app: https://jeff99jackson99.github.io/calorie-snap/

## Use it

1. Open the GitHub Pages link in Safari.
2. Tap Share → Add to Home Screen.
3. Create your name and a 4 to 8 digit PIN. You only need to enter it once on that phone.
4. Open Settings in the app and paste a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey). The key stays saved for every person.
5. To add family, open Settings, enter their name and PIN, then tap **Add person**.
6. Set the daily calorie target at the top. It starts at 1500 and can go up to 2500. Each time you open the app, it checks for the latest version.
7. Tap **Snap meal**, take a photo, check the estimate, and save.

Each person has a private meal log. The Gemini key and meal logs stay encrypted. They are not committed to this repository. Use **Switch person** or **Lock app** in Settings before someone else uses the device.

The PIN opens the log stored on that device. To see meals saved on the phone when you log in on a computer, open Settings on the phone, copy the share link, and paste it on the computer with **Open the log from my phone** or **Connect to phone log**. Then enter the same PIN. After that, the normal app URL keeps refreshing the shared log.

## Local preview

```bash
python3 -m http.server 4173
```

Then open `http://127.0.0.1:4173`.
