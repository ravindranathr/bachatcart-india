# BachatCart India 🇮🇳
### Quick-Commerce & Hyperlocal Grocery Price Arbitrage Engine

BachatCart India is an Indian quick-commerce price arbitrage application that compares estimated grocery basket prices across 8 major delivery platforms, calculates combinatorial 2-store split savings (*Bachat Jugaad*), models platform surcharges (delivery waivers, handling fees, bag fees), and can be searched by voice.

> **Prices are estimates.** They are hand-entered baselines, not quotes from the stores. Products without a baseline show placeholder figures and are labelled as such.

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

| Platform | Delivery Fee | Free Delivery Threshold | Handling Fee | Bag Fee |
| :--- | :--- | :--- | :--- | :--- |
| **Blinkit** | ₹25 | Free over ₹249 | ₹16 | ₹5 |
| **Zepto** | ₹30 | Free over ₹249 | ₹10 | ₹5 |
| **Swiggy Instamart** | ₹25 | Free over ₹299 | ₹6 | ₹9 |
| **Flipkart Minutes** | ₹20 | Free over ₹199 | ₹7 | ₹5 |
| **BigBasket / BB Now** | ₹30 | Free over ₹450 | ₹0 | ₹6 |
| **Amazon Now / Fresh** | ₹35 | Free over ₹499 | ₹0 | ₹0 |
| **KPN Farm Fresh** *(Kovai Pazhamudir Nilayam)* | ₹25 | Free over ₹299 | ₹0 | ₹4 |
| **First Club** *(Country Delight)* | ₹20 | Free over ₹199 | ₹0 | ₹0 |

---

## 💡 Key Features

1. **One store or two**:
   - **One store**: Finds the cheapest single store for the whole basket, including delivery, handling and bag fees and each store's free-delivery threshold.
   - **Two stores** (*Bachat Jugaad*): Finds the cheapest way to divide the basket between any two stores. It is offered only when it costs less than one store, or when no single store has everything.

2. **Search and comparison**:
   - Typing filters the products, by English or common Hindi names (*"aloo"* finds potatoes).
   - A product outside the catalog gets an estimate, or a placeholder that is labelled as one.
   - "Compare stores" lists one product's price at every store, with a link to that store's own search. First Club's link opens its product list, as its search has no address of its own.

3. **Voice search**:
   - Press the microphone and ask, for example *"How much is 1kg onion?"*. The answer is shown and read aloud.
   - Uses the Web Speech API (`SpeechRecognition` and `SpeechSynthesis`). Browsers without it ask you to type instead.

4. **Paste a list**:
   - Paste a shopping list from WhatsApp or your notes.
   - Matches each line to a catalog item and converts the quantity to packs (*"10kg rice"* is two 5 kg packs).
   - Lists any lines it could not match.

5. **PIN code and store choice**:
   - The PIN code decides which stores are compared. It covers Indian metros such as Bengaluru, Mumbai, Delhi-NCR, Chennai and Hyderabad.
   - Untick a store to leave it out everywhere.

---

## 🏷️ Where the Prices Come From

No store publishes a price feed, so prices are entered by hand. Last checked on 29 December 2026.

| Product | Based on | Date |
| :--- | :--- | :--- |
| Onion, tomato, potato | All-India average retail price: ₹41.79, ₹32.35 and ₹22.40 a kg ([Department of Consumer Affairs](https://fcainfoweb.nic.in/)) | 28 Dec 2026 |
| Nandini Homogenised Toned Milk, 1 L | ₹56 a litre from 1 November ([BigHaat](https://www.bighaat.com/kisan-vedika/blogs/karnataka-nandini-milk-price-hike-2026-farmers)) | 9 Dec 2026 |
| Amul Taaza, 500 ml | ₹62 a litre from 12 November ([Swadha Agri](https://swadhaagri.com/blog/amul-milk-price)) | 3 Dec 2026 |
| Country Delight Cow Milk, 450 ml | ₹46 online ([Swadha Agri](https://swadhaagri.com/blog/milk-price-in-india)) | Nov 2026 |
| Aashirvaad Superior MP Atta, 5 kg | ₹313 on Blinkit, Bengaluru ([Dark Store Index](https://darkstoreindex.com/quick-commerce-price-same-pack-different-city)) | 28 Nov 2026 |
| Fortune sunflower oil, 1 L | Half of ₹361 for the 1.74 kg pack on Blinkit, Bengaluru ([Dark Store Index](https://darkstoreindex.com/quick-commerce-price-same-pack-different-city)) | 28 Nov 2026 |
| Tata Salt, 1 kg | ₹31 on Blinkit ([Dark Store Index](https://darkstoreindex.com/quick-commerce-price-same-pack-different-city)) | 28 Nov 2026 |
| Amul butter, 500 g | Printed price of ₹325 ([The Swipe Up](https://www.theswipeup.com/2026/11/amul-increases-cost-of-butter-and-ghee.html)) | Nov 2026 |

- **Differences between stores are assumed.** Only the level of each price comes from a source. How much
  cheaper or dearer each store is has not been checked, so "cheapest store" is a guide, not a fact.
- **Eggs** were within 5% of the published average, so they were left as they are.
- **Rice and tender coconut** had no dated price to go by, and the other products outside the catalog were not updated.

To update prices, change `CATALOG` and `CLIENT_MARKET_HEURISTICS` in `index.html` and `MARKET_HEURISTICS` in
`server.py`, then the date on the page and in this table. The tests fail if the two baseline lists differ.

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
