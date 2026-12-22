# WOWKAT Firebase foundation

This repository is a static storefront prototype. The Firebase client bootstrap is prepared on the `feature/firebase-foundation` branch, but authentication and Firestore are **not yet wired into the customer interface**.

## Existing Firebase project

The current project details supplied during setup are:

- Firebase project ID: `qowkat`
- Web App ID: `1:508170959244:web:54f1283d67f0f9c8ad7ea9`
- Auth domain: `qowkat.firebaseapp.com`
- Storage bucket: `qowkat.firebasestorage.app`
- Messaging sender ID: `508170959244`
- Measurement ID: `G-N6R5EYXTBR`

## Configure the browser SDK

1. In the repository, copy `firebase-config.example.js` to `firebase-config.js`.
2. Replace only the `apiKey` placeholder with the Web App API key from Firebase Console > Project settings > Your apps.
3. Keep `firebase-config.js` out of commits if you prefer not to publish project configuration. The API key is a browser identifier, not an Admin secret; protect data with Firebase Authentication and Firestore Security Rules.
4. Never add a Firebase service-account JSON, private key, Razorpay secret, or Admin SDK credential to this repository or browser code.

## Existing services and constraints

- Authentication Email/Password was enabled in Firebase Console.
- Firestore database `(default)` exists in `asia-south2`.
- Existing Firestore rules must be reviewed in full before changing or publishing them.
- Firebase Storage has not been activated. Do not enable paid billing just to activate it without the owner's approval.
- The project is on the Spark plan. No billing-plan change is part of this work.

## Next implementation steps

1. Review the complete current Firestore rules and test them in the Firebase Rules Playground.
2. Add customer sign-up, sign-in, sign-out, and profile creation with server-enforced role assignment.
3. Connect product catalogue reads and admin-controlled product writes.
4. Add seller applications and approval workflows.
5. Add server-side order creation and payment verification before enabling real checkout.

A browser success message must never be treated as proof that an order is paid. Payment status must be verified by a trusted server endpoint/webhook.
