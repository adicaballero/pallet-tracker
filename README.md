# Pallet Tracker

A phone app for the pallet business. Scan boxes, make barcode labels, split pallet cost per unit, log sales from FB Marketplace, OfferUp and in person. Works on both iPhones and the Mac with the same live data.

- **App:** plain HTML and JavaScript, hosted free on GitHub Pages
- **Data:** Supabase (Postgres), free tier, locked to the two of you by sign-in
- **Scanning:** live camera, about one second per barcode

Setup takes about 30 to 45 minutes, once.

---

## 1. Supabase: the database (about 15 min)

1. Go to **supabase.com** and sign up with your GitHub account.
2. Click **New project**.
   - Name: `pallet-tracker`
   - Database password: generate one and save it in your password manager. You only need it for SQL tools later.
   - Region: an East or Central US region.
   - Wait a couple of minutes while it builds.
3. Left menu: **SQL Editor** > **New query**. Open `supabase/schema.sql`, copy all of it, paste it in, and click **Run**. You should see "Success. No rows returned."
4. Left menu: **Authentication** > **Sign In / Providers**. Turn **off** "Allow new users to sign up". This means nobody else can create an account, even if they find the site.
5. **Authentication** > **Users** > **Add user** > **Create new user**.
   - Your email and a password. Check **Auto Confirm User**.
   - Repeat for your wife.
6. **Project Settings** > **API Keys** (or **API**). Copy two things:
   - **Project URL**, like `https://abcdxyz.supabase.co`
   - The **anon public** key. If you see both new and legacy keys, use the **anon** key from the Legacy tab.

## 2. GitHub Pages: the app (about 10 min)

1. On github.com, click **New repository**.
   - Name: `pallet-tracker`
   - **Public** (free Pages needs public. Your data is still private because it sits behind sign-in.)
   - Click **Create repository**.
2. Click **uploading an existing file**. Unzip the package on your Mac, open the `pallet-tracker` folder, select everything inside it (including the `icons` and `supabase` folders) and drag it onto the page. Click **Commit changes**.
3. Click **config.js** in the repo, then the pencil icon. Paste your Project URL and anon key between the quotes. Click **Commit changes**.
4. **Settings** > **Pages**. Under Source pick **Deploy from a branch**, branch **main**, folder **/ (root)**. Save.
5. Wait one or two minutes. Your app lives at:
   `https://YOUR-GITHUB-USERNAME.github.io/pallet-tracker/`

## 3. Install on the iPhones

1. Open that link in **Safari** (it has to be Safari).
2. Sign in.
3. Tap **Share** > **Add to Home Screen** > **Add**.
4. Open it from the new icon. Tap **Start scanner** and allow the camera.

iOS sometimes asks for camera permission again after the app has been closed for a while. That's an Apple rule for home screen apps. Tap Allow.

## 4. Install on the Mac

Open the link in Safari, sign in, then **File** > **Add to Dock**. It opens as its own app window. Chrome works too: the install icon is in the address bar.

---

## Español

Tap **ES** in the top bar to switch the app to Spanish, and **EN** to switch back. Each phone remembers its own choice. Labels, messages and dates change. Product names, codes and prices stay as they are. The translations live in `i18n.js`. To change a word, edit it there.

## Day-to-day

- **New pallet first.** Enter the total you paid, delivery included. Codes go P01, P02, P03.
- **Scan each box.** A known barcode opens the item. A new store barcode gets looked up online first (see below), then opens the add form.
- **Same product, several units?** One item, set Units. Found another later? Tap **+1 unit**.
- **No barcode?** Tap **No barcode? Make a label**. It makes a code like `P03-012` (pallet 3, item 12) and opens the label.
- **Labels** are 2.25 × 1.25 in. Tap **Share or save** and send it to your label printer's app, or **Print** if your printer supports AirPrint.
- **Sold it?** Open the item, tap **Record sale**, pick the channel. **Damaged / kept** takes a unit out at $0 so the loss shows.
- **Cost per unit** is the pallet total divided by all units in that pallet. It recalculates as you add items, so the per-unit cost settles once the pallet is fully logged.

## Online barcode lookup

When you scan a store barcode (UPC or EAN, all numbers) that isn't in your inventory yet, the app looks it up on **UPCitemdb** (free, no signup):

- **Found:** the form opens with the name, brand, photo and retail price range filled in. Asking price starts at **50% of the lowest retail price**. Change that % at the bottom of the Numbers tab. Check units, pallet and spot, then save.
- **Not found:** the form opens empty with a note. Type the details.
- **Your own codes** (like `P03-012`) are never looked up.
- Every result is saved in the `products` table, so the same UPC never uses another lookup, on either phone.
- **Free limit:** about 100 lookups a day. When it runs out, the app says so and you type the details by hand. It resets the next day.
- Editing an item that has no details? Tap **Look up online** next to the barcode.

