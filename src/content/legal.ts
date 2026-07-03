/**
 * In-app legal copy. Mirrors the canonical, hosted documents in the tide-web repo
 * ("Tide Privacy.dc.html" / "Tide Terms.dc.html") — those are what the App Store /
 * Play listings link to. Apple/Play require the in-app text to match the hosted
 * policy, so if you change one, change both. Governing law: England and Wales.
 */

export type LegalSection = { heading: string; body: string[] };

export type LegalDoc = {
  title: string;
  updated: string;
  intro: string[];
  sections: LegalSection[];
};

export const PRIVACY_POLICY: LegalDoc = {
  title: 'Privacy Policy',
  updated: 'Last updated 2 July 2026',
  intro: [
    'This Privacy Policy explains how Tide collects, uses, shares, and protects your information when you use the Tide mobile application and related services (the "Service").',
    'Tide is a group expense and shared-pot ("kitty") tracking app. It helps groups record shared expenses, track contributions, and see who owes what when a trip or event settles up. Tide does not process, hold, transfer, or move any money. It is a bookkeeping tool only.',
    'By downloading, accessing, or using Tide, you agree to the practices described here. If you do not agree, please do not use the Service.',
  ],
  sections: [
    {
      heading: '1. Who we are (data controller)',
      body: [
        'Tide is published and operated by an individual developer based in the United Kingdom, not a company. For the purposes of the UK/EU GDPR and similar laws, the data controller responsible for your personal data is Sudwipto Kumar Mondal, 13 Trendlewood Park, BS16 1TB, Bristol, United Kingdom, reachable at sudwiptokmondal@gmail.com.',
        'If you have any question about this policy or your data, contact us at that address.',
      ],
    },
    {
      heading: '2. Information we collect',
      body: [
        'Account information: when you create an account we collect your email address, a display name, and (if you set one) a profile avatar image and colour. Your password is handled by our auth provider and never stored or seen by Tide.',
        'Payment handle (optional): free-form text you may add — e.g. a username for a third-party payment service — shown to your group so they can settle up outside Tide. We do not validate or connect to any payment service, and do not collect card or bank account numbers.',
        'Group and expense content: trip/group names, currency, kitty targets, member roles, expenses (title, category, amount, notes, split), contributions, payouts, dues, transfers, and activity history.',
        'Receipt images (optional): if you attach a receipt, we store the image you select; this requires permission to access your photo library.',
        'Automatic technical data: limited device/app-version data used by our auth and backend providers to run the app and keep your session secure. Tide includes no third-party advertising or analytics/tracking SDKs. Session tokens are kept in secure on-device storage.',
        'Third-party sign-in: if you sign in with Apple or Google, we receive basic account info (typically name and email) from that provider. We do not receive your password.',
        'Device permissions: photo library (only when you attach a receipt or set a picture) and clipboard (to copy/paste group invite codes). We do not access the camera, contacts, precise location, microphone, or health data.',
      ],
    },
    {
      heading: '3. How we use it',
      body: [
        'To provide the Service (create/manage your account; store and display groups, expenses, and balances; sync across sessions).',
        'To authenticate and secure your account, enable group features, respond to support, meet legal and safety obligations, and maintain reliability.',
        'We do not sell your personal information, and we do not use it for third-party advertising.',
      ],
    },
    {
      heading: '4. Legal bases (EEA/UK)',
      body: [
        'Performance of a contract — to provide the Service you request.',
        'Legitimate interests — to keep the Service secure, prevent abuse, and maintain and improve the app.',
        'Consent — where required, e.g. photo-library access; you may withdraw it at any time.',
        'Legal obligation — where we must process data to comply with the law.',
      ],
    },
    {
      heading: '5. How we share it',
      body: [
        'With other users: information you add to a group is visible to that group — your display name, avatar, payment handle (if set), and the expenses, contributions, and balances you create or are part of.',
        'With service providers (sub-processors) acting only on our behalf: Clerk (authentication and account management) and Convex (backend database and file storage, including receipt images). These may process data in the United States or other countries.',
        'For legal reasons, and in the event of a merger, acquisition, or asset sale (a business transfer), where we will notify you of any change in ownership or use of your data.',
        'We do not sell your personal information.',
      ],
    },
    {
      heading: '6. International transfers',
      body: [
        'Your information may be stored and processed in countries other than your own, including the United States, where our providers operate. Where required, we rely on appropriate safeguards such as Standard Contractual Clauses.',
      ],
    },
    {
      heading: '7. Data retention',
      body: [
        'We keep your personal information while your account is active or as needed to provide the Service. When you delete your account, we delete or anonymise your personal data within a reasonable period, except where the law requires retention.',
        'Content you contributed to a shared group may remain visible to that group after deletion, in de-identified form, so the group’s records stay accurate.',
      ],
    },
    {
      heading: '8. Your rights',
      body: [
        'Depending on where you live you may have rights to access, correct, delete, port, restrict, or object to processing of your data, and to withdraw consent.',
        'You can exercise many rights in the app (edit your profile, delete your account). For others, contact sudwiptokmondal@gmail.com. EEA/UK users may also complain to their local data protection authority (in the UK, the ICO).',
        'California residents (CCPA/CPRA): you may know what we collect, request deletion, correct data, and opt out of any "sale" or "sharing" of personal information. We do not sell or share personal information as those terms are defined. Contact sudwiptokmondal@gmail.com.',
      ],
    },
    {
      heading: '9. Deleting your data',
      body: [
        'In the app: Settings → Delete account. After you confirm, your account is deleted and your personal data (email, display name, avatar, payment handle) is removed or anonymised.',
        'By email: request from your account email to sudwiptokmondal@gmail.com.',
        'Expenses and contributions you added to a shared group remain in that group’s records so balances stay accurate, but are no longer linked to you (shown as an anonymised "Former member").',
      ],
    },
    {
      heading: '10. Data security',
      body: [
        'We take reasonable technical and organisational measures — encryption in transit, secure authentication via our provider, and secure on-device storage of session tokens. No method is completely secure, and we cannot guarantee absolute security.',
      ],
    },
    {
      heading: '11. Children’s privacy',
      body: [
        'Tide is not intended for children under 13 (or the minimum age required in your jurisdiction, such as 16 in parts of the EEA). We do not knowingly collect data from children. If you believe a child has provided us data, contact sudwiptokmondal@gmail.com and we will delete it.',
      ],
    },
    {
      heading: '12. Third-party services',
      body: [
        'The Service integrates with Clerk and Convex, and sign-in providers Apple and Google. This policy does not cover their practices; review their privacy policies (clerk.com/legal/privacy, convex.dev/legal/privacy, apple.com/legal/privacy, policies.google.com/privacy).',
      ],
    },
    {
      heading: '13. Changes & contact',
      body: [
        'We may update this policy; if changes are material we will update the date and, where appropriate, notify you in the app.',
        'Questions or requests: sudwiptokmondal@gmail.com.',
      ],
    },
  ],
};

