type Doc = { title: string; updated: string; sections: [string, string][] };
const updated = "1 December 2026";
export const LEGAL: Record<string, Doc> = {
  privacy: { title: "Privacy notice", updated, sections: [
    ["Who we are", "STYLEFIND (“we”) operates a clothing discovery service for the UK and USA. We are the controller of the personal data described here. Contact: privacy@[company domain]. [Company legal name, registration number and address to be inserted.]"],
    ["What we collect", "Shoppers without an account: the country and the location you choose (stored in cookies on your device; if you use “my current location”, your device coordinates are rounded to about 100 m before being stored and are not kept on our servers). Searches and outbound clicks are logged without account, cookie or IP identifiers, together with your postcode district / ZIP if you set one.\nAccount holders: email address, password hash, display name, sign-in sessions (with browser user-agent) and audit records of actions taken in dashboards.\nRetailers: business contact details, business address and store locations, website ownership checks, catalogue data, billing records held by Stripe."],
    ["Why and lawful basis (UK GDPR)", "Providing the search service you request (legitimate interests / contract); operating merchant accounts and billing (contract); security, fraud prevention and audit logs (legitimate interests; legal obligation where applicable); aggregate analytics for retailers (legitimate interests, using data that doesn't identify you)."],
    ["Sharing", "We do not sell personal data. Processors: hosting, database and email providers; Stripe (merchant payments); geocoding providers (postcodes.io, Zippopotam.us or Mapbox) receive the postcode or ZIP you enter; Anthropic (only if AI search assistance is enabled) receives the search text but no identifiers. When you click through to a retailer, the retailer receives the visit and the referral parameters described on our site."],
    ["Retention", "Search and click logs: 25 months, then deleted or aggregated. Sessions: 14 days. Customer accounts: until you delete them. Merchant records: for the life of the account plus 6 years for financial records. Audit logs: 2 years."],
    ["Your rights", "You can access, correct, export or delete your data, object to processing, and complain to the ICO (UK) or your state regulator. Customer accounts can be downloaded and deleted from the account page. US residents: we do not sell or share personal information for cross-context behavioural advertising; California, Colorado, Virginia, Connecticut and other state rights requests can be sent to the contact above."],
    ["International transfers", "Data may be processed in the UK, EU and USA under appropriate safeguards (UK IDTA / Addendum or adequacy). [To be confirmed per hosting region.]"],
  ] },
  cookies: { title: "Cookie policy", updated, sections: [
    ["Cookies we set", "sf_session: keeps you signed in (strictly necessary; 14 days; only set if you sign in).\nsf_country: remembers whether you're shopping in the UK or USA (functional; 1 year; set when you choose).\nsf_loc: the approximate location you chose, so results can show nearby shops (functional; 30 days; set only when you add a location)."],
    ["Local storage", "Your recent searches and whether you've dismissed notices are kept in your browser's local storage on your device only. You can clear them from the homepage or your browser settings."],
    ["What we don't use", "No advertising cookies, no third-party analytics, no cross-site tracking. Because we only use strictly necessary and preference cookies set at your request, we show a notice rather than a consent banner. If we ever add optional cookies, we will ask for consent first."],
  ] },
  terms: { title: "Terms of use", updated, sections: [
    ["The service", "STYLEFIND helps you discover clothing sold by third-party retailers. We do not sell, ship or hold stock and we are not a party to any purchase you make. Your contract of sale is with the retailer, on their terms."],
    ["Accuracy", "Product, price, stock and delivery information is supplied by retailers and may be out of date. Always check the retailer's website before you buy. We show when information was last updated and never invent missing details."],
    ["Sponsored placements", "Some retailers pay for placements. These are always labelled “Sponsored”."],
    ["Acceptable use", "Don't scrape the service, interfere with it, submit false reports or use it unlawfully. We may rate-limit or block automated access."],
    ["Liability", "To the extent permitted by law, we are not liable for retailers' products, services or websites. Nothing in these terms limits liability that cannot be limited by law, including your statutory rights as a consumer."],
    ["Law", "These terms are governed by the laws of England and Wales for UK users. [US governing law and dispute terms to be confirmed with counsel.]"],
  ] },
  "merchant-agreement": { title: "Merchant agreement", updated, sections: [
    ["Listing", "You may list a business you are authorised to represent. You must verify ownership of each website you list. We may approve, reject, suspend or remove listings, giving reasons."],
    ["Your catalogue and licence", "You authorise STYLEFIND to fetch the catalogue sources you connect, and grant us a non-exclusive licence to display your business details, product data and images with links to your website for the duration of your listing. You confirm you have the rights to the content you supply."],
    ["Accuracy", "You must keep prices, availability, delivery and collection information accurate. Only confirm delivery options you actually offer. Don't list counterfeit, prohibited or misleading items."],
    ["Fees", "Paid plans are billed monthly in advance through Stripe and can be cancelled at any time, effective at the end of the billing period. Sponsored placements are agreed separately. Referral commissions apply only where a separate written agreement and tracking are in place; we do not claim to track sales on your website."],
    ["Data", "Each party is a separate controller of the personal data it processes. Analytics we provide to you are aggregated and contain no shopper identifiers."],
    ["Termination", "You may close your listing at any time; we will remove your products from search within 48 hours."],
  ] },
};