### Seller codes and AI photo ID

Lots of overstock boxes only carry the seller's own code (like `MI-GZ-2164N-GD`), not a store barcode. No database has those. For any box:

- Tap **Identify from photo** in the item form and snap the printed side of the box. Claude reads it and fills the name, brand, details and an estimated retail range. About 1 to 2 cents per photo, billed to your Anthropic account.
- **Google / Amazon / Walmart** buttons search the code, or the name once it's filled.
- Every code you save is remembered. The next box with the same code fills in by itself, on either phone, for free.

Photo ID setup (once): `supabase/functions/identify-box/index.ts` is deployed as the Edge Function `identify-box`. It needs one secret in Supabase > Edge Functions > Secrets: `ANTHROPIC_API_KEY`, from console.anthropic.com.

### Factory codes: Google + Snap the box

- **Snap the box** (Scan screen): one photo, no barcode scanning. The AI reads the codes printed on the box and identifies the product. If you already have that code, the item opens. If not, the new-item form opens filled in, with stock photos to pick from.
- **Unknown factory code scanned:** the app Googles the exact code (Edge Function `search-code`, same `SERPER_API_KEY`, 1 credit per new code) and lists store listings that mention it. Tap one to fill the name. A big **Snap the box** button sits on top if nothing matches.

### Pricing from Google Shopping

- When you pick a Google result for a factory code, the app checks Google Shopping for that product and sets the retail range from real listings (middle 50%, with accessories and outliers dropped). Asking price is filled at your % of the low end.
- **Check prices** on any item form does the same on demand, for example to replace the AI's photo estimate with real prices.
- Edge Function `price-check`, same `SERPER_API_KEY`, 1 credit per check.

### Stock photos

After **Identify from photo**, the app searches Google Images for the product and shows up to 8 thumbnails. Tap the one that matches. **Find stock photo** does the same any time, and **Change photo** on an item's page swaps it later. If a store blocks its full-size image, the app keeps Google's smaller copy instead.

Setup (once): Edge Function `find-photo` (`supabase/functions/find-photo/index.ts`) plus one secret, `SERPER_API_KEY`, from serper.dev. The first 2,500 searches are free.

Stock photos belong to whoever took them. They're great for identifying and organizing. For listings, your own photos of the actual item are safer and usually sell better.

### Already set up before this update?

1. Supabase > SQL Editor > New query. Paste `supabase/upgrade-1-online-lookup.sql` and Run.
2. On GitHub, upload the new `app.js`, `index.html` and `sw.js` (drag them in, they replace the old ones). **Don't** re-upload `config.js`, or you'll overwrite your keys.
3. Close and reopen the app on each phone. Pull down to refresh if it still looks old.

### If every lookup says "Couldn't reach the lookup service"

Some networks block the lookup site from the phone directly. There's a backup route that runs through your Supabase project:

1. Supabase > **Edge Functions** > **Deploy a new function** > **Via Editor**.
2. Name it exactly `upc-lookup`.
3. Paste the contents of `supabase/functions/upc-lookup/index.ts` and deploy. Leave **Verify JWT** on.

The app tries this route by itself when the direct one fails. Nothing to change in the app.

## Your SQL access

Supabase is plain Postgres. Connection details are under **Project Settings** > **Database** (use the Session pooler string).

Ready-made views:

| View | What it shows |
| --- | --- |
| `v_pallet_summary` | Cost, units, sales, fees, cash vs cost and % recovered per pallet |
| `v_stock` | On-hand units, on-hand cost, brand and retail range per item |
| `products` | Every barcode looked up online, with retail prices |
| `v_sales_detail` | Every sale with cost of units and profit |
| `v_pallet_unit_cost` | The per-unit cost math |

DuckDB:

```sql
INSTALL postgres; LOAD postgres;
ATTACH 'postgresql://postgres.PROJECTREF:PASSWORD@HOST:5432/postgres' AS pt (TYPE postgres, READ_ONLY);
SELECT * FROM pt.public.v_pallet_summary;
```

Power BI: Get Data > PostgreSQL database, using the same host and credentials.

## Good to know

- **Free tier pauses** a project that sits unused for about a week. Daily use keeps it awake. If it pauses, click Restore in the Supabase dashboard. Nothing is lost.
- **Changing the app:** edit files on GitHub, then raise `VERSION` in `sw.js` (pt-v1 to pt-v2) so phones pick up the new version. Close and reopen the app.
- **Backups:** the Items tab has CSV export buttons for items and sales. In Supabase you can also download any table from the Table Editor.
