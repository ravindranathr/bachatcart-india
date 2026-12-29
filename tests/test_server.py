import http.client
import json
import os
import re
import socket
import sys
import threading
import unittest
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import server


class QuietHandler(server.Handler):
    def log_message(self, *args):
        pass


class PriceApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = server.Server(("127.0.0.1", 0), QuietHandler)
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()

    def get(self, query, pincode="560034", path="/api/estimate-prices"):
        params = urllib.parse.urlencode({"q": query, "pincode": pincode})
        url = f"http://127.0.0.1:{self.httpd.server_address[1]}{path}?{params}"
        with urllib.request.urlopen(url) as response:
            return json.load(response)

    def test_named_product_gets_its_baseline_price(self):
        for query in ("Amul Butter 500g", "price of butter", "butter"):
            self.assertEqual(self.get(query)["all_prices"], {"zepto": 325, "instamart": 325, "kpn": 308}, query)
        self.assertEqual(self.get("Bananas 1kg")["unit"], "3 pcs")
        self.assertEqual(self.get("Maggi Pack of 12")["unit"], "420 g (Pack of 6)")

    def test_lookalike_words_do_not_borrow_a_baseline_price(self):
        for query in ("buttermilk", "butter chicken", "pineapple", "gingerbread"):
            self.assertEqual(self.get(query)["unit"], "1 unit", query)

    def test_reply_says_what_its_prices_are_based_on(self):
        self.assertEqual(self.get("butter")["basis"], "baseline")
        self.assertEqual(self.get("shampoo")["basis"], "placeholder")

    def test_a_store_with_no_checked_price_gets_no_price(self):
        reply = self.get("butter")
        self.assertEqual(reply["prices"], reply["all_prices"])
        self.assertEqual(reply["stock_status"]["country_delight"], "no_checked_price")

    def test_reply_has_no_invented_ping_times(self):
        self.assertNotIn("latencies", self.get("butter"))

    def test_a_slow_visitor_does_not_hold_up_the_photos(self):
        host, port = self.httpd.server_address
        with socket.create_connection((host, port)):  # connects, then sends nothing
            url = f"http://{host}:{port}/images/products/onion.webp"
            with urllib.request.urlopen(url, timeout=3) as response:
                self.assertTrue(response.read().startswith(b"RIFF"))

    def test_a_page_full_of_photos_can_be_requested_at_once(self):
        self.assertGreaterEqual(self.httpd.request_queue_size, 64)

    def status(self, path, method="GET"):
        connection = http.client.HTTPConnection(*self.httpd.server_address, timeout=3)
        try:
            connection.request(method, path)
            return connection.getresponse().status
        finally:
            connection.close()

    def test_each_store_link_opens_a_page_that_shows_that_store(self):
        links = self.get("red onion")["links"]
        self.assertEqual(links["zepto"], "https://www.zepto.com/search?query=red%20onion")
        self.assertEqual(links["flipkart_minutes"], "https://www.flipkart.com/flipkart-minutes-store")
        self.assertEqual(links["amazon_fresh"], "https://www.amazon.in/alm/storefront?almBrandId=ctnow")
        self.assertEqual(links["kpn"], "https://www.kpnfresh.com/search?q=red%20onion")
        self.assertEqual(links["country_delight"], "https://countrydelight.in/products")

    def test_country_delight_is_offered_in_every_listed_city(self):
        for prefix in server.PINCODE_REGIONS:
            self.assertIn("country_delight", self.get("onion", prefix + "001")["prices"], prefix)

    def test_flipkart_minutes_serves_coimbatore(self):
        self.assertNotEqual(self.get("butter", "641001")["stock_status"]["flipkart_minutes"], "out_of_stock")

    def test_the_page_has_the_same_baseline_prices(self):
        with open(os.path.join(server.DIRECTORY, "index.html"), encoding="utf-8") as page:
            found = re.findall(r'"(\w+)": \{ unit: "([^"]+)".*?spread: \{([^}]*)\}', page.read())
        in_page = {
            name: (unit, {store: int(price) for store, price in re.findall(r"(\w+): (\d+)", prices)})
            for name, unit, prices in found
        }
        in_server = {name: (item["unit"], item["spread"]) for name, item in server.MARKET_HEURISTICS.items()}
        self.assertEqual(in_page, in_server)

    def test_project_files_are_not_served(self):
        for path in (
            "/.git/HEAD",
            "/.git/",
            "/.github/workflows/deploy.yml",
            "/server.py",
            "/package.json",
            "/README.md",
            "/tests/test_server.py",
            "/%2egit/HEAD",
            "/images/../server.py",
            "/images/%2e%2e/.git/HEAD",
        ):
            for method in ("GET", "HEAD"):
                with self.subTest(path=path, method=method):
                    self.assertEqual(self.status(path, method), 404)

    def test_folder_contents_are_not_listed(self):
        for path in ("/images/", "/images/products/"):
            with self.subTest(path=path):
                self.assertEqual(self.status(path), 404)

    def test_the_page_its_photos_and_their_credits_are_served(self):
        for path in ("/", "/?source=home", "/index.html", "/images/products/onion.webp", "/images/CREDITS.md"):
            with self.subTest(path=path):
                self.assertEqual(self.status(path), 200)


if __name__ == "__main__":
    unittest.main()