export const TERMS_OF_SERVICE: LegalDoc = {
  title: 'Terms & Conditions',
  updated: 'Last updated 2 July 2026',
  intro: [
    'These Terms & Conditions ("Terms") form a legal agreement between you and the developer of Tide ("Tide", "the App", "we", "us") governing your use of the Tide mobile application and related services (the "Service").',
    'By downloading, accessing, or using Tide, you agree to be bound by these Terms and by our Privacy Policy. If you do not agree, do not use the Service.',
  ],
  sections: [
    {
      heading: '1. Agreement to these terms',
      body: [
        'By creating an account or using the Service, you confirm you have read, understood, and agree to these Terms. If you use Tide on behalf of a group, you represent that you have authority to accept these Terms and that each member’s use is also subject to them.',
      ],
    },
    {
      heading: '2. Eligibility',
      body: [
        'You must be at least 13 years old (or the minimum age of digital consent in your jurisdiction, such as 16 in parts of the EEA) and have the legal capacity to enter into these Terms.',
      ],
    },
    {
      heading: '3. What Tide is (and is not)',
      body: [
        'Tide is a group expense and shared-pot ("kitty") bookkeeping tool. It helps groups record shared expenses, track contributions, and calculate who owes what.',
        'Tide is not a bank, money service business, payment processor, or financial institution. It does not process, hold, transfer, or move money, and does not connect to your bank, card, or any payment service. All amounts shown are informational records only; any actual transfer of money happens outside Tide, by methods you arrange yourselves.',
        'Tide does not provide financial, accounting, tax, or legal advice. You are solely responsible for verifying balances and for any payments you make or receive.',
      ],
    },
    {
      heading: '4. Your account',
      body: [
        'Most features require an account. Provide accurate information and keep it current. Authentication is handled by our provider; you are responsible for keeping your credentials confidential and for all activity under your account. Notify sudwiptokmondal@gmail.com promptly if you suspect unauthorised use.',
      ],
    },
    {
      heading: '5. Groups, treasurers & settling up',
      body: [
        'Tide lets one member act as "treasurer" holding a shared kitty, and lets members log expenses, contributions, and transfers. Roles, balances, and the suggested settle-up plan are calculations based on the data you enter.',
        'You and your group are solely responsible for the accuracy of that data and for actually settling balances between yourselves. Settle-up suggestions are for convenience and do not guarantee anyone will pay, or has paid, any amount.',
        'Tide is not responsible for disputes between members, unpaid balances, or how any member holds or uses a shared kitty. Those matters are strictly between you and the other members.',
      ],
    },
    {
      heading: '6. Acceptable use',
      body: [
        'You agree not to: use the Service for any unlawful, fraudulent, or harmful purpose; upload content that infringes others’ rights or that you lack permission to share; access, tamper with, or disrupt the Service or its security; reverse-engineer it except as permitted by law; use automated means that burden our systems; or use the Service to launder money, evade taxes, or facilitate illegal financial activity.',
        'We may suspend or terminate access that violates these Terms.',
      ],
    },
    {
      heading: '7. Your content',
      body: [
        'You retain ownership of the content you create (trip names, expenses, notes, receipt images). You grant us a limited, non-exclusive, worldwide licence to host, store, process, and display it solely to operate and provide the Service to you and your group.',
        'You are responsible for your content and represent you have the rights to submit it. Content you contribute to a shared group may remain visible to that group, in de-identified form, after you delete your account, so the group’s records stay accurate.',
      ],
    },
    {
      heading: '8. Third-party services',
      body: [
        'Tide relies on Clerk (authentication) and Convex (backend database and file storage), and supports sign-in with Apple and Google. Your use of those features may be subject to the third parties’ own terms and privacy policies. We are not responsible for third-party services, and their availability is outside our control.',
      ],
    },
    {
      heading: '9. Intellectual property',
      body: [
        'The Service, including the Tide name, logo, design, and software (excluding your content), is owned by us and protected by IP laws. Subject to these Terms, we grant you a personal, limited, non-exclusive, non-transferable, revocable licence to use the App for your own non-commercial use. No other rights are granted.',
      ],
    },
    {
      heading: '10. Disclaimers',
      body: [
        'The Service is provided "as is" and "as available", without warranties of any kind, express or implied, including merchantability, fitness for a particular purpose, accuracy, and non-infringement. We do not warrant it will be uninterrupted, error-free, secure, or that calculations, balances, or settle-up suggestions are accurate. You use the Service at your own risk.',
      ],
    },
    {
      heading: '11. Limitation of liability',
      body: [
        'To the maximum extent permitted by law, we will not be liable for any indirect, incidental, special, consequential, or punitive damages, or for loss of money, profits, data, or goodwill, arising from your use of (or inability to use) the Service — including unpaid balances, disputes between members, or reliance on any figure shown in the app.',
        'To the extent we are found liable, our total aggregate liability will not exceed the greater of the amount you paid us in the twelve months before the claim (which, for a free app, may be zero) or USD $50. Some jurisdictions do not allow certain limitations, so some of the above may not apply to you. Nothing here excludes liability that cannot be excluded by law.',
      ],
    },
    {
      heading: '12. Indemnification',
      body: [
        'You agree to indemnify and hold harmless the developer of Tide from any claims, damages, liabilities, and expenses (including reasonable legal fees) arising out of your use of the Service, your content, your violation of these Terms, or your infringement of any third party’s rights.',
      ],
    },
    {
      heading: '13. Termination',
      body: [
        'You may stop using the Service and delete your account at any time in the app or by contacting us. We may suspend or terminate access if you violate these Terms or if we discontinue the Service. Sections that by their nature should survive (IP, disclaimers, limitation of liability, indemnification) will survive.',
      ],
    },
    {
      heading: '14. Changes',
      body: [
        'We may modify or discontinue the Service, or update these Terms, at any time. If we make material changes we will update the date and, where appropriate, provide notice in the app. Continued use after changes take effect constitutes acceptance.',
      ],
    },
    {
      heading: '15. Governing law & disputes',
      body: [
        'These Terms are governed by the laws of England and Wales, subject to any mandatory consumer-protection rights you have where you live. Please first try to resolve any dispute informally by contacting us. The courts of England and Wales have exclusive jurisdiction over disputes not resolved informally, except that consumers may also bring proceedings in the courts of their own country of residence.',
      ],
    },
    {
      heading: '16. Apple App Store terms',
      body: [
        'If you download Tide from the Apple App Store: these Terms are between you and the developer only, not Apple, and Apple is not responsible for the App or its content.',
        'Your licence is a non-transferable licence to use the App on any Apple-branded device you own or control, per the Apple Media Services Terms. Apple has no obligation to provide maintenance or support.',
        'The developer, not Apple, is responsible for any product warranties and for addressing any claims relating to the App (including product liability, legal/regulatory non-compliance, and IP infringement claims).',
        'You confirm you are not located in a US-embargoed country or on any US prohibited-parties list. Apple and its subsidiaries are third-party beneficiaries of these Terms and may enforce them against you.',
      ],
    },
    {
      heading: '17. Google Play terms',
      body: [
        'If you download Tide from Google Play, your use is also subject to the Google Play Terms of Service. The developer, not Google, is solely responsible for the App and any claims relating to it. Google is not a party to these Terms.',
      ],
    },
    {
      heading: '18. Contact',
      body: ['Questions about these Terms? Contact sudwiptokmondal@gmail.com.'],
    },
  ],
};
