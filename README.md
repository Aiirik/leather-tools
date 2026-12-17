# Leather Tools
Independent leathercraft pricing workspace. No RS Tools integration or dependency.
## Hosting
GitHub Pages: Settings > Pages > Deploy from a branch > main > / (root) > Save.
Expected URL: https://aiirik.github.io/leather-tools/
For private source on GitHub Free, use Cloudflare Pages with its GitHub integration, no build command, output directory /.
## Google sync (one-time Firebase setup)
Create a **new** Firebase project, register a Web app, enable Authentication > Google and add the hosted domain (aiirik.github.io or your Cloudflare Pages hostname) in Authorized domains. Create Cloud Firestore in production mode. Publish the rules in firestore.rules before use. Copy the web app's public configuration (not an admin service account key) to firebase-config.js. Then sign in on both devices.
Each Google UID has a private Firestore document. Nothing personal is committed to GitHub. Local mode works without Firebase, and JSON export/import is available. Sync uses revision checks and prompts on conflicts; a local backup is stored before resolving them. Browser local data is not encrypted and remains on the device when signed out. Do not share a browser profile with another account.
Cloud configuration and real Google sign-in must be tested after provisioning. 
