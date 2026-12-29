# BachatCart India 🇮🇳
### Quick-Commerce & Hyperlocal Grocery Price Arbitrage Engine

BachatCart India is an Indian quick-commerce price arbitrage application that compares estimated grocery basket prices across Blinkit, Zepto, Swiggy Instamart and KPN Farm Fresh, calculates combinatorial 2-store split savings (*Bachat Jugaad*), models platform surcharges (delivery waivers, handling fees, bag fees), and can be searched by voice.

> **Prices are estimates.** They were read from the stores' websites on 29 December 2026 and typed in by hand, so they go out of date. Products without a checked price show placeholder figures and are labelled as such.
>
> **Four more stores are listed but not compared:** Flipkart Minutes, BigBasket, Amazon Fresh and Country Delight. Nobody has checked their prices, so they are never called the cheapest.

---

## 🚀 Quick Start & Local Preview

### Prerequisites
- Python 3.8+ (already available on standard development environments)
- Modern web browser (Chrome, Edge, Safari, or Firefox)

### 1. Launch the Local Server
From the project folder:
```bash
python server.py
```
Or with `npm`:
```bash
npm start
```

### 2. Open in Browser
Open your browser and navigate to:
```
http://localhost:3000
```

### 3. Run the Tests
Needs Node.js 22+ and Python 3.8+, with nothing to install:
```bash
npm test
```

---

## ⚡ Modeled Platforms & Fee Mechanics

| Platform | Delivery Fee | Free Delivery Threshold | Handling Fee | Bag Fee | Compared |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Blinkit** | ₹35 | Free from ₹199 | ₹13 | ₹5 | Yes |
| **Zepto** | ₹30 | Free from ₹199 | ₹13 | ₹5 | Yes |
| **Swiggy Instamart** | ₹36 | Free from ₹199 | ₹14 | ₹9 | Yes |
| **KPN Farm Fresh** *(Kovai Pazhamudir Nilayam)* | ₹25 | Free from ₹299, minimum order ₹199 | ₹0 | ₹4 | Yes |
| **Flipkart Minutes** | ₹20 | Free from ₹99 | ₹7 | ₹5 | No |
| **BigBasket / BB Now** | ₹30 | Free from ₹199 | ₹0 | ₹6 | No |
| **Amazon Now / Fresh** | ₹35 | Free from ₹149 | ₹0 | ₹0 | No |
| **Country Delight** | ₹20 | Free from ₹199 | ₹0 | ₹0 | No |

Stores show their real fees only at checkout, and change them by place, time and basket. What these are based on:

- **Free delivery:** the [Rozmo](https://rozmo.in/delivery-charges/) and [Quick Commerce Apps](https://quickcommerceapps.com/delivery-charges) fee trackers. Rozmo gives ₹149 for Instamart, and is the only source for BigBasket and Amazon.
- **Handling at Blinkit, Zepto and Instamart, and delivery at Blinkit and Instamart:** press reports of 23 December 2026 ([PTC News](https://www.ptcnews.tv/nation/blinkit-zepto-swiggy-handling-charges-hike-4433127), [Lapaas Voice](https://lapaasvoice.com/indias-quick-commerce-price-war-cools-as-delivery-fees-rise)).
- **KPN's minimum order:** its [own FAQ](https://www.kpnfresh.com/faq).
- **Not checked:** every bag fee, KPN's and Country Delight's delivery fees, and the other fees of stores that are not compared.

---

## 💡 Key Features

1. **One store or two**:
   - **One store**: Finds the cheapest single store for the whole basket, including delivery, handling and bag fees and each store's free-delivery threshold.
   - **Two stores** (*Bachat Jugaad*): Finds the cheapest way to divide the basket between any two stores. It is offered only when it costs less than one store, or when no single store has everything.

2. **Search and comparison**:
   - Typing filters the products, by English or common Hindi names (*"aloo"* finds potatoes).
   - A product outside the catalog gets an estimate, or a placeholder that is labelled as one.
   - "Compare stores" lists one product's price at each store that has a checked one, and links to every store. Flipkart Minutes, Amazon Fresh and Country Delight links open the store itself, as they have no product search that works without signing in.

3. **Voice search**:
   - Press the microphone and ask, for example *"How much is 1kg onion?"*. The answer is shown and read aloud.
   - Uses the Web Speech API (`SpeechRecognition` and `SpeechSynthesis`). Browsers without it ask you to type instead.

4. **Paste a list**:
   - Paste a shopping list from WhatsApp or your notes.
   - Matches each line to a catalog item and converts the quantity to packs (*"10kg rice"* is two 5 kg packs).
   - Understands common spellings (*"pyaaz"*, *"aalu"*, *"aashirvad"*) and tray sizes (*"1 tray (30)"* eggs is three packs of 12).
   - Lists any lines it could not match.

5. **PIN code and store choice**:
   - The PIN code decides which stores are compared. It covers Indian metros such as Bengaluru, Mumbai, Delhi-NCR, Chennai and Hyderabad.
   - Untick a store to leave it out everywhere.

---

## 🏷️ Where the Prices Come From

No store publishes a price feed, so prices are entered by hand. Each one was read from the store's own search,
without signing in, on 29 December 2026:

| Store | Location | Products in the catalog of 12 |
| :--- | :--- | :--- |
| Blinkit | Bengaluru 560034 | All 12 |
| Swiggy Instamart | The Bengaluru store it shows before you set an address | All 12 |
| KPN Farm Fresh | Mylapore, Chennai, as changing city needs a login | Onion, tomato, potato, atta, eggs, salt |
| Zepto | HSR Layout, Bengaluru | Sunflower oil, eggs, tender coconut, salt |

- **A missing price is not a guess.** A store has no price for a product when it did not show the same pack, or when
  it asked for a login first, as Zepto did. That store is then left out for any basket containing the product.
- **The same prices are used in every city.** They were not checked outside the places above.
- **Same pack, not always the same brand.** Eggs are each store's plain white eggs. Tomatoes are two 500 g packs of the
  local variety, called "Country" at KPN and "Indian" at Instamart.

To update prices, change `CATALOG` and `CLIENT_MARKET_HEURISTICS` in `index.html` and `MARKET_HEURISTICS` in
`server.py`, then the date on the page and in this section. The tests fail if the two baseline lists differ.
A store joins the comparison by itself once `CATALOG` has a price for it.

---

## 📁 Project Structure
```
bachatcart-india/
├── index.html        # The whole page: markup, styles and script
├── images/           # Product photos, with their credits and licences
├── server.py         # Python HTTP server running on port 3000
├── package.json      # Metadata, start and test scripts
├── tests/            # Page tests (Node) and server tests (Python)
└── README.md         # Documentation & guide
```
