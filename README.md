# Rainbow Touch Operations

React Native and Expo for Android and iOS. Run npm ci then npm start with Node 24. Open the QR code in a compatible Expo Go client or build a preview with EAS. Use an authorized staff account. The app connects to production at https://rainbowtouchindia.com/rtiservices/ and writes affect real records.

All nine tools use React Native controls and call the existing API directly. The login token stays in memory for up to one hour. Closing the app process requires sign-in. Unsaved forms are in memory only. Use Reports to verify a submission if connectivity drops. After an interrupted submission, re-entering identical details can reuse the request ID even after restart. The app stores only the latest pending request ID and payload digest per branch and document type. A successful PDF response or duplicate alert clears that pending record. The duplicate alert opens Reports with the branch, document type and invoice number filled in.

## Screen map

- App.tsx contains sign-in and Operations.
- Workflow.tsx handles the operation header, navigation and task state.
- common.tsx contains the backend origin, authenticated requests, selectors, dates and sharing.
- Document.tsx and documents.ts handle the four document forms, estimates and payloads. Server PDFs contain final totals. Date-only inputs use noon UTC to preserve the selected day.
- InvoicePreview.tsx shows customer details, editable sections, item amounts and the estimated tax breakdown. pending.ts handles retry metadata.
- Reports.tsx handles reports, individual PDFs, monthly ZIPs and GST JSON. Archives write one PDF at a time into app cache. Shared exports may remain there until the OS clears the cache.
- Catalog.tsx handles products, HSN codes, photo selection, camera uploads and gallery deletion.

## Test on Android

The previous APK predates these screens. From the mobile folder run the following command to generate a new preview APK with the linked Expo project.

    npx eas-cli@latest build --platform android --profile preview

Open the completed build link on the phone to download and install the APK. No Metro server is required for this build.

## Verification

Run node documents.test.mjs with Node 24 for document payload and calculation tests. Run npx tsc --noEmit, npx expo lint, npx expo install --check and npx expo export --platform android --platform ios. Export produces JavaScript bundles. Signed packages require a native build.

Before release use test data and a test deployment for write operations. Set site in common.tsx to the test origin serving /rtiservices/ before building. Check invalid and valid login, each of the nine destinations, Android back, logout, expiry while backgrounded, offline retry, keyboard and small screens. Verify PDFs, monthly ZIP and GST JSON open correctly after saving. Check gallery permissions, upload and deletion on both platforms. Review cache retention and npm audit findings before distribution.

## Distribution

Confirm ownership and availability of com.rainbowtouchindia.operations before first upload. Configure the Expo project and signing with your organization account.

    npx eas-cli@latest login
    npx eas-cli@latest init
    npx eas-cli@latest build --platform all --profile preview
    npx eas-cli@latest build --platform all --profile production

Register iOS test devices before internal builds. Upload the first Android AAB manually to the Play Console internal testing track. For iOS create the App Store Connect record and run npx eas-cli@latest submit --platform ios --latest. Test in TestFlight. Provide screenshots, privacy policy, data disclosures and a dedicated reviewer account with sample data. Complete required testing and submit each store listing for review. For staff-only access evaluate managed private distribution before public submission.
