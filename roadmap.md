# Language

# Unavailable products

- [x] Confirm the two recently unavailable Netflix products still exist; remove availability filtering from the shared catalog and sitemap without changing stored availability.
- [x] Verify both real Netflix products remain visible after reload, their detail pages open with disabled purchase, and the shared catalog regression test passes.
- [x] Put available products first and unavailable ones last in storefront listings (home grid, shelves, category, search), keeping unavailable products visible.

# Blocked customer checkout

- [x] Reduce repeated eligibility waits during cart-to-checkout navigation and verify allowed/blocked behaviour.

- [x] Disable «متابعة الدفع» for a blocked customer, with rechecking before navigation.
- [x] Hide payment instructions on direct checkout access for blocked customers; retain final blocking in both checkout functions.
- [x] Verify blocked/allowed/check-failure states and retry in the browser, without modifying existing orders or blocks.

- [x] Start every opening in Arabic, use an icon-only globe language switch, and scroll to the top when الرئيسية is clicked.

# Discount codes

- [x] Add secured discount storage, validation and atomic order redemption.
- [x] Add collapsible admin management and order discount details.
- [x] Add cart/checkout application, totals, translations and verification.

- [x] Add a persistent Arabic/English switch at the top of the store.
- [x] Translate storefront and administration controls, current public product content, dates and currency labels; keep customer-entered information unchanged.
- [x] Verify switching, navigation, persistence and mobile layout.

# Admin panel

- [x] Visitor-stats section collapsible with a chevron; open/closed state saved per device.

# Orders page

- [x] Horizontal 3-step status bar per order (قيد التنفيذ ← جاري التجهيز ← مكتمل): done steps red with a check, current step pulses lightly.
- [x] Rejected orders show a red badge with the rejection reason instead of the steps; admin can type that reason when rejecting.
- [x] Admin orders panel: live search by order number (accepts # or no #, any case, with or without dashes), with a clear button and a "no such order" message.

# Backend connection update

- [x] Point Vercel store back to the original store backend so products load.
- [x] Google sign-in on the store domain returns to https://fpistor.com.
- [x] Redeploy on Vercel: deployed from git main via the Vercel API; live site now reads the store backend and products render.
- [x] Vercel project env vars corrected to the store backend (VITE_SUPABASE_URL / ANON_KEY were pointing at the empty project).
- [ ] Google sign-in on fpistor.com: needs user's own Google Client ID/Secret in Cloud sign-in settings and fpistor.com added to allowed redirect URLs (user action).
- [ ] Verify server-side features on Vercel (order emails, WhatsApp/Telegram notify, uploads) still work with the service-role credential stored in Vercel.

# Security hardening

- [x] Orders readable/claimable/reviewable only by their owner (account or per-order device key); review order links private.
- [x] Stock delivery only by admin after confirming payment; admin button added.
- [x] Notification routes, email send endpoint, payment-proof signing, block-list and role checks locked down.
- [ ] Publish + redeploy Vercel so the server-side fixes reach iraqi-digital-haven.lovable.app and fpistor.com (waits on user).

# App install and notifications

- [x] Installable app (name, icons, colours), first-visit welcome sheet with install + enable notifications + skip.
- [x] Header bell with unread counter and latest notifications.
- [x] Admin "إدارة الإشعارات": counters, compose, send now / draft, resend / edit / delete.
- [ ] Confirm a real notification arrives on a phone after publishing (needs a real device; not testable in the sandbox browser).
- [x] Admin-only instant alert on every new order, with an enable/disable button per admin device.
- [x] Fix new-order alerts calling an obsolete app address; use the published store address.
- [x] Request a three-second vibration for notifications on supporting phones (iOS does not permit web vibration).
- [ ] Confirm a new-order alert arrives on the admin's phone after publishing (needs the admin's real device and a published site).
- [x] Customer alerts at each order stage (received, preparing, completed), opening the order's card; enable-notifications banner on «طلباتي» and checkout.
- [ ] Confirm a stage alert arrives on a customer's phone after publishing (needs a real device and a published site).

- [x] Storefront redesign v2: vivid colours, imagery-led home opening, stronger product cards, original fonts restored

# Storefront v4 (black & red)

- [x] Fix marquee empty space, continuous motion and pause/play controls.
- [x] Add the owner's announcement text: اطلب الان ✅ نتفلكس 🔥.

- [x] Apply the owner's v4 layout: centred logo header, pill category filters, banner, square category tiles, image-led product cards (favourite, discount, real sales count, quantity stepper), bestseller and offer shelves, mobile bottom tab bar.
- [x] "جرّب حظك" button: owner chose not to add it.

- [x] «طلباتي»: completed orders show only «مكتمل», subscription info and a «عرض خطوات التفعيل» button; every order can be collapsed.
- [x] Pull the screen down from the top of a page to refresh it (owner wants it like most websites).
- [x] Loading and refresh show the owner's saved yellow from the first moment, never red.
- [x] «معلوماتي» in the account section: saved name and phone, editable; checkout uses them so a signed-in customer does not retype.
- [x] «حسابي» opens its own section: معلوماتي، طلباتي، قسائمي، لوحة الإدارة (admins), تسجيل الخروج.
- [x] «قسائمي»: coupons the owner sends to a specific customer from the admin panel, visible to that customer only.

# Delivery visibility

- [x] Recover transient order-fetch failures without clearing existing orders; update delivered information without reloading.
- [x] Open completed subscription details automatically and collapse after ten minutes; verify recovery and timing.

# Account devices

- [x] Show the real signed-in session count and device list privately in «حسابي».
- [x] Add a confirmed action to sign out all other devices while preserving the current session.
- [x] Verify account privacy and simulated device count, confirmation, failed/successful sign-out on phone and desktop.
- [ ] Confirm remote sign-out on a second real device (waits on the owner’s devices; tests did not revoke real sessions).

# Account balance (رصيدي)

- [x] «رصيدي» in the account section: balance, expiry, redeem a top-up code, history.
- [x] Admin: create top-up codes (value, balance duration in days), list who holds balance, withdraw balance.
- [x] Pay an order from the balance at checkout; a rejected balance order returns the amount.
- [x] Duration = life of the balance, starting at code creation or redemption as selected by the owner.
- [ ] Try a real top-up and balance payment on the store (owner; checks here used simulated data and a rolled-back database run).

# Split balance payments

- [x] Deduct available balance and require payment proof for only the remainder, with atomic validation and rejection refund.
- [x] Verify partial/full/zero balance payment behaviour and calculations.

# Code duration start

- [x] Add a per-code choice: duration starts at creation or redemption, preserving old codes.
- [x] Verify deadlines, expired-code handling and admin creation on desktop and phone; simulated UI codes and rolled-back database checks only.

# Payment barcode

- [x] Add an optional barcode image per payment method, admin upload/edit/remove, and full-code checkout display.
- [x] Verify upload/remove/save payload and customer display with and without barcode on desktop and phone using simulated requests; real barcode/payment awaits the owner.

# Item 6: listing filters and descriptive product URLs

- [ ] Add composable availability, price, duration, category and search controls with Arabic reset/empty state.
- [ ] Share deterministic descriptive product URLs across links; preserve UUID access and actual-name metadata.
- [ ] Verify filter composition, mobile layout, UUID/slug routes and build/tests without changing store data.
