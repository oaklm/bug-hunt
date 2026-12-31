import os
import tempfile
import unittest

from share import App


class ShareTest(unittest.TestCase):
    def setUp(self):
        place = tempfile.TemporaryDirectory()
        self.addCleanup(place.cleanup)
        self.folder = os.path.join(place.name, "share")
        os.makedirs(os.path.join(self.folder, "offers"))
        self.write("hello.txt", b"Hello")
        self.write("offers/new price.csv", b"a,b\n")
        self.app = App(self.folder)

    def write(self, name, body):
        with open(os.path.join(self.folder, name), "wb") as file:
            file.write(body)

    def test_fetches_a_file(self):
        response = self.app.handle("GET", "/hello.txt")
        self.assertEqual((response.status, response.body), (200, b"Hello"))
        self.assertEqual(response.headers["Content-Type"], "text/plain")

    def test_fetches_a_name_with_a_space(self):
        self.assertEqual(self.app.handle("GET", "/offers/new%20price.csv?v=2").body, b"a,b\n")

    def test_lists_a_folder(self):
        page = self.app.handle("GET", "/").body.decode()
        self.assertLess(page.index("offers/"), page.index("hello.txt"))
        self.assertIn('href="/offers/new%20price.csv"', self.app.handle("GET", "/offers").body.decode())

    def test_head_has_no_body(self):
        response = self.app.handle("HEAD", "/hello.txt")
        self.assertEqual((response.headers["Content-Length"], response.body), ("5", b""))

    def test_errors(self):
        self.assertEqual(self.app.handle("GET", "/missing.txt").status, 404)
        self.assertEqual(self.app.handle("POST", "/hello.txt").status, 405)
        self.assertEqual(self.app.handle("GET", "/../../../../../../etc/hosts").status, 403)


if __name__ == "__main__":
    unittest.main()
